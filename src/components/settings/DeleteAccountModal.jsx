// Modal Konfirmasi Hapus Akun Permanen 3 Lapis (Ringkasan + Verifikasi Password/Email + Ketik HAPUS & Checkbox).
import { useEffect, useState } from 'react';
import { Button, Modal } from '@heroui/react';
import { AlertTriangle, Eye, EyeOff, Info } from 'lucide-react';
import { TX_INPUT_CLASS } from '../transactions/TransactionFormModal';

export default function DeleteAccountModal({
  isOpen,
  onClose,
  onConfirm,
  isLoading = false,
  user,
}) {
  const isOAuthOnly =
    Array.isArray(user?.app_metadata?.providers) &&
    !user.app_metadata.providers.includes('email');

  const [password, setPassword] = useState('');
  const [confirmEmail, setConfirmEmail] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [confirmWord, setConfirmWord] = useState('');
  const [acknowledged, setAcknowledged] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirmEmail('');
      setShowPass(false);
      setConfirmWord('');
      setAcknowledged(false);
      setErrorMessage('');
    }
  }, [isOpen]);

  const identityFilled = isOAuthOnly
    ? confirmEmail.trim().toLowerCase() === String(user?.email || '').toLowerCase()
    : password.length > 0;
  const wordValid = confirmWord.trim() === 'HAPUS';
  const canSubmit = !isLoading && identityFilled && wordValid && acknowledged;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canSubmit) return;
    setErrorMessage('');
    try {
      await onConfirm?.({ password, confirmEmail });
    } catch (err) {
      setErrorMessage(err?.message || 'Gagal menghapus akun. Silakan periksa kembali data Anda.');
    }
  };

  return (
    <Modal.Backdrop
      isOpen={Boolean(isOpen)}
      onOpenChange={(open) => {
        if (!open && !isLoading) onClose?.();
      }}
    >
      <Modal.Container scroll="inside">
        <Modal.Dialog className="sm:max-w-md rounded-3xl border border-border bg-surface p-0 overflow-hidden shadow-2xl">
          {!isLoading && <Modal.CloseTrigger className="z-20 text-muted hover:text-foreground" />}

          <Modal.Header className="px-6 pt-6 pb-3">
            <Modal.Icon className="bg-expense-soft text-expense-soft-text">
              <AlertTriangle size={20} />
            </Modal.Icon>
            <div className="space-y-0.5">
              <Modal.Heading className="text-base font-bold text-foreground">
                Hapus Akun Permanen
              </Modal.Heading>
              <p className="text-xs text-muted">Tindakan ini tidak dapat dibatalkan.</p>
            </div>
          </Modal.Header>

          <Modal.Body className="px-6 pb-4">
            <form id="delete-account-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
              {/* Lapis 1: Ringkasan data hilang permanen + tips ekspor PDF */}
              <div className="space-y-2 rounded-2xl border border-expense/30 bg-expense-soft/60 p-3.5 text-xs leading-relaxed text-expense-soft-text">
                <p className="font-semibold">
                  Seluruh data akun (kantong, alokasi, transaksi, target, catatan, kategori, foto
                  profil, &amp; akses login) akan dihapus selamanya tanpa masuk Tempat Sampah 30 hari.
                </p>
                <p className="inline-flex items-start gap-1.5 text-[11px] opacity-90">
                  <Info size={13} className="mt-0.5 shrink-0" />
                  <span>Tips: Ekspor laporan PDF terlebih dahulu jika Anda masih membutuhkan arsip.</span>
                </p>
              </div>

              {errorMessage && (
                <p className="rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-2.5 text-xs font-medium text-expense-soft-text">
                  {errorMessage}
                </p>
              )}

              {/* Lapis 2: Verifikasi identitas sesuai provider akun */}
              {isOAuthOnly ? (
                <div className="space-y-1.5">
                  <label htmlFor="del-acc-email" className="block text-xs font-semibold text-foreground">
                    Ketik ulang alamat email akun Anda
                  </label>
                  <input
                    id="del-acc-email"
                    type="email"
                    value={confirmEmail}
                    onChange={(e) => setConfirmEmail(e.target.value)}
                    placeholder={user?.email || 'email@contoh.com'}
                    disabled={isLoading}
                    className={TX_INPUT_CLASS}
                  />
                </div>
              ) : (
                <div className="space-y-1.5">
                  <label htmlFor="del-acc-pass" className="block text-xs font-semibold text-foreground">
                    Masukkan Kata Sandi Saat Ini
                  </label>
                  <div className="relative">
                    <input
                      id="del-acc-pass"
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Kata sandi akun Anda"
                      disabled={isLoading}
                      className={`${TX_INPUT_CLASS} pr-10`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                      className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted hover:text-foreground"
                    >
                      {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {/* Lapis 3: Ketik HAPUS + Checkbox konfirmasi akhir */}
              <div className="space-y-1.5">
                <label htmlFor="del-acc-word" className="block text-xs font-semibold text-foreground">
                  Ketik <span className="font-mono font-bold text-[#DC5252]">HAPUS</span> untuk mengonfirmasi
                </label>
                <input
                  id="del-acc-word"
                  type="text"
                  autoComplete="off"
                  value={confirmWord}
                  onChange={(e) => setConfirmWord(e.target.value)}
                  placeholder="HAPUS"
                  disabled={isLoading}
                  className={TX_INPUT_CLASS}
                />
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-border bg-surface-secondary/60 px-3.5 py-2.5 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  disabled={isLoading}
                  className="mt-0.5 h-4 w-4 rounded accent-[#DC5252]"
                />
                <span className="leading-relaxed">
                  Saya mengerti seluruh data akan dihapus permanen dan tidak bisa dipulihkan.
                </span>
              </label>
            </form>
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
                type="submit"
                form="delete-account-form"
                variant="danger"
                className="flex-1 rounded-xl font-semibold"
                isDisabled={!canSubmit}
                isPending={isLoading}
              >
                Hapus Akun Permanen
              </Button>
            </div>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
