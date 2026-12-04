import { apiRequest } from '../config/api';

/**
 * Memotong dan mengompres file gambar menjadi format persegi (1:1) JPEG
 * @param {File} file
 * @param {number} maxDimension
 * @param {number} quality
 * @returns {Promise<string>} dataUrl (base64)
 */
export const cropAndCompressImage = (file, maxDimension = 320, quality = 0.85) => {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      return reject(new Error('File yang dipilih harus berupa file gambar (JPG, PNG, atau WebP).'));
    }

    if (file.size > 10 * 1024 * 1024) {
      return reject(new Error('Ukuran file terlalu besar. Maksimal 10MB sebelum kompresi.'));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = (event) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format file gambar tidak valid atau rusak.'));
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d');

          const size = Math.min(img.width, img.height);
          const startX = (img.width - size) / 2;
          const startY = (img.height - size) / 2;

          const outputSize = Math.min(maxDimension, size);
          canvas.width = outputSize;
          canvas.height = outputSize;

          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, startX, startY, size, size, 0, 0, outputSize, outputSize);

          const dataUrl = canvas.toDataURL('image/jpeg', quality);
          resolve(dataUrl);
        } catch (canvasErr) {
          reject(canvasErr);
        }
      };
      img.src = event.target.result;
    };

    reader.readAsDataURL(file);
  });
};

const dataUrlToBlob = async (dataUrl) => {
  const res = await fetch(dataUrl);
  return await res.blob();
};

/**
 * Mengunggah foto profil ke server Express (/api/auth/profile/photo)
 * dengan fallback ke compressed Data URL jika upload file gagal.
 */
export const uploadProfilePhoto = async (uid, file) => {
  if (!uid) throw new Error('ID Pengguna tidak valid.');

  const compressedDataUrl = await cropAndCompressImage(file, 256, 0.78);

  try {
    const blob = await dataUrlToBlob(compressedDataUrl);
    const formData = new FormData();
    formData.append('photo', blob, `${uid}.jpg`);

    const data = await apiRequest('/api/auth/profile/photo', {
      method: 'POST',
      body: formData,
    });
    return data.photoURL || compressedDataUrl;
  } catch (err) {
    console.warn('Upload file ke backend gagal, menggunakan Data URL terkompresi:', err.message);
    return compressedDataUrl;
  }
};
