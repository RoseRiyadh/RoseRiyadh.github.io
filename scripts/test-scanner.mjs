import assert from 'node:assert/strict';
import {extractContact, commitScan} from '../dist/assets/scan-core.js';
import {readPhotos} from '../dist/assets/scan-ocr.js';

const frontText = 'Cedar Studio\nLina Sami\nProduct Designer';
const backText = 'lina@example.com\n+44 7700 900123\nEdinburgh, UK';
assert.deepEqual(extractContact(frontText, backText), {
  name:'Lina Sami', role:'Product Designer', company:'Cedar Studio',
  email:'lina@example.com', phone:'+44 7700 900123', city:'Edinburgh, UK'
});
assert.equal(extractContact('Name: Dr. Lina Sami', '').name, 'Dr. Lina Sami');
assert.equal(extractContact('الاسم: زينة حسن\nالمنصب: مديرة تطوير', 'الشركة: شركة النور\nالهاتف: +٩٦٤ ٧٧٠ ١٢٣ ٤٥٦٧').phone, '+964 770 123 4567');
assert.equal(extractContact('', 'Fax: 0123 456 789\nTel: 020 7946 0100').phone, '020 7946 0100');
assert.equal(extractContact('', 'info@example.com').name, '');

const front = new Blob(['front pixels'], {type:'image/jpeg'});
const back = new Blob(['back pixels'], {type:'image/jpeg'});
const items = new Map();
const store = {
  async get(id) { return items.get(id); },
  async put(id, photos) { items.set(id, photos); },
  async remove(id) { items.delete(id); }
};
await commitScan('one', {front,back}, () => {}, store);
assert.equal(items.get('one').front, front);
assert.equal(items.get('one').back, back);
const fail = () => { throw new Error('Contact storage is full'); };
await assert.rejects(commitScan('new', {front,back}, fail, store), /storage is full/);
assert.equal(items.has('new'), false);
await assert.rejects(commitScan('one', {front}, fail, store), /storage is full/);
assert.equal(items.get('one').back, back);
await commitScan('one', {front}, () => {}, store);
assert.equal(items.get('one').back, null);
let contactWritten = false;
await assert.rejects(commitScan('bad', {front}, () => { contactWritten = true; }, {
  ...store, put() { throw new Error('Photo storage unavailable'); }
}));
assert.equal(contactWritten, false);

let terminateCount = 0;
let languages;
const sidesRead = [];
const worker = {
  async setParameters() {},
  async recognize(image) {
    sidesRead.push(image);
    return {data:{text:image === front ? frontText : backText}};
  },
  async terminate() { terminateCount++; }
};
const api = {
  PSM:{SPARSE_TEXT:11},
  async createWorker(selected) { languages = selected; return worker; }
};
globalThis.window = {Tesseract:api};
globalThis.document = {
  createElement() { return {}; },
  head:{append(script) { queueMicrotask(() => script.onload()); }}
};
const recognized = {};
await readPhotos({front,back}, true, new AbortController().signal, () => {}, (side,text) => { recognized[side] = text; });
assert.deepEqual(languages,['eng','ara']);
assert.deepEqual(sidesRead,[front,back]);
assert.deepEqual(recognized,{front:frontText,back:backText});
assert.equal(terminateCount,1);

let finishStarting;
let markStarted;
const started = new Promise(resolve => { markStarted = resolve; });
api.createWorker = () => new Promise(resolve => { finishStarting = resolve; markStarted(); });
const stop = new AbortController();
const interrupted = readPhotos({front}, false, stop.signal, () => {}, () => assert.fail('Cancelled OCR returned text'));
await started;
stop.abort();
await assert.rejects(interrupted, {name:'AbortError'});
finishStarting(worker);
await new Promise(resolve => setImmediate(resolve));
assert.equal(terminateCount,2);
console.log('Passed: two-sided extraction, Arabic digits, editable scan persistence and rollback, ordered OCR, and worker cancellation.');
