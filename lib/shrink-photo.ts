/**
 * Vercel refuses request bodies over 4.5 MB before our code runs, while the
 * tools accept photos up to 10 MB. So a heavy photo is re-encoded in the
 * browser first. Small files are sent untouched.
 */
export const ONE_PHOTO_BYTES = 4_000_000;
export const TWO_PHOTOS_BYTES = 2_000_000; // each

export async function shrinkPhoto(file: File, maxBytes = ONE_PHOTO_BYTES): Promise<File> {
  if (file.size <= maxBytes) return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // the browser cannot read it, the server will explain why
  }
  let scale = Math.min(1, 4096 / Math.max(bitmap.width, bitmap.height));
  try {
    for (let i = 0; i < 8; i++) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return file;
      ctx.fillStyle = "#fff"; // JPEG has no transparency
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", i === 0 ? 0.92 : 0.86));
      if (!blob) return file;
      if (blob.size <= maxBytes) return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
      if (i > 0) scale *= 0.8;
    }
    return file;
  } finally {
    bitmap.close();
  }
}
