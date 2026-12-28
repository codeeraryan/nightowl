const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const CLOUDINARY_IMAGE_URL = 'https://api.cloudinary.com/v1_1/dtp8cshbr/image/upload';
const CLOUDINARY_AUTO_URL = 'https://api.cloudinary.com/v1_1/dtp8cshbr/auto/upload';
const CLOUDINARY_PRESET = 'NightOwl';
const CLOUDINARY_CLOUD_NAME = 'dtp8cshbr';

/**
 * Validates and uploads a profile image file to Cloudinary, returning the secure URL.
 */
export const uploadProfileImage = async (file: File): Promise<string> => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new Error('Only JPG, PNG, WEBP, or GIF images are allowed');
  }

  const data = new FormData();
  data.append('file', file);
  data.append('upload_preset', CLOUDINARY_PRESET);
  data.append('cloud_name', CLOUDINARY_CLOUD_NAME);

  const res = await fetch(CLOUDINARY_IMAGE_URL, {
    method: 'POST',
    body: data,
  });

  if (!res.ok) {
    throw new Error('Image upload failed');
  }

  const uploaded = (await res.json()) as { secure_url?: string };
  if (!uploaded.secure_url) {
    throw new Error('Image upload failed');
  }

  return uploaded.secure_url;
};

/**
 * Uploads an image or audio file/recording to Cloudinary via /auto/upload.
 */
export const uploadChatMedia = async (
  file: File | Blob,
  mediaType: 'image' | 'audio'
): Promise<string> => {
  const data = new FormData();
  data.append('file', file);
  data.append('upload_preset', CLOUDINARY_PRESET);
  data.append('cloud_name', CLOUDINARY_CLOUD_NAME);

  const res = await fetch(CLOUDINARY_AUTO_URL, {
    method: 'POST',
    body: data,
  });

  if (!res.ok) {
    throw new Error(`${mediaType === 'image' ? 'Image' : 'Audio'} upload failed`);
  }

  const uploaded = (await res.json()) as { secure_url?: string };
  if (!uploaded.secure_url) {
    throw new Error(`${mediaType === 'image' ? 'Image' : 'Audio'} upload failed`);
  }

  return uploaded.secure_url;
};

interface CloudinaryTransformOptions {
  width?: number;
  height?: number;
  crop?: 'fill' | 'limit' | 'fit' | 'thumb';
}

/**
 * Returns an optimized Cloudinary delivery URL with automatic format/quality and dimensions.
 * Non-Cloudinary or invalid URLs are returned unchanged.
 */
export const getOptimizedImageUrl = (
  url: string | undefined,
  { width = 320, height, crop = 'limit' }: CloudinaryTransformOptions = {}
): string => {
  if (!url) return '';
  const marker = '/image/upload/';
  if (!url.includes('res.cloudinary.com') || !url.includes(marker)) {
    return url;
  }

  // Avoid double-injecting transformations if already present
  const [prefix, rest] = url.split(marker);
  if (/^(f_|q_|w_|h_|c_)/.test(rest)) {
    return url;
  }

  const parts = ['f_auto', 'q_auto', `c_${crop}`, `w_${width}`];
  if (height) parts.push(`h_${height}`);
  return `${prefix}${marker}${parts.join(',')}/${rest}`;
};
