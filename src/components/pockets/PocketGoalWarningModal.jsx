// Modal peringatan konfirmasi saat menghapus / menonaktifkan kantong yang terhubung ke Target aktif.
import { Button, Modal } from '@heroui/react';
import { AlertTriangle, Info } from 'lucide-react';
import { formatCurrency } from '../../utils/formatters';

const HIDE_BALANCE_KEY = 'fintrack-hide-balance';

function readHideBalance() {
  try {
    return window.localStorage.getItem(HIDE_BALANCE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function PocketGoalWarningModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  actionType = 'delete', // 'delete' | 'deactivate'
  pocketName = '',
  linkedGoals = [],
}) {
  const isDelete = actionType === 'delete';
  const hideBalance = isOpen ? readHideBalance() : false;

  return (
    <Modal.Backdrop
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open && !isLoading) onClose?.();
      }}
    >
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-md rounded-3xl border border-border bg-surface p-0 overflow-hidden shadow-2xl">
          {!isLoading && <Modal.CloseTrigger className="z-20 text-muted hover:text-foreground" />}

          <Modal.Header className="px-6 pt-6 pb-3">
            <Modal.Icon
              className={
                isDelete
                  ? 'bg-expense-soft text-expense-soft-text'
                  : 'bg-warning-soft text-warning-soft-text'
              }
            >
              <AlertTriangle size={20} />
            </Modal.Icon>
            <div className="space-y-0.5">
              <Modal.Heading className="text-base font-bold text-foreground">
                {isDelete ? 'Kantong Terhubung ke Target Aktif' : 'Nonaktifkan Kantong Ber-Target?'}
              </Modal.Heading>
              <p className="text-xs text-muted">"{pocketName}"</p>
            </div>
          </Modal.Header>

          <Modal.Body className="space-y-3.5 px-6 pb-4">
            {/* Daftar spesifik Target aktif + nominal alokasi/wadah yang terhubung */}
            <div className="rounded-2xl border border-border bg-surface-secondary/70 p-3.5 space-y-2">
              <p className="text-[11px] font-semibold text-muted">
                Target aktif yang terhubung ({linkedGoals.length}):
              </p>
              <ul className="divide-y divide-border/70">
                {linkedGoals.map((goal) => (
                  <li key={goal.id} className="flex items-center justify-between gap-2 py-1.5 text-xs">
                    <span className="min-w-0 truncate font-semibold text-foreground">
                      {goal.name}
                      {goal.allocationName ? (
                        <span className="font-normal text-muted"> ({goal.allocationName})</span>
                      ) : null}
                    </span>
                    <span className="shrink-0 tabular-nums font-bold text-foreground">
                      {hideBalance ? 'Rp ••••••••' : formatCurrency(goal.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            {isDelete ? (
              <div className="space-y-2.5 text-xs leading-relaxed text-muted">
                <p>
                  Menghapus kantong ini (Soft Delete 30 hari) akan ikut memindahkan pos alokasinya ke
                  Tempat Sampah, sehingga{' '}
                  <strong className="text-foreground">
                    progres Target di atas akan berkurang sebesar nominal tersebut
                  </strong>
                  . Target tidak ikut terhapus, dan riwayat transaksi lama tetap utuh.
                </p>
                <p className="text-foreground/85">
                  Jika kantong dipulihkan dari Tempat Sampah dalam 30 hari, alokasi dan progres
                  Target akan ikut pulih secara otomatis.
                </p>
                <div className="flex items-start gap-2 rounded-xl border border-accent/20 bg-info-soft/60 px-3 py-2 text-[11px] text-info-soft-text">
                  <Info size={13} className="mt-0.5 shrink-0" />
                  <span>
                    Tips: Jika uang sebenarnya habis terpakai, lebih akurat mencatat transaksi
                    Pengeluaran agar arus kas tetap sesuai.
                  </span>
                </div>
              </div>
            ) : (
              <div className="space-y-2 text-xs leading-relaxed text-muted">
                <p>
                  Selama kantong dinonaktifkan,{' '}
                  <strong className="text-foreground">progres Target di atas tetap utuh</strong>{' '}
                  (tidak dikurangi maupun dihapus). Kantong hanya disembunyikan dari pilihan
                  transaksi baru dan total saldo Beranda hingga Anda mengaktifkannya kembali.
                </p>
                <p>Riwayat transaksi lama juga tetap tersimpan aman.</p>
              </div>
            )}
          </Modal.Body>

          <Modal.Footer className="border-t border-border px-6 py-4">
            <div className="flex w-full gap-2.5">
              <Button
                variant="secondary"
                className="flex-1 rounded-xl font-semibold"
                isDisabled={isLoading}
                onPress={onClose}
              >
                Batal
              </Button>
              <Button
                variant={isDelete ? 'danger' : 'primary'}
                className="flex-1 rounded-xl font-semibold"
                isPending={isLoading}
                isDisabled={isLoading}
                onPress={onConfirm}
              >
                {isDelete ? 'Tetap Hapus & Sesuaikan Target' : 'Tetap Nonaktifkan'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
