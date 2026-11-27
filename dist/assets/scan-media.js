const MAX_EDGE = 2200;
const MAX_INPUT_BYTES = 25 * 1024 * 1024;

function canvasFor(width, height) {
  const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  return canvas;
}

function jpeg(canvas) {
  return new Promise((resolve, reject) => canvas.toBlob(blob => {
    if (blob) resolve(blob);
    else reject(new Error('This image could not be saved. Try another photo.'));
  }, 'image/jpeg', 0.91));
}

async function decodeImage(file) {
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function preparePhoto(file, rotate = false) {
  if (!file?.size || file.size > MAX_INPUT_BYTES) throw new Error('Choose a photo smaller than 25 MB.');
  if (/svg|pdf/i.test(file.type)) throw new Error('Choose a photo in JPEG, PNG, or WebP format.');
  let image;
  try { image = await decodeImage(file); }
  catch { throw new Error('This browser could not read that photo. Try a JPEG, PNG, or WebP image.'); }
  const canvas = canvasFor(rotate ? image.naturalHeight : image.naturalWidth, rotate ? image.naturalWidth : image.naturalHeight);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (rotate) {
    ctx.translate(canvas.width, 0);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(image, 0, 0, canvas.height, canvas.width);
  } else {
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  }
  return jpeg(canvas);
}

export function photograph(video) {
  if (!video.videoWidth || !video.videoHeight) throw new Error('Wait for a clear camera preview, then take the photo.');
  const canvas = canvasFor(video.videoWidth, video.videoHeight);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  return jpeg(canvas);
}

// The example goes through the same image recognition as a photographed card.
export function samplePhoto(side) {
  const canvas = canvasFor(1440, 840);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = side === 'front' ? '#eee8fb' : '#fbfbf7';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#342b49';
  ctx.fillRect(0, 0, 27, canvas.height);
  const line = (text, size, y, bold = false) => {
    ctx.font = (bold ? 'bold ' : '') + size + 'px Arial, sans-serif';
    ctx.fillText(text, 100, y);
  };
  if (side === 'front') {
    line('Cedar Studio', 52, 140);
    line('Lina Sami', 100, 435, true);
    line('Product Designer', 55, 535);
  } else {
    line('lina@example.com', 65, 270, true);
    line('+44 7700 900123', 58, 415);
    line('Edinburgh, UK', 55, 555);
  }
  return jpeg(canvas);
}
