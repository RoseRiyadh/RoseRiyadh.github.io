import {commitScan, extractContact, photoStore} from './scan-core.js';
import {preparePhoto, photograph, samplePhoto} from './scan-media.js';
import {readPhotos} from './scan-ocr.js';

const SIDES = ['front', 'back'];
const FIELDS = ['name', 'role', 'company', 'city', 'email', 'phone'];
const caption = side => side === 'front' ? 'Front' : 'Back';
const control = (root, name) => root.querySelector('[data-' + name + ']');

function storageMessage(error) {
  if (error?.name === 'QuotaExceededError') return 'This browser is out of space. Free some storage and try again.';
  if (error?.name === 'SecurityError' || error?.name === 'InvalidStateError') {
    return 'This browser could not store the scan. Allow site storage, then try again.';
  }
  if (error instanceof RangeError) return error.message;
  return 'The scan could not be saved. Your photos and edits are still here. Please try again.';
}

class CardScanner {
  constructor({card, writeContact, onSaved, onCancel}) {
    this.card = card;
    this.id = card?.id || 'card-' + crypto.randomUUID();
    this.writeContact = writeContact;
    this.onSaved = onSaved;
    this.onCancel = onCancel;
    this.dialog = document.getElementById('scanner-template').content.firstElementChild.cloneNode(true);
    this.form = control(this.dialog, 'form');
    this.video = control(this.dialog, 'video');
    this.photos = {front: null, back: null};
    this.urls = {front: null, back: null};
    this.text = {front: '', back: ''};
    this.dirty = new Set();
    this.panels = {};
    this.cameraRequest = 0;
    this.busy = false;
    this.saving = false;
    this.closed = false;
    this.handleVisibility = () => { if (document.hidden && this.step === 'camera') this.leaveCamera(); };
    this.handleHide = () => { this.stopCamera(); this.reader?.abort(); };
  }

  open() {
    for (const side of SIDES) this.addSide(side);
    for (const field of FIELDS) {
      if (this.card?.[field]) {
        this.form.elements[field].value = this.card[field];
        this.dirty.add(field);
      }
    }
    this.form.addEventListener('input', event => this.dirty.add(event.target.name));
    this.form.addEventListener('submit', event => { event.preventDefault(); void this.save(); });
    this.button('close', () => { if (!this.saving) this.dialog.close(); });
    this.button('cancel-camera', () => this.leaveCamera());
    this.button('shutter', () => void this.takePhoto());
    this.button('sample', () => void this.loadSample());
    this.button('manual', () => this.review('Enter the details you want to keep.'));
    this.button('read', () => void this.read());
    this.button('skip', () => {
      this.reader?.abort();
      this.review('Review the available details and fill in anything missing.');
    });
    this.button('edit-photos', () => this.setStep('capture'));
    this.video.addEventListener('loadeddata', () => {
      if (this.step === 'camera' && this.stream) {
        control(this.dialog, 'shutter').disabled = !this.video.videoWidth;
        this.status('');
      }
    });
    this.dialog.addEventListener('cancel', event => { if (this.saving) event.preventDefault(); });
    this.dialog.addEventListener('close', () => this.dispose(), {once: true});
    document.addEventListener('visibilitychange', this.handleVisibility);
    window.addEventListener('pagehide', this.handleHide);
    document.body.append(this.dialog);
    this.dialog.showModal();
    this.setStep('capture');
    if (this.card) void this.loadExisting();
  }

  button(name, action) { control(this.dialog, name).addEventListener('click', action); }

  addSide(side) {
    const panel = document.getElementById('scan-side-template').content.firstElementChild.cloneNode(true);
    this.panels[side] = panel;
    control(panel, 'caption').textContent = side === 'front' ? 'Front' : 'Back (optional)';
    control(panel, 'photo').alt = caption(side) + ' of the business card';
    for (const type of ['upload', 'native']) {
      const input = control(panel, type);
      input.setAttribute('aria-label', (type === 'upload' ? 'Upload ' : 'Photograph ') + side + ' of card');
      input.addEventListener('change', () => {
        const file = input.files[0];
        input.value = '';
        if (file) void this.processImage(side, () => preparePhoto(file));
      });
    }
    const camera = control(panel, 'camera');
    camera.setAttribute('aria-label', 'Use camera for ' + side);
    camera.addEventListener('click', () => void this.openCamera(side));
    control(panel, 'rotate').setAttribute('aria-label', 'Rotate ' + side + ' photo');
    control(panel, 'rotate').addEventListener('click', () => void this.processImage(side, () => preparePhoto(this.photos[side], true)));
    control(panel, 'remove').setAttribute('aria-label', 'Remove ' + side + ' photo');
    control(panel, 'remove').addEventListener('click', () => {
      this.setPhoto(side, null);
      this.status(caption(side) + ' photo removed.');
    });
    control(this.dialog, 'sides').append(panel);
  }

  status(message) { control(this.dialog, 'status').textContent = message; }

