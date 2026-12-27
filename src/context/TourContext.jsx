// Context global panduan interaktif FinTrack v2: mode mandatory (user baru) vs replay (fleksibel + pilih topik).
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { TOUR_STEPS, TOUR_STEP_IDS, TOUR_VERSION } from '../constants/tourSteps';
import { supabase } from '../lib/supabaseClient';
import { deleteTransaction } from '../services/transactionService';
import { hardDeleteTrashedTransaction } from '../services/trashService';
import { useAuth } from './AuthContext';

const TourContext = createContext(null);

// Seluruh key localStorage selalu diberi suffix user.id agar akun berbeda di 1 perangkat tidak bercampur.
function doneVersionKey(userId) {
  return `fintrack_tour_done_v_${userId}`;
}
function activeStepKey(userId) {
  return `fintrack_tour_step_${userId}`;
}
function activeModeKey(userId) {
  return `fintrack_tour_mode_${userId}`;
}
function practiceKey(userId) {
  return `fintrack_tour_practice_tx_${userId}`;
}

function readLocal(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeLocal(key, value) {
  try {
    if (value === null || value === undefined || value === '') {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, String(value));
    }
  } catch {
    // Abaikan bila storage browser diblokir.
  }
}

export function TourProvider({ children }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const userId = user?.id || null;

  const [stepId, setStepId] = useState(null);
  const [tourMode, setTourMode] = useState('mandatory'); // 'mandatory' | 'replay'
  const [practiceTxId, setPracticeTxId] = useState(null);
  const [practiceTxState, setPracticeTxState] = useState(null); // 'active' | 'trashed' | null
  const [hintMessage, setHintMessage] = useState('');
  const [autoFillSignal, setAutoFillSignal] = useState(0);
  const [skipPromptOpen, setSkipPromptOpen] = useState(false);
  const [topicPickerOpen, setTopicPickerOpen] = useState(false);
  const [cleaningUp, setCleaningUp] = useState(false);

  const resumedForRef = useRef(null);
  const autoStartedForRef = useRef(null);

  // Mengecek apakah storedVersion < TOUR_VERSION agar akun lama v1 otomatis mendapat tur wajib v2.
  const isTourCompleted = useCallback(() => {
    if (!userId) return true;
    const localVer = Number(readLocal(doneVersionKey(userId)) || 0);
    const meta = user?.user_metadata;
    const metaVer = meta?.dashboard_tour_completed ? Number(meta?.dashboard_tour_version || 1) : 0;
    const storedVersion = Math.max(localVer, metaVer);
    return storedVersion >= TOUR_VERSION;
  }, [userId, user?.user_metadata]);

  // Pulihkan state sementara saat user berganti atau refresh di tengah mode mandatory.
  useEffect(() => {
    if (!userId) {
      setStepId(null);
      setPracticeTxId(null);
      setPracticeTxState(null);
      resumedForRef.current = null;
      return;
    }

    const savedTx = readLocal(practiceKey(userId));
    if (savedTx) {
      setPracticeTxId(savedTx);
      setPracticeTxState((prev) => prev || 'active');
    }

    if (resumedForRef.current === userId) return;
    resumedForRef.current = userId;

    const savedMode = readLocal(activeModeKey(userId));
    const savedStep = readLocal(activeStepKey(userId));

    if (savedMode === 'mandatory' && savedStep && TOUR_STEP_IDS.includes(savedStep) && !isTourCompleted()) {
      setTourMode('mandatory');
      // Pengaman #3: jika di-refresh saat practice_save (modal tertutup), mundurkan ke practice_open.
      let safeStep = savedStep;
      if (savedStep === 'practice_save') {
        safeStep = 'practice_open';
        setHintMessage('Ketuk + Pemasukan lagi untuk melanjutkan latihan.');
      } else if (savedStep === 'practice_delete' && !savedTx) {
        // Jika di-refresh saat practice_delete tanpa practiceTxId valid, mundurkan ke practice_open.
        safeStep = 'practice_open';
      }
      setStepId(safeStep);
      const targetRoute =
        safeStep === 'practice_delete' && savedTx
          ? `/transactions/${savedTx}`
          : TOUR_STEPS[safeStep]?.route;
      if (targetRoute && location.pathname !== targetRoute) {
        navigate(targetRoute, { replace: true });
      }
    }
  }, [userId, isTourCompleted, location.pathname, navigate]);

  // Persistensi currentStep & mode selama tur aktif agar tahan refresh.
  useEffect(() => {
    if (!userId) return;
    if (stepId) {
      writeLocal(activeStepKey(userId), stepId);
      writeLocal(activeModeKey(userId), tourMode);
    } else {
      writeLocal(activeStepKey(userId), null);
      writeLocal(activeModeKey(userId), null);
    }
  }, [userId, stepId, tourMode]);

  // Pastikan route aktif selalu selaras dengan langkah yang sedang ditampilkan.
  const goToStepRoute = useCallback(
    (nextId, txIdOverride = null) => {
      if (!nextId) return;
      const stepDef = TOUR_STEPS[nextId];
      if (!stepDef) return;
      const txId = txIdOverride || practiceTxId || (userId ? readLocal(practiceKey(userId)) : null);
      const targetRoute =
        nextId === 'practice_delete' ? (txId ? `/transactions/${txId}` : null) : stepDef.route;
      if (targetRoute && location.pathname !== targetRoute) {
        navigate(targetRoute);
      }
    },
    [location.pathname, navigate, practiceTxId, userId]
  );

  // Simpan status selesai (TOUR_VERSION = 2) di localStorage & user_metadata Supabase Auth.
  const persistCompleted = useCallback(async () => {
    if (!userId) return;
    writeLocal(doneVersionKey(userId), String(TOUR_VERSION));
    writeLocal(activeStepKey(userId), null);
    writeLocal(activeModeKey(userId), null);
    try {
      await supabase.auth.updateUser({
        data: {
          dashboard_tour_completed: true,
          dashboard_tour_version: TOUR_VERSION,
        },
      });
    } catch {
      // Offline / gagal jaringan tidak menghalangi penutupan tour.
    }
  }, [userId]);

  // Cleanup aman practiceTxId: tangani baik status trashed maupun active (jika sempat di-Urungkan).
  const cleanupPracticeTx = useCallback(
    async (overrideId = null, overrideState = null) => {
      const txId = overrideId || practiceTxId || (userId ? readLocal(practiceKey(userId)) : null);
      const state = overrideState || practiceTxState;
      if (!txId) return;

      try {
        if (state === 'trashed') {
          try {
            await hardDeleteTrashedTransaction(txId);
          } catch {
            await deleteTransaction(txId);
          }
        } else {
          try {
            await deleteTransaction(txId);
          } catch {
            await hardDeleteTrashedTransaction(txId);
          }
        }
      } catch {
        // Jangan pernah mengunci user bila cleanup gagal (offline / sudah dihapus manual).
      } finally {
        if (userId) writeLocal(practiceKey(userId), null);
        setPracticeTxId(null);
        setPracticeTxState(null);
      }
    },
    [practiceTxId, practiceTxState, userId]
  );

  // Dipanggil dari DashboardPage setelah selesai memuat & tidak ada modal terbuka.
  const tryAutoStartOnDashboard = useCallback(() => {
    if (!userId || stepId) return;
    if (location.pathname !== '/dashboard') return;
    if (autoStartedForRef.current === userId) return;
    if (isTourCompleted()) return;

    autoStartedForRef.current = userId;
    setTourMode('mandatory');
    setHintMessage('');
    setStepId('welcome');
  }, [userId, stepId, location.pathname, isTourCompleted]);

  // Membuka modal pemilih topik dari tombol "Ulangi Panduan" di Settings (mode replay fleksibel).
  const openReplayTopicPicker = useCallback(() => {
    setTopicPickerOpen(true);
  }, []);

  // Melompat ke langkah pilihan pengguna dalam mode replay (aman dari practice_delete kosong).
  const jumpToStep = useCallback(
    (targetStepId, forceReplayMode = false) => {
      if (!userId || !TOUR_STEPS[targetStepId]) return;
      let safeTarget = targetStepId;
      if (safeTarget === 'practice_delete' && !practiceTxId) {
        safeTarget = 'practice_open';
      }
      if (forceReplayMode) {
        setTourMode('replay');
      }
      setTopicPickerOpen(false);
      setSkipPromptOpen(false);
      setHintMessage('');
      setStepId(safeTarget);
      goToStepRoute(safeTarget);
    },
    [userId, practiceTxId, goToStepRoute]
  );

  // Mulai ulang dari awal dalam mode replay.
  const restartTour = useCallback(() => {
    jumpToStep('balance', true);
  }, [jumpToStep]);

  const startFromWelcome = useCallback(() => {
    setHintMessage('');
    setStepId('balance');
    goToStepRoute('balance');
  }, [goToStepRoute]);

  const nextStep = useCallback(() => {
    setHintMessage('');
    setStepId((current) => {
      if (!current) return null;
      const idx = TOUR_STEP_IDS.indexOf(current);
      if (idx === -1 || idx >= TOUR_STEP_IDS.length - 1) return current;
      const nextId = TOUR_STEP_IDS[idx + 1];
      goToStepRoute(nextId);
      return nextId;
    });
  }, [goToStepRoute]);

  // Pengaman #3: tombol Sebelumnya tidak pernah mundur ke /transactions/:practiceTxId yang sudah dihapus.
  const prevStep = useCallback(() => {
    setHintMessage('');
    setStepId((current) => {
      if (!current) return null;
      const idx = TOUR_STEP_IDS.indexOf(current);
      if (idx <= 1) {
        goToStepRoute('welcome');
        return 'welcome';
      }
      let prevId = TOUR_STEP_IDS[idx - 1];
      if (
        (prevId === 'practice_delete' || prevId === 'practice_save') &&
        (!practiceTxId || practiceTxState === 'trashed')
      ) {
        prevId = 'practice_open';
      }
      goToStepRoute(prevId);
      return prevId;
    });
  }, [practiceTxId, practiceTxState, goToStepRoute]);

  const notifyTxModalOpened = useCallback(() => {
    setHintMessage('');
    setStepId((current) => (current === 'practice_open' ? 'practice_save' : current));
  }, []);

  // Pengaman #2: jika modal ditutup manual di langkah practice_save, rollback ke practice_open.
  const notifyTxModalClosed = useCallback(() => {
    setStepId((current) => {
      if (current === 'practice_save') {
        setHintMessage('Silakan ketuk + Pemasukan lagi untuk melanjutkan latihan.');
        return 'practice_open';
      }
      return current;
    });
  }, []);

  const notifyPracticeTxCreated = useCallback(
    (createdTx) => {
      if (!createdTx?.id || !userId) return;
      if (stepId !== 'practice_save') return;
      writeLocal(practiceKey(userId), createdTx.id);
      setPracticeTxId(createdTx.id);
      setPracticeTxState('active');
      setHintMessage('');
      setStepId('practice_delete');
      navigate(`/transactions/${createdTx.id}`);
    },
    [stepId, userId, navigate]
  );

  const notifyPracticeTxDeleted = useCallback(
    (txId, mode = 'soft') => {
      if (!txId || txId !== practiceTxId) return;
      setPracticeTxState(mode === 'soft' ? 'trashed' : null);
      if (mode === 'permanent') {
        if (userId) writeLocal(practiceKey(userId), null);
        setPracticeTxId(null);
      }
      if (stepId === 'practice_delete') {
        // Beri jeda singkat agar redirect bawaan halaman ke /transactions mendarat rapi dulu.
        setTimeout(() => {
          setStepId('nav_trash');
        }, 320);
      }
    },
    [practiceTxId, stepId, userId]
  );

  const notifyPracticeTxRestored = useCallback(
    (txId) => {
      if (txId && txId === practiceTxId) {
        setPracticeTxState('active');
      }
    },
    [practiceTxId]
  );

  const triggerAutoFillSample = useCallback(() => {
    setAutoFillSignal((n) => n + 1);
  }, []);

  // Hanya aktif pada mode replay (mode wajib tidak memiliki Skip/X/Escape).
  const requestSkipTour = useCallback(async () => {
    if (tourMode === 'mandatory') return;
    if (practiceTxId) {
      setSkipPromptOpen(true);
      return;
    }
    setStepId(null);
    setHintMessage('');
    await persistCompleted();
  }, [tourMode, practiceTxId, persistCompleted]);

  const confirmSkipTour = useCallback(
    async (shouldDeletePractice) => {
      setCleaningUp(true);
      try {
        if (shouldDeletePractice && practiceTxId) {
          await cleanupPracticeTx();
        } else if (userId) {
          writeLocal(practiceKey(userId), null);
          setPracticeTxId(null);
          setPracticeTxState(null);
        }
        setSkipPromptOpen(false);
        setStepId(null);
        setHintMessage('');
        await persistCompleted();
      } finally {
        setCleaningUp(false);
      }
    },
    [practiceTxId, cleanupPracticeTx, persistCompleted, userId]
  );

  // Selesai pada langkah terakhir → bersihkan transaksi latihan, simpan v2, lalu kembali ke /dashboard.
  const completeTour = useCallback(
    async (shouldCleanup = true) => {
      setCleaningUp(true);
      try {
        if (shouldCleanup && practiceTxId) {
          await cleanupPracticeTx();
        } else if (userId) {
          writeLocal(practiceKey(userId), null);
          setPracticeTxId(null);
          setPracticeTxState(null);
        }
        setStepId(null);
        setHintMessage('');
        await persistCompleted();
        navigate('/dashboard');
      } finally {
        setCleaningUp(false);
      }
    },
    [practiceTxId, cleanupPracticeTx, persistCompleted, userId, navigate]
  );

  // Pengaman: Escape dinonaktifkan total pada mode mandatory.
  useEffect(() => {
    if (!stepId || tourMode === 'mandatory' || stepId === 'practice_save' || skipPromptOpen) {
      return undefined;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        requestSkipTour();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [stepId, tourMode, skipPromptOpen, requestSkipTour]);

  const value = useMemo(
    () => ({
      stepId,
      tourMode,
      isMandatory: tourMode === 'mandatory',
      isActive: Boolean(stepId),
      isModalPracticeActive: stepId === 'practice_save' || stepId === 'practice_delete',
      practiceTxId,
      practiceTxState,
      hintMessage,
      autoFillSignal,
      skipPromptOpen,
      topicPickerOpen,
      cleaningUp,
      setSkipPromptOpen,
      setTopicPickerOpen,
      openReplayTopicPicker,
      jumpToStep,
      tryAutoStartOnDashboard,
      startFromWelcome,
      restartTour,
      nextStep,
      prevStep,
      notifyTxModalOpened,
      notifyTxModalClosed,
      notifyPracticeTxCreated,
      notifyPracticeTxDeleted,
      notifyPracticeTxRestored,
      triggerAutoFillSample,
      requestSkipTour,
      confirmSkipTour,
      completeTour,
    }),
    [
      stepId,
      tourMode,
      practiceTxId,
      practiceTxState,
      hintMessage,
      autoFillSignal,
      skipPromptOpen,
      topicPickerOpen,
      cleaningUp,
      openReplayTopicPicker,
      jumpToStep,
      tryAutoStartOnDashboard,
      startFromWelcome,
      restartTour,
      nextStep,
      prevStep,
      notifyTxModalOpened,
      notifyTxModalClosed,
      notifyPracticeTxCreated,
      notifyPracticeTxDeleted,
      notifyPracticeTxRestored,
      triggerAutoFillSample,
      requestSkipTour,
      confirmSkipTour,
      completeTour,
    ]
  );

  return <TourContext.Provider value={value}>{children}</TourContext.Provider>;
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour harus dipakai di dalam TourProvider.');
  return ctx;
}

export function useTourOptional() {
  return useContext(TourContext);
}
