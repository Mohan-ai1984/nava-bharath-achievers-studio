/**
 * Client-side AI background removal utility.
 * Lazy-loads `@imgly/background-removal` on demand so initial page load stays fast.
 */

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to convert image blob to data URL.'));
      }
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error('Failed to read image blob.'));
    };
    reader.readAsDataURL(blob);
  });
}

/**
 * Removes the background from a photo data URL and returns a transparent PNG data URL.
 *
 * @param dataUrl Source image data URL (PNG, JPEG, WebP, etc.).
 * @param onProgress Optional progress callback receiving percentage values from 0 to 100.
 */
export async function removePhotoBackground(
  dataUrl: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  if (!dataUrl) {
    throw new Error('No image data URL provided for background removal.');
  }

  onProgress?.(0);

  const response = await fetch(dataUrl);
  if (!response.ok) {
    throw new Error('Could not read the source image for background removal.');
  }
  const inputBlob = await response.blob();

  const { removeBackground } = await import('@imgly/background-removal');

  let lastReported = 0;
  const resultBlob = await removeBackground(inputBlob, {
    output: {
      format: 'image/png',
      quality: 1,
    },
    progress: (_key: string, current: number, total: number) => {
      if (!onProgress || total <= 0) return;
      const pct = Math.min(99, Math.max(0, Math.round((current / total) * 100)));
      if (pct >= lastReported) {
        lastReported = pct;
        onProgress(pct);
      }
    },
  });

  const pngDataUrl = await blobToDataUrl(resultBlob);
  onProgress?.(100);
  return pngDataUrl;
}