  setStep(step) {
    this.step = step;
    const titles = {capture: 'Scan a business card', camera: 'Photograph the ' + this.cameraSide, reading: 'Reading card text', review: 'Review contact details'};
    for (const section of this.dialog.querySelectorAll('[data-step]')) section.hidden = section.dataset.step !== step;
    const heading = this.dialog.querySelector('#scan-heading');
    heading.textContent = titles[step];
    heading.tabIndex = -1;
    heading.focus({preventScroll: true});
    this.dialog.scrollTop = 0;
    this.status('');
    this.refreshControls();
  }

  refreshControls() {
    for (const panel of Object.values(this.panels)) {
      for (const element of panel.querySelectorAll('button,input')) element.disabled = this.busy;
    }
    control(this.dialog, 'sample').hidden = Boolean(this.photos.front || this.photos.back || this.card);
    control(this.dialog, 'sample').disabled = this.busy;
    for (const name of ['read', 'manual']) control(this.dialog, name).disabled = !this.photos.front || this.busy;
    control(this.dialog, 'close').disabled = this.saving;
    control(this.dialog, 'save').disabled = this.saving;
    control(this.dialog, 'edit-photos').disabled = this.saving;
  }

  setPhoto(side, blob) {
    if (this.urls[side]) URL.revokeObjectURL(this.urls[side]);
    this.photos[side] = blob;
    this.urls[side] = blob ? URL.createObjectURL(blob) : null;
    this.text[side] = '';
    const panel = this.panels[side];
    const photo = control(panel, 'photo');
    if (blob) photo.src = this.urls[side];
    else photo.removeAttribute('src');
    photo.hidden = !blob;
    panel.querySelector('.scan-placeholder').hidden = Boolean(blob);
    control(panel, 'tools').hidden = !blob;
    panel.querySelector('.scan-upload span').textContent = blob ? 'Replace photo' : 'Upload photo';
    this.refreshControls();
  }

  async processImage(side, produce) {
    if (this.busy || this.closed) return;
    this.busy = true;
    this.refreshControls();
    this.status('Preparing the ' + side + ' photo…');
    try {
      const photo = await produce();
      if (!this.closed) {
        this.setPhoto(side, photo);
        this.status(caption(side) + ' photo ready.');
      }
    } catch (error) {
      if (!this.closed) this.status(error.message || 'This photo could not be loaded.');
    } finally {
      this.busy = false;
      if (!this.closed) this.refreshControls();
    }
  }

  async loadSample() {
    this.busy = true;
    this.refreshControls();
    try {
      const photos = await Promise.all(SIDES.map(samplePhoto));
      if (this.closed) return;
      SIDES.forEach((side, index) => this.setPhoto(side, photos[index]));
      this.status('Both sample photos are ready. Select Read card details to scan them.');
    } catch {
      if (!this.closed) this.status('The sample could not be prepared. You can upload a photo instead.');
    } finally {
      this.busy = false;
      if (!this.closed) this.refreshControls();
    }
  }

  async loadExisting() {
    this.busy = true;
    this.refreshControls();
    try {
      const photos = await photoStore.get(this.id);
      if (this.closed) return;
      for (const side of SIDES) if (photos?.[side]) this.setPhoto(side, photos[side]);
      if (!photos?.front) this.status('Add a new front photo to replace the missing original.');
    } catch {
      if (!this.closed) this.status('The saved photos could not be opened. You can choose new photos or close the scanner.');
    } finally {
      this.busy = false;
      if (!this.closed) this.refreshControls();
    }
  }

  stopCamera() {
    ++this.cameraRequest;
    this.stream?.getTracks().forEach(track => track.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  leaveCamera() {
    this.stopCamera();
    this.setStep('capture');
  }

  async openCamera(side) {
    if (!navigator.mediaDevices?.getUserMedia) {
      control(this.panels[side], 'native').click();
      return;
    }
    this.stopCamera();
    const request = this.cameraRequest;
    this.cameraSide = side;
    this.setStep('camera');
    control(this.dialog, 'shutter').disabled = true;
    this.status('Waiting for camera access…');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {facingMode: {ideal: 'environment'}, width: {ideal: 2048}, height: {ideal: 1536}},
        audio: false
      });
      if (request !== this.cameraRequest || this.closed) {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
    } catch {
      if (request !== this.cameraRequest || this.closed) return;
      this.leaveCamera();
      this.status('Camera access is unavailable. Use Upload photo for the ' + side + ', or allow camera access and try again.');
    }
  }

  async takePhoto() {
    const side = this.cameraSide;
    const request = this.cameraRequest;
    control(this.dialog, 'shutter').disabled = true;
    try {
      const photo = await photograph(this.video);
      if (request !== this.cameraRequest || this.closed) return;
      this.leaveCamera();
      this.setPhoto(side, photo);
      this.status(caption(side) + ' photo ready.');
    } catch {
      if (request !== this.cameraRequest || this.closed) return;
      this.leaveCamera();
      this.status('The photo could not be captured. Try the camera again or upload a photo.');
    }
  }

