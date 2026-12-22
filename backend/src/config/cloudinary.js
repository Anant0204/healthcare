import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';

export function isStorageConfigured() {
  return Boolean(
    env.CLOUDINARY_CLOUD_NAME &&
      env.CLOUDINARY_API_KEY &&
      env.CLOUDINARY_API_SECRET
  );
}

function ensureConfigured() {
  if (!isStorageConfigured()) {
    return false;
  }
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return true;
}

ensureConfigured();

export const cloudinaryStorage = {
  async upload(buffer, { folder, publicId, resourceType }) {
    if (!ensureConfigured()) {
      throw new Error('Cloudinary storage is not configured.');
    }

    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder,
          public_id: publicId,
          resource_type: resourceType,
          type: 'authenticated',
          overwrite: false,
        },
        (error, result) => {
          if (error) {
            return reject(error);
          }
          return resolve({
            storageKey: result.public_id,
            resourceType: result.resource_type || resourceType,
            bytes: result.bytes,
          });
        }
      );
      stream.end(buffer);
    });
  },

  async destroy(key, resourceType) {
    if (!ensureConfigured()) {
      throw new Error('Cloudinary storage is not configured.');
    }
    return cloudinary.uploader.destroy(key, {
      resource_type: resourceType,
      type: 'authenticated',
      invalidate: true,
    });
  },

  async signedUrl(key, resourceType, ttlSeconds = 300, format = '') {
    if (!ensureConfigured()) {
      throw new Error('Cloudinary storage is not configured.');
    }

    const expiresAtUnix = Math.floor(Date.now() / 1000) + ttlSeconds;
    const url = cloudinary.utils.private_download_url(key, format, {
      resource_type: resourceType,
      type: 'authenticated',
      expires_at: expiresAtUnix,
      // Images and PDFs open in the browser; DOCX still downloads.
      attachment: false,
    });

    return {
      url,
      expiresAt: new Date(expiresAtUnix * 1000).toISOString(),
    };
  },
};
