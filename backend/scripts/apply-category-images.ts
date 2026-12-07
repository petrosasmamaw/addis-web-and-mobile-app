/**
 * Upload generated 3D category images to Cloudinary and update top-level categories in the DB.
 *
 * Usage:
 *   npx tsx --env-file=.env scripts/apply-category-images.ts <assets-dir>
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../src/config/env.js';
import { pool } from '../src/db/pool.js';
import { destroyQuietly } from '../src/modules/uploads/service.js';

const assetsDir = process.argv[2];
if (!assetsDir) {
  console.error('Usage: apply-category-images.ts <assets-dir>');
  process.exit(1);
}

cloudinary.config({
  cloud_name: config.CLOUDINARY_CLOUD_NAME,
  api_key: config.CLOUDINARY_API_KEY,
  api_secret: config.CLOUDINARY_API_SECRET,
  secure: true,
});

function upload(buffer: Buffer, publicId: string): Promise<{ url: string; publicId: string }> {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { public_id: publicId, overwrite: true, resource_type: 'image' },
      (err, result) => {
        if (err || !result) return reject(err ?? new Error('Upload failed'));
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );
    stream.end(buffer);
  });
}

const { rows: categories } = await pool.query<{ id: number; slug: string; image_public_id: string | null }>(
  `SELECT id, slug, image_public_id FROM categories WHERE parent_id IS NULL ORDER BY sort_order`,
);

const oldIds: string[] = [];

for (const cat of categories) {
  const file = path.join(assetsDir, `${cat.slug}.jpg`);
  let buffer: Buffer;
  try {
    buffer = readFileSync(file);
  } catch {
    console.warn(`Skip ${cat.slug}: missing ${file}`);
    continue;
  }

  const publicId = `${config.CLOUDINARY_FOLDER}/categories/${cat.slug}`;
  if (cat.image_public_id && cat.image_public_id !== publicId) oldIds.push(cat.image_public_id);

  const img = await upload(buffer, publicId);
  await pool.query(`UPDATE categories SET image_url = $1, image_public_id = $2 WHERE id = $3`, [
    img.url,
    img.publicId,
    cat.id,
  ]);
  console.log(`Updated ${cat.slug} -> ${img.url}`);
}

await destroyQuietly(oldIds);
await pool.end();
console.log('Done.');