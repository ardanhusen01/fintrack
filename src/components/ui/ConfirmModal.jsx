// Mengimpor komponen tombol dan modal dari library antarmuka HeroUI v3.
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon peringatan, info, centang, dan tanda bahaya dari lucide-react.
import { AlertTriangle, CheckCircle2, Info, Trash2 } from 'lucide-react';

// Pemetaan gaya ikon dan tombol sesuai jenis pesan (danger, primary, success, warning).
const VARIANT_CONFIG = {
  // Pengaturan warna untuk aksi berisiko seperti menghapus data.
  danger: {
    // Ikon tempat sampah untuk aksi penghapusan atau bahaya.
    Icon: Trash2,
    // Latar ikon berwarna merah lembut dan warna ikon merah tegas.
    iconClass: 'bg-expense-soft text-expense-soft-text',
    // Tombol konfirmasi memakai varian danger HeroUI.
    buttonVariant: 'danger',
  },
  // Pengaturan warna untuk aksi konfirmasi biasa.
  primary: {
    // Ikon informasi untuk konfirmasi umum.
    Icon: Info,
    // Latar ikon berwarna biru lembut dan ikon biru utama.
    iconClass: 'bg-info-soft text-accent',
    // Tombol konfirmasi memakai varian utama (biru).
    buttonVariant: 'primary',
  },
  // Pengaturan warna untuk notifikasi keberhasilan seperti Target Tercapai.
  success: {
    // Ikon centang dalam lingkaran untuk kabar sukses.
    Icon: CheckCircle2,
    // Latar ikon hijau lembut dengan warna ikon hijau.
    iconClass: 'bg-income-soft text-income-soft-text',
    // Tombol utama memakai warna biru agar konsisten dengan tombol aksi FinTrack.
    buttonVariant: 'primary',
  },
  // Pengaturan warna untuk peringatan seperti Target Belum Tercapai.
  warning: {
    // Ikon segitiga peringatan untuk mengingatkan pengguna.
    Icon: AlertTriangle,
    // Latar ikon kuning amber lembut dengan teks amber gelap.
    iconClass: 'bg-warning-soft text-warning-soft-text',
    // Tombol utama memakai varian primary agar tetap kontras dan jelas.
    buttonVariant: 'primary',
  },
};

// Komponen modal konfirmasi & informasi pengganti alert() / confirm() bawaan browser.
export default function ConfirmModal({
  // Menentukan apakah modal sedang terbuka (true) atau tertutup (false).
  isOpen,
  // Fungsi yang dipanggil ketika modal ingin ditutup.
  onClose,
  // Fungsi yang dijalankan saat pengguna menekan tombol konfirmasi.
  onConfirm,
  // Judul utama di bagian atas pop-up.
  title,
  // Penjelasan singkat mengenai aksi atau informasi yang ditampilkan.
  description,
  // Teks tombol utama (bawaan: 'Ya, Lanjutkan').
  confirmLabel = 'Ya, Lanjutkan',
  // Teks tombol batal (bawaan: 'Batal').
  cancelLabel = 'Batal',
  // Tema warna pop-up (bawaan: 'danger').
  variant = 'danger',
  // Status loading saat aksi konfirmasi sedang diproses ke server.
  isLoading = false,
  // Jika true, tombol batal disembunyikan (cocok untuk pop-up informasi 1 tombol).
  hideCancel = false,
}) {
  // Memilih konfigurasi warna & ikon sesuai prop variant; fallback ke 'primary' jika tidak dikenal.
  const config = VARIANT_CONFIG[variant] || VARIANT_CONFIG.primary;
  // Menyimpan komponen ikon yang terpilih ke variabel diawali huruf kapital agar bisa dirender JSX.
  const Icon = config.Icon;

  // Mengembalikan struktur overlay modal HeroUI v3 yang terkendali (controlled).
  return (
    // Backdrop meredupkan latar belakang di luar pop-up dan mengatur state buka/tutup.
    <Modal.Backdrop
      // Menghubungkan status buka modal dengan prop isOpen.
      isOpen={Boolean(isOpen)}
      // Saat modal ditutup oleh pengguna (ESC/klik luar/tombol close), panggil onClose bila tidak loading.
      onOpenChange={(open) => {
        // Mencegah penutupan modal ketika proses penyimpanan masih berjalan.
        if (!open && !isLoading) {
          // Meminta komponen induk menutup modal.
          onClose();
        }
      }}
    >
      {/* Wadah pemosisian modal di tengah layar. */}
      <Modal.Container>
        {/* Kotak dialog utama dengan lebar maksimal kecil-sedang agar ringkas dibaca. */}
        <Modal.Dialog className="sm:max-w-md">
          {/* Tombol silang (X) di pojok kanan atas modal. */}
          {!isLoading && <Modal.CloseTrigger />}

          {/* Bagian kepala modal berisi ikon dan judul. */}
          <Modal.Header>
            {/* Wadah ikon bulat/rounded dengan warna sesuai variant. */}
            <Modal.Icon className={config.iconClass}>
              {/* Menampilkan ikon sesuai jenis konfirmasi atau informasi. */}
              <Icon size={20} />
            </Modal.Icon>
            {/* Wadah teks judul modal. */}
            <div className="space-y-1">
              {/* Judul utama pop-up. */}
              <Modal.Heading>{title}</Modal.Heading>
            </div>
          </Modal.Header>

          {/* Bagian isi modal yang menampilkan penjelasan ke pengguna. */}
          <Modal.Body>
            {/* Teks deskripsi yang nyaman dibaca dengan spasi antarbaris lega. */}
            <p className="text-sm leading-relaxed text-muted">{description}</p>
          </Modal.Body>

          {/* Bagian bawah modal berisi tombol aksi. */}
          <Modal.Footer>
            {/* Susunan tombol sejajar dengan jarak rapi. */}
            <div className="flex w-full gap-2.5">
              {/* Tombol batal ditampilkan hanya jika hideCancel bernilai false. */}
              {!hideCancel && (
                // Tombol sekunder untuk membatalkan dan menutup pop-up.
                <Button
                  // Menggunakan tampilan tombol sekunder (abu lembut).
                  variant="secondary"
                  // Membuat lebar tombol membagi rata ruang dengan tombol utama.
                  className="flex-1 rounded-xl font-medium"
                  // Menonaktifkan tombol ketika aksi sedang berlangsung.
                  isDisabled={isLoading}
                  // Menjalankan fungsi penutupan modal saat ditekan.
                  onPress={onClose}
                >
                  {/* Menampilkan teks label tombol batal. */}
                  {cancelLabel}
                </Button>
              )}

              {/* Tombol konfirmasi utama. */}
              <Button
                // Varian warna tombol mengikuti konfigurasi variant.
                variant={config.buttonVariant}
                // Memenuhi sisa lebar baris footer agar seimbang.
                className="flex-1 rounded-xl font-semibold"
                // Menonaktifkan tombol saat loading agar tidak terjadi klik ganda.
                isDisabled={isLoading}
                // Menjalankan onConfirm jika tersedia, atau menutup modal jika hanya mode informasi.
                onPress={() => {
                  // Jika prop onConfirm berupa fungsi, panggil fungsi tersebut.
                  if (typeof onConfirm === 'function') {
                    // Memicu aksi yang dikonfirmasi pengguna.
                    onConfirm();
                  } else {
                    // Menutup modal bila tidak ada aksi lanjutan.
                    onClose();
                  }
                }}
              >
                {/* Mengubah teks menjadi 'Memproses...' saat isLoading bernilai true. */}
                {isLoading ? 'Memproses...' : confirmLabel}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
