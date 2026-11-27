import type { User } from 'firebase/auth';

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const MAX_DIMENSION_PX = 1400;

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export async function prepareLostFoundImage(file: File): Promise<Blob> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image file.');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('Image file must be 10 MB or smaller before optimization.');
  }

  // If image is small enough, inspect dimensions and still resize oversized high-res camera shots
  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode the selected image file.'));
      el.src = bitmapUrl;
    });

    const needsResize = img.naturalWidth > MAX_DIMENSION_PX || img.naturalHeight > MAX_DIMENSION_PX;
    if (!needsResize && file.size <= 1.5 * 1024 * 1024) {
      return file;
    }

    const scale = Math.min(1, MAX_DIMENSION_PX / Math.max(img.naturalWidth, img.naturalHeight));
    const targetWidth = Math.max(1, Math.round(img.naturalWidth * scale));
    const targetHeight = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
    const outType = file.type === 'image/png' && file.size < 2 * 1024 * 1024 ? 'image/png' : 'image/jpeg';
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), outType, 0.84)
    );

    if (!blob) {
      throw new Error('Could not optimize the selected image.');
    }
    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error('Optimized image still exceeds the 5 MB upload limit. Choose a smaller photo.');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

export async function uploadLostFoundImage(file: File, user: User): Promise<string> {
  const preparedBlob = await prepareLostFoundImage(file);
  const idToken = await user.getIdToken();

  const res = await fetch('/api/lost-found/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${idToken}`,
      'Content-Type': preparedBlob.type || file.type || 'image/jpeg',
    },
    body: preparedBlob,
  });

  const payload = (await res.json().catch(() => ({}))) as { imageUrl?: string; error?: string };
  if (!res.ok || !payload.imageUrl) {
    throw new Error(payload.error || 'Photo upload failed. Please try again.');
  }

  return payload.imageUrl;
}
