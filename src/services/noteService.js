// Mengimpor library jsPDF untuk membuat dokumen PDF catatan keuangan.
import { jsPDF } from 'jspdf';
// Mengimpor library xlsx untuk membuat file Excel catatan keuangan.
import * as XLSX from 'xlsx';
// Mengimpor koneksi database Supabase tunggal.
import { supabase } from '../lib/supabaseClient';
// Mengimpor formatter nominal rupiah dan tanggal Indonesia.
import { formatCurrency, formatDate } from '../utils/formatters';

// Menghitung ringkasan pemasukan, pengeluaran, dan selisih dari daftar item catatan.
export function summarizeNoteItems(items) {
  // Akumulator total pemasukan catatan.
  let totalIncome = 0;
  // Akumulator total pengeluaran catatan.
  let totalExpense = 0;

  // Menjumlahkan setiap item berdasarkan jenisnya.
  for (const item of items || []) {
    // Mengubah nominal ke angka aman (default 0 bila kosong).
    const amount = Number(item.amount) || 0;
    // Tambahkan ke pemasukan atau pengeluaran sesuai tipe.
    if (item.type === 'income') {
      // Menambah total pemasukan catatan.
      totalIncome += amount;
    } else {
      // Menambah total pengeluaran catatan.
      totalExpense += amount;
    }
  }

  // Mengembalikan total pemasukan, total pengeluaran, dan selisih bersihnya.
  return {
    // Jumlah seluruh item bertipe pemasukan.
    totalIncome,
    // Jumlah seluruh item bertipe pengeluaran.
    totalExpense,
    // Selisih bersih antara pemasukan dan pengeluaran catatan.
    difference: totalIncome - totalExpense,
  };
}

// Mengambil seluruh catatan keuangan milik user (terpisah 100% dari saldo Kantong/Alokasi).
export async function fetchFinancialNotes(userId) {
  // Mengambil header catatan dan item catatan secara paralel agar lebih cepat.
  const [notesRes, itemsRes] = await Promise.all([
    // Query pertama: mengambil daftar kepala catatan keuangan milik pengguna.
    supabase
      // Memilih tabel financial_notes.
      .from('financial_notes')
      // Memilih kolom informasi dasar catatan.
      .select('id, title, period_start, period_end, description, created_at, updated_at')
      // Membatasi hasil hanya milik pengguna yang sedang login.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengurutkan dari tanggal mulai periode terbaru.
      .order('period_start', { ascending: false })
      // Bila periode sama, urutkan dari waktu pembuatan terbaru.
      .order('created_at', { ascending: false }),
    // Query kedua: mengambil tipe dan nominal item untuk menghitung ringkasan tiap catatan.
    supabase
      // Memilih tabel financial_note_items.
      .from('financial_note_items')
      // Hanya mengambil kolom yang diperlukan untuk perhitungan angka ringkas.
      .select('id, note_id, type, amount')
      // Membatasi hanya item milik pengguna ini.
      .eq('user_id', userId),
  ]);

  // Melempar error jika query header catatan gagal.
  if (notesRes.error) throw notesRes.error;
  // Melempar error jika query item catatan gagal.
  if (itemsRes.error) throw itemsRes.error;

  // Mengelompokkan item berdasarkan note_id pemiliknya memakai Map agar cepat.
  const itemsByNote = new Map();
  // Memproses tiap baris item ringkas.
  for (const item of itemsRes.data || []) {
    // Jika catatan ini belum memiliki array penampung, buat array kosong baru.
    if (!itemsByNote.has(item.note_id)) {
      // Inisialisasi wadah daftar item untuk note_id tersebut.
      itemsByNote.set(item.note_id, []);
    }
    // Memasukkan item ke kelompok catatan pemiliknya.
    itemsByNote.get(item.note_id).push(item);
  }

  // Menggabungkan catatan dengan ringkasan angka masing-masing.
  return (notesRes.data || []).map((note) => {
    // Mengambil daftar item milik catatan ini (kosong jika belum ada item).
    const items = itemsByNote.get(note.id) || [];
    // Menghitung total pemasukan, pengeluaran, dan selisihnya.
    const summary = summarizeNoteItems(items);
    // Mengembalikan objek catatan lengkap dengan jumlah item dan angka ringkas.
    return {
      // Menyalin kolom asli header catatan.
      ...note,
      // Menyimpan total baris item di dalam catatan ini.
      itemCount: items.length,
      // Menyisipkan totalIncome, totalExpense, dan difference.
      ...summary,
    };
  });
}

