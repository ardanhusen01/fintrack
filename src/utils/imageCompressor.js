// Kompresi gambar ringan berbasis <canvas> bawaan browser (tanpa library tambahan) & validasi file.
const IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const NON_IMAGE_ALLOWED_TYPES = ['application/pdf'];
const DEFAULT_MAX_NON_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_INPUT_IMAGE_BYTES = 15 * 1024 * 1024; // 15 MB sebelum dikompres

function loadImageElement(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('File gambar tidak dapat dibaca atau rusak.'));
    };
    img.src = url;
  });
}

async function decodeImage(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      return { source: bitmap, width: bitmap.width, height: bitmap.height, close: () => bitmap.close?.() };
    } catch {
      // Fallback ke elemen <img> bila opsi imageOrientation tidak didukung browser lama.
    }
  }
  const img = await loadImageElement(file);
  return { source: img, width: img.naturalWidth || img.width, height: img.naturalHeight || img.height, close: () => {} };
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Validasi & kompresi gambar di sisi klien (default avatar: 512px, WebP 0.8, fallback JPEG).
 * Untuk lampiran gunakan { maxSize: 1280, quality: 0.78 }.
 */
export async function compressImageFile(
  file,
  { maxSize = 512, quality = 0.8, maxResultBytes = 2 * 1024 * 1024 } = {}
) {
  if (!file) {
    throw new Error('Pilih file gambar terlebih dahulu.');
  }
  if (!IMAGE_MIME_TYPES.includes(file.type)) {
    throw new Error('Format foto harus JPG, PNG, atau WEBP.');
  }
  if (file.size > DEFAULT_MAX_INPUT_IMAGE_BYTES) {
    throw new Error('Ukuran file sumber terlalu besar (maksimal 15 MB).');
  }

  const decoded = await decodeImage(file);
  try {
    const longestSide = Math.max(decoded.width, decoded.height);
    const scale = longestSide > maxSize ? maxSize / longestSide : 1;
    const targetW = Math.max(1, Math.round(decoded.width * scale));
    const targetH = Math.max(1, Math.round(decoded.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');
    ctx.drawImage(decoded.source, 0, 0, targetW, targetH);

    // Encode ke WebP; fallback otomatis ke JPEG bila browser tidak mendukung WebP di toBlob.
    let blob = await canvasToBlob(canvas, 'image/webp', quality);
    let mimeType = 'image/webp';
    let ext = 'webp';

    if (!blob || blob.type !== 'image/webp') {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      mimeType = 'image/jpeg';
      ext = 'jpg';
    }

    if (!blob) {
      throw new Error('Gagal mengompres gambar. Coba gunakan foto lain.');
    }

    // Jika hasil kompres malah lebih besar dari file asli yang sudah kecil & sesuai resolusi, pakai file asli.
    if (blob.size >= file.size && scale === 1 && file.size <= maxResultBytes) {
      const origExt =
        file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
      return { file, ext: origExt, mimeType: file.type, compressed: false };
    }

    if (blob.size > maxResultBytes) {
      throw new Error('Ukuran gambar setelah kompresi masih melebihi batas 2 MB.');
    }

    const baseName = (file.name || 'image').replace(/\.[^.]+$/, '');
    const compressedFile = new File([blob], `${baseName}.${ext}`, { type: mimeType });
    return { file: compressedFile, ext, mimeType, compressed: true };
  } finally {
    decoded.close();
  }
}

/**
 * Validasi file non-gambar (mis. lampiran PDF) agar tidak membebani kuota Storage.
 */
export function validateNonImageFile(
  file,
  { allowedTypes = NON_IMAGE_ALLOWED_TYPES, maxBytes = DEFAULT_MAX_NON_IMAGE_BYTES } = {}
) {
  if (!file) {
    throw new Error('Pilih file terlebih dahulu.');
  }
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Format file tidak didukung. Gunakan PDF.');
  }
  if (file.size > maxBytes) {
    const mb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`Ukuran file maksimal ${mb} MB.`);
  }
  return true;
}
