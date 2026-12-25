// Mengimpor utilitas React Context, state, ref timer, dan memoized callback.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
// Mengimpor ikon-ikon lucide-react untuk badge status di dalam kartu toast.
import {
  // Ikon tanda seru untuk toast error/peringatan.
  AlertCircle,
  // Ikon panah kiri-kanan untuk transaksi transfer internal.
  ArrowLeftRight,
  // Ikon centang lingkaran untuk aksi berhasil umum atau pembaruan transaksi.
  CheckCircle2,
  // Ikon tempat sampah untuk penghapusan transaksi.
  Trash2,
  // Ikon grafik turun untuk pengeluaran.
  TrendingDown,
  // Ikon grafik naik untuk pemasukan.
  TrendingUp,
  // Ikon silang untuk tombol tutup manual pada toast.
  X,
} from 'lucide-react';
// Mengimpor pemformat mata uang Rupiah untuk ringkasan nominal pada toast.
import { formatCurrency } from '../utils/formatters';

// Kunci localStorage yang sama dengan halaman Beranda untuk menghormati mode sembunyi saldo.
const HIDE_BALANCE_KEY = 'fintrack-hide-balance';
// Batas maksimum kartu toast yang terlihat bersamaan agar layar tetap rapi.
const MAX_VISIBLE_TOASTS = 3;
// Lama toast tampil otomatis sebelum menutup (dalam milidetik).
const AUTO_DISMISS_MS = 3600;
// Durasi animasi keluar sebelum toast dihapus dari DOM (harus selaras dengan CSS .ft-toast-exit).
const EXIT_ANIMATION_MS = 200;

// Context global untuk memanggil notifikasi toast dari halaman mana pun di FinTrack.
const FeedbackContext = createContext(null);

// Membaca preferensi mode privasi sembunyikan nominal saldo secara aman dari localStorage.
function isBalanceHidden() {
  // Gunakan try/catch karena mode privasi browser tertentu memblokir localStorage.
  try {
    // Mengembalikan true hanya bila nilainya tersimpan sebagai string 'true'.
    return window.localStorage.getItem(HIDE_BALANCE_KEY) === 'true';
  } catch {
    // Jika akses gagal, anggap nominal boleh ditampilkan.
    return false;
  }
}

// Menentukan gaya warna badge dan ikon lucide-react sesuai varian toast.
function getToastVisual(variant) {
  // Varian pemasukan: aksen hijau FinTrack.
  if (variant === 'income') {
    return {
      // Latar bulat hijau lembut dan teks ikon hijau.
      badgeClass: 'bg-income-soft text-income',
      // Ikon tren naik.
      Icon: TrendingUp,
    };
  }
  // Varian pengeluaran: aksen merah FinTrack.
  if (variant === 'expense') {
    return {
      // Latar bulat merah lembut dan teks ikon merah.
      badgeClass: 'bg-expense-soft text-expense',
      // Ikon tren turun.
      Icon: TrendingDown,
    };
  }
  // Varian transfer internal: aksen biru/navy FinTrack.
  if (variant === 'transfer') {
    return {
      // Latar bulat biru lembut dan ikon aksen biru.
      badgeClass: 'bg-info-soft text-accent',
      // Ikon panah dua arah.
      Icon: ArrowLeftRight,
    };
  }
  // Varian hapus transaksi: aksen biru/navy lembut dengan ikon tempat sampah.
  if (variant === 'delete') {
    return {
      // Latar biru lembut agar tetap selaras dengan identitas aksi transaksi lainnya.
      badgeClass: 'bg-info-soft text-accent',
      // Ikon tempat sampah.
      Icon: Trash2,
    };
  }
  // Varian kesalahan bila diperlukan secara eksplisit.
  if (variant === 'error') {
    return {
      // Latar merah lembut untuk peringatan error.
      badgeClass: 'bg-expense-soft text-expense',
      // Ikon tanda seru lingkaran.
      Icon: AlertCircle,
    };
  }
  // Varian default (success / update): aksen hijau/biru lembut dengan ikon centang.
  return {
    // Menggunakan biru lembut yang harmonis dengan identitas FinTrack.
    badgeClass: variant === 'success' ? 'bg-income-soft text-income' : 'bg-info-soft text-accent',
    // Ikon centang lingkaran.
    Icon: CheckCircle2,
  };
}