// Mengambil rincian lengkap 1 catatan keuangan beserta seluruh item dan kategori opsionalnya.
export async function fetchFinancialNoteById(userId, noteId) {
  // Menjalankan 3 query secara paralel agar halaman detail catatan cepat dimuat.
  const [noteRes, itemsRes, catsRes] = await Promise.all([
    // Query pertama: mengambil satu header catatan sesuai id dan pemiliknya.
    supabase
      // Memilih tabel financial_notes.
      .from('financial_notes')
      // Memilih kolom lengkap catatan.
      .select('id, title, period_start, period_end, description, created_at, updated_at')
      // Memfilter berdasarkan id catatan.
      .eq('id', noteId)
      // Memastikan hanya milik pengguna ini.
      .eq('user_id', userId)
      .is('deleted_at', null)
      // Mengembalikan null jika catatan tidak ditemukan.
      .maybeSingle(),
    // Query kedua: mengambil seluruh baris item di dalam catatan ini.
    supabase
      // Memilih tabel financial_note_items.
      .from('financial_note_items')
      // Memilih seluruh kolom rincian item.
      .select('id, note_id, name, type, amount, item_date, category_id, notes, created_at')
      // Membatasi item hanya untuk catatan ini.
      .eq('note_id', noteId)
      // Memastikan hanya milik pengguna ini.
      .eq('user_id', userId)
      // Mengurutkan kronologis berdasarkan tanggal item.
      .order('item_date', { ascending: true })
      // Bila tanggal sama, urutkan sesuai urutan input.
      .order('created_at', { ascending: true }),
    // Query ketiga: mengambil daftar kategori untuk menempelkan label kategori opsional.
    supabase
      // Memilih tabel categories.
      .from('categories')
      // Memilih kolom identitas kategori.
      .select('id, name, type, icon, color')
      // Membatasi hanya milik pengguna ini.
      .eq('user_id', userId),
  ]);

  // Melempar error bila query header catatan gagal.
  if (noteRes.error) throw noteRes.error;
  // Jika catatan tidak ditemukan, kembalikan null.
  if (!noteRes.data) return null;
  // Melempar error bila query daftar item gagal.
  if (itemsRes.error) throw itemsRes.error;
  // Melempar error bila query daftar kategori gagal.
  if (catsRes.error) throw catsRes.error;

  // Membuat peta kategori agar nama kategori opsional mudah ditemukan (O(1)).
  const categoryMap = new Map((catsRes.data || []).map((c) => [c.id, c]));
  // Memperkaya setiap item catatan dengan objek kategori.
  const items = (itemsRes.data || []).map((item) => ({
    // Menyalin semua kolom asli item.
    ...item,
    // Memastikan nominal bertipe angka aman.
    amount: Number(item.amount) || 0,
    // Menempelkan data kategori jika item memiliki category_id.
    category: item.category_id ? categoryMap.get(item.category_id) || null : null,
  }));

  // Mengembalikan catatan lengkap beserta hasil ringkasan.
  return {
    // Menyalin kolom asli catatan.
    ...noteRes.data,
    // Daftar item yang sudah dilengkapi objek kategori.
    items,
    // Menambahkan totalIncome, totalExpense, dan difference.
    ...summarizeNoteItems(items),
  };
}

