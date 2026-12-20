import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button, Switch } from '@heroui/react';
import { AlertCircle, ArrowRight } from 'lucide-react';
import {
  POCKET_COLOR_OPTIONS,
  POCKET_ICON_OPTIONS,
  formatThousandInput,
  translatePocketError,
} from '../../constants/pocketOptions';
import { useAuth } from '../../context/AuthContext';
import OnboardingLayout from '../../layouts/OnboardingLayout';
import { supabase } from '../../lib/supabaseClient';
import { parseCurrencyInput } from '../../utils/formatters';

const INPUT_CLASS =
  'w-full rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

const INPUT_ERROR_CLASS =
  'border-expense focus:border-expense focus:ring-expense/20';

/**
 * Pengaturan Awal Langkah 1 (/onboarding/pocket): Buat Kantong Pertama.
 * Mendukung query ?pocketId=... saat pengguna kembali dari Langkah 2 agar tidak membuat duplikat.
 */
export default function InitialPocketPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user, refreshOnboardingStatus } = useAuth();

  const editPocketId = searchParams.get('pocketId');
  const nameInputRef = useRef(null);
  const balanceInputRef = useRef(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [icon, setIcon] = useState('wallet');
  const [color, setColor] = useState('#142B4A');
  const [balanceInput, setBalanceInput] = useState('');
  const [useAllocation, setUseAllocation] = useState(true);
  const [fieldErrors, setFieldErrors] = useState({ name: '', balance: '' });
  const [loadingDraft, setLoadingDraft] = useState(Boolean(editPocketId));
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!editPocketId || !user?.id) {
      setLoadingDraft(false);
      return;
    }

    let cancelled = false;
    setLoadingDraft(true);

    supabase
      .from('pockets')
      .select('*')
      .eq('id', editPocketId)
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        if (error || !data) {
          navigate('/onboarding/pocket', { replace: true });
          return;
        }

        setName(data.name || '');
        setDescription(data.description || '');
        setIcon(data.icon || 'wallet');
        setColor(data.color || '#142B4A');
        setBalanceInput(
          data.current_balance !== null && data.current_balance !== undefined
            ? formatThousandInput(Math.round(Number(data.current_balance)))
            : ''
        );
        setUseAllocation(true);
      })
      .finally(() => {
        if (!cancelled) setLoadingDraft(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editPocketId, user?.id, navigate]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    const trimmedName = name.trim();
    const trimmedBalance = balanceInput.trim();
    const openingAmount = parseCurrencyInput(balanceInput);
    const nextErrors = { name: '', balance: '' };

    if (!trimmedName) {
      nextErrors.name = 'Nama kantong wajib diisi.';
    }

    if (trimmedBalance === '') {
      nextErrors.balance = 'Saldo awal wajib diisi (ketik 0 jika belum ada saldo).';
    } else if (openingAmount < 0) {
      nextErrors.balance = 'Saldo awal tidak boleh bernilai negatif.';
    }

    if (nextErrors.name || nextErrors.balance) {
      setFieldErrors(nextErrors);
      setErrorMessage('Mohon lengkapi kolom yang ditandai merah.');
      if (nextErrors.name) {
        nameInputRef.current?.focus();
      } else {
        balanceInputRef.current?.focus();
      }
      return;
    }

    setFieldErrors({ name: '', balance: '' });

    if (!user?.id) {
      setErrorMessage('Sesi login tidak ditemukan. Silakan masuk kembali.');
      return;
    }

    setSubmitting(true);
    try {
      let savedPocketId = editPocketId;

      if (editPocketId) {
        if (!useAllocation) {
          const { error: deleteAllocError } = await supabase
            .from('allocations')
            .delete()
            .eq('pocket_id', editPocketId)
            .eq('user_id', user.id);

          if (deleteAllocError) {
            setErrorMessage(translatePocketError(deleteAllocError));
            return;
          }
        }

        const payload = {
          name: trimmedName,
          description: description.trim() || null,
          icon,
          color,
          opening_balance: openingAmount,
          current_balance: openingAmount,
          ...(!useAllocation ? { has_allocation: false } : {}),
        };

        const { data, error } = await supabase
          .from('pockets')
          .update(payload)
          .eq('id', editPocketId)
          .eq('user_id', user.id)
          .select('id')
          .single();

        if (error) {
          setErrorMessage(translatePocketError(error));
          return;
        }
        savedPocketId = data.id;
      } else {
        // has_allocation selalu dimulai dari false; akan dikunci true secara atomik oleh
        // save_pocket_allocations di Langkah 2 agar tidak pernah ada kantong ber-alokasi kosong.
        const { data, error } = await supabase
          .from('pockets')
          .insert({
            user_id: user.id,
            name: trimmedName,
            description: description.trim() || null,
            icon,
            color,
            opening_balance: openingAmount,
            current_balance: openingAmount,
            has_allocation: false,
            is_active: true,
          })
          .select('id')
          .single();

        if (error) {
          setErrorMessage(translatePocketError(error));
          return;
        }
        savedPocketId = data.id;
      }

      if (useAllocation) {
        navigate(`/onboarding/allocation/${savedPocketId}`, { replace: true });
      } else {
        await refreshOnboardingStatus();
        navigate('/dashboard', { replace: true });
      }
    } catch (err) {
      setErrorMessage(translatePocketError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel = submitting
    ? 'Menyimpan...'
    : useAllocation
      ? editPocketId
        ? 'Simpan & Bagi Alokasi'
        : 'Buat Kantong & Bagi Alokasi'
      : editPocketId
        ? 'Simpan & Masuk ke Beranda'
        : 'Buat Kantong';

  return (
    <OnboardingLayout currentStep={1}>
      <section className="ft-ledger-sheet p-6 sm:p-8">
        <div className="border-b border-border pb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Buat Kantong Pertamamu
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-muted">
            Mulai dengan satu kantong keuangan utama, misalnya rekening bank, tabungan, atau dompet
            tunai.
          </p>
        </div>

        {loadingDraft ? (
          <div className="flex items-center justify-center gap-3 py-12 text-sm text-muted">
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            <span>Memuat data kantong...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-6 space-y-6" noValidate>
            {errorMessage && (
              <div
                className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                role="alert"
              >
                <AlertCircle size={18} className="mt-0.5 shrink-0" />
                <p className="leading-snug">{errorMessage}</p>
              </div>
            )}

            {/* Nama & Deskripsi */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="pocket-name" className="block text-sm font-medium text-foreground">
                  Nama Kantong
                </label>
                <input
                  ref={nameInputRef}
                  id="pocket-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: '' }));
                      if (!fieldErrors.balance) setErrorMessage('');
                    }
                  }}
                  placeholder="Contoh: Rekening Utama, Kebutuhan Harian, Tunai"
                  aria-invalid={Boolean(fieldErrors.name)}
                  disabled={submitting}
                  className={`${INPUT_CLASS} ${fieldErrors.name ? INPUT_ERROR_CLASS : ''}`}
                />
                {fieldErrors.name && (
                  <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.name}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="pocket-description"
                  className="block text-sm font-medium text-foreground"
                >
                  Deskripsi Singkat <span className="font-normal text-muted">(Opsional)</span>
                </label>
                <input
                  id="pocket-description"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Rekening utama untuk pemasukan dan kebutuhan bulanan"
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {/* Pemilih Ikon & Warna Kantong */}
            <div className="space-y-4 border-t border-border pt-6">
              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Ikon Kantong</p>
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {POCKET_ICON_OPTIONS.map((option) => {
                    const OptionIcon = option.Icon;
                    const isSelected = icon === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setIcon(option.value)}
                        disabled={submitting}
                        aria-label={`Pilih ikon ${option.label}`}
                        title={option.label}
                        className={`flex h-11 items-center justify-center rounded-xl border transition-all ${
                          isSelected
                            ? 'border-transparent text-white shadow-xs'
                            : 'border-border bg-surface-secondary text-muted hover:border-accent/50 hover:text-foreground'
                        }`}
                        style={isSelected ? { backgroundColor: color } : undefined}
                      >
                        <OptionIcon size={18} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium text-foreground">Warna Identitas</p>
                <div className="flex flex-wrap items-center gap-2.5">
                  {POCKET_COLOR_OPTIONS.map((option) => {
                    const isSelected = color === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setColor(option.value)}
                        disabled={submitting}
                        aria-label={`Pilih warna ${option.label}`}
                        title={option.label}
                        className={`h-8 w-8 rounded-full transition-transform ${
                          isSelected
                            ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: option.value }}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Saldo Awal */}
            <div className="space-y-1.5 border-t border-border pt-6">
              <label
                htmlFor="pocket-opening-balance"
                className="block text-sm font-medium text-foreground"
              >
                Saldo Awal
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                  Rp
                </span>
                <input
                  ref={balanceInputRef}
                  id="pocket-opening-balance"
                  type="text"
                  inputMode="numeric"
                  value={balanceInput}
                  onChange={(e) => {
                    setBalanceInput(formatThousandInput(e.target.value));
                    if (fieldErrors.balance) {
                      setFieldErrors((prev) => ({ ...prev, balance: '' }));
                      if (!fieldErrors.name) setErrorMessage('');
                    }
                  }}
                  placeholder="0"
                  aria-invalid={Boolean(fieldErrors.balance)}
                  disabled={submitting}
                  className={`${INPUT_CLASS} tabular-nums pl-11 font-semibold ${
                    fieldErrors.balance ? INPUT_ERROR_CLASS : ''
                  }`}
                />
              </div>
              {fieldErrors.balance ? (
                <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.balance}</p>
              ) : (
                <p className="text-xs text-muted">
                  Masukkan jumlah saldo yang saat ini ada di kantong tersebut (ketik 0 jika belum
                  ada saldo).
                </p>
              )}
            </div>

            {/* Saklar Alokasi Opsional */}
            <div className="flex items-start justify-between gap-4 border-t border-border pt-6">
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Gunakan Alokasi <span className="font-normal text-muted">(Opsional)</span>
                </p>
                <p className="text-xs leading-relaxed text-muted">
                  Pisahkan saldo di dalam kantong ini menjadi beberapa pos pengeluaran atau
                  tabungan. Jika diaktifkan, seluruh saldo wajib terbagi habis (Sisa Dana Rp 0).
                </p>
              </div>

              <Switch
                id="use-allocation-switch"
                isSelected={useAllocation}
                onChange={setUseAllocation}
                isDisabled={submitting}
                aria-label="Gunakan Alokasi untuk kantong ini"
                className="mt-0.5 shrink-0"
              >
                <Switch.Content>
                  <Switch.Control>
                    <Switch.Thumb />
                  </Switch.Control>
                </Switch.Content>
              </Switch>
            </div>

            {/* Tombol Aksi */}
            <div className="flex justify-end border-t border-border pt-6">
              <Button
                type="submit"
                variant="primary"
                className="h-11 rounded-full px-6 font-semibold"
                isDisabled={submitting}
              >
                <span>{submitLabel}</span>
                {!submitting && <ArrowRight size={16} />}
              </Button>
            </div>
          </form>
        )}
      </section>
    </OnboardingLayout>
  );
}
