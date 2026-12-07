-- Cover images for categories and skills (Cloudinary). NULL = show the icon instead.
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image_public_id text;
ALTER TABLE skills ADD COLUMN IF NOT EXISTS image_url text;
ALTER TABLE skills ADD COLUMN IF NOT EXISTS image_public_id text;
