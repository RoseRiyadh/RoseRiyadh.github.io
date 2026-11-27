const CDN = 'https://cdn.jsdelivr.net/npm/';
const RELEASE = CDN + 'tesseract.js@7.0.0/dist/';
let enginePromise;

function engine() {
  if (enginePromise) return enginePromise;
  enginePromise = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = RELEASE + 'tesseract.min.js';
    script.crossOrigin = 'anonymous';
    script.referrerPolicy = 'no-referrer';
    script.onload = () => window.Tesseract ? resolve(window.Tesseract) : reject(new Error('Text reader unavailable.'));
    script.onerror = () => { script.remove(); reject(new Error('Text reader download failed.')); };
    document.head.append(script);
  }).catch(error => { enginePromise = undefined; throw error; });
  return enginePromise;
}

export async function readPhotos(photos, bilingual, signal, report, acceptText) {
  let worker;
  let finished = false;
  let side = '';
  let interrupt;
  let timer;
  const interrupted = new Promise((_, reject) => { interrupt = reject; });
  const guard = task => Promise.race([task, interrupted]);
  const cancel = () => interrupt(new DOMException('Scan cancelled', 'AbortError'));
  const refreshTimer = () => {
    clearTimeout(timer);
    timer = setTimeout(() => interrupt(new Error('The text reader stopped responding.')), 75000);
  };
  if (signal.aborted) throw new DOMException('Scan cancelled', 'AbortError');
  signal.addEventListener('abort', cancel, {once: true});
  refreshTimer();
  try {
    report('Loading the text reader…', null);
    const api = await guard(engine());
    const ready = api.createWorker(bilingual ? ['eng', 'ara'] : 'eng', 1, {
      workerPath: new URL('ocr-worker.js', import.meta.url).href,
      workerBlobURL: false,
      corePath: CDN + 'tesseract.js-core@7.0.0',
      langPath: 'https://cdn.jsdelivr.net/gh/tesseract-ocr/tessdata_fast@4.1.0',
      gzip: false,
      cachePath: 'bbx-fast-4.1.0',
      logger(message) {
        if (finished || signal.aborted) return;
        refreshTimer();
        if (message.status === 'recognizing text') {
          report('Reading the ' + side + '…', Math.round(message.progress * 100));
        } else if (message.status === 'loading language traineddata') {
          report('Downloading the text reader’s language data…', Math.round(message.progress * 100));
        }
      },
      errorHandler() { interrupt(new Error('Text recognition could not finish.')); }
    });
    // Creation may finish after the visitor has moved on or cancelled.
    ready.then(value => { if (finished || signal.aborted) void value.terminate(); }).catch(() => {});
    worker = await guard(ready);
    await guard(worker.setParameters({tessedit_pageseg_mode: api.PSM.SPARSE_TEXT, user_defined_dpi: '300'}));
    for (const name of ['front', 'back']) {
      if (!photos[name]) continue;
      side = name;
      report('Reading the ' + side + '…', null);
      refreshTimer();
      const result = await guard(worker.recognize(photos[name]));
      acceptText(name, result.data.text || '');
    }
  } finally {
    finished = true;
    signal.removeEventListener('abort', cancel);
    clearTimeout(timer);
    if (worker) await worker.terminate().catch(() => {});
  }
}
