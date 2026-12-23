(() => {
  'use strict';
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '../../PHOTO_WORKBENCH.css';
  document.head.append(style);
  document.querySelector('main')?.insertAdjacentHTML('afterbegin', '<section class="quick-edit" aria-labelledby="quickEditTitle"><div class="quick-edit-head"><div><p>Private Quick Edit</p><h2 id="quickEditTitle">Choose any photo. Auto correct it.</h2><p class="editor-safety">Local and non-destructive: the original is never edited or uploaded.</p></div><div class="editor-actions"><label class="primary">Choose Photo<input id="quickPhoto" type="file" accept="image/*"></label><button id="autoCorrect" type="button" disabled>Auto Correct</button><button id="downloadCorrected" type="button" disabled>Download Corrected Copy</button><button id="clearEditor" type="button">Clear</button></div></div><div class="quick-edit-grid"><div class="editor-preview"><strong>Before</strong><img id="originalPreview" alt="Original photo preview" hidden></div><div class="editor-preview"><strong>After</strong><canvas id="correctedPreview" hidden></canvas></div></div><p class="editor-status" id="editorStatus" role="status" aria-live="polite">Choose a photo to begin. Nothing leaves this computer.</p></section>');
  const byId = id => document.getElementById(id);
  const input = byId('quickPhoto');
  const before = byId('originalPreview');
  const after = byId('correctedPreview');
  const correctButton = byId('autoCorrect');
  const downloadButton = byId('downloadCorrected');
  const clearButton = byId('clearEditor');
  const status = byId('editorStatus');
  if (!input || !after) return;

  const context = after.getContext('2d', { willReadFrequently: true });
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  let file = null;
  let photo = null;
  let previewUrl = '';

  async function decode(selected) {
    if ('createImageBitmap' in window) return createImageBitmap(selected);
    return new Promise((resolve, reject) => {
      const image = new Image();
      const url = URL.createObjectURL(selected);
      image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
      image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This photo format cannot be opened by the browser.')); };
      image.src = url;
    });
  }

  function autoCorrect() {
    if (!photo) return;
    const scale = Math.min(1, 4096 / Math.max(photo.width, photo.height));
    const width = Math.max(1, Math.round(photo.width * scale));
    const height = Math.max(1, Math.round(photo.height * scale));
    after.width = width;
    after.height = height;
    context.drawImage(photo, 0, 0, width, height);
    const image = context.getImageData(0, 0, width, height);
    const data = image.data;
    const stride = Math.max(4, Math.floor(width * height / 350000) * 4);
    let red = 0, green = 0, blue = 0, light = 0, square = 0, count = 0;

    for (let i = 0; i < data.length; i += stride) {
      if (data[i + 3] < 16) continue;
      const luminance = data[i] * .2126 + data[i + 1] * .7152 + data[i + 2] * .0722;
      red += data[i]; green += data[i + 1]; blue += data[i + 2];
      light += luminance; square += luminance * luminance; count += 1;
    }
    if (!count) return;

    const averages = [red / count, green / count, blue / count];
    const mean = light / count;
    const neutral = (averages[0] + averages[1] + averages[2]) / 3;
    const gains = averages.map(value => clamp(neutral / Math.max(1, value), .88, 1.16));
    const exposure = clamp(118 / Math.max(1, mean), .78, 1.34);
    const deviation = Math.sqrt(Math.max(1, square / count - mean * mean));
    const contrast = clamp(56 / deviation, .9, 1.28);

    for (let i = 0; i < data.length; i += 4) {
      if (!data[i + 3]) continue;
      let r = (data[i] * gains[0] * exposure - 128) * contrast + 128;
      let g = (data[i + 1] * gains[1] * exposure - 128) * contrast + 128;
      let b = (data[i + 2] * gains[2] * exposure - 128) * contrast + 128;
      const gray = r * .2126 + g * .7152 + b * .0722;
      data[i] = clamp(gray + (r - gray) * 1.06, 0, 255);
      data[i + 1] = clamp(gray + (g - gray) * 1.06, 0, 255);
      data[i + 2] = clamp(gray + (b - gray) * 1.06, 0, 255);
    }
    context.putImageData(image, 0, 0);
    downloadButton.disabled = false;
    status.textContent = 'Auto correction ready. The original file has not been changed.';
  }

  input.addEventListener('change', async () => {
    const selected = input.files && input.files[0];
    if (!selected) return;
    status.textContent = 'Opening photo locally...';
    try {
      if (photo && typeof photo.close === 'function') photo.close();
      file = selected;
      photo = await decode(selected);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = URL.createObjectURL(selected);
      before.src = previewUrl;
      before.hidden = false;
      after.hidden = false;
      correctButton.disabled = false;
      autoCorrect();
    } catch (error) {
      status.textContent = error.message || 'This photo could not be opened.';
    }
  });

  correctButton.addEventListener('click', autoCorrect);
  downloadButton.addEventListener('click', () => {
    if (!file || !after.width) return;
    const type = file.type === 'image/png' ? 'image/png' : 'image/jpeg';
    const extension = type === 'image/png' ? 'png' : 'jpg';
    after.toBlob(blob => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `${file.name.replace(/\.[^.]+$/, '')}-INKSPIRATIONS-AUTOCORRECTED.${extension}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      status.textContent = 'Corrected copy downloaded. Your original remains untouched.';
    }, type, .94);
  });

  clearButton.addEventListener('click', () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    if (photo && typeof photo.close === 'function') photo.close();
    file = null; photo = null; previewUrl = ''; input.value = '';
    before.removeAttribute('src'); before.hidden = true;
    after.width = 0; after.height = 0; after.hidden = true;
    correctButton.disabled = true; downloadButton.disabled = true;
    status.textContent = 'Choose a photo to begin. Nothing leaves this computer.';
  });
})();
