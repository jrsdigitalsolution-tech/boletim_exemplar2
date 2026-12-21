/** Limite do bucket `fotos-alunos` (migração 08). */
export const PHOTO_MAX_BYTES = 300 * 1024;
const SIDE = 512;
const ACCEPTED = ['image/jpeg', 'image/png', 'image/webp', 'image/heic'];

/**
 * Reduz a foto no próprio aparelho antes do envio (ADR-0017): recorte quadrado central,
 * 512 px, WebP. Baixa a qualidade até caber no limite; sem metadados (EXIF/GPS),
 * porque o canvas só copia os pixels.
 */
export async function compressPhoto(file: File): Promise<Blob> {
  if (!ACCEPTED.includes(file.type)) throw new Error('Use uma foto em JPG, PNG ou WebP');
  if (file.size > 15 * 1024 * 1024) throw new Error('Foto muito grande (acima de 15 MB)');
  const img = await createImageBitmap(file);
  const side = Math.min(img.width, img.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = Math.min(SIDE, side);
  canvas.getContext('2d')!.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, canvas.width, canvas.height);
  img.close();
  for (const quality of [0.82, 0.7, 0.55, 0.4]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/webp', quality));
    if (blob && blob.type === 'image/webp' && blob.size <= PHOTO_MAX_BYTES) return blob;
  }
  throw new Error('Não foi possível reduzir a foto para até 300 KB');
}
