// Halaman Tempat Sampah FinTrack (Soft Delete — Retensi 30 hari, Pulihkan, Hapus Permanen, Kosongkan Sampah).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Modal } from '@heroui/react';
import { AlertTriangle, Clock, RotateCcw, Trash2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useFeedback } from '../../context/FeedbackContext';
import {
  emptyAllTrash,
  fetchTrashItems,
  hardDeleteTrashItem,
  purgeExpiredTrash,
  restoreTrashItem,
} from '../../services/trashService';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { translatePocketError } from '../../constants/pocketOptions';

const FILTER_TABS = [
  { key: 'all', label: 'Semua' },
  { key: 'transaction', label: 'Transaksi' },
  { key: 'pocket', label: 'Kantong' },
  { key: 'goal', label: 'Target' },
  { key: 'allocation', label: 'Alokasi' },
  { key: 'note', label: 'Catatan' },
  { key: 'category', label: 'Kategori' },
];

const HIDE_BALANCE_KEY = 'fintrack-hide-balance';

function readHideBalance() {
  try {
    return window.localStorage.getItem(HIDE_BALANCE_KEY) === 'true';
  } catch {
    return false;
  }
}

export default function TrashPage() {
  const { user, profile } = useAuth();
  const { showFeedback } = useFeedback();
  const dateFormat = profile?.date_format || 'DD/MM/YYYY';

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [filterKey, setFilterKey] = useState('all');
  const [busyId, setBusyId] = useState('');

  // State modal konfirmasi destruktif (hapus 1 item permanen atau kosongkan semua).
  const [hardDeleteTarget, setHardDeleteTarget] = useState(null);
  const [emptyConfirmOpen, setEmptyConfirmOpen] = useState(false);
  const [emptyAck, setEmptyAck] = useState(false);
  const [singleAck, setSingleAck] = useState(false);
  const [processingDestructive, setProcessingDestructive] = useState(false);

  const hideBalance = readHideBalance();

  const loadTrash = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorMessage('');
    try {
      // Fallback auto-purge > 30 hari setiap kali halaman Tempat Sampah dibuka.
      await purgeExpiredTrash();
      const data = await fetchTrashItems(user.id);
      setItems(data);
    } catch (err) {
      setErrorMessage(
        err?.message?.includes('deleted_at')
          ? 'Kolom Tempat Sampah belum tersedia di database. Jalankan migrasi supabase/migrations/20261225_soft_delete_trash.sql terlebih dahulu.'
          : translatePocketError(err)
      );
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadTrash();
  }, [loadTrash]);

  const filteredItems = useMemo(() => {
    if (filterKey === 'all') return items;
    return items.filter((item) => item.entity === filterKey);
  }, [items, filterKey]);

  const handleRestore = async (item) => {
    if (!user?.id || busyId) return;
    setBusyId(item.id);
    try {
      await restoreTrashItem(user.id, item);
      showFeedback({
        title: `${item.entityLabel} berhasil dipulihkan`,
        description: `"${item.title}" telah dikembalikan ke daftar aktif.`,
        variant: 'success',
      });
      await loadTrash();
    } catch (err) {
      showFeedback({
        title: 'Gagal memulihkan data',
        description: err?.message || translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setBusyId('');
    }
  };

  const handleConfirmHardDelete = async () => {
    if (!hardDeleteTarget || !singleAck || !user?.id) return;
    setProcessingDestructive(true);
    try {
      await hardDeleteTrashItem(user.id, hardDeleteTarget);
      showFeedback({
        title: 'Dihapus permanen',
        description: `${hardDeleteTarget.entityLabel} "${hardDeleteTarget.title}" telah dihapus selamanya.`,
        variant: 'delete',
      });
      setHardDeleteTarget(null);
      setSingleAck(false);
      await loadTrash();
    } catch (err) {
      showFeedback({
        title: 'Gagal menghapus permanen',
        description: err?.message || translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setProcessingDestructive(false);
    }
  };

  const handleConfirmEmptyAll = async () => {
    if (!emptyAck) return;
    setProcessingDestructive(true);
    try {
      await emptyAllTrash();
      showFeedback({
        title: 'Tempat Sampah dikosongkan',
        description: 'Seluruh item yang dapat dihapus permanen telah dibersihkan.',
        variant: 'delete',
      });
      setEmptyConfirmOpen(false);
      setEmptyAck(false);
      await loadTrash();
    } catch (err) {
      showFeedback({
        title: 'Gagal mengosongkan sampah',
        description: err?.message || translatePocketError(err),
        variant: 'error',
      });
    } finally {
      setProcessingDestructive(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Navy Vault ringan selaras identitas FinTrack */}
      <section className="ft-navy-vault rounded-3xl px-6 py-6 text-white sm:px-7">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-white/90">
              <Clock size={12} />
              <span>Retensi otomatis 30 hari</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight">Tempat Sampah</h1>
            <p className="text-xs leading-relaxed text-white/75 sm:text-sm">
              Pulihkan data yang terhapus secara tidak sengaja atau hapus permanen kapan saja.
            </p>
          </div>

          <Button
            variant="danger"
            className="shrink-0 rounded-full font-semibold"
            isDisabled={loading || items.length === 0}
            onPress={() => {
              setEmptyAck(false);
              setEmptyConfirmOpen(true);
            }}
          >
            <Trash2 size={15} />
            <span>Kosongkan Sampah</span>
          </Button>
        </div>
      </section>

      {/* Filter Kapsul per Tipe Entitas */}
      <div className="flex flex-wrap items-center gap-2">
        {FILTER_TABS.map((tab) => {
          const count =
            tab.key === 'all' ? items.length : items.filter((i) => i.entity === tab.key).length;
          const active = filterKey === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilterKey(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'border-[#142B4A] bg-[#142B4A] text-white dark:border-accent dark:bg-accent'
                  : 'border-border bg-surface text-muted hover:text-foreground'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  active ? 'bg-white/20 text-white' : 'bg-surface-secondary text-muted'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Daftar Item Tempat Sampah */}
      <section className="ft-ledger-sheet overflow-hidden rounded-3xl border border-border bg-surface">
        {errorMessage && (
          <div className="m-5 rounded-2xl border border-expense/30 bg-expense-soft px-4 py-3 text-xs font-medium text-expense-soft-text">
            {errorMessage}
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-sm text-muted">Memuat Tempat Sampah...</div>
        ) : filteredItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
            <span className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-surface-secondary text-muted">
              <Trash2 size={22} />
            </span>
            <p className="text-sm font-bold text-foreground">Tempat Sampah kosong</p>
            <p className="max-w-sm text-xs text-muted">
              Item yang Anda pindahkan ke sampah akan tampil di sini selama 30 hari sebelum dihapus permanen secara otomatis.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-border">
            {filteredItems.map((item) => (
              <div
                key={`${item.entity}-${item.id}`}
                className="flex flex-col justify-between gap-3 px-5 py-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-info-soft px-2.5 py-0.5 text-[10px] font-bold text-accent">
                      {item.entityLabel}
                    </span>
                    <span className="truncate text-sm font-bold text-foreground">
                      {item.title}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span>{item.meta}</span>
                    {item.amount !== null && (
                      <span className="tabular-nums font-semibold text-foreground">
                        {hideBalance ? 'Rp ••••••••' : formatCurrency(item.amount)}
                      </span>
                    )}
                    <span>Dihapus {formatDate(item.deleted_at, dateFormat)}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.daysLeft <= 5
                          ? 'bg-expense-soft text-expense-soft-text'
                          : 'bg-warning-soft text-warning-soft-text'
                      }`}
                    >
                      <Clock size={10} />
                      <span>Sisa {item.daysLeft} hari</span>
                    </span>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="rounded-full font-semibold"
                    isPending={busyId === item.id}
                    isDisabled={Boolean(busyId)}
                    onPress={() => handleRestore(item)}
                  >
                    <RotateCcw size={13} />
                    <span>Pulihkan</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    className="rounded-full font-semibold"
                    isDisabled={Boolean(busyId)}
                    onPress={() => {
                      setSingleAck(false);
                      setHardDeleteTarget(item);
                    }}
                  >
                    <Trash2 size={13} />
                    <span>Hapus</span>
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Modal Konfirmasi Hapus Permanen 1 Item */}
      <Modal.Backdrop
        isOpen={Boolean(hardDeleteTarget)}
        onOpenChange={(open) => {
          if (!open && !processingDestructive) setHardDeleteTarget(null);
        }}
      >
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-md rounded-3xl border border-border bg-surface p-0 overflow-hidden shadow-2xl">
            <Modal.Header className="px-6 pt-6 pb-3">
              <Modal.Icon className="bg-expense-soft text-expense-soft-text">
                <AlertTriangle size={20} />
              </Modal.Icon>
              <Modal.Heading className="text-base font-bold text-foreground">
                Hapus Permanen?
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="space-y-3 px-6 pb-4">
              <p className="text-xs leading-relaxed text-muted">
                {hardDeleteTarget
                  ? `${hardDeleteTarget.entityLabel} "${hardDeleteTarget.title}" akan dihapus selamanya dan tidak bisa dipulihkan.`
                  : ''}
              </p>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DC5252]/30 bg-expense-soft/60 px-3.5 py-2.5 text-xs text-expense-soft-text">
                <input
                  type="checkbox"
                  checked={singleAck}
                  onChange={(e) => setSingleAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#DC5252]"
                />
                <span className="font-medium">Saya paham data tidak dapat dikembalikan.</span>
              </label>
            </Modal.Body>
            <Modal.Footer className="border-t border-border px-6 py-4">
              <div className="flex w-full gap-2.5">
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl font-semibold"
                  isDisabled={processingDestructive}
                  onPress={() => setHardDeleteTarget(null)}
                >
                  Batal
                </Button>
                <Button
                  variant="danger"
                  className="flex-1 rounded-xl font-semibold"
                  isDisabled={!singleAck || processingDestructive}
                  isPending={processingDestructive}
                  onPress={handleConfirmHardDelete}
                >
                  Hapus Permanen
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>

      {/* Modal Konfirmasi Kosongkan Seluruh Tempat Sampah */}
      <Modal.Backdrop
        isOpen={emptyConfirmOpen}
        onOpenChange={(open) => {
          if (!open && !processingDestructive) setEmptyConfirmOpen(false);
        }}
      >
        <Modal.Container>
          <Modal.Dialog className="sm:max-w-md rounded-3xl border border-border bg-surface p-0 overflow-hidden shadow-2xl">
            <Modal.Header className="px-6 pt-6 pb-3">
              <Modal.Icon className="bg-expense-soft text-expense-soft-text">
                <AlertTriangle size={20} />
              </Modal.Icon>
              <Modal.Heading className="text-base font-bold text-foreground">
                Kosongkan Tempat Sampah?
              </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="space-y-3 px-6 pb-4">
              <p className="text-xs leading-relaxed text-muted">
                Seluruh ({items.length}) item di Tempat Sampah akan dihapus permanen. Item yang masih terikat riwayat aktif akan dilewati demi keamanan data.
              </p>
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#DC5252]/30 bg-expense-soft/60 px-3.5 py-2.5 text-xs text-expense-soft-text">
                <input
                  type="checkbox"
                  checked={emptyAck}
                  onChange={(e) => setEmptyAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded accent-[#DC5252]"
                />
                <span className="font-medium">Saya paham seluruh sampah akan dihapus permanen.</span>
              </label>
            </Modal.Body>
            <Modal.Footer className="border-t border-border px-6 py-4">
              <div className="flex w-full gap-2.5">
                <Button
                  variant="secondary"
                  className="flex-1 rounded-xl font-semibold"
                  isDisabled={processingDestructive}
                  onPress={() => setEmptyConfirmOpen(false)}
                >
                  Batal
                </Button>
                <Button
                  variant="danger"
                  className="flex-1 rounded-xl font-semibold"
                  isDisabled={!emptyAck || processingDestructive}
                  isPending={processingDestructive}
                  onPress={handleConfirmEmptyAll}
                >
                  Kosongkan Semua
                </Button>
              </div>
            </Modal.Footer>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    </div>
  );
}
