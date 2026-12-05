/**
 * Shrinks a photo in the browser before upload: phone pictures are several MB, a shop photo needs ~100 KB.
 * Returns a JPEG data URL no larger than maxSide pixels on either side.
 */
export async function resizeImage(file: File, maxSide = 1000, quality = 0.85): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // transparent PNGs get a white background, as JPEG has no transparency
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  let q = quality;
  let url = canvas.toDataURL("image/jpeg", q);
  while (url.length > 700_000 && q > 0.4) url = canvas.toDataURL("image/jpeg", (q -= 0.15));
  return url;
}
