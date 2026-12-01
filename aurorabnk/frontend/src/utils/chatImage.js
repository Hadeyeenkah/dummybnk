const MAX_CHAT_IMAGE_BYTES = 1024 * 1024;
const CHAT_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const readChatImage = (file) => new Promise((resolve, reject) => {
  if (!file || !CHAT_IMAGE_TYPES.includes(file.type)) {
    reject(new Error('Choose a JPEG, PNG, or WebP image.'));
    return;
  }
  if (file.size === 0 || file.size > MAX_CHAT_IMAGE_BYTES) {
    reject(new Error('Images must be 1 MB or smaller.'));
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result !== 'string') {
      reject(new Error('Unable to read this image.'));
      return;
    }
    resolve(reader.result);
  };
  reader.onerror = () => reject(new Error('Unable to read this image.'));
  reader.readAsDataURL(file);
});
