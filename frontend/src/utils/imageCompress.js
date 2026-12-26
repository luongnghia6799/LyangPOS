/**
 * Read an image File/Blob (e.g. from Clipboard Ctrl+V, file picker, or drag-and-drop)
 * and compress large or uncompressed PNG images to high-quality JPEG data URLs
 * so OCR/AI endpoints stay fast and well within payload limits.
 */
export function compressImageFileToDataUrl(
  file,
  { maxDimension = 2048, quality = 0.88, skipBelowBytes = 450 * 1024 } = {}
) {
  const readAsDataUrl = () =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });

  if (!file) return Promise.resolve('');

  const type = (file.type || '').toLowerCase();
  const isAlreadyCompressed = type === 'image/jpeg' || type === 'image/jpg' || type === 'image/webp';
  if (isAlreadyCompressed && typeof file.size === 'number' && file.size > 0 && file.size <= skipBelowBytes) {
    return readAsDataUrl();
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    const cleanup = () => URL.revokeObjectURL(objectUrl);

    img.onload = () => {
      try {
        let { naturalWidth: width, naturalHeight: height } = img;
        if (!width || !height) {
          cleanup();
          readAsDataUrl().then(resolve).catch(() => resolve(''));
          return;
        }

        const longest = Math.max(width, height);
        if (longest > maxDimension) {
          const scale = maxDimension / longest;
          width = Math.max(1, Math.round(width * scale));
          height = Math.max(1, Math.round(height * scale));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          cleanup();
          readAsDataUrl().then(resolve).catch(() => resolve(''));
          return;
        }

        // Fill white background so transparent PNGs don't turn black in JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        const compressed = canvas.toDataURL('image/jpeg', quality);
        cleanup();
        resolve(compressed);
      } catch {
        cleanup();
        readAsDataUrl().then(resolve).catch(() => resolve(''));
      }
    };

    img.onerror = () => {
      cleanup();
      readAsDataUrl().then(resolve).catch(() => resolve(''));
    };

    img.src = objectUrl;
  });
}

/**
 * Rotate a base64 image data URL clockwise by 90/180/270 degrees.
 */
export function rotateImageDataUrl(dataUrl, degrees = 90, quality = 0.88) {
  if (!dataUrl) return Promise.resolve(dataUrl);
  const normDeg = ((degrees % 360) + 360) % 360;
  if (normDeg === 0) return Promise.resolve(dataUrl);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const swap = normDeg === 90 || normDeg === 270;
        const canvas = document.createElement('canvas');
        canvas.width = swap ? h : w;
        canvas.height = swap ? w : h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate((normDeg * Math.PI) / 180);
        ctx.drawImage(img, -w / 2, -h / 2);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