// Menyimpan catatan baru atau memperbarui catatan lama beserta seluruh daftar itemnya.
export async function saveFinancialNote(userId, noteId, noteData, items) {
  // Menyimpan ID catatan aktif (baru atau hasil edit).
  let savedNoteId = noteId;

  // Cabang jika sedang memperbarui catatan lama.
  if (noteId) {
    // Mengubah header catatan dan memperbarui waktu updated_at.
    const { error: updateError } = await supabase
      // Memilih tabel financial_notes.
      .from('financial_notes')
      // Mengirim data header catatan terbaru.
      .update({
        // Judul catatan tanpa spasi di ujung.
        title: noteData.title.trim(),
        // Tanggal awal periode catatan.
        period_start: noteData.periodStart,
        // Tanggal akhir periode catatan.
        period_end: noteData.periodEnd,
        // Deskripsi opsional (disimpan null jika kosong).
        description: noteData.description?.trim() || null,
        // Menandai waktu pembaruan terakhir dalam format ISO.
        updated_at: new Date().toISOString(),
      })
      // Menargetkan catatan sesuai id.
      .eq('id', noteId)
      // Memastikan hanya pemilik catatan yang dapat mengubah.
      .eq('user_id', userId);

    // Melempar error jika gagal update header catatan.
    if (updateError) throw updateError;

    // Menghapus item lama agar dapat disinkronkan ulang dengan daftar item terbaru.
    const { error: clearError } = await supabase
      // Memilih tabel financial_note_items.
      .from('financial_note_items')
      // Menghapus seluruh item lama catatan ini.
      .delete()
      // Membatasi penghapusan pada catatan yang sedang diedit.
      .eq('note_id', noteId)
      // Memastikan hanya milik pengguna ini.
      .eq('user_id', userId);

    // Melempar error jika gagal menyinkronkan ulang item.
    if (clearError) throw clearError;
  } else {
    // Menyisipkan header catatan baru ke tabel financial_notes.
    const { data: insertedNote, error: insertError } = await supabase
      // Memilih tabel financial_notes.
      .from('financial_notes')
      // Mengirim kolom header catatan baru.
      .insert({
        // Pemilik catatan.
        user_id: userId,
        // Judul catatan tanpa spasi di ujung.
        title: noteData.title.trim(),
        // Tanggal mulai periode.
        period_start: noteData.periodStart,
        // Tanggal selesai periode.
        period_end: noteData.periodEnd,
        // Deskripsi opsional (null jika kosong).
        description: noteData.description?.trim() || null,
      })
      // Meminta ID catatan yang baru dibuat.
      .select('id')
      // Mengharapkan satu baris hasil.
      .single();

    // Melempar error jika gagal membuat catatan baru.
    if (insertError) throw insertError;
    // Menyimpan ID catatan yang baru dibuat.
    savedNoteId = insertedNote.id;
  }

  // Jika pengguna menambahkan minimal 1 item, simpan seluruh item ke tabel financial_note_items.
  if (Array.isArray(items) && items.length > 0) {
    // Membentuk payload baris item sesuai kolom database.
    const itemPayload = items.map((item) => ({
      // Menghubungkan item ke header catatan terkait.
      note_id: savedNoteId,
      // Menyimpan pemilik item.
      user_id: userId,
      // Nama item tanpa spasi di ujung.
      name: item.name.trim(),
      // Tipe item ('income' atau 'expense').
      type: item.type,
      // Nominal item dalam bentuk angka.
      amount: Number(item.amount),
      // Tanggal terjadinya item.
      item_date: item.item_date,
      // ID kategori opsional (null jika tidak dipilih).
      category_id: item.category_id || null,
      // Keterangan tambahan opsional (null jika kosong).
      notes: item.notes?.trim() || null,
    }));

    // Menyisipkan seluruh item sekaligus dalam 1 panggilan INSERT.
    const { error: itemsError } = await supabase
      // Memilih tabel financial_note_items.
      .from('financial_note_items')
      // Mengirim array seluruh baris item.
      .insert(itemPayload);

    // Melempar error bila gagal menyimpan item catatan.
    if (itemsError) throw itemsError;
  }

  // Mengembalikan ID catatan yang berhasil disimpan.
  return savedNoteId;
}

// Menghapus catatan keuangan (seluruh item ikut terhapus otomatis oleh ON DELETE CASCADE).
export async function deleteFinancialNote(userId, noteId) {
  // Mengirim perintah DELETE ke Supabase.
  const { error } = await supabase
    // Memilih tabel financial_notes.
    .from('financial_notes')
    // Menjalankan penghapusan catatan.
    .delete()
    // Menargetkan catatan sesuai id.
    .eq('id', noteId)
    // Memastikan hanya pemilik yang bisa menghapus.
    .eq('user_id', userId);

  // Melempar error bila penghapusan gagal.
  if (error) throw error;
}

// Cache in-memory agar logo resmi FinTrack hanya diunduh & dikonversi ke Data URL satu kali.
let cachedPdfLogoAsset = null;

// Memuat public/fintrack-logo.png menjadi Base64 Data URL + rasio dimensi asli secara aman (desktop/Android/iOS PWA).
async function loadOfficialPdfLogo() {
  if (cachedPdfLogoAsset) return cachedPdfLogoAsset;

  const response = await fetch('/fintrack-logo.png', { cache: 'force-cache' });
  if (!response.ok) {
    throw new Error('Gagal memuat logo FinTrack.');
  }
  const blob = await response.blob();

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca data logo.'));
    reader.readAsDataURL(blob);
  });

  if (!dataUrl) {
    throw new Error('Data URL logo kosong.');
  }

  // Baca dimensi asli gambar untuk mengunci aspect ratio agar tidak pernah gepeng di PDF.
  const aspectRatio = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = img.naturalWidth || 1024;
      const h = img.naturalHeight || 1024;
      resolve(w / h);
    };
    img.onerror = () => resolve(1);
    img.src = dataUrl;
  });

  cachedPdfLogoAsset = { dataUrl, aspectRatio };
  return cachedPdfLogoAsset;
}

