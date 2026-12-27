// Mengimpor hook React untuk meng-cache perhitungan array dan daftar kunci nonaktif.
import { useMemo } from 'react';
// Mengimpor komponen Select dan ListBox dari HeroUI v3 (berbasis React Aria).
import { ListBox, Select } from '@heroui/react';

// Nilai pengganti internal agar opsi kosong nyata (mis. "Tanpa kategori") bisa dipilih di React Aria.
const EMPTY_SENTINEL = '__FIN_EMPTY__';

// Komponen dropdown seragam FinTrack agar tombol pemicu dan panel pilihan sama-sama membulat halus.
export default function FinSelect({
  // ID HTML pada tombol pemicu agar terhubung dengan elemen <label htmlFor="...">.
  id,
  // Nilai pilihan aktif saat ini (string).
  value,
  // Callback yang menerima nilai string baru saat pengguna memilih salah satu opsi.
  onChange,
  // Daftar pilihan [{ value, label, description?, colorDot?, disabled? }].
  options = [],
  // Teks petunjuk ketika belum ada nilai yang dipilih.
  placeholder = 'Pilih salah satu...',
  // Label aksesibilitas untuk pembaca layar ketika tidak ada <label> terpisah.
  ariaLabel,
  // Menandai apakah dropdown sedang dinonaktifkan.
  disabled = false,
  // Menandai apakah kolom gagal validasi agar bingkai berwarna merah.
  hasError = false,
  // Menggunakan bentuk kapsul penuh (rounded-full) bila true, atau rounded-xl secara default.
  pill = false,
  // Ukuran padding trigger ('sm' atau 'md').
  size = 'md',
  // Class tambahan opsional untuk pembungkus luar komponen.
  className = '',
}) {
  // Memeriksa apakah daftar opsi memiliki item bernilai string kosong (seperti "Tanpa kategori").
  const hasEmptyOption = useMemo(
    // Mengembalikan true bila salah satu opsi memiliki value kosong.
    () => options.some((opt) => String(opt.value ?? '') === ''),
    // Hitung ulang hanya saat array options berubah.
    [options]
  );

  // Menormalisasi daftar opsi agar setiap item punya key internal yang aman dan non-kosong.
  const normalizedOptions = useMemo(
    // Mengubah nilai kosong menjadi EMPTY_SENTINEL jika hasEmptyOption aktif.
    () =>
      options.map((opt) => {
        // Mengonversi nilai opsi menjadi string yang konsisten.
        const rawValue = String(opt.value ?? '');
        // Mengembalikan objek opsi siap pakai untuk ListBox.Item.
        return {
          // Menyalin seluruh properti tambahan (label, description, colorDot, disabled).
          ...opt,
          // Nilai asli yang akan dikirim balik ke parent saat dipilih.
          rawValue,
          // Kunci unik untuk komponen React Aria.
          itemKey: hasEmptyOption && rawValue === '' ? EMPTY_SENTINEL : rawValue,
        };
      }),
    // Hitung ulang hanya saat opsi atau penanda opsi kosong berubah.
    [options, hasEmptyOption]
  );

  // Menghitung kumpulan itemKey yang tidak boleh dipilih (disabled).
  const disabledKeys = useMemo(
    // Mengambil itemKey dari opsi yang memiliki properti disabled bernilai true.
    () => normalizedOptions.filter((opt) => opt.disabled).map((opt) => opt.itemKey),
    // Hitung ulang hanya saat daftar opsi berubah.
    [normalizedOptions]
  );

  // Menghitung nilai selectedKey yang sesuai untuk dikirim ke <Select value={...}>.
  const rawString = value === null || value === undefined ? '' : String(value);
  // Jika ada opsi kosong nyata, kosong dipetakan ke EMPTY_SENTINEL; jika tidak, kirim null untuk placeholder.
  const selectedKey =
    hasEmptyOption && rawString === '' ? EMPTY_SENTINEL : rawString === '' ? null : rawString;

  // Menerjemahkan key yang dipilih pengguna kembali ke string nilai asli.
  const handleChange = (key) => {
    // Jika pengguna mengosongkan pilihan atau memilih EMPTY_SENTINEL, kirim string kosong.
    if (key === null || key === undefined || String(key) === EMPTY_SENTINEL) {
      // Menjalankan callback parent dengan nilai kosong.
      onChange?.('');
      // Mengakhiri handler lebih awal.
      return;
    }
    // Menjalankan callback parent dengan string key asli.
    onChange?.(String(key));
  };

  // Menentukan radius sudut tombol pemicu sesuai mode kapsul atau rounded-xl standar.
  const triggerRadius = pill ? 'rounded-full' : 'rounded-xl';
  // Menentukan padding vertikal/horizontal tombol pemicu sesuai token standar (md: 44px, text-base di mobile cegah auto-zoom iOS).
  const triggerPadding =
    size === 'sm'
      ? 'min-h-[38px] px-3 py-1.5 text-xs'
      : 'h-11 min-h-[44px] px-3.5 py-2 text-base sm:text-sm';
  // Menentukan gaya bingkai normal atau merah ketika terjadi kesalahan validasi.
  const borderClass = hasError
    ? 'border-expense focus-visible:border-expense data-[focus-visible=true]:border-expense data-[focus-visible=true]:ring-expense/20'
    : 'border-border hover:border-accent/50 data-[focus-visible=true]:border-accent data-[focus-visible=true]:ring-accent/20';

  // Merender komponen HeroUI Select dengan panel popover membulat yang seragam di mode terang/gelap.
  return (
    <Select
      // Memastikan dropdown mengisi penuh lebar wadah kolomnya.
      fullWidth
      // Menggunakan varian secondary yang rata dan cocok di atas permukaan kartu FinTrack.
      variant="secondary"
      // Nilai terkontrol saat ini.
      value={selectedKey}
      // Callback perubahan nilai pilihan.
      onChange={handleChange}
      // Daftar key opsi yang dinonaktifkan (mis. alokasi terkunci target aktif).
      disabledKeys={disabledKeys}
      // Menonaktifkan seluruh kontrol dropdown bila prop disabled true.
      isDisabled={disabled}
      // Status invalid untuk dukungan aksesibilitas React Aria.
      isInvalid={hasError}
      // Teks placeholder saat belum ada pilihan aktif.
      placeholder={placeholder}
      // Label pembaca layar opsional.
      aria-label={ariaLabel}
      // Class pembungkus luar opsional.
      className={className}
    >
      {/* Tombol pemicu dropdown dengan sudut membulat lembut dan transisi fokus halus. */}
      <Select.Trigger
        // ID terhubung ke <label htmlFor="...">.
        id={id}
        // Menyusun tampilan border, latar, dan cincin fokus sesuai tema FinTrack.
        className={`flex w-full items-center justify-between gap-2 border bg-field-background text-left text-foreground shadow-none outline-none transition-colors data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-60 data-[focus-visible=true]:ring-2 ${triggerRadius} ${triggerPadding} ${borderClass}`}
      >
        {/* Menampilkan label opsi terpilih atau teks placeholder redup. */}
        <Select.Value className="truncate font-medium data-[placeholder=true]:font-normal data-[placeholder=true]:text-muted" />
        {/* Ikon panah bawah bawaan HeroUI yang berputar otomatis saat popover terbuka. */}
        <Select.Indicator className="shrink-0 text-muted" />
      </Select.Trigger>

      {/* Panel pilihan melayang dengan sudut membulat konsisten (rounded-2xl), border halus, dan bayangan ringan. */}
      <Select.Popover
        // Selalu buka ke bawah tombol terlebih dahulu (React Aria otomatis flip jika mepet tepi layar).
        placement="bottom"
        // Jarak 6px dari tombol dan tampilan kartu melayang ramah Light/Dark Mode.
        className="z-[90] mt-1.5 rounded-2xl border border-border bg-surface p-1.5 shadow-lg outline-none"
      >
        {/* Daftar opsi yang dapat di-scroll jika jumlah pilihan banyak. */}
        <ListBox className="max-h-60 space-y-0.5 overflow-y-auto p-0.5 outline-none">
          {/* Merender setiap opsi dengan sudut item membulat (rounded-xl). */}
          {normalizedOptions.map((opt) => (
            // Satu baris opsi interaktif di dalam panel popover.
            <ListBox.Item
              // Kunci unik React.
              key={opt.itemKey}
              // ID kunci pilihan React Aria.
              id={opt.itemKey}
              // Teks pencarian ketik cepat (typeahead) & pembaca layar.
              textValue={opt.label}
              // Gaya hover, fokus keyboard, pilihan aktif, dan disabled yang rapi di mode terang/gelap.
              className="flex cursor-pointer items-center justify-between gap-2.5 rounded-xl px-3 py-2 text-sm text-foreground outline-none transition-colors data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-45 data-[focused=true]:bg-surface-secondary data-[hovered=true]:bg-surface-secondary data-[selected=true]:bg-info-soft data-[selected=true]:font-semibold data-[selected=true]:text-accent"
            >
              {/* Wadah kiri berisi titik warna opsional, label utama, dan keterangan tambahan. */}
              <div className="flex min-w-0 items-center gap-2">
                {/* Titik warna opsional untuk identitas kategori atau kantong. */}
                {opt.colorDot && (
                  <span
                    // Bentuk lingkaran kecil agar tidak mengecil saat teks panjang.
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    // Mengisi warna titik sesuai hex kategori/kantong.
                    style={{ backgroundColor: opt.colorDot }}
                  />
                )}
                {/* Teks utama dan keterangan sekunder di bawahnya bila tersedia. */}
                <div className="min-w-0">
                  {/* Label utama opsi yang dipotong rapi bila terlalu panjang. */}
                  <p className="truncate">{opt.label}</p>
                  {/* Keterangan kecil tambahan opsional (mis. saldo atau status kunci). */}
                  {opt.description && (
                    <p className="truncate text-[11px] font-normal text-muted">{opt.description}</p>
                  )}
                </div>
              </div>
              {/* Ikon centang otomatis untuk menandai opsi yang sedang terpilih. */}
              <ListBox.ItemIndicator className="shrink-0 text-accent" />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}
