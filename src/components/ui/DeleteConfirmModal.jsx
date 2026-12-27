// Modal konfirmasi hapus seragam FinTrack (Soft Delete 30 hari default vs Hapus Permanen berpagar checkbox).
import { useEffect, useState } from 'react';
import { Button, Modal } from '@heroui/react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { useTourOptional } from '../../context/TourContext';

const HIDE_BALANCE_KEY = 'fintrack-hide-balance';

function readHideBalance() {
  try {
    return window.localStorage.getItem(HIDE_BALANCE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function DeleteConfirmModal({
  isOpen,
  onClose,
  onSoftDelete,
  onPermanentDelete,
  isLoading = false,
  entityLabel = 'Item',
  itemTitle = '',
  itemMeta = '',
  itemAmount = null,
  itemDate = '',
  softDeleteNote = 'Item akan disimpan di Tempat Sampah selama 30 hari dan dapat dipulihkan kapan saja.',
  permanentDeleteNote = 'Tindakan ini menghapus data secara permanen dan tidak dapat dibatalkan.',
  dateFormat = 'DD/MM/YYYY',
}) {
  // 'soft' = Pindahkan ke Sampah (default), 'permanent' = Hapus Permanen (wajib centang konfirmasi).
  const [mode, setMode] = useState('soft');
  const [acknowledged, setAcknowledged] = useState(false);
  const tour = useTourOptional();
  const isTourLock = Boolean(tour?.stepId === 'practice_delete');

  // Reset pilihan ke opsi aman setiap kali modal dibuka ulang.
  useEffect(() => {
    if (isOpen) {
      setMode('soft');
      setAcknowledged(false);
    }
  }, [isOpen]);

  const hideBalance = isOpen ? readHideBalance() : false;
  const formattedAmount =
    itemAmount !== null && itemAmount !== undefined
      ? hideBalance
        ? 'Rp ••••••••'
        : formatCurrency(itemAmount)
      : null;

  const canConfirm = !isLoading && (mode === 'soft' || (mode === 'permanent' && acknowledged));

  const handleConfirm = () => {
    if (!canConfirm) return;
    if (mode === 'soft') {
      onSoftDelete?.();
    } else {
      onPermanentDelete?.();
    }
  };

  return (
    <Modal.Backdrop
      isOpen={Boolean(isOpen)}
      isDismissable={!isTourLock}
      onOpenChange={(open) => {
        if (!open && !isLoading) onClose?.();
      }}
    >
      <Modal.Container>
        <Modal.Dialog className="sm:max-w-md rounded-3xl border border-border bg-surface p-0 overflow-hidden shadow-2xl">
          {!isLoading && (
            <Modal.CloseTrigger className="z-20 text-muted hover:text-foreground" />
          )}

          <Modal.Header className="px-6 pt-6 pb-3">
            <Modal.Icon
              className={
                mode === 'permanent'
                  ? 'bg-expense-soft text-expense-soft-text'
                  : 'bg-[#142B4A]/10 text-[#142B4A] dark:bg-white/10 dark:text-white'
              }
            >
              {mode === 'permanent' ? <AlertTriangle size={20} /> : <Trash2 size={20} />}
            </Modal.Icon>
            <div className="space-y-0.5">
              <Modal.Heading className="text-base font-bold text-foreground">
                Hapus {entityLabel}?
              </Modal.Heading>
              <p className="text-xs text-muted">Pilih metode penghapusan di bawah ini.</p>
            </div>
          </Modal.Header>

          <Modal.Body className="space-y-4 px-6 pb-4">
            {/* Ringkasan identitas item agar pengguna tidak salah hapus item yang mirip. */}
            <div className="rounded-2xl border border-border bg-surface-secondary/70 p-3.5">
              <p className="truncate text-sm font-bold text-foreground">{itemTitle || '-'}</p>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                {itemMeta && <span>{itemMeta}</span>}
                {formattedAmount && (
                  <span className="tabular-nums font-semibold text-foreground">
                    {formattedAmount}
                  </span>
                )}
                {itemDate && <span>{formatDate(itemDate, dateFormat)}</span>}
              </div>
            </div>

            {/* Pilihan 1 — Pindahkan ke Sampah (Default) */}
            <button
              type="button"
              onClick={() => {
                setMode('soft');
                setAcknowledged(false);
              }}
              className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                mode === 'soft'
                  ? 'border-[#142B4A] bg-[#142B4A]/5 dark:border-accent dark:bg-accent/10'
                  : 'border-border bg-surface hover:bg-surface-secondary/50'
              }`}
            >
              <span
                className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  mode === 'soft'
                    ? 'bg-[#142B4A] text-white dark:bg-accent'
                    : 'bg-surface-secondary text-muted'
                }`}
              >
                <RotateCcw size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-foreground">
                  Pindahkan ke Sampah{' '}
                  <span className="ml-1 rounded-full bg-info-soft px-2 py-0.5 text-[10px] font-bold text-accent">
                    Disarankan
                  </span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{softDeleteNote}</p>
              </div>
            </button>

            {/* Pilihan 2 — Hapus Permanen (Destruktif + Pengaman Checkbox) */}
            <button
              type="button"
              onClick={() => setMode('permanent')}
              className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors ${
                mode === 'permanent'
                  ? 'border-[#DC5252] bg-[#DC5252]/5'
                  : 'border-border bg-surface hover:bg-surface-secondary/50'
              }`}
            >
              <span
                className={`mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
                  mode === 'permanent'
                    ? 'bg-[#DC5252] text-white'
                    : 'bg-surface-secondary text-muted'
                }`}
              >
                <Trash2 size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-[#DC5252]">Hapus Permanen</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">{permanentDeleteNote}</p>
              </div>
            </button>

            {/* Pengaman wajib sebelum aksi Hapus Permanen dapat dijalankan. */}
            {mode === 'permanent' && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DC5252]/30 bg-expense-soft/60 px-3.5 py-2.5 text-xs text-expense-soft-text">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#DC5252]"
                />
                <span className="font-medium leading-relaxed">
                  Saya paham data ini akan dihapus permanen dan tidak bisa dikembalikan.
                </span>
              </label>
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
                variant={mode === 'permanent' ? 'danger' : 'primary'}
                className="flex-1 rounded-xl font-semibold"
                isDisabled={!canConfirm}
                isPending={isLoading}
                onPress={handleConfirm}
              >
                {mode === 'permanent' ? 'Hapus Permanen' : 'Pindahkan ke Sampah'}
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
