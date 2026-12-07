import { v2 as cloudinary } from 'cloudinary';
import { randomUUID } from 'node:crypto';
import { config } from '../../config/env.js';

export type ImageFolder = 'products' | 'shops' | 'electricians' | 'categories' | 'skills' | 'payments';

export interface UploadedImage {
  url: string;
  publicId: string;
}

/** Where images are stored. Cloudinary in real runs, an in-memory fake in tests (docs/DECISIONS.md #9). */
export interface ImageUploader {
  upload(buffer: Buffer, folder: ImageFolder): Promise<UploadedImage>;
  destroy(publicIds: string[]): Promise<void>;
}

class CloudinaryUploader implements ImageUploader {
  constructor() {
    cloudinary.config({
      cloud_name: config.CLOUDINARY_CLOUD_NAME,
      api_key: config.CLOUDINARY_API_KEY,
      api_secret: config.CLOUDINARY_API_SECRET,
      secure: true,
    });
  }

  upload(buffer: Buffer, folder: ImageFolder): Promise<UploadedImage> {
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        { folder: `${config.CLOUDINARY_FOLDER}/${folder}`, resource_type: 'image' },
        (err, result) => {
          if (err || !result) return reject(err ?? new Error('Image upload failed'));
          resolve({ url: result.secure_url, publicId: result.public_id });
        },
      );
      stream.end(buffer);
    });
  }

  async destroy(publicIds: string[]): Promise<void> {
    if (publicIds.length) await cloudinary.api.delete_resources(publicIds);
  }
}

/** Test double: records calls, never touches the network. */
export class FakeUploader implements ImageUploader {
  readonly uploaded: UploadedImage[] = [];
  readonly destroyed: string[] = [];

  async upload(_buffer: Buffer, folder: ImageFolder): Promise<UploadedImage> {
    const publicId = `${config.CLOUDINARY_FOLDER}/${folder}/fake-${randomUUID()}`;
    const image = { url: `https://res.cloudinary.com/test/image/upload/v1/${publicId}.jpg`, publicId };
    this.uploaded.push(image);
    return image;
  }

  async destroy(publicIds: string[]): Promise<void> {
    this.destroyed.push(...publicIds);
  }
}

let current: ImageUploader | null = null;

export function uploader(): ImageUploader {
  current ??= config.NODE_ENV === 'test' ? new FakeUploader() : new CloudinaryUploader();
  return current;
}

/** Cloudinary URL -> public id, only for images in our own folder (used to delete a replaced logo/avatar). */
export function publicIdFromUrl(url: string | null): string | null {
  if (!url) return null;
  const match = /\/upload\/(?:[^/]+\/)*?v\d+\/(.+)\.[a-z0-9]+$/i.exec(url);
  const id = match?.[1];
  return id?.startsWith(`${config.CLOUDINARY_FOLDER}/`) ? id : null;
}
