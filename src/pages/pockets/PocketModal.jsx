// Mengimpor hook React untuk state, efek samping, dan referensi fokus input.
import { useEffect, useRef, useState } from 'react';
// Mengimpor komponen tombol, modal, dan saklar dari HeroUI v3.
import { Button, Modal, Switch } from '@heroui/react';
// Mengimpor ikon peringatan untuk kotak pesan error.
import { AlertCircle } from 'lucide-react';
// Mengimpor opsi ikon, opsi warna, pemformat ribuan, dan penerjemah error kantong.
import {
  // Daftar 8 pilihan warna identitas kantong.
  POCKET_COLOR_OPTIONS,
  // Daftar 8 pilihan ikon identitas kantong.
  POCKET_ICON_OPTIONS,
  // Helper memformat angka dengan titik pemisah ribuan saat mengetik.
  formatThousandInput,
  // Helper menerjemahkan kode error database Supabase ke Bahasa Indonesia.
  translatePocketError,
} from '../../constants/pocketOptions';
// Mengimpor fungsi simpan/ubah kantong ke Supabase.
import { createPocket, updatePocket } from '../../services/pocketService';
// Mengimpor hook notifikasi toast global.
import { useFeedback } from '../../context/FeedbackContext';
// Mengimpor fungsi pengubah teks rupiah ke angka bersih.
import { parseCurrencyInput } from '../../utils/formatters';

// Kelas CSS standar untuk kolom input agar tampilan konsisten di seluruh dialog.
const INPUT_CLASS =
  'w-full rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

// Kelas tambahan berwarna merah saat sebuah kolom belum valid.
const INPUT_ERROR_CLASS = 'border-expense focus:border-expense focus:ring-expense/20';