// Provider global yang menampung antrean toast dan merender kartu notifikasi melayang di sudut layar.
export function FeedbackProvider({ children }) {
  // State array toast yang sedang aktif di layar.
  const [toasts, setToasts] = useState([]);
  // Menyimpan seluruh timeout agar bisa dibersihkan rapi ketika toast ditutup manual atau unmount.
  const timersRef = useRef(new Map());

  // Membersihkan satu pasang timer milik ID toast tertentu.
  const clearToastTimers = useCallback((id) => {
    // Ambil objek timer tersimpan berdasarkan id.
    const entry = timersRef.current.get(id);
    // Bila tidak ada, tidak perlu melakukan apa-apa.
    if (!entry) return;
    // Batalkan timer auto-dismiss bila masih berjalan.
    if (entry.dismissTimer) clearTimeout(entry.dismissTimer);
    // Batalkan timer penghapusan DOM bila masih berjalan.
    if (entry.removeTimer) clearTimeout(entry.removeTimer);
    // Hapus entri dari peta ref.
    timersRef.current.delete(id);
  }, []);

  // Menghapus toast dengan animasi keluar halus sebelum dikeluarkan dari state.
  const dismissToast = useCallback(
    (id) => {
      // Tandai toast sebagai exiting agar class CSS animasi keluar aktif.
      setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, exiting: true } : t)));
      // Hentikan timer auto-dismiss yang tersisa bila pengguna menekan tombol X lebih awal.
      const existing = timersRef.current.get(id) || {};
      // Batalkan timeout tutup otomatis agar tidak berjalan ganda.
      if (existing.dismissTimer) clearTimeout(existing.dismissTimer);
      // Jika animasi hapus DOM belum dijadwalkan, jadwalkan sekarang.
      if (!existing.removeTimer) {
        // Jadwalkan penghapusan permanen setelah durasi animasi keluar selesai.
        const removeTimer = setTimeout(() => {
          // Buang toast dari array state.
          setToasts((prev) => prev.filter((t) => t.id !== id));
          // Bersihkan seluruh ref timer milik toast ini.
          clearToastTimers(id);
        }, EXIT_ANIMATION_MS);
        // Simpan referensi removeTimer di dalam ref.
        timersRef.current.set(id, { ...existing, dismissTimer: null, removeTimer });
      }
    },
    // Bergantung hanya pada helper pembersih timer yang stabil.
    [clearToastTimers]
  );

  // Menambahkan satu notifikasi toast baru ke layar dengan batas antrean maksimal 3 kartu.
  const showFeedback = useCallback(
    ({
      title,
      description = '',
      variant = 'success',
      duration = AUTO_DISMISS_MS,
      actionLabel = '',
      onAction = null,
    }) => {
      // Membuat ID unik untuk setiap toast.
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      // Memasukkan toast baru sambil memangkas antrean terlama bila melebihi batas maksimal.
      setToasts((prev) => {
        // Tambahkan toast baru di bagian akhir daftar.
        const appended = [
          ...prev,
          { id, title, description, variant, actionLabel, onAction, exiting: false },
        ];
        // Jika masih dalam batas aman, kembalikan langsung.
        if (appended.length <= MAX_VISIBLE_TOASTS) return appended;
        // Hitung berapa toast paling lama yang harus dikeluarkan dari antrean.
        const overflowCount = appended.length - MAX_VISIBLE_TOASTS;
        // Bersihkan timer untuk toast lama yang langsung digeser keluar.
        for (let i = 0; i < overflowCount; i += 1) {
          // Panggil pembersih timer agar tidak terjadi kebocoran memori.
          clearToastTimers(appended[i].id);
        }
        // Sisakan hanya MAX_VISIBLE_TOASTS kartu terbaru.
        return appended.slice(overflowCount);
      });

      // Menjadwalkan penutupan otomatis setelah durasi yang ditentukan.
      const dismissTimer = setTimeout(() => {
        // Mulai animasi keluar halus.
        dismissToast(id);
      }, duration);

      // Simpan handle timeout agar bisa dibatalkan jika toast ditutup manual.
      timersRef.current.set(id, { dismissTimer, removeTimer: null });
      // Mengembalikan id toast bila pemanggil ingin memanipulasinya.
      return id;
    },
    // Dependensi stabil dari callback di atas.
    [clearToastTimers, dismissToast]
  );

  // Helper khusus untuk memunculkan pesan sukses Bahasa Indonesia setiap aksi transaksi berhasil.
  const notifyTransaction = useCallback(
    ({ action = 'create', type = 'expense', amount = 0, title = '', pocketName = '', toPocketName = '' }) => {
      // Periksa apakah mode sembunyi saldo sedang aktif di browser pengguna.
      const hideNominal = isBalanceHidden();
      // Memformat nominal Rupiah hanya jika mode privasi tidak aktif.
      const nominalText = hideNominal ? '' : formatCurrency(amount);
      // Menentukan judul toast dan ringkasan deskripsi sesuai jenis aksi transaksi.
      let heading = 'Berhasil menyimpan transaksi';
      // Variabel teks ringkasan di bawah judul toast.
      let description = '';
      // Variabel varian ikon dan warna badge.
      let variant = 'info';

      // Cabang aksi tambah transaksi baru (Pemasukan, Pengeluaran, Transfer).
      if (action === 'create') {
        // Transaksi pemasukan baru.
        if (type === 'income') {
          // Judul khusus pemasukan.
          heading = 'Berhasil menambah pemasukan';
          // Badge hijau FinTrack.
          variant = 'income';
          // Deskripsi menyertakan nominal (jika tidak disembunyikan) dan nama kantong tujuan.
          description = hideNominal
            ? pocketName
              ? `Tersimpan ke kantong ${pocketName}.`
              : 'Pemasukan telah tercatat.'
            : pocketName
              ? `+${nominalText} ke ${pocketName}`
              : `+${nominalText} telah tercatat.`;
        } else if (type === 'expense') {
          // Judul khusus pengeluaran.
          heading = 'Berhasil membuat pengeluaran';
          // Badge merah FinTrack.
          variant = 'expense';
          // Deskripsi menyertakan nominal (jika tidak disembunyikan) dan nama kantong sumber.
          description = hideNominal
            ? pocketName
              ? `Tercatat dari kantong ${pocketName}.`
              : 'Pengeluaran telah tercatat.'
            : pocketName
              ? `-${nominalText} dari ${pocketName}`
              : `-${nominalText} telah tercatat.`;
        } else {
          // Judul khusus pindah saldo antar kantong.
          heading = 'Berhasil melakukan transfer';
          // Badge biru/navy FinTrack.
          variant = 'transfer';
          // Menyusun teks rute kantong asal ke kantong tujuan.
          const routeText =
            pocketName && toPocketName ? `${pocketName} → ${toPocketName}` : 'antar kantong';
          // Deskripsi menyertakan nominal (jika tidak disembunyikan) dan rute transfer.
          description = hideNominal
            ? `Dana berhasil dipindahkan (${routeText}).`
            : `${nominalText} · ${routeText}`;
        }
      } else if (action === 'update') {
        // Judul khusus pembaruan transaksi lama.
        heading = 'Berhasil memperbarui transaksi';
        // Badge biru/navy FinTrack.
        variant = 'update';
        // Merapikan nama transaksi untuk ditampilkan di deskripsi.
        const labelText = title ? `"${title}"` : 'Transaksi';
        // Sembunyikan nominal bila mode privasi saldo aktif.
        description = hideNominal
          ? `${labelText} dan saldo terkait telah diperbarui.`
          : `${labelText} (${nominalText}) berhasil diperbarui.`;
      } else if (action === 'delete') {
        // Judul khusus penghapusan transaksi.
        heading = 'Berhasil menghapus transaksi';
        // Badge biru/navy dengan ikon tempat sampah.
        variant = 'delete';
        // Merapikan nama transaksi yang dihapus.
        const labelText = title ? `"${title}"` : 'Transaksi';
        // Deskripsi menegaskan saldo terkait telah dikembalikan otomatis.
        description = hideNominal
          ? `${labelText} dihapus dan saldo telah dikembalikan.`
          : `${labelText} (${nominalText}) dihapus & saldo dikembalikan.`;
      }

      // Menampilkan toast melalui antrean terpusat.
      return showFeedback({ title: heading, description, variant });
    },
    // Bergantung hanya pada fungsi showFeedback.
    [showFeedback]
  );

  // Membersihkan seluruh timer yang masih aktif ketika provider dilepas (unmount).
  useEffect(() => {
    // Salin referensi peta agar aman diakses di fungsi cleanup.
    const timersMap = timersRef.current;
    // Mengembalikan fungsi cleanup yang membatalkan semua timeout.
    return () => {
      // Iterasi setiap pasangan timer tersimpan.
      timersMap.forEach((entry) => {
        // Batalkan timeout tutup otomatis.
        if (entry.dismissTimer) clearTimeout(entry.dismissTimer);
        // Batalkan timeout hapus elemen.
        if (entry.removeTimer) clearTimeout(entry.removeTimer);
      });
      // Kosongkan isi peta ref.
      timersMap.clear();
    };
  }, []);

  // Menyimpan objek nilai context agar tidak berubah referensi di tiap render.
  const contextValue = useMemo(
    // Menyediakan helper umum showFeedback dan helper khusus notifyTransaction.
    () => ({ showFeedback, notifyTransaction, dismissToast }),
    // Perbarui hanya jika salah satu fungsi berubah.
    [showFeedback, notifyTransaction, dismissToast]
  );

  // Merender children aplikasi bersama wadah toast melayang yang responsif di HP dan desktop.
  return (
    <FeedbackContext.Provider value={contextValue}>
      {/* Seluruh pohon halaman aplikasi FinTrack. */}
      {children}

      {/* Wadah notifikasi melayang: penuh dengan padding di HP, sudut kanan atas di desktop. */}
      <div
        // Region aksesibilitas agar pembaca layar mengumumkan toast baru dengan sopan.
        aria-live="polite"
        // Menjadikan area ini tidak menghalangi klik pada tombol di belakangnya.
        className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col gap-2.5 sm:inset-x-auto sm:right-5 sm:top-5 sm:w-[380px]"
      >
        {/* Merender setiap kartu toast aktif di dalam antrean. */}
        {toasts.map((item) => {
          // Mengambil kombinasi warna badge dan ikon sesuai varian toast.
          const { badgeClass, Icon } = getToastVisual(item.variant);
          // Mengembalikan satu kartu toast modern bergaya FinTrack.
          return (
            <div
              // Key unik agar animasi tiap toast terpisah rapi.
              key={item.id}
              // Peran status untuk aksesibilitas.
              role="status"
              // Kartu membulat lembut, aman di mode terang & gelap, plus animasi masuk/keluar CSS.
              className={`pointer-events-auto flex items-start gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3.5 shadow-lg backdrop-blur-md ${
                item.exiting ? 'ft-toast-exit' : 'ft-toast-enter'
              }`}
            >
              {/* Badge ikon berbentuk kapsul/bulat dengan aksen warna jenis transaksi. */}
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${badgeClass}`}
              >
                {/* Ikon jenis aksi transaksi ukuran 17px. */}
                <Icon size={17} />
              </span>

              {/* Kolom judul dan ringkasan deskripsi toast. */}
              <div className="min-w-0 flex-1 pt-0.5">
                {/* Judul pesan sukses singkat berbahasa Indonesia. */}
                <p className="text-sm font-bold leading-snug text-foreground">{item.title}</p>
                {/* Deskripsi tambahan (nominal / kantong) hanya dirender bila tersedia. */}
                {item.description && (
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{item.description}</p>
                )}
                {/* Tombol aksi cepat opsional (mis. Urungkan / Undo setelah pindah ke Sampah). */}
                {item.actionLabel && typeof item.onAction === 'function' && (
                  <button
                    type="button"
                    onClick={() => {
                      dismissToast(item.id);
                      item.onAction();
                    }}
                    className="mt-2 inline-flex items-center rounded-full bg-[#142B4A]/10 px-2.5 py-1 text-[11px] font-bold text-[#142B4A] transition-colors hover:bg-[#142B4A]/20 dark:bg-white/10 dark:text-white dark:hover:bg-white/20"
                  >
                    {item.actionLabel}
                  </button>
                )}
              </div>

              {/* Tombol tutup manual berbentuk bulat kecil di sudut kanan atas toast. */}
              <button
                type="button"
                // Menutup toast lebih awal dengan animasi keluar halus.
                onClick={() => dismissToast(item.id)}
                aria-label="Tutup notifikasi"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-secondary hover:text-foreground"
              >
                {/* Ikon silang kecil. */}
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </FeedbackContext.Provider>
  );
}

// Hook praktis untuk memanggil toast umpan balik dari halaman atau komponen mana pun.
export function useFeedback() {
  // Membaca nilai FeedbackContext terdekat.
  const ctx = useContext(FeedbackContext);
  // Pastikan komponen berada di dalam <FeedbackProvider>.
  if (!ctx) {
    // Lempar pesan pengingat developer jika provider lupa dipasang.
    throw new Error('useFeedback harus digunakan di dalam FeedbackProvider.');
  }
  // Mengembalikan { showFeedback, notifyTransaction, dismissToast }.
  return ctx;
}
