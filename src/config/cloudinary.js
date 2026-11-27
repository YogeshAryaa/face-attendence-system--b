import { v2 as cloudinary } from 'cloudinary';

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
  secure: true,
});

const hasRealValue = (value) => value && !/^your_|^change_me/i.test(value.trim());
export const isCloudinaryConfigured = () =>
  hasRealValue(process.env.CLOUDINARY_CLOUD_NAME) &&
  hasRealValue(process.env.CLOUDINARY_API_KEY) &&
  hasRealValue(process.env.CLOUDINARY_API_SECRET);

// Upload a buffer as an optimized WebP image. Never used for face embeddings
// (embeddings are numeric vectors stored in MongoDB only).
export const uploadImage = (buffer, folder = 'face-attendance/employees') =>
  new Promise((resolve, reject) => {
    cloudinary.uploader.upload_stream(
      {
        folder,
        format: 'webp',
        transformation: [
          { width: 640, height: 640, crop: 'limit' },
          { quality: 'auto:good', fetch_format: 'auto' },
        ],
      },
      (err, result) => (err ? reject(err) : resolve(result))
    ).end(buffer);
  });

export const deleteImage = async (publicId) => {
  if (!publicId) return;
  try { await cloudinary.uploader.destroy(publicId); } catch { /* best-effort */ }
};

export default cloudinary;
