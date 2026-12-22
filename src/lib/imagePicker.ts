export function compressImageFile(
  file: File,
  maxDimension: number,
  quality = 0.78,
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Please select a valid image file.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not decode selected image.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

export async function compressAvatarForCloud(
  file: File,
  maxChars = 58000,
): Promise<string> {
  const presets: Array<{ dim: number; q: number }> = [
    { dim: 240, q: 0.74 },
    { dim: 200, q: 0.68 },
    { dim: 160, q: 0.62 },
    { dim: 128, q: 0.54 },
  ];
  let last = '';
  for (const preset of presets) {
    last = await compressImageFile(file, preset.dim, preset.q);
    if (last.length <= maxChars) return last;
  }
  return last;
}

