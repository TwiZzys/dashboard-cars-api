import { fileTypeFromBuffer } from 'file-type';
import sharp from 'sharp';

const ALLOWED_INPUT = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

// Дивимось на байти файла, а не на Content-Type, який прислав клієнт
export async function isAllowedImage(buffer: Buffer): Promise<boolean> {
  const type = await fileTypeFromBuffer(buffer);
  return type !== undefined && ALLOWED_INPUT.has(type.mime);
}

export type ImageVariants = {
  avif: Buffer;
  webp: Buffer;
  jpeg: Buffer;
};

export async function makeVariants(buffer: Buffer): Promise<ImageVariants> {
  // rotate() застосовує орієнтацію з EXIF до пікселів і прибирає тег,
  // метадані (зокрема GPS) sharp за замовчуванням не переносить
  const base = sharp(buffer).rotate();

  const [avif, webp, jpeg] = await Promise.all([
    base.clone().avif({ quality: 50 }).toBuffer(),
    base.clone().webp({ quality: 80 }).toBuffer(),
    base
      .clone()
      .flatten({ background: '#ffffff' }) // у JPEG немає прозорості
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer(),
  ]);

  return { avif, webp, jpeg };
}
