// Makes photos small before they are uploaded or sent to the AI: a phone photo of 4 to 8 MB becomes
// roughly 200 to 400 KB. Much faster on mobile data, and it also removes hidden details that phones
// store inside photos, such as where the photo was taken.

export const shrinkPhoto = async (file: Blob, maxSide = 1280, quality = 0.82): Promise<File> => {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new Error('This photo could not be opened. Please use a JPG, PNG or WebP photo.');
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const draw = canvas.getContext('2d');
  if (!draw) throw new Error('This photo could not be opened. Please try another one.');
  draw.fillStyle = '#fff'; // see-through PNGs get a white background
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
  if (!blob) throw new Error('This photo could not be opened. Please try another one.');
  return new File([blob], 'photo.jpg', { type: 'image/jpeg' });
};