// Komponen modal bersama untuk menambah kantong baru maupun mengubah identitas kantong lama.
export default function PocketModal({
  // Menentukan apakah modal sedang dibuka.
  isOpen,
  // Fungsi untuk menutup modal.
  onClose,
  // ID pengguna pemilik kantong.
  userId,
  // Data kantong jika dalam mode ubah (null jika membuat kantong baru).
  editingPocket = null,
  // Callback yang dipanggil setelah kantong berhasil disimpan (menerima pocket & useAllocation).
  onSaved,
}) {
  // Menandai apakah modal sedang mengubah kantong yang sudah ada.
  const isEditMode = Boolean(editingPocket);
  // Mengambil fungsi toast global untuk umpan balik sukses.
  const { showFeedback } = useFeedback();
  // Referensi elemen input nama agar kursor bisa diarahkan otomatis saat kosong.
  const nameRef = useRef(null);
  // Referensi elemen input saldo awal agar kursor bisa diarahkan otomatis saat kosong.
  const balanceRef = useRef(null);

  // State nilai nama kantong.
  const [name, setName] = useState('');
  // State nilai deskripsi singkat opsional.
  const [description, setDescription] = useState('');
  // State kunci ikon kantong terpilih.
  const [icon, setIcon] = useState('wallet');
  // State kode warna kantong terpilih.
  const [color, setColor] = useState('#142B4A');
  // State input teks saldo awal (hanya digunakan saat membuat kantong baru).
  const [balanceInput, setBalanceInput] = useState('');
  // State saklar opsional apakah kantong baru ingin langsung dibagi ke pos alokasi.
  const [useAllocation, setUseAllocation] = useState(false);
  // State pesan error per kolom input.
  const [fieldErrors, setFieldErrors] = useState({ name: '', balance: '' });
  // State pesan error umum di bagian atas form.
  const [errorMessage, setErrorMessage] = useState('');
  // State status loading saat data sedang dikirim ke Supabase.
  const [submitting, setSubmitting] = useState(false);

  // Mengisi ulang seluruh isian form setiap kali modal dibuka atau target edit berubah.
  useEffect(() => {
    // Jangan reset form ketika modal sedang tertutup.
    if (!isOpen) return;
    // Bersihkan error per kolom sebelumnya setiap modal dibuka kembali.
    setFieldErrors({ name: '', balance: '' });
    // Bersihkan error umum sebelumnya.
    setErrorMessage('');
    // Jika mode ubah, isi form dengan data kantong yang sedang diedit.
    if (editingPocket) {
      // Mengisi nama kantong lama.
      setName(editingPocket.name || '');
      // Mengisi deskripsi kantong lama jika ada.
      setDescription(editingPocket.description || '');
      // Mengisi ikon kantong lama (fallback 'wallet').
      setIcon(editingPocket.icon || 'wallet');
      // Mengisi warna kantong lama (fallback navy).
      setColor(editingPocket.color || '#142B4A');
      // Mengosongkan input saldo awal karena saldo tidak diubah dari modal identitas.
      setBalanceInput('');
      // Menyesuaikan saklar alokasi dengan status kantong saat ini.
      setUseAllocation(Boolean(editingPocket.has_allocation));
    } else {
      // Jika mode tambah baru, kosongkan seluruh kolom ke nilai awal.
      setName('');
      // Mengosongkan deskripsi opsional.
      setDescription('');
      // Ikon default dompet.
      setIcon('wallet');
      // Warna default navy FinTrack.
      setColor('#142B4A');
      // Mengosongkan teks saldo awal.
      setBalanceInput('');
      // Secara default kantong baru memakai mode simpel tanpa alokasi.
      setUseAllocation(false);
    }
  }, [isOpen, editingPocket]);

  // Menangani penyimpanan form saat tombol submit ditekan.
  const handleSubmit = async (event) => {
    // Mencegah halaman browser memuat ulang secara penuh.
    event.preventDefault();
    // Menghapus pesan error umum sebelumnya.
    setErrorMessage('');

    // Merapikan spasi berlebih pada nama kantong.
    const trimmedName = name.trim();
    // Merapikan teks saldo awal.
    const trimmedBalance = balanceInput.trim();
    // Mengonversi teks saldo awal (mis. "500.000") menjadi angka bersih (500000).
    const openingBalance = parseCurrencyInput(balanceInput);
    // Menampung daftar error per kolom.
    const nextErrors = { name: '', balance: '' };

    // Validasi wajib nama kantong tidak boleh kosong.
    if (!trimmedName) {
      // Menyimpan pesan error untuk kolom nama.
      nextErrors.name = 'Nama kantong wajib diisi.';
    }

    // Validasi saldo awal hanya berlaku saat membuat kantong baru.
    if (!isEditMode) {
      // Wajib diisi meskipun bernilai 0 agar pengguna sadar saldo awalnya.
      if (trimmedBalance === '') {
        nextErrors.balance = 'Saldo awal wajib diisi (ketik 0 jika belum ada saldo).';
      } else if (openingBalance < 0) {
        // Saldo awal kantong tidak boleh negatif.
        nextErrors.balance = 'Saldo awal tidak boleh bernilai negatif.';
      }
    }

    // Jika ada error validasi, tampilkan tanda merah dan fokus ke kolom pertama yang salah.
    if (nextErrors.name || nextErrors.balance) {
      // Menampilkan pesan error pada masing-masing kolom.
      setFieldErrors(nextErrors);
      // Menampilkan ringkasan peringatan di bagian atas form.
      setErrorMessage('Mohon lengkapi kolom yang ditandai merah.');
      // Mengarahkan kursor ke kolom nama jika nama kosong, selain itu ke saldo awal.
      if (nextErrors.name) {
        nameRef.current?.focus();
      } else {
        balanceRef.current?.focus();
      }
      // Menghentikan proses submit agar tidak mengirim data tidak valid ke server.
      return;
    }

    // Menyalakan status loading untuk menonaktifkan tombol dan input sementara.
    setSubmitting(true);
    try {
      // Jika mode ubah, perbarui identitas kantong yang sudah ada.
      if (isEditMode) {
        // Memanggil layanan updatePocket ke database Supabase.
        const updated = await updatePocket(userId, editingPocket.id, {
          // Nama baru yang sudah dirapikan.
          name: trimmedName,
          // Deskripsi baru (opsional).
          description,
          // Kunci ikon terpilih.
          icon,
          // Kode warna terpilih.
          color,
        });
        // Menampilkan toast sukses hanya setelah pembaruan berhasil di Supabase.
        showFeedback({
          title: `Berhasil memperbarui kantong "${trimmedName}"`,
          description: 'Perubahan identitas kantong telah disimpan.',
          variant: 'info',
        });
        // Memberi tahu halaman induk untuk menyegarkan daftar kantong.
        await onSaved?.(updated, false);
        // Menutup modal setelah sukses.
        onClose();
        // Selesai untuk cabang mode ubah.
        return;
      }

      // Jika mode tambah baru, simpan kantong baru ke database.
      const created = await createPocket(userId, {
        // Nama kantong baru.
        name: trimmedName,
        // Deskripsi singkat opsional.
        description,
        // Kunci ikon pilihan pengguna.
        icon,
        // Kode warna pilihan pengguna.
        color,
        // Nominal saldo awal sebagai angka.
        openingBalance,
      });
      // Menampilkan toast sukses hanya setelah kantong baru benar-benar tersimpan.
      showFeedback({
        title: `Berhasil membuat kantong "${trimmedName}"`,
        description: useAllocation
          ? 'Silakan lanjutkan membagi saldo ke pos alokasi.'
          : 'Kantong baru siap digunakan.',
        variant: 'success',
      });
      // Memberi tahu halaman induk agar menyegarkan data atau mengarahkan ke halaman alokasi.
      await onSaved?.(created, useAllocation);
      // Menutup modal setelah sukses.
      onClose();
    } catch (err) {
      // Menampilkan pesan error Bahasa Indonesia jika Supabase menolak permintaan.
      setErrorMessage(translatePocketError(err));
    } finally {
      // Mematikan status loading apa pun hasilnya.
      setSubmitting(false);
    }
  };

  // Mengembalikan dialog modal tambah/ubah kantong.
  return (
    <Modal.Backdrop
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        // Cegah menutup modal saat masih menyimpan ke server.
        if (!open && !submitting) onClose();
      }}
    >
      {/* Menjaga konten modal tetap bisa digulir rapi pada layar pendek. */}
      <Modal.Container scroll="inside">
        {/* Kotak dialog utama selebar sedang. */}
        <Modal.Dialog className="sm:max-w-lg">
          {/* Tombol silang penutup di sudut kanan atas (disembunyikan saat menyimpan). */}
          {!submitting && <Modal.CloseTrigger />}

          {/* Kepala modal berisi judul dan keterangan singkat. */}
          <Modal.Header>
            {/* Mengelompokkan judul dan subjudul secara vertikal. */}
            <div className="space-y-1">
              {/* Judul menyesuaikan mode ubah atau tambah baru. */}
              <Modal.Heading>
                {/* Teks judul modal. */}
                {isEditMode ? 'Ubah Identitas Kantong' : 'Tambah Kantong Baru'}
              </Modal.Heading>
              {/* Keterangan bantu sesuai mode dialog. */}
              <p className="text-xs text-muted">
                {isEditMode
                  ? 'Perbarui nama, deskripsi, ikon, atau warna kantong Anda.'
                  : 'Pisahkan dana Anda ke kantong baru dengan saldo dan identitas tersendiri.'}
              </p>
            </div>
          </Modal.Header>

          {/* Isi modal berupa formulir terstruktur. */}
          <Modal.Body>
            {/* Formulir diberi id agar tombol submit di footer dapat memicunya. */}
            <form id="pocket-modal-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Kotak pesan error umum jika ada kendala. */}
              {errorMessage && (
                <div
                  className="flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                  role="alert"
                >
                  {/* Ikon tanda seru peringatan. */}
                  <AlertCircle size={17} className="mt-0.5 shrink-0" />
                  {/* Teks isi pesan error dari validasi atau server. */}
                  <p className="leading-snug">{errorMessage}</p>
                </div>
              )}

              {/* Kolom input nama kantong. */}
              <div className="space-y-1.5">
                {/* Label input nama kantong. */}
                <label htmlFor="modal-pocket-name" className="block text-sm font-medium text-foreground">
                  Nama Kantong
                </label>
                {/* Kolom teks nama dengan penghapusan error otomatis saat pengguna mengetik ulang. */}
                <input
                  ref={nameRef}
                  id="modal-pocket-name"
                  type="text"
                  value={name}
                  onChange={(e) => {
                    // Memperbarui state nama.
                    setName(e.target.value);
                    // Menghapus pesan error nama begitu pengguna mulai mengetik.
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: '' }));
                    }
                  }}
                  placeholder="Contoh: Tabungan Rumah, Rekening Gaji"
                  aria-invalid={Boolean(fieldErrors.name)}
                  disabled={submitting}
                  className={`${INPUT_CLASS} ${fieldErrors.name ? INPUT_ERROR_CLASS : ''}`}
                />
                {/* Peringatan merah jika nama kantong belum diisi. */}
                {fieldErrors.name && (
                  <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.name}</p>
                )}
              </div>

              {/* Kolom input deskripsi opsional. */}
              <div className="space-y-1.5">
                {/* Label kolom deskripsi singkat. */}
                <label htmlFor="modal-pocket-desc" className="block text-sm font-medium text-foreground">
                  Deskripsi Singkat <span className="font-normal text-muted">(Opsional)</span>
                </label>
                {/* Kolom teks bebas untuk catatan tujuan kantong. */}
                <input
                  id="modal-pocket-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Khusus simpanan jangka panjang"
                  disabled={submitting}
                  className={INPUT_CLASS}
                />
              </div>

              {/* Baris pilihan 8 ikon identitas kantong. */}
              <div className="space-y-2">
                {/* Judul kelompok pilihan ikon. */}
                <p className="text-sm font-medium text-foreground">Ikon Kantong</p>
                {/* Grid responsif: 4 kolom di mobile, 8 kolom di layar lebih lebar. */}
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {/* Merender satu tombol untuk setiap pilihan ikon yang tersedia. */}
                  {POCKET_ICON_OPTIONS.map((option) => {
                    // Mengambil komponen ikon Lucide dari opsi saat ini.
                    const OptionIcon = option.Icon;
                    // Mengecek apakah ikon ini sedang dipilih.
                    const isSelected = icon === option.value;
                    // Merender tombol ikon dengan sorotan warna pilihan bila aktif.
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setIcon(option.value)}
                        disabled={submitting}
                        aria-label={`Pilih ikon ${option.label}`}
                        title={option.label}
                        className={`flex h-10 items-center justify-center rounded-xl border transition-all ${
                          isSelected
                            ? 'border-transparent text-white shadow-xs'
                            : 'border-border bg-surface-secondary text-muted hover:border-accent/50 hover:text-foreground'
                        }`}
                        style={isSelected ? { backgroundColor: color } : undefined}
                      >
                        {/* Menampilkan ikon ukuran 17px. */}
                        <OptionIcon size={17} />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Baris pilihan warna identitas kantong. */}
              <div className="space-y-2">
                {/* Judul kelompok pilihan warna. */}
                <p className="text-sm font-medium text-foreground">Warna Identitas</p>
                {/* Deretan tombol lingkaran warna diberi padding agar ring aktif tidak terpotong tepi modal. */}
                <div className="flex flex-wrap items-center gap-3 p-1.5">
                  {/* Merender satu tombol lingkaran untuk setiap warna identitas. */}
                  {POCKET_COLOR_OPTIONS.map((option) => {
                    // Mengecek apakah warna ini sedang dipilih.
                    const isSelected = color === option.value;
                    // Merender lingkaran warna dengan efek ring bila terpilih.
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

              {/* Kolom Saldo Awal dan Saklar Alokasi hanya muncul saat membuat kantong baru. */}
              {!isEditMode && (
                <>
                  {/* Input saldo awal dengan format ribuan otomatis. */}
                  <div className="space-y-1.5">
                    {/* Label kolom saldo awal. */}
                    <label htmlFor="modal-pocket-balance" className="block text-sm font-medium text-foreground">
                      Saldo Awal
                    </label>
                    {/* Pembungkus relatif untuk menempatkan awalan teks Rp di dalam input. */}
                    <div className="relative">
                      {/* Simbol mata uang Rp yang tidak menangkap klik. */}
                      <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                        Rp
                      </span>
                      {/* Kolom angka dengan format titik ribuan otomatis. */}
                      <input
                        ref={balanceRef}
                        id="modal-pocket-balance"
                        type="text"
                        inputMode="numeric"
                        value={balanceInput}
                        onChange={(e) => {
                          // Memformat ketikan pengguna menjadi ribuan bertitik.
                          setBalanceInput(formatThousandInput(e.target.value));
                          // Menghapus pesan error saldo begitu pengguna memperbaiki input.
                          if (fieldErrors.balance) {
                            setFieldErrors((prev) => ({ ...prev, balance: '' }));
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
                    {/* Menampilkan pesan error merah bila tidak valid, atau teks bantuan bila normal. */}
                    {fieldErrors.balance ? (
                      <p className="text-xs font-medium text-expense-soft-text">{fieldErrors.balance}</p>
                    ) : (
                      <p className="text-xs text-muted">
                        Ketik 0 jika kantong ini dimulai tanpa saldo awal.
                      </p>
                    )}
                  </div>

                  {/* Saklar pilihan opsional apakah kantong ini ingin langsung memakai pos alokasi. */}
                  <div className="flex items-start justify-between gap-4 rounded-xl border border-border bg-surface-secondary/60 p-3.5">
                    {/* Penjelasan singkat manfaat mengaktifkan pos alokasi. */}
                    <div className="space-y-0.5">
                      <p className="text-sm font-medium text-foreground">
                        Gunakan Alokasi <span className="font-normal text-muted">(Opsional)</span>
                      </p>
                      <p className="text-xs leading-relaxed text-muted">
                        Jika aktif, setelah menyimpan Anda akan langsung diarahkan membagi saldo
                        kantong ini ke beberapa pos alokasi.
                      </p>
                    </div>
                    {/* Komponen saklar HeroUI v3 untuk mengaktifkan/menonaktifkan mode alokasi. */}
                    <Switch
                      isSelected={useAllocation}
                      onChange={setUseAllocation}
                      isDisabled={submitting}
                      aria-label="Gunakan Alokasi pada kantong baru"
                      className="mt-0.5 shrink-0"
                    >
                      {/* Struktur internal Switch HeroUI v3. */}
                      <Switch.Content>
                        {/* Rel saklar yang berubah warna saat aktif. */}
                        <Switch.Control>
                          {/* Bulatan penggeser saklar. */}
                          <Switch.Thumb />
                        </Switch.Control>
                      </Switch.Content>
                    </Switch>
                  </div>
                </>
              )}
            </form>
          </Modal.Body>

          {/* Kaki modal berisi tombol Batal dan Simpan. */}
          <Modal.Footer>
            {/* Dua tombol lebar sama (flex-1) berdampingan. */}
            <div className="flex w-full gap-2.5">
              {/* Tombol batal untuk menutup dialog tanpa menyimpan. */}
              <Button
                variant="secondary"
                className="flex-1 rounded-xl font-medium"
                isDisabled={submitting}
                onPress={onClose}
              >
                Batal
              </Button>
              {/* Tombol utama submit yang terhubung ke form via atribut form="pocket-modal-form". */}
              <Button
                type="submit"
                form="pocket-modal-form"
                variant="primary"
                className="flex-1 rounded-xl font-semibold"
                isDisabled={submitting}
              >
                {/* Label tombol berubah sesuai status loading, mode edit, atau opsi alokasi. */}
                {submitting
                  ? 'Menyimpan...'
                  : isEditMode
                    ? 'Simpan Perubahan'
                    : useAllocation
                      ? 'Buat & Bagi Alokasi'
                      : 'Buat Kantong'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