// Mengekspor satu catatan keuangan ke file PDF atau Excel (.xlsx) sesuai pilihan pengguna.
export async function exportFinancialNoteToFile(
  note,
  { format = 'pdf', includeDescription = true, includeItems = true } = {},
  dateFormat = 'DD/MM/YYYY'
) {
  // Membersihkan nama file agar hanya berisi huruf kecil, angka, dan tanda hubung yang aman.
  const safeTitle = String(note.title || 'catatan')
    // Mengubah semua huruf menjadi kecil.
    .toLowerCase()
    // Mengganti karakter selain huruf/angka dengan tanda hubung.
    .replace(/[^a-z0-9]+/g, '-')
    // Membuang tanda hubung di awal atau akhir string.
    .replace(/^-|-$/g, '');

  // Cabang jika pengguna memilih ekspor Excel (.xlsx).
  if (format === 'xlsx') {
    // Membuat baris ringkasan atas file Excel.
    const summaryRows = [
      // Baris judul catatan.
      { Keterangan: 'Judul Catatan', Nilai: note.title },
      // Baris rentang periode yang sudah diformat.
      {
        Keterangan: 'Periode',
        Nilai: `${formatDate(note.period_start, dateFormat)} - ${formatDate(
          note.period_end,
          dateFormat
        )}`,
      },
      // Penegasan bahwa catatan terpisah dari saldo nyata.
      { Keterangan: 'Jenis', Nilai: 'Catatan Terpisah (Tidak memengaruhi saldo Kantong)' },
      // Menyisipkan baris deskripsi hanya jika opsi diaktifkan dan deskripsi tersedia.
      ...(includeDescription && note.description
        ? [{ Keterangan: 'Deskripsi', Nilai: note.description }]
        : []),
      // Baris total pemasukan berupa angka mentah agar mudah dijumlah di Excel.
      { Keterangan: 'Total Pemasukan', Nilai: Number(note.totalIncome) || 0 },
      // Baris total pengeluaran berupa angka mentah.
      { Keterangan: 'Total Pengeluaran', Nilai: Number(note.totalExpense) || 0 },
      // Baris selisih bersih catatan.
      { Keterangan: 'Selisih', Nilai: Number(note.difference) || 0 },
    ];

    // Membuat buku kerja (workbook) Excel baru yang kosong.
    const workbook = XLSX.utils.book_new();
    // Menambahkan tab Ringkasan berisi tabel summaryRows.
    XLSX.utils.book_append_sheet(
      workbook,
      XLSX.utils.json_to_sheet(summaryRows),
      'Ringkasan'
    );

    // Jika opsi sertakan rincian item aktif, buat tab Daftar Item.
    if (includeItems) {
      // Memetakan setiap item catatan menjadi baris tabel Excel.
      const itemRows = (note.items || []).map((item) => ({
        // Tanggal item sesuai format preferensi pengguna.
        Tanggal: formatDate(item.item_date, dateFormat),
        // Nama rincian item.
        'Nama Item': item.name,
        // Label jenis dalam Bahasa Indonesia.
        Jenis: item.type === 'income' ? 'Pemasukan' : 'Pengeluaran',
        // Nama kategori opsional atau tanda strip.
        Kategori: item.category?.name || '-',
        // Nominal item berupa angka agar dapat diolah rumus Excel.
        'Nominal (Rp)': Number(item.amount) || 0,
        // Catatan tambahan item atau tanda strip.
        Catatan: item.notes || '-',
      }));
      // Menambahkan tab Daftar Item ke workbook.
      XLSX.utils.book_append_sheet(
        workbook,
        XLSX.utils.json_to_sheet(itemRows),
        'Daftar Item'
      );
    }

    // Mengunduh file Excel langsung ke perangkat pengguna.
    XLSX.writeFile(workbook, `catatan-${safeTitle || 'fintrack'}.xlsx`);
    // Mengakhiri fungsi agar tidak lanjut membuat file PDF.
    return;
  }

  // Cabang jika pengguna memilih ekspor PDF menggunakan jsPDF bergaya visual resmi FinTrack.
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  // Lebar dan tinggi halaman A4 dalam satuan point (pt).
  const pageWidth = doc.internal.pageSize.getWidth();
  // Tinggi total halaman A4.
  const pageHeight = doc.internal.pageSize.getHeight();
  // Margin horizontal kiri dan kanan dokumen.
  const marginX = 40;
  // Lebar bersih area konten cetak.
  const contentWidth = pageWidth - marginX * 2;
  // Batas bawah aman sebelum area footer minimalis.
  const footerSafeBottom = pageHeight - 58;

  // Format tanggal dan jam cetak dalam Bahasa Indonesia agar jelas kapan laporan dibuat.
  const now = new Date();
  // Menyusun waktu cetak format DD/MM/YYYY HH:mm.
  const printedAt = `${String(now.getDate()).padStart(2, '0')}/${String(
    now.getMonth() + 1
  ).padStart(2, '0')}/${now.getFullYear()} ${String(now.getHours()).padStart(
    2,
    '0'
  )}:${String(now.getMinutes()).padStart(2, '0')}`;
  // Menyusun teks periode aktif sesuai preferensi format tanggal pengguna.
  const periodText = `${formatDate(note.period_start, dateFormat)} s.d. ${formatDate(
    note.period_end,
    dateFormat
  )}`;

  // 0. KOP MEREK RESMI DI ATAS KERTAS PUTIH — Logo resmi fintrack-logo.png (navy/biru/hijau tajam di putih) + wordmark FinTrack.
  let logoAsset = null;
  try {
    logoAsset = await loadOfficialPdfLogo();
  } catch {
    // Fallback aman: tetap lanjutkan pembuatan PDF dengan wordmark teks bila logo gagal dimuat.
    logoAsset = null;
  }

  const brandTopY = 28;
  const logoHeight = 26;
  let wordmarkX = marginX;

  if (logoAsset?.dataUrl) {
    const logoWidth = logoHeight * (logoAsset.aspectRatio || 1);
    doc.addImage(logoAsset.dataUrl, 'PNG', marginX, brandTopY, logoWidth, logoHeight, undefined, 'FAST');
    wordmarkX = marginX + logoWidth + 8;
  }

  // Wordmark Fin (#142B4A) + Track (#16A36A) sejajar tengah vertikal terhadap ikon logo.
  const wordmarkBaselineY = brandTopY + 18;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(20, 43, 74);
  doc.text('Fin', wordmarkX, wordmarkBaselineY);
  const finTextWidth = doc.getTextWidth('Fin');
  doc.setTextColor(22, 163, 106);
  doc.text('Track', wordmarkX + finTextWidth, wordmarkBaselineY);

  // Label jenis dokumen sejajar kanan pada kop merek.
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text('Catatan Keuangan Terpisah', marginX + contentWidth, wordmarkBaselineY - 1, {
    align: 'right',
  });

  // Garis pemisah tipis antara kop merek dan kartu judul laporan.
  const dividerY = brandTopY + logoHeight + 10;
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.75);
  doc.line(marginX, dividerY, marginX + contentWidth, dividerY);

  // Menyiapkan judul catatan agar terbungkus rapi jika terlalu panjang.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  // Membungkus judul sesuai lebar dalam kartu header navy (dikurangi padding kiri-kanan).
  const titleLines = doc.splitTextToSize(note.title || 'Catatan Keuangan', contentWidth - 44);
  // Menghitung tinggi dinamis blok Header Navy Vault berdasarkan jumlah baris judul.
  const headerHeight = 46 + titleLines.length * 20;
  // Posisi atas awal kartu header dengan jarak bersih dari kop logo.
  const headerY = dividerY + 12;

  // 1. HEADER LAPORAN — Signature Navy Vault (#142B4A) dengan sudut membulat lembut.
  doc.setFillColor(20, 43, 74);
  // Menggambar latar kartu navy penuh.
  doc.roundedRect(marginX, headerY, contentWidth, headerHeight, 10, 10, 'F');
  // Aksen pita biru tipis (#2563EB) di sisi kiri judul.
  doc.setFillColor(37, 99, 235);
  doc.roundedRect(marginX + 18, headerY + 16, 4, Math.max(18, titleLines.length * 18), 2, 2, 'F');

  // Mencetak judul utama catatan berukuran besar putih tebal.
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text(titleLines, marginX + 30, headerY + 31);

  // Mencetak baris periode aktif di kiri bawah dan tanggal cetak di kanan bawah header.
  const metaY = headerY + headerHeight - 14;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(`Periode: ${periodText}`, marginX + 30, metaY);
  doc.text(`Dicetak: ${printedAt}`, marginX + contentWidth - 20, metaY, { align: 'right' });

  // Menggeser kursor vertikal ke bawah kartu header.
  let y = headerY + headerHeight + 16;

  // Catatan deskripsi opsional di dalam kotak lembut bergaris tipis.
  if (includeDescription && note.description) {
    // Mengatur font deskripsi sebelum menghitung tinggi kotak.
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    // Membungkus teks deskripsi agar muat di dalam kotak.
    const descLines = doc.splitTextToSize(note.description, contentWidth - 28);
    // Menghitung tinggi kotak deskripsi.
    const descBoxH = descLines.length * 13 + 18;
    // Menggambar kotak deskripsi abu-abu sangat lembut dengan border tipis.
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.roundedRect(marginX, y, contentWidth, descBoxH, 8, 8, 'FD');
    // Mencetak baris deskripsi berwarna slate gelap.
    doc.setTextColor(71, 85, 105);
    doc.text(descLines, marginX + 14, y + 19);
    // Menggeser kursor ke bawah kotak deskripsi.
    y += descBoxH + 14;
  }

  // 2. RINGKASAN KPI 3 KOLOM — Unified Hairline Ledger.
  const kpiHeight = 60;
  // Lebar masing-masing dari 3 kolom KPI.
  const kpiColW = contentWidth / 3;
  // Menggambar bingkai putih membulat tipis untuk ketiga KPI menyatu.
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.75);
  doc.roundedRect(marginX, y, contentWidth, kpiHeight, 9, 9, 'FD');
  // Menggambar dua garis pemisah vertikal tipis antar kolom KPI.
  doc.line(marginX + kpiColW, y + 10, marginX + kpiColW, y + kpiHeight - 10);
  doc.line(marginX + kpiColW * 2, y + 10, marginX + kpiColW * 2, y + kpiHeight - 10);

  // Helper kecil untuk menggambar satu sel KPI di dalam strip ringkasan.
  const drawKpiCell = (colIndex, label, valueText, rgb) => {
    // Koordinat kiri sel KPI ke-n.
    const cellX = marginX + kpiColW * colIndex + 14;
    // Label kecil redup di baris atas.
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    doc.text(label, cellX, y + 23);
    // Nominal besar tebal berwarna aksen di baris bawah.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(rgb[0], rgb[1], rgb[2]);
    doc.text(valueText, cellX, y + 43);
  };

  // Menggambar kolom 1: Total Pemasukan (hijau #16A36A).
  drawKpiCell(0, 'Total Pemasukan', formatCurrency(note.totalIncome), [22, 163, 106]);
  // Menggambar kolom 2: Total Pengeluaran (merah #DC5252).
  drawKpiCell(1, 'Total Pengeluaran', formatCurrency(note.totalExpense), [220, 82, 82]);
  // Menentukan warna & tanda '+' untuk kolom 3: Selisih Arus Kas.
  const diffColor =
    note.difference > 0 ? [22, 163, 106] : note.difference < 0 ? [220, 82, 82] : [20, 43, 74];
  // Menggambar kolom 3: Selisih Arus Kas.
  drawKpiCell(
    2,
    'Selisih Arus Kas',
    `${note.difference > 0 ? '+' : ''}${formatCurrency(note.difference)}`,
    diffColor
  );

  // Keterangan kecil di bawah strip KPI menegaskan catatan terpisah dari saldo nyata.
  y += kpiHeight + 12;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(100, 116, 139);
  doc.text('Catatan terpisah — nominal di atas tidak memengaruhi saldo Kantong maupun Alokasi.', marginX, y);
  // Menambah jarak sebelum bagian tabel rincian.
  y += 20;

  // 3. TABEL RINCIAN BERSIH — Satu kartu membulat utuh (token radius, border, & warna selaras kartu KPI di atas).
  if (includeItems) {
    // Token visual disamakan persis dengan kartu Ringkasan KPI (radius 9pt, border #E2E8F0 0.75pt).
    const tableRadius = 9;
    const tableHeaderH = 26;
    const lastRowBottomPad = 4;

    // Koordinat awal tiap kolom tabel agar sejajar rapi dan angka nominal rata kanan.
    const colDateX = marginX + 12;
    const colNameX = marginX + 80;
    const colCatX = marginX + 266;
    const colStatusX = marginX + 356;
    const colAmountRightX = marginX + contentWidth - 12;

    // Subjudul bagian tabel beserta jumlah baris item.
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(20, 43, 74);
    doc.text(`Rincian Item (${note.items?.length || 0})`, marginX, y);
    y += 10;

    // Jika belum ada item di dalam catatan, tampilkan kotak pesan kosong yang rapi (radius 9pt selaras KPI).
    if (!note.items || note.items.length === 0) {
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.75);
      doc.roundedRect(marginX, y, contentWidth, 44, tableRadius, tableRadius, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.5);
      doc.setTextColor(100, 116, 139);
      doc.text('Belum ada item yang dicatat pada periode ini.', marginX + contentWidth / 2, y + 26, {
        align: 'center',
      });
    } else {
      // Hitung ukuran baris lebih dulu agar setiap halaman punya kartu tabel membulat utuh.
      const preparedRows = note.items.map((item, index) => {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        const nameLines = doc.splitTextToSize(String(item.name || '-'), 174);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        const noteLines = item.notes ? doc.splitTextToSize(String(item.notes), 174) : [];
        const baseHeight = Math.max(
          28,
          12 + nameLines.length * 11.5 + (noteLines.length > 0 ? noteLines.length * 9.5 + 2 : 0)
        );
        return { item, index, nameLines, noteLines, baseHeight };
      });

      // Bagi baris ke dalam fragmen per halaman (memperhitungkan ruang aman footer & padding baris terakhir).
      const pageChunks = [];
      let currentChunk = [];
      let chunkStartY = y;
      let cursorY = chunkStartY + tableHeaderH;

      preparedRows.forEach((row) => {
        const neededH = row.baseHeight + lastRowBottomPad;
        if (cursorY + neededH > footerSafeBottom) {
          if (currentChunk.length > 0) {
            pageChunks.push({ startY: chunkStartY, rows: currentChunk, isContinuation: pageChunks.length > 0 });
            currentChunk = [];
          }
          chunkStartY = 48;
          cursorY = chunkStartY + tableHeaderH;
        }
        currentChunk.push(row);
        cursorY += row.baseHeight;
      });

      if (currentChunk.length > 0) {
        pageChunks.push({ startY: chunkStartY, rows: currentChunk, isContinuation: pageChunks.length > 0 });
      }

      // Render tiap fragmen halaman sebagai satu kartu membulat utuh (keempat sudut radius 9pt).
      pageChunks.forEach((chunk, chunkIdx) => {
        const startsOnNewPage = chunkIdx > 0 || chunk.startY === 48 && chunk.startY !== y;
        if (startsOnNewPage) {
          doc.addPage();
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(20, 43, 74);
          doc.text(`FinTrack  ·  ${note.title || 'Catatan Keuangan'}`, marginX, 34);
        }

        const cardTopY = chunk.startY;
        const rowsWithHeights = chunk.rows.map((row, rIdx) => ({
          ...row,
          height: row.baseHeight + (rIdx === chunk.rows.length - 1 ? lastRowBottomPad : 0),
        }));
        const totalCardH =
          tableHeaderH + rowsWithHeights.reduce((sum, r) => sum + r.height, 0);

        // 3a. Latar putih kartu penuh (membulat di keempat sudut).
        doc.setFillColor(255, 255, 255);
        doc.roundedRect(marginX, cardTopY, contentWidth, totalCardH, tableRadius, tableRadius, 'F');

        // 3b. Fill header abu-abu: membulat HANYA di sudut kiri/kanan atas, sambungan bawah lurus rata.
        doc.setFillColor(241, 245, 249);
        doc.roundedRect(marginX, cardTopY, contentWidth, tableHeaderH, tableRadius, tableRadius, 'F');
        doc.rect(marginX, cardTopY + tableRadius, contentWidth, tableHeaderH - tableRadius, 'F');

        // Teks judul kolom header.
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(20, 43, 74);
        const headerTextY = cardTopY + 16;
        doc.text('Tanggal', colDateX, headerTextY);
        doc.text('Rincian Item', colNameX, headerTextY);
        doc.text('Kategori', colCatX, headerTextY);
        doc.text('Jenis', colStatusX, headerTextY);
        doc.text('Nominal (Rp)', colAmountRightX, headerTextY, { align: 'right' });

        // Garis horizontal tipis pemisah header dan baris data pertama.
        doc.setDrawColor(203, 213, 225);
        doc.setLineWidth(0.6);
        doc.line(marginX, cardTopY + tableHeaderH, marginX + contentWidth, cardTopY + tableHeaderH);

        // 3c. Baris-baris data (zebra fill baris terakhir mengikuti radius sudut bawah agar tidak bocor).
        let rowY = cardTopY + tableHeaderH;
        rowsWithHeights.forEach((row, rIdx) => {
          const { item, index, nameLines, noteLines, height: rowHeight } = row;
          const isLastInCard = rIdx === rowsWithHeights.length - 1;

          if (index % 2 === 1) {
            doc.setFillColor(248, 250, 252);
            if (isLastInCard) {
              // Sudut bawah membulat 9pt & sudut atas rata agar tidak keluar dari border kartu.
              doc.roundedRect(marginX, rowY, contentWidth, rowHeight, tableRadius, tableRadius, 'F');
              doc.rect(marginX, rowY, contentWidth, tableRadius, 'F');
            } else {
              doc.rect(marginX, rowY, contentWidth, rowHeight, 'F');
            }
          }

          // Kolom 1: Tanggal item.
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(100, 116, 139);
          doc.text(formatDate(item.item_date, dateFormat), colDateX, rowY + 17);

          // Kolom 2: Nama item beserta catatan tambahan kecil di bawahnya bila tersedia.
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(15, 23, 42);
          doc.text(nameLines, colNameX, rowY + 16);
          if (noteLines.length > 0) {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(7.5);
            doc.setTextColor(100, 116, 139);
            doc.text(noteLines, colNameX, rowY + 16 + nameLines.length * 11);
          }

          // Kolom 3: Kategori opsional (dipotong rapi bila terlalu panjang).
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(71, 85, 105);
          doc.text(String(item.category?.name || '-').slice(0, 17), colCatX, rowY + 17);

          // Kolom 4: Pil status berwarna lembut (hijau Pemasukan / merah Pengeluaran).
          const isIncome = item.type === 'income';
          if (isIncome) {
            doc.setFillColor(236, 253, 245);
          } else {
            doc.setFillColor(254, 242, 242);
          }
          doc.roundedRect(colStatusX, rowY + 7, 58, 14, 7, 7, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(isIncome ? 22 : 220, isIncome ? 163 : 82, isIncome ? 106 : 82);
          doc.text(isIncome ? 'Pemasukan' : 'Pengeluaran', colStatusX + 29, rowY + 16.5, {
            align: 'center',
          });

          // Kolom 5: Nominal Rupiah rata kanan berwarna senada (+ hijau / - merah).
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.setTextColor(isIncome ? 22 : 220, isIncome ? 163 : 82, isIncome ? 106 : 82);
          doc.text(
            `${isIncome ? '+' : '-'}${formatCurrency(item.amount)}`,
            colAmountRightX,
            rowY + 17,
            { align: 'right' }
          );

          // Garis pemisah horizontal tipis hanya ANTAR baris (tidak di bawah baris terakhir).
          if (!isLastInCard) {
            doc.setDrawColor(226, 232, 240);
            doc.setLineWidth(0.5);
            doc.line(marginX, rowY + rowHeight, marginX + contentWidth, rowY + rowHeight);
          }

          rowY += rowHeight;
        });

        // 3d. Border luar kartu membulat utuh (keempat sudut radius 9pt, #E2E8F0, 0.75pt) menutup tabel rapi.
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(0.75);
        doc.roundedRect(marginX, cardTopY, contentWidth, totalCardH, tableRadius, tableRadius, 'S');
      });
    }
  }

  // 4. FOOTER MINIMALIS pada setiap halaman dokumen (tanpa klaim teks yang tidak diminta).
  const totalPages = doc.getNumberOfPages();
  // Menambahkan footer di seluruh halaman dari halaman 1 hingga halaman terakhir.
  for (let page = 1; page <= totalPages; page += 1) {
    // Berpindah ke halaman target.
    doc.setPage(page);
    // Garis pemisah tipis di atas footer.
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.6);
    doc.line(marginX, pageHeight - 40, marginX + contentWidth, pageHeight - 40);
    // Huruf reguler kecil abu-abu untuk teks footer.
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(100, 116, 139);
    // Teks halus pembuat dokumen di sisi kiri.
    doc.text('Dibuat dengan FinTrack · © 2026 FinTrack Indonesia', marginX, pageHeight - 25);
    // Nomor halaman di sisi kanan.
    doc.text(`Halaman ${page} dari ${totalPages}`, marginX + contentWidth, pageHeight - 25, {
      align: 'right',
    });
  }

  // Mengunduh file PDF langsung ke komputer pengguna.
  doc.save(`catatan-${safeTitle || 'fintrack'}.pdf`);
}