  async read() {
    if (!this.photos.front || this.busy) return;
    this.reader?.abort();
    const reader = new AbortController();
    this.reader = reader;
    this.text = {front: '', back: ''};
    this.setStep('reading');
    const progress = control(this.dialog, 'progress');
    progress.removeAttribute('value');
    const report = (message, percent) => {
      if (this.closed || reader.signal.aborted) return;
      this.status(message);
      if (percent === null) progress.removeAttribute('value');
      else progress.value = percent;
    };
    try {
      await readPhotos(this.photos, control(this.dialog, 'language').value === 'eng-ara', reader.signal, report,
        (side, text) => { if (!reader.signal.aborted) this.text[side] = text; });
      if (reader.signal.aborted || this.closed) return;
      const empty = SIDES.filter(side => this.photos[side] && !this.text[side].trim());
      this.review(empty.length ? 'No text was found on the ' + empty.join(' or ') + '. Check the photos or enter those details manually.' : '');
    } catch {
      if (!reader.signal.aborted && !this.closed) {
        this.review('Automatic reading could not finish. Check your connection or enter the details manually. Your selected photos will be kept.');
      }
    } finally {
      if (this.reader === reader) this.reader = null;
    }
  }

  review(message) {
    if (!this.photos.front) return;
    const guesses = extractContact(this.text.front, this.text.back);
    for (const field of FIELDS) {
      if (!this.dirty.has(field)) this.form.elements[field].value = guesses[field] || (field === 'name' ? guesses.company : '');
    }
    const images = control(this.dialog, 'review-images');
    const raw = control(this.dialog, 'transcript-body');
    images.replaceChildren();
    raw.replaceChildren();
    for (const side of SIDES) {
      if (!this.photos[side]) continue;
      const figure = document.createElement('figure');
      const img = document.createElement('img');
      img.src = this.urls[side];
      img.alt = caption(side) + ' of the card';
      const label = document.createElement('figcaption');
      label.textContent = caption(side);
      figure.append(img, label);
      images.append(figure);
      if (this.text[side].trim()) {
        const title = document.createElement('strong');
        title.textContent = caption(side);
        const pre = document.createElement('pre');
        pre.dir = 'auto';
        pre.textContent = this.text[side].trim();
        raw.append(title, pre);
      }
    }
    control(this.dialog, 'transcript').hidden = !raw.childElementCount;
    this.setStep('review');
    this.status(message);
  }

  async save() {
    if (this.saving || !this.photos.front) return;
    const fields = {};
    for (const field of FIELDS) fields[field] = this.form.elements[field].value.trim();
    if (!fields.name) {
      this.status('Enter a name or business name for this contact.');
      this.form.elements.name.focus();
      return;
    }
    this.saving = true;
    this.refreshControls();
    this.status('Saving the contact and photos…');
    try {
      await commitScan(this.id, this.photos, () => this.writeContact(this.id, fields, Boolean(this.card)));
      this.dialog.close('saved');
    } catch (error) {
      this.saving = false;
      this.refreshControls();
      this.status(storageMessage(error));
    }
  }

  dispose() {
    this.closed = true;
    this.stopCamera();
    this.reader?.abort();
    for (const url of Object.values(this.urls)) if (url) URL.revokeObjectURL(url);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    window.removeEventListener('pagehide', this.handleHide);
    this.dialog.remove();
    if (this.dialog.returnValue === 'saved') this.onSaved(this.id);
    else this.onCancel?.();
  }
}

export function openScanner(options) {
  if (!document.getElementById('bbx-scanner')) new CardScanner(options).open();
}

export function mountGallery(container, id, edit) {
  let disposed = false;
  let urls = [];
  const captionEl = document.createElement('h3');
  captionEl.textContent = 'Scanned business card';
  const message = document.createElement('p');
  message.className = 'scan-help';
  message.textContent = 'Opening photos…';
  container.replaceChildren(captionEl, message);
  const controls = document.createElement('div');
  controls.className = 'scan-gallery-controls';
  const editButton = document.createElement('button');
  editButton.type = 'button';
  editButton.className = 'scan-link';
  editButton.textContent = 'Update photos';
  editButton.addEventListener('click', edit);
  controls.append(editButton);
  container.append(controls);
  photoStore.get(id).then(photos => {
    if (disposed) return;
    const sides = SIDES.filter(side => photos?.[side]);
    if (!sides.length) { message.textContent = 'The saved photos are unavailable in this browser.'; return; }
    const img = document.createElement('img');
    message.replaceWith(img);
    const buttons = [];
    urls = sides.map(side => URL.createObjectURL(photos[side]));
    function select(index) {
      img.src = urls[index];
      img.alt = caption(sides[index]) + ' of the saved business card';
      buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    }
    for (const [i, side] of sides.entries()) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'button button-ghost';
      button.textContent = caption(side);
      button.addEventListener('click', () => select(i));
      controls.insertBefore(button, editButton);
      buttons.push(button);
    }
    select(0);
  }).catch(() => { if (!disposed) message.textContent = 'The stored photos could not be opened in this browser.'; });
  return () => { disposed = true; urls.forEach(url => URL.revokeObjectURL(url)); };
}
