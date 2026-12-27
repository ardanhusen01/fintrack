// Mengimpor hook React untuk state, efek samping, ref input file, dan memo.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
// Mengimpor komponen tombol dan modal dari HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon-ikon antarmuka dari lucide-react.
import {
  AlertCircle,
  Camera,
  Eye,
  EyeOff,
  FileText,
  Lock,
  LogOut,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
// Mengimpor kartu instalasi PWA (hanya muncul di browser yang mendukung & belum standalone).
import PwaInstallCard from '../../components/pwa/PwaInstallCard';
// Mengimpor modal hapus akun permanen 3 lapis, logo resmi, & komponen modal konfirmasi bersama.
import BrandLogo from '../../components/common/BrandLogo';
import DeleteAccountModal from '../../components/settings/DeleteAccountModal';
import ConfirmModal from '../../components/ui/ConfirmModal';
import DeleteConfirmModal from '../../components/ui/DeleteConfirmModal';
import FinSelect from '../../components/ui/FinSelect';
import LegalModal from '../../components/ui/LegalModal';
// Mengimpor kelas CSS standar input agar seragam dengan halaman lain.
import { TX_INPUT_CLASS, TX_INPUT_ERROR_CLASS } from '../../components/transactions/TransactionFormModal';
// Mengimpor pemetaan ikon kategori, palet warna, dan penerjemah error.
import {
  CATEGORY_ICON_MAP,
  POCKET_COLOR_OPTIONS,
  getCategoryIcon,
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengimpor context autentikasi, toast global, dan tema terang/gelap.
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import { useTheme } from '../../context/ThemeContext';
import { useTourOptional } from '../../context/TourContext';
// Mengimpor layanan soft delete, restore (Undo), dan hapus permanen kategori.
import {
  hardDeleteCategory,
  restoreCategory,
  softDeleteCategory,
} from '../../services/trashService';
// Mengimpor seluruh layanan Pengaturan dari settingsService.
import {
  createCategory,
  deleteMyAccount,
  fetchCategories,
  updateCategory,
  updateUserPassword,
  updateUserPreferences,
  updateUserProfile,
  uploadUserAvatar,
} from '../../services/settingsService';
// Mengimpor helper validasi format username dan indikator kekuatan kata sandi.
import {
  evaluatePasswordStrength,
  isValidUsernameFormat,
  translateAuthError,
} from '../../utils/authErrors';

// Pilihan format tanggal Indonesia yang tersedia di Pengaturan.
const DATE_FORMAT_OPTIONS = [
  { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY', description: 'Contoh: 23/12/2026' },
  { value: 'medium', label: 'DD MMM YYYY', description: 'Contoh: 23 Des 2026' },
  { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD', description: 'Contoh: 2026-12-23' },
  { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY', description: 'Contoh: 12/23/2026' },
];

// Pilihan ikon kategori beserta label singkat Bahasa Indonesia.
const CATEGORY_ICON_CHOICES = [
  { value: 'restaurant', label: 'Makan' },
  { value: 'directions_car', label: 'Transport' },
  { value: 'shopping_bag', label: 'Belanja' },
  { value: 'receipt_long', label: 'Tagihan' },
  { value: 'movie', label: 'Hiburan' },
  { value: 'medical_services', label: 'Kesehatan' },
  { value: 'payments', label: 'Gaji' },
  { value: 'work', label: 'Kerja' },
  { value: 'redeem', label: 'Hadiah' },
  { value: 'add_card', label: 'Kartu' },
  { value: 'more_horiz', label: 'Lainnya' },
];

// Halaman utama Pengaturan (/settings) bergaya Opsi 1 (Navy Hero + Unified Ledger Sheet).
export default function SettingsPage() {
  // Mengambil data akun, profil, fungsi refresh profil, dan logout dari AuthContext.
  const { user, profile, refreshProfile, signOut } = useAuth();
  // Mengambil state & fungsi pengubah tema terang/gelap.
  const { theme, setTheme } = useTheme();
  // Mengambil helper toast notifikasi global & tour context opsional.
  const { showFeedback } = useFeedback();
  const tour = useTourOptional();
  // Ref tersembunyi untuk input pemilihan file foto profil.
  const fileInputRef = useRef(null);

  // State formulir profil pengguna.
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [deleteAccountOpen, setDeleteAccountOpen] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);

  // State preferensi format tanggal.
  const [dateFormat, setDateFormat] = useState('DD/MM/YYYY');
  const [savingPrefs, setSavingPrefs] = useState(false);

  // State kelola kategori (pemasukan/pengeluaran).
  const [categories, setCategories] = useState([]);
  const [catTab, setCatTab] = useState('expense');
  const [loadingCats, setLoadingCats] = useState(true);
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState(null);
  const [catName, setCatName] = useState('');
  const [catIcon, setCatIcon] = useState('more_horiz');
  const [catColor, setCatColor] = useState('#142B4A');
  const [catError, setCatError] = useState('');
  const [savingCat, setSavingCat] = useState(false);
  const [deleteCatTarget, setDeleteCatTarget] = useState(null);
  const [deletingCat, setDeletingCat] = useState(false);

  // State ubah kata sandi.
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [passError, setPassError] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  // State modal dokumen hukum dan konfirmasi keluar akun.
  const [legalDoc, setLegalDoc] = useState(null);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  // Menyinkronkan form profil dan format tanggal saat data profil selesai dimuat.
  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name || '');
    setUsername(profile.username || '');
    setDateFormat(profile.date_format || 'DD/MM/YYYY');
  }, [profile]);

  // Memuat daftar kategori milik pengguna.
  const loadCategories = useCallback(async () => {
    if (!user?.id) return;
    setLoadingCats(true);
    try {
      const list = await fetchCategories(user.id);
      setCategories(list);
    } catch (err) {
      showFeedback({
        title: 'Gagal memuat kategori',
        description: translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setLoadingCats(false);
    }
  }, [user?.id, showFeedback]);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  // Menyaring kategori sesuai tab jenis yang sedang dipilih.
  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === catTab),
    [categories, catTab]
  );

  // Menghitung indikator kekuatan kata sandi baru secara langsung.
  const passStrength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  // Inisial nama untuk avatar jika foto profil belum diunggah.
  const initials = (profile?.full_name || profile?.username || user?.email || 'F')
    .trim()
    .slice(0, 1)
    .toUpperCase();

  // Handler unggah foto profil ke Supabase Storage.
  const handleAvatarChange = async (event) => {
    const file = event.target.files?.[0];
    // Reset nilai input agar pengguna bisa memilih ulang file yang sama.
    event.target.value = '';
    if (!file || !user?.id) return;

    setUploadingAvatar(true);
    try {
      await uploadUserAvatar(user.id, file);
      await refreshProfile();
      showFeedback({
        title: 'Foto profil berhasil diperbarui',
        description: 'Foto dikompres otomatis & foto lama dibersihkan dari penyimpanan.',
        variant: 'success',
      });
    } catch (err) {
      showFeedback({
        title: 'Gagal mengunggah foto profil',
        description: err?.message || 'Periksa format (JPG/PNG/WEBP) dan ukuran maks 2 MB.',
        variant: 'error',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  // Handler simpan perubahan Nama Lengkap & Username.
  const handleSaveProfile = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    const cleanName = fullName.trim();
    const cleanUsername = username.trim().toLowerCase();

    if (!cleanName) nextErrors.fullName = 'Nama lengkap wajib diisi.';
    if (!isValidUsernameFormat(cleanUsername)) {
      nextErrors.username = 'Gunakan 3–24 karakter huruf kecil, angka, titik, atau garis bawah.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      return;
    }

    setProfileErrors({});
    setSavingProfile(true);
    try {
      await updateUserProfile(user.id, { fullName: cleanName, username: cleanUsername });
      await refreshProfile();
      showFeedback({
        title: 'Profil berhasil disimpan',
        description: 'Nama lengkap dan username telah diperbarui.',
        variant: 'success',
      });
    } catch (err) {
      showFeedback({
        title: 'Gagal menyimpan profil',
        description: err?.message || translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  // Handler mengganti tema tampilan sekaligus menyimpannya ke database.
  const handleSelectTheme = async (nextTheme) => {
    if (theme === nextTheme) return;
    setSavingPrefs(true);
    try {
      await setTheme(nextTheme);
      showFeedback({
        title: nextTheme === 'dark' ? 'Mode Gelap diaktifkan' : 'Mode Terang diaktifkan',
        description: 'Preferensi tampilan tersimpan ke akunmu.',
        variant: 'info',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  // Handler mengganti format tanggal dan menyimpannya ke tabel profiles.
  const handleChangeDateFormat = async (nextFormat) => {
    setDateFormat(nextFormat);
    setSavingPrefs(true);
    try {
      await updateUserPreferences(user.id, { date_format: nextFormat });
      await refreshProfile();
      showFeedback({
        title: 'Format tanggal diperbarui',
        description: 'Tampilan tanggal akan menyesuaikan otomatis.',
        variant: 'success',
      });
    } catch (err) {
      showFeedback({
        title: 'Gagal menyimpan format tanggal',
        description: translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setSavingPrefs(false);
    }
  };

  // Membuka modal tambah kategori baru.
  const openCreateCategory = () => {
    setEditingCat(null);
    setCatName('');
    setCatIcon(catTab === 'income' ? 'payments' : 'shopping_bag');
    setCatColor(catTab === 'income' ? '#16A36A' : '#2563EB');
    setCatError('');
    setCatModalOpen(true);
  };

  // Membuka modal ubah kategori lama.
  const openEditCategory = (cat) => {
    setEditingCat(cat);
    setCatName(cat.name || '');
    setCatIcon(cat.icon || 'more_horiz');
    setCatColor(cat.color || '#142B4A');
    setCatError('');
    setCatModalOpen(true);
  };

  // Handler simpan kategori baru atau hasil perubahan.
  const handleSaveCategory = async (event) => {
    event.preventDefault();
    if (!catName.trim()) {
      setCatError('Nama kategori wajib diisi.');
      return;
    }
    setCatError('');
    setSavingCat(true);
    try {
      if (editingCat) {
        await updateCategory(user.id, editingCat.id, {
          name: catName,
          icon: catIcon,
          color: catColor,
        });
        showFeedback({
          title: `Berhasil memperbarui kategori "${catName.trim()}"`,
          variant: 'info',
        });
      } else {
        await createCategory(user.id, {
          name: catName,
          type: catTab,
          icon: catIcon,
          color: catColor,
        });
        showFeedback({
          title: `Berhasil menambah kategori "${catName.trim()}"`,
          variant: 'success',
        });
      }
      setCatModalOpen(false);
      await loadCategories();
    } catch (err) {
      const msg = String(err?.message || '').toLowerCase();
      setCatError(
        msg.includes('categories_user_id_name_type_key')
          ? 'Nama kategori sudah ada pada jenis ini.'
          : translatePocketError(err)
      );
    } finally {
      setSavingCat(false);
    }
  };

  // Handler pindahkan kategori ke Tempat Sampah (retensi 30 hari) + tombol Urungkan.
  const handleSoftDeleteCategory = async () => {
    if (!deleteCatTarget) return;
    const target = deleteCatTarget;
    setDeletingCat(true);
    try {
      await softDeleteCategory(user.id, target.id);
      setDeleteCatTarget(null);
      await loadCategories();
      showFeedback({
        title: `Kategori "${target.name}" dipindahkan ke Sampah`,
        description: 'Disimpan 30 hari sebelum dihapus permanen.',
        variant: 'delete',
        actionLabel: 'Urungkan',
        onAction: async () => {
          try {
            await restoreCategory(user.id, target.id);
            await loadCategories();
            showFeedback({ title: 'Kategori dipulihkan', variant: 'success' });
          } catch (err) {
            showFeedback({ title: 'Gagal memulihkan kategori', description: translatePocketError(err), variant: 'error' });
          }
        },
      });
    } catch (err) {
      setDeleteCatTarget(null);
      showFeedback({
        title: 'Kategori belum dapat dihapus',
        description: err?.message || translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setDeletingCat(false);
    }
  };

  // Handler hapus kategori permanen setelah konfirmasi checkbox.
  const handlePermanentDeleteCategory = async () => {
    if (!deleteCatTarget) return;
    setDeletingCat(true);
    try {
      await hardDeleteCategory(user.id, deleteCatTarget.id);
      showFeedback({
        title: `Kategori "${deleteCatTarget.name}" dihapus permanen`,
        variant: 'delete',
      });
      setDeleteCatTarget(null);
      await loadCategories();
    } catch (err) {
      setDeleteCatTarget(null);
      showFeedback({
        title: 'Kategori belum dapat dihapus permanen',
        description: err?.message || translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setDeletingCat(false);
    }
  };

  // Handler ubah kata sandi pengguna aktif.
  const handleChangePassword = async (event) => {
    event.preventDefault();
    setPassError('');

    if (newPassword.length < 8) {
      setPassError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    setSavingPass(true);
    try {
      await updateUserPassword(newPassword);
      setNewPassword('');
      setConfirmPassword('');
      showFeedback({
        title: 'Kata sandi berhasil diperbarui',
        description: 'Gunakan kata sandi baru pada sesi login berikutnya.',
        variant: 'success',
      });
    } catch (err) {
      setPassError(translateAuthError(err));
    } finally {
      setSavingPass(false);
    }
  };

  // Handler keluar akun setelah dikonfirmasi melalui ConfirmModal.
  const handleConfirmLogout = async () => {
    setLoggingOut(true);
    try {
      await signOut();
      setLogoutOpen(false);
    } catch (err) {
      showFeedback({
        title: 'Gagal keluar akun',
        description: translateAuthError(err),
        variant: 'error',
      });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="mx-auto max-w-[920px] space-y-6">
      {/* Header Navy Vault halaman Pengaturan */}
      <section className="ft-navy-vault rounded-2xl p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Foto profil bulat dengan tombol ubah foto di sudut kanan bawah */}
          <div className="relative h-18 w-18 shrink-0">
            {profile?.avatar_url ? (
              <img
                src={profile.avatar_url}
                alt="Foto profil"
                className="h-18 w-18 rounded-full border-2 border-white/25 object-cover"
              />
            ) : (
              <span className="inline-flex h-18 w-18 items-center justify-center rounded-full border-2 border-white/25 bg-white/15 text-2xl font-bold text-white">
                {initials}
              </span>
            )}
            <button
              type="button"
              disabled={uploadingAvatar}
              onClick={() => fileInputRef.current?.click()}
              aria-label="Ubah foto profil"
              title="Ubah foto profil"
              className="absolute bottom-0 right-0 inline-flex h-7 w-7 items-center justify-center rounded-full border border-white/30 bg-accent text-white shadow-sm transition-transform hover:scale-105 disabled:opacity-60"
            >
              <Camera size={13} />
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleAvatarChange}
              className="hidden"
            />
          </div>

          <div className="space-y-1">
            <p className="text-xs font-medium text-white/70">Pengaturan Akun &amp; Aplikasi</p>
            <h1 className="text-2xl font-bold text-white">
              {profile?.full_name || profile?.username || 'Pengguna FinTrack'}
            </h1>
            <p className="text-xs text-white/75">
              {user?.email} · {uploadingAvatar ? 'Mengunggah foto...' : 'JPG/PNG/WEBP maks. 2 MB'}
            </p>
          </div>
        </div>
      </section>

      {/* Bagian 1: Profil Pengguna */}
      <section className="ft-ledger-sheet p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-info-soft text-accent">
            <User size={18} />
          </span>
          <div>
            <h2 className="text-base font-bold text-foreground">Profil Pengguna</h2>
            <p className="text-xs text-muted">Perbarui nama lengkap dan nama pengguna Anda.</p>
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="grid grid-cols-1 gap-4 sm:grid-cols-2" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="set-fullname" className="block text-sm font-medium text-foreground">
              Nama Lengkap
            </label>
            <input
              id="set-fullname"
              type="text"
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setProfileErrors((prev) => ({ ...prev, fullName: '' }));
              }}
              className={`${TX_INPUT_CLASS} ${profileErrors.fullName ? TX_INPUT_ERROR_CLASS : ''}`}
            />
            {profileErrors.fullName && (
              <p className="text-xs font-medium text-expense-soft-text">{profileErrors.fullName}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="set-username" className="block text-sm font-medium text-foreground">
              Username
            </label>
            <input
              id="set-username"
              type="text"
              value={username}
              onChange={(e) => {
                setUsername(e.target.value.toLowerCase());
                setProfileErrors((prev) => ({ ...prev, username: '' }));
              }}
              className={`${TX_INPUT_CLASS} ${profileErrors.username ? TX_INPUT_ERROR_CLASS : ''}`}
            />
            {profileErrors.username && (
              <p className="text-xs font-medium text-expense-soft-text">{profileErrors.username}</p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label htmlFor="set-email" className="block text-sm font-medium text-foreground">
              Email Akun
            </label>
            <input
              id="set-email"
              type="email"
              value={user?.email || ''}
              disabled
              className={TX_INPUT_CLASS}
            />
          </div>

          <div className="flex justify-end pt-1 sm:col-span-2">
            <Button
              type="submit"
              variant="primary"
              className="rounded-full px-6 font-semibold"
              isDisabled={savingProfile}
            >
              {savingProfile ? 'Menyimpan...' : 'Simpan Profil'}
            </Button>
          </div>
        </form>
      </section>

      {/* Bagian 2: Preferensi Aplikasi */}
      <section className="ft-ledger-sheet p-6 sm:p-8">
        <div className="mb-5 border-b border-border pb-4">
          <h2 className="text-base font-bold text-foreground">Preferensi Aplikasi</h2>
          <p className="text-xs text-muted">Atur tampilan mode warna dan format tanggal FinTrack.</p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* Pemilih Tema Terang / Gelap */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Tema Tampilan</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => handleSelectTheme('light')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                  theme === 'light'
                    ? 'border-accent bg-info-soft text-accent'
                    : 'border-border bg-surface text-muted hover:text-foreground'
                }`}
              >
                <Sun size={16} />
                <span>Terang</span>
              </button>
              <button
                type="button"
                disabled={savingPrefs}
                onClick={() => handleSelectTheme('dark')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                  theme === 'dark'
                    ? 'border-accent bg-info-soft text-accent'
                    : 'border-border bg-surface text-muted hover:text-foreground'
                }`}
              >
                <Moon size={16} />
                <span>Gelap</span>
              </button>
            </div>
          </div>

          {/* Pemilih Format Tanggal */}
          <div className="space-y-2">
            <label htmlFor="set-date-format" className="block text-sm font-medium text-foreground">
              Format Tanggal
            </label>
            <FinSelect
              id="set-date-format"
              value={dateFormat}
              onChange={handleChangeDateFormat}
              disabled={savingPrefs}
              options={DATE_FORMAT_OPTIONS}
            />
          </div>

          <div className="rounded-xl border border-border bg-surface-secondary/50 px-4 py-3 text-xs text-muted">
            Bahasa: <strong className="text-foreground">Bahasa Indonesia</strong>
          </div>
          <div className="rounded-xl border border-border bg-surface-secondary/50 px-4 py-3 text-xs text-muted">
            Mata Uang: <strong className="text-foreground">IDR (Rupiah)</strong>
          </div>
        </div>
      </section>

      {/* Bagian 3: Kelola Kategori */}
      <section className="ft-ledger-sheet overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-6 py-4 sm:px-8">
          <div>
            <h2 className="text-base font-bold text-foreground">Kelola Kategori</h2>
            <p className="text-xs text-muted">Tambah, ubah, atau hapus kategori transaksi Anda.</p>
          </div>
          <Button
            data-tour="settings-category-add"
            variant="primary"
            size="sm"
            className="rounded-full px-4 font-semibold"
            onPress={openCreateCategory}
          >
            <Plus size={14} />
            <span>Tambah Kategori</span>
          </Button>
        </div>

        <div className="border-b border-border px-6 py-3 sm:px-8">
          <div className="inline-grid grid-cols-2 gap-1 rounded-full bg-surface-secondary p-1">
            <button
              type="button"
              onClick={() => setCatTab('expense')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                catTab === 'expense' ? 'bg-navy text-white' : 'text-muted hover:text-foreground'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setCatTab('income')}
              className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                catTab === 'income' ? 'bg-navy text-white' : 'text-muted hover:text-foreground'
              }`}
            >
              Pemasukan
            </button>
          </div>
        </div>

        {loadingCats ? (
          <div className="py-10 text-center text-sm text-muted">Memuat kategori...</div>
        ) : filteredCategories.length === 0 ? (
          <div className="py-10 text-center text-sm text-muted">Belum ada kategori di tab ini.</div>
        ) : (
          <div className="divide-y divide-border">
            {filteredCategories.map((cat) => {
              const CatIcon = getCategoryIcon(cat.icon);
              return (
                <div
                  key={cat.id}
                  className="flex items-center justify-between gap-3 px-6 py-3.5 sm:px-8"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: cat.color || '#142B4A' }}
                    >
                      <CatIcon size={16} />
                    </span>
                    <span className="text-sm font-semibold text-foreground">{cat.name}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditCategory(cat)}
                      aria-label={`Ubah kategori ${cat.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface-secondary hover:text-foreground"
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteCatTarget(cat)}
                      aria-label={`Hapus kategori ${cat.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-expense-soft hover:text-expense-soft-text"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Bagian 4: Keamanan & Keluar Akun */}
      <section className="ft-ledger-sheet p-6 sm:p-8">
        <div className="mb-5 flex items-center gap-2.5 border-b border-border pb-4">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-info-soft text-accent">
            <Lock size={18} />
          </span>
          <div>
            <h2 className="text-base font-bold text-foreground">Keamanan &amp; Akun</h2>
            <p className="text-xs text-muted">Perbarui kata sandi atau keluar dari sesi ini.</p>
          </div>
        </div>

        <form onSubmit={handleChangePassword} className="space-y-4" noValidate>
          {passError && (
            <div className="flex items-start gap-2 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-2.5 text-xs text-expense-soft-text">
              <AlertCircle size={15} className="mt-0.5 shrink-0" />
              <p>{passError}</p>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="set-new-pass" className="block text-sm font-medium text-foreground">
                Kata Sandi Baru
              </label>
              <div className="relative">
                <input
                  id="set-new-pass"
                  type={showPass ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className={`${TX_INPUT_CLASS} pr-10`}
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-muted hover:text-foreground"
                >
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {newPassword && (
                <p className="text-xs text-muted">
                  Kekuatan: <strong className="text-foreground">{passStrength.label}</strong>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label htmlFor="set-confirm-pass" className="block text-sm font-medium text-foreground">
                Konfirmasi Kata Sandi
              </label>
              <input
                id="set-confirm-pass"
                type={showPass ? 'text' : 'password'}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Ulangi kata sandi baru"
                className={TX_INPUT_CLASS}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <Button
              type="button"
              variant="danger-soft"
              className="rounded-full px-5 font-semibold"
              onPress={() => setLogoutOpen(true)}
            >
              <LogOut size={15} />
              <span>Keluar Akun</span>
            </Button>
            <Button
              type="submit"
              variant="primary"
              className="rounded-full px-6 font-semibold"
              isDisabled={savingPass}
            >
              {savingPass ? 'Menyimpan...' : 'Ubah Kata Sandi'}
            </Button>
          </div>
        </form>
      </section>

      {/* Kartu Pasang PWA (otomatis tersembunyi di native app / mode standalone) */}
      <PwaInstallCard />

      {/* Bagian 5: Informasi Aplikasi */}
      <section className="ft-ledger-sheet flex flex-wrap items-center justify-between gap-4 px-6 py-4 sm:px-8">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-muted">
          <button
            type="button"
            onClick={() => setLegalDoc('terms')}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <FileText size={14} />
            <span>Syarat &amp; Ketentuan</span>
          </button>
          <button
            type="button"
            onClick={() => setLegalDoc('privacy')}
            className="inline-flex items-center gap-1.5 hover:text-foreground"
          >
            <ShieldCheck size={14} />
            <span>Kebijakan Privasi</span>
          </button>
          <button
            data-tour="settings-replay-btn"
            type="button"
            onClick={() => tour?.openReplayTopicPicker()}
            className="inline-flex items-center gap-1.5 font-semibold text-accent hover:underline"
          >
            <RotateCcw size={14} />
            <span>Ulangi Panduan</span>
          </button>
        </div>
        <div className="flex items-center gap-2">
          <BrandLogo size="sm" />
          <span className="text-xs font-semibold text-muted">v1.0.0</span>
        </div>
      </section>

      {/* Bagian 6: Zona Berbahaya — Hapus Akun Permanen */}
      <section className="rounded-3xl border border-expense/35 bg-expense-soft/40 p-6 sm:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <h2 className="text-sm font-bold text-expense-soft-text">
              Zona Berbahaya — Hapus Akun Permanen
            </h2>
            <p className="max-w-xl text-xs leading-relaxed text-muted">
              Menghapus akun akan melenyapkan seluruh data keuangan, target, catatan, kategori, dan
              foto profil Anda secara permanen tanpa masuk Tempat Sampah 30 hari.
            </p>
          </div>
          <Button
            type="button"
            variant="danger"
            className="h-11 shrink-0 rounded-full px-5 font-semibold"
            onPress={() => setDeleteAccountOpen(true)}
          >
            <Trash2 size={15} />
            <span>Hapus Akun</span>
          </Button>
        </div>
      </section>

      {/* Modal Tambah / Ubah Kategori */}
      <Modal.Backdrop
        isOpen={catModalOpen}
        onOpenChange={(open) => {
          if (!open && !savingCat) setCatModalOpen(false);
        }}
      >
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-md">
            {!savingCat && <Modal.CloseTrigger />}
            <Modal.Header>
              <Modal.Heading>
                {editingCat ? 'Ubah Kategori' : `Tambah Kategori ${catTab === 'income' ? 'Pemasukan' : 'Pengeluaran'}`}
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body>
              <form id="cat-modal-form" onSubmit={handleSaveCategory} className="space-y-4" noValidate>
                {catError && (
                  <p className="rounded-xl bg-expense-soft px-3 py-2 text-xs text-expense-soft-text">
                    {catError}
                  </p>
                )}
                <div className="space-y-1.5">
                  <label htmlFor="cat-name" className="block text-sm font-medium text-foreground">
                    Nama Kategori
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    value={catName}
                    onChange={(e) => setCatName(e.target.value)}
                    placeholder="Contoh: Kopi, Investasi"
                    className={TX_INPUT_CLASS}
                  />
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-foreground">Ikon</p>
                  <div className="grid grid-cols-6 gap-2">
                    {CATEGORY_ICON_CHOICES.map((opt) => {
                      const OptIcon = CATEGORY_ICON_MAP[opt.value];
                      const active = catIcon === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setCatIcon(opt.value)}
                          title={opt.label}
                          className={`flex h-9 items-center justify-center rounded-xl border transition-colors ${
                            active
                              ? 'border-transparent text-white'
                              : 'border-border bg-surface-secondary text-muted hover:text-foreground'
                          }`}
                          style={active ? { backgroundColor: catColor } : undefined}
                        >
                          <OptIcon size={16} />
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2">
                  <p className="text-sm font-medium text-foreground">Warna</p>
                  <div className="flex flex-wrap gap-3 p-1.5">
                    {POCKET_COLOR_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setCatColor(opt.value)}
                        title={opt.label}
                        className={`h-8 w-8 rounded-full transition-transform ${
                          catColor === opt.value
                            ? 'scale-110 ring-2 ring-accent ring-offset-2 ring-offset-surface'
                            : 'hover:scale-105'
                        }`}
                        style={{ backgroundColor: opt.value }}
                      />
                    ))}
                  </div>
                </div>
              </form>
            </Modal.Body>
            <Modal.Footer>
              <div className="flex w-full gap-2.5">
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl"
                  isDisabled={savingCat}
                  onPress={() => setCatModalOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  form="cat-modal-form"
                  variant="primary"
                  className="flex-1 rounded-xl font-semibold"
                  isDisabled={savingCat}
                >
                  {savingCat ? 'Menyimpan...' : 'Simpan'}
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {/* Modal Konfirmasi Hapus Kategori (Sampah 30 hari vs Hapus Permanen) */}
      <DeleteConfirmModal
        isOpen={Boolean(deleteCatTarget)}
        onClose={() => setDeleteCatTarget(null)}
        onSoftDelete={handleSoftDeleteCategory}
        onPermanentDelete={handlePermanentDeleteCategory}
        isLoading={deletingCat}
        entityLabel="Kategori"
        itemTitle={deleteCatTarget?.name}
        itemMeta={deleteCatTarget?.type === 'income' ? 'Kategori Pemasukan' : 'Kategori Pengeluaran'}
      />

      {/* Modal Konfirmasi Keluar Akun */}
      <ConfirmModal
        isOpen={logoutOpen}
        onClose={() => setLogoutOpen(false)}
        onConfirm={handleConfirmLogout}
        isLoading={loggingOut}
        variant="danger"
        title="Keluar dari FinTrack?"
        description="Anda perlu masuk kembali untuk mengakses data keuangan."
        confirmLabel="Ya, Keluar"
      />

      {/* Modal Syarat & Ketentuan / Kebijakan Privasi */}
      <LegalModal docType={legalDoc} onClose={() => setLegalDoc(null)} />

      {/* Modal Hapus Akun Permanen (3 lapis verifikasi) */}
      <DeleteAccountModal
        isOpen={deleteAccountOpen}
        onClose={() => setDeleteAccountOpen(false)}
        isLoading={deletingAccount}
        user={user}
        onConfirm={async ({ password, confirmEmail }) => {
          setDeletingAccount(true);
          try {
            await deleteMyAccount({ user, password, confirmEmail });
            showFeedback({
              title: 'Akun berhasil dihapus',
              description: 'Seluruh data akun Anda telah dihapus permanen.',
              variant: 'info',
            });
            setDeleteAccountOpen(false);
            window.location.replace('/login');
          } finally {
            setDeletingAccount(false);
          }
        }}
      />
    </div>
  );
}
