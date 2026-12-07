/**
 * Upload generated 3D skill images to Cloudinary and update skills in the DB.
 *
 * Usage:
 *   npx tsx --env-file=.env scripts/apply-skill-images.ts <assets-dir>
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import { config } from '../src/config/env.js';
import { pool } from '../src/db/pool.js';

const assetsDir = process.argv[2];
if (!assetsDir) {
  console.error('Usage: apply-skill-images.ts <assets-dir>');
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

const { rows: skills } = await pool.query<{ id: number; slug: string }>(
  `SELECT id, slug FROM skills WHERE is_active ORDER BY name`,
);

for (const skill of skills) {
  const file = path.join(assetsDir, `${skill.slug}.jpg`);
  let buffer: Buffer;
  try {
    buffer = readFileSync(file);
  } catch {
    console.warn(`Skip ${skill.slug}: missing ${file}`);
    continue;
  }

  const publicId = `${config.CLOUDINARY_FOLDER}/skills/${skill.slug}`;
  const img = await upload(buffer, publicId);
  await pool.query(`UPDATE skills SET image_url = $1, image_public_id = $2 WHERE id = $3`, [
    img.url,
    img.publicId,
    skill.id,
  ]);
  console.log(`Updated ${skill.slug} -> ${img.url}`);
}

await pool.end();
console.log('Done.');