import { fileTypeFromBuffer } from 'file-type';
import { AppError } from '../../utils/AppError.js';
import { uploader, type ImageFolder, type UploadedImage } from './uploader.js';

const ALLOWED = new Set(['image/jpeg', 'image/png', 'image/webp']);

/** Checks the real file type from its first bytes; the client's Content-Type is not trusted. */
export async function assertImages(files: { buffer: Buffer }[], field: string): Promise<void> {
  if (!files.length) {
    throw AppError.validation('Choose an image to upload', [{ field, message: 'Choose an image to upload' }]);
  }
  for (const file of files) {
    const type = await fileTypeFromBuffer(file.buffer);
    if (!type || !ALLOWED.has(type.mime)) {
      const message = 'Only JPEG, PNG or WebP images are allowed';
      throw AppError.validation(message, [{ field, message }]);
    }
  }
}

/** Uploads all, or none: if one fails, the ones already uploaded are deleted again. */
export async function uploadImages(buffers: Buffer[], folder: ImageFolder): Promise<UploadedImage[]> {
  const done: UploadedImage[] = [];
  try {
    for (const buffer of buffers) done.push(await uploader().upload(buffer, folder));
    return done;
  } catch (err) {
    await destroyQuietly(done.map((d) => d.publicId));
    throw err;
  }
}

/** Storage cleanup after the DB change has committed. A failure is logged, never shown to the user. */
export async function destroyQuietly(publicIds: (string | null)[]): Promise<void> {
  const ids = publicIds.filter((id): id is string => Boolean(id));
  if (!ids.length) return;
  try {
    await uploader().destroy(ids);
  } catch (err) {
    console.error('Could not delete images from storage', ids, err);
  }
}
