// Mengimpor komponen tombol (Button) dan dialog pop-up (Modal) dari HeroUI
import { Button, Modal } from '@heroui/react';
// Mengimpor ikon dokumen dan perisai keamanan dari lucide-react
import { FileText, ShieldCheck } from 'lucide-react';
// Mengimpor isi resmi Syarat & Ketentuan serta Kebijakan Privasi
import { LEGAL_DOCUMENTS } from '../../constants/legalContent';

/**
 * Pop-up ringkas untuk menampilkan Syarat & Ketentuan Layanan atau Kebijakan Privasi.
 */
// Komponen modal hukum; menerima jenis dokumen (docType), callback tutup (onClose), dan aksi setuju opsional (onAgree)
export default function LegalModal({ docType, onClose, onAgree }) {
  // Mengambil isi dokumen sesuai docType ('terms' atau 'privacy'); bernilai null jika tidak ada modal yang dibuka
  const doc = docType ? LEGAL_DOCUMENTS[docType] : null;
  // Memilih ikon perisai untuk Kebijakan Privasi atau ikon dokumen untuk Syarat & Ketentuan
  const Icon = docType === 'privacy' ? ShieldCheck : FileText;
  // Mengecek apakah pemanggil memberikan fungsi onAgree (misalnya pada halaman pendaftaran)
  const hasAgreeAction = typeof onAgree === 'function';

  // Merender modal HeroUI
  return (
    // Latar belakang gelap transparan di belakang modal; terbuka jika objek doc ada
    <Modal.Backdrop
      isOpen={Boolean(doc)}
      // Saat status buka berubah menjadi false (klik luar / tekan Escape), jalankan fungsi onClose
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {/* Wadah modal dengan mode scroll di bagian dalam agar header dan footer tetap terlihat */}
      <Modal.Container scroll="inside">
        {/* Kotak dialog modal dengan lebar maksimal ukuran lg di layar kecil ke atas */}
        <Modal.Dialog className="sm:max-w-lg">
          {/* Tombol silang (X) di pojok untuk menutup modal */}
          <Modal.CloseTrigger />

          {/* Bagian kepala modal berisi ikon, judul dokumen, dan subjudul */}
          <Modal.Header>
            {/* Wadah ikon bulat/berwarna biru lembut */}
            <Modal.Icon className="bg-info-soft text-accent">
              {/* Menampilkan ikon yang sudah dipilih (ShieldCheck atau FileText) */}
              <Icon size={20} />
            </Modal.Icon>
            {/* Wadah judul dan deskripsi singkat dokumen */}
            <div className="space-y-1">
              {/* Judul utama dokumen hukum */}
              <Modal.Heading>{doc?.title}</Modal.Heading>
              {/* Keterangan ringkas di bawah judul */}
              <p className="text-xs text-muted">{doc?.subtitle}</p>
            </div>
          </Modal.Header>

          {/* Bagian isi utama modal yang menampilkan daftar poin bernomor */}
          <Modal.Body>
            {/* Daftar terurut (<ol>) berisi setiap poin syarat atau privasi */}
            <ol className="space-y-3 text-sm leading-relaxed text-foreground">
              {/* Melakukan perulangan untuk merender setiap kalimat poin dari dokumen */}
              {doc?.items.map((item, index) => (
                // Satu baris poin dengan nomor urut di kiri dan teks di kanan
                <li key={item} className="flex items-start gap-2.5">
                  {/* Lingkaran kecil berisi angka nomor urut (index dimulai dari 0, jadi ditambah 1) */}
                  <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-surface-secondary text-xs font-semibold text-foreground">
                    {index + 1}
                  </span>
                  {/* Teks poin isi dokumen */}
                  <span>{item}</span>
                </li>
              ))}
            </ol>
          </Modal.Body>

          {/* Bagian bawah modal berisi tombol aksi */}
          <Modal.Footer>
            {/* Jika prop onAgree tersedia, tampilkan dua tombol: Batal dan Saya Mengerti & Setuju */}
            {hasAgreeAction ? (
              // Tata letak dua tombol berdampingan dengan lebar sama
              <div className="flex w-full gap-2.5">
                {/* Tombol sekunder untuk menutup modal tanpa menyetujui */}
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl font-medium"
                  slot="close"
                >
                  Batal
                </Button>
                {/* Tombol utama yang memicu persetujuan lalu menutup modal */}
                <Button
                  variant="primary"
                  className="flex-1 rounded-xl font-semibold"
                  onPress={() => {
                    onAgree();
                    onClose();
                  }}
                >
                  Saya Mengerti &amp; Setuju
                </Button>
              </div>
            ) : (
              // Jika tidak ada aksi onAgree (mode baca saja), tampilkan satu tombol tutup "Saya Mengerti"
              <Button
                variant="primary"
                className="w-full rounded-xl font-semibold"
                slot="close"
              >
                Saya Mengerti
              </Button>
            )}
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
