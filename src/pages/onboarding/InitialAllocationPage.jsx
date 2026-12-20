import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@heroui/react';
import { AlertCircle, ArrowLeft, CheckCircle2, Plus, Trash2 } from 'lucide-react';
import {
  formatThousandInput,
  getPocketIcon,
  translatePocketError,
} from '../../constants/pocketOptions';
import { useAuth } from '../../context/AuthContext';
import OnboardingLayout from '../../layouts/OnboardingLayout';
import { supabase } from '../../lib/supabaseClient';
import { formatCurrency, parseCurrencyInput } from '../../utils/formatters';

const INPUT_CLASS =
  'w-full rounded-xl border border-border bg-field-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20 disabled:cursor-not-allowed disabled:opacity-60';

const INPUT_ERROR_CLASS =
  'border-expense focus:border-expense focus:ring-expense/20';

function createEmptyRow() {
  const key =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

  return {
    key,
    id: null,
    name: '',
    amountInput: '',
  };
}

/**
 * Pengaturan Awal Langkah 2 (/onboarding/allocation/:pocketId): Bagi Alokasi Awal.
 * Sesuai keputusan desain: setiap baris alokasi hanya memuat Nama dan Nominal (tanpa ikon/warna).
 */
export default function InitialAllocationPage() {
  const { pocketId } = useParams();
  const navigate = useNavigate();
  const { user, refreshOnboardingStatus } = useAuth();

  const [pocket, setPocket] = useState(null);
  const [rows, setRows] = useState([createEmptyRow(), createEmptyRow()]);
  const [rowErrors, setRowErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!pocketId || !user?.id) return;

    let cancelled = false;
    setLoading(true);

    Promise.all([
      supabase
        .from('pockets')
        .select('*')
        .eq('id', pocketId)
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('allocations')
        .select('id, name, balance, description')
        .eq('pocket_id', pocketId)
        .eq('user_id', user.id)
        .order('created_at', { ascending: true }),
    ])
      .then(([pocketRes, allocRes]) => {
        if (cancelled) return;

        if (pocketRes.error || !pocketRes.data) {
          navigate('/onboarding/pocket', { replace: true });
          return;
        }

        setPocket(pocketRes.data);

        if (!allocRes.error && Array.isArray(allocRes.data) && allocRes.data.length > 0) {
          setRows(
            allocRes.data.map((item) => ({
              key: item.id,
              id: item.id,
              name: item.name || '',
              amountInput:
                item.balance !== null && item.balance !== undefined
                  ? formatThousandInput(Math.round(Number(item.balance)))
                  : '',
            }))
          );
        } else {
          setRows([createEmptyRow(), createEmptyRow()]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pocketId, user?.id, navigate]);

  const pocketBalance = Number(pocket?.current_balance || 0);

  const totalAllocated = useMemo(
    () => rows.reduce((sum, row) => sum + parseCurrencyInput(row.amountInput), 0),
    [rows]
  );

  const remaining = pocketBalance - totalAllocated;

  const updateRow = (key, field, value) => {
    setRows((prev) =>
      prev.map((row) => (row.key === key ? { ...row, [field]: value } : row))
    );
    const errorKey = field === 'amountInput' ? 'amount' : 'name';
    setRowErrors((prev) => {
      if (!prev[key]?.[errorKey]) return prev;
      const nextEntry = { ...prev[key] };
      delete nextEntry[errorKey];
      const next = { ...prev };
      if (Object.keys(nextEntry).length === 0) {
        delete next[key];
      } else {
        next[key] = nextEntry;
      }
      return next;
    });
  };

  const addRow = () => {
    setRows((prev) => [...prev, createEmptyRow()]);
  };

  const removeRow = (key) => {
    setRows((prev) => (prev.length > 1 ? prev.filter((row) => row.key !== key) : prev));
    setRowErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');

    if (!pocket) return;

    if (rows.length === 0) {
      setErrorMessage('Minimal harus ada 1 pos alokasi.');
      return;
    }

    const seenNames = new Set();
    const nextRowErrors = {};
    const payload = [];

    for (const row of rows) {
      const trimmedName = row.name.trim();
      const trimmedAmount = row.amountInput.trim();
      const amount = parseCurrencyInput(row.amountInput);
      const entryErrors = {};

      if (!trimmedName) {
        entryErrors.name = 'Nama pos alokasi wajib diisi.';
      } else {
        const lowerName = trimmedName.toLowerCase();
        if (seenNames.has(lowerName)) {
          entryErrors.name = 'Nama pos tidak boleh kembar.';
        } else {
          seenNames.add(lowerName);
        }
      }

      if (trimmedAmount === '') {
        entryErrors.amount = 'Nominal wajib diisi (ketik 0 jika kosong).';
      } else if (amount < 0) {
        entryErrors.amount = 'Nominal tidak boleh negatif.';
      }

      if (Object.keys(entryErrors).length > 0) {
        nextRowErrors[row.key] = entryErrors;
      } else {
        payload.push({
          ...(row.id ? { id: row.id } : {}),
          name: trimmedName,
          balance: amount,
        });
      }
    }

    if (Object.keys(nextRowErrors).length > 0) {
      setRowErrors(nextRowErrors);
      setErrorMessage('Mohon periksa kolom pos alokasi yang ditandai merah.');
      return;
    }

    setRowErrors({});

    if (remaining !== 0) {
      setErrorMessage(
        remaining > 0
          ? `Masih ada sisa dana ${formatCurrency(remaining)} yang belum dialokasikan. Total alokasi wajib sama dengan saldo kantong.`
          : `Total alokasi melebihi saldo kantong sebesar ${formatCurrency(Math.abs(remaining))}.`
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.rpc('save_pocket_allocations', {
        p_pocket_id: pocket.id,
        p_allocations: payload,
      });

      if (error) {
        setErrorMessage(translatePocketError(error));
        return;
      }

      await refreshOnboardingStatus();
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setErrorMessage(translatePocketError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const PocketIcon = getPocketIcon(pocket?.icon);

  const statusBadgeClass =
    remaining === 0
      ? 'bg-[#16A36A]/25 text-[#86EFAC]'
      : remaining > 0
        ? 'bg-[#F59E0B]/25 text-[#FDE68A]'
        : 'bg-[#DC5252]/30 text-[#FECACA]';

  const statusLabel =
    remaining === 0
      ? 'Sisa Dana: Rp 0'
      : remaining > 0
        ? `Sisa Dana: ${formatCurrency(remaining)}`
        : `Melebihi Saldo: ${formatCurrency(Math.abs(remaining))}`;

  return (
    <OnboardingLayout currentStep={2}>
      <section className="ft-ledger-sheet overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center gap-3 px-6 py-16 text-sm text-muted">
            <span
              className="h-5 w-5 animate-spin rounded-full border-2 border-border border-t-accent"
              aria-hidden="true"
            />
            <span>Memuat ringkasan kantong...</span>
          </div>
        ) : (
          <>
            {/* Header Ringkasan Langsung (Signature Navy) */}
            <div className="ft-navy-vault p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 text-white"
                    style={{ backgroundColor: pocket?.color || 'rgba(255,255,255,0.12)' }}
                    aria-hidden="true"
                  >
                    <PocketIcon size={18} />
                  </span>
                  <div>
                    <p className="text-xs font-medium text-white/70">Kantong Tujuan</p>
                    <h2 className="text-base font-bold text-white">{pocket?.name}</h2>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tabular-nums ${statusBadgeClass}`}
                >
                  {remaining === 0 && <CheckCircle2 size={13} />}
                  <span>{statusLabel}</span>
                </span>
              </div>

              <div className="mt-5 grid grid-cols-1 gap-4 border-t border-white/15 pt-4 sm:grid-cols-2">
                <div>
                  <p className="text-xs font-medium text-white/65">Total Saldo Kantong</p>
                  <p className="mt-0.5 tabular-nums text-xl font-bold text-white">
                    {formatCurrency(pocketBalance)}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-white/65">Total Alokasi</p>
                  <p className="mt-0.5 tabular-nums text-xl font-bold text-white">
                    {formatCurrency(totalAllocated)}
                  </p>
                </div>
              </div>
            </div>

            {/* Isi Form Pembagian Alokasi (Hanya Nama & Nominal) */}
            <form onSubmit={handleSubmit} className="p-6 sm:p-8" noValidate>
              <div className="space-y-1.5 pb-5">
                <h1 className="text-xl font-bold tracking-tight text-foreground">
                  Bagi Dana ke Pos Alokasi
                </h1>
                <p className="text-sm leading-relaxed text-muted">
                  Atur pembagian saldo kantong Anda agar pengeluaran tetap terkendali. Total alokasi
                  wajib sama dengan saldo kantong (Sisa Dana Rp 0).
                </p>
              </div>

              {errorMessage && (
                <div
                  className="mb-5 flex items-start gap-2.5 rounded-xl border border-expense/30 bg-expense-soft px-3.5 py-3 text-sm text-expense-soft-text"
                  role="alert"
                >
                  <AlertCircle size={18} className="mt-0.5 shrink-0" />
                  <p className="leading-snug">{errorMessage}</p>
                </div>
              )}

              <div className="divide-y divide-border rounded-xl border border-border bg-surface">
                {rows.map((row, index) => {
                  const errors = rowErrors[row.key] || {};
                  return (
                    <div
                      key={row.key}
                      className="grid grid-cols-1 gap-3 p-3.5 sm:grid-cols-[1fr_200px_40px] sm:items-start"
                    >
                      <div className="space-y-1">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => updateRow(row.key, 'name', e.target.value)}
                          placeholder={`Nama pos alokasi ${index + 1} (mis. Makan, Tabungan)`}
                          aria-label={`Nama pos alokasi ${index + 1}`}
                          aria-invalid={Boolean(errors.name)}
                          disabled={submitting}
                          className={`${INPUT_CLASS} ${errors.name ? INPUT_ERROR_CLASS : ''}`}
                        />
                        {errors.name && (
                          <p className="text-xs font-medium text-expense-soft-text">
                            {errors.name}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1">
                        <div className="relative">
                          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5 text-sm font-semibold text-muted">
                            Rp
                          </span>
                          <input
                            type="text"
                            inputMode="numeric"
                            value={row.amountInput}
                            onChange={(e) =>
                              updateRow(row.key, 'amountInput', formatThousandInput(e.target.value))
                            }
                            placeholder="0"
                            aria-label={`Nominal pos alokasi ${index + 1}`}
                            aria-invalid={Boolean(errors.amount)}
                            disabled={submitting}
                            className={`${INPUT_CLASS} tabular-nums pl-11 font-semibold ${
                              errors.amount ? INPUT_ERROR_CLASS : ''
                            }`}
                          />
                        </div>
                        {errors.amount && (
                          <p className="text-xs font-medium text-expense-soft-text">
                            {errors.amount}
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => removeRow(row.key)}
                        disabled={submitting || rows.length <= 1}
                        aria-label={`Hapus pos alokasi ${index + 1}`}
                        className="inline-flex h-10 w-10 items-center justify-center justify-self-end rounded-xl text-muted transition-colors hover:bg-expense-soft hover:text-expense-soft-text disabled:cursor-not-allowed disabled:opacity-35 sm:justify-self-center"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="mt-4">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onPress={addRow}
                  isDisabled={submitting}
                  className="rounded-full"
                >
                  <Plus size={15} />
                  <span>Tambah Pos Alokasi</span>
                </Button>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-6">
                <Button
                  type="button"
                  variant="ghost"
                  onPress={() => navigate(`/onboarding/pocket?pocketId=${pocket.id}`)}
                  isDisabled={submitting}
                  className="rounded-full"
                >
                  <ArrowLeft size={16} />
                  <span>Kembali</span>
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  className="h-11 rounded-full px-6 font-semibold"
                  isDisabled={submitting}
                >
                  {submitting ? 'Menyimpan alokasi...' : 'Selesaikan Pengaturan'}
                </Button>
              </div>
            </form>
          </>
        )}
      </section>
    </OnboardingLayout>
  );
}
