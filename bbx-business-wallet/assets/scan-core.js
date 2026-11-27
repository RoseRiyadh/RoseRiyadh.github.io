// Contact suggestions are deliberately conservative. The review form is authoritative.
const labels = {
  name: /^(?:full name|name|الاسم|الإسم)\s*[:：]\s*(.+)$/iu,
  role: /^(?:job title|position|title|role|المسمى الوظيفي|المنصب)\s*[:：]\s*(.+)$/iu,
  company: /^(?:company|business|organisation|organization|الشركة|المؤسسة)\s*[:：]\s*(.+)$/iu,
  city: /^(?:city|location|address|المدينة|العنوان|الموقع)\s*[:：]\s*(.+)$/iu
};
const profession = /\b(?:architect|designer|director|engineer|manager|founder|consultant|analyst|developer|lead|partner|president|officer|coordinator|professor|accountant|attorney|specialist|CEO|CTO|CFO|VP)\b|(?:مدير|مديرة|مهندس|مصمم|مستشار|مطور|رئيس)/iu;
const business = /\b(?:studio|labs?|group|partners|consulting|solutions|technologies|systems|associates|inc|ltd|llc|agency|company|university|bank|ventures)\b|(?:شركة|مؤسسة|مجموعة)/iu;
const emailPattern = /[\p{L}\d._%+'-]+@[\p{L}\d.-]+\.[\p{L}]{2,}/iu;
const phonePattern = /(?:\+|00)?\d[\d ().\u2010-\u2014-]{5,}\d/g;
const contactLabel = /^(?:(?:e-?mail|mobile|cell|tel(?:ephone)?|phone|fax|web(?:site)?|address|city|location|contact|وظيفة|هاتف|جوال|موبايل|البريد|العنوان)\b|www\.|https?:\/\/)/iu;

function normalizeNumbers(value) {
  return value.replace(/[٠-٩۰-۹]/g, digit => String(digit.codePointAt(0) % 16));
}

export function extractContact(front = '', back = '') {
  const lines = [front, back].flatMap(side => String(side).split(/\r?\n/))
    .map(line => line.trim().replace(/[ \t]+/g, ' ')).filter(Boolean);
  const fields = {name: '', role: '', company: '', email: '', phone: '', city: ''};
  const labeledLines = new Set();
  for (const line of lines) {
    for (const [field, pattern] of Object.entries(labels)) {
      const match = line.match(pattern);
      if (!match) continue;
      if (!fields[field]) fields[field] = match[1].trim();
      labeledLines.add(line);
    }
    if (!fields.email) fields.email = line.replace(/\s*@\s*/g, '@').match(emailPattern)?.[0] || '';
  }
  // Prefer phone/mobile to fax when both appear on the card.
  for (const line of lines.filter(line => !/\bfax\b|فاكس/iu.test(line))) {
    const match = normalizeNumbers(line).match(phonePattern)?.find(value => {
      const digits = value.replace(/\D/g, '');
      return digits.length >= 7 && digits.length <= 16;
    });
    if (match) { fields.phone = match.trim(); break; }
  }
  const candidates = lines.filter(line => !labeledLines.has(line) && !contactLabel.test(line)
    && !/[@:/\d٠-٩۰-۹]/u.test(line) && !/\b[\w-]+\.[a-z]{2,}\b/i.test(line) && line.length <= 72);
  if (!fields.city) fields.city = candidates.find(line => /^[\p{L} .'-]+,\s*(?:[A-Z]{2,3}|Iraq|Scotland|England|United Kingdom)$/u.test(line)) || '';
  if (!fields.role) fields.role = candidates.find(line => profession.test(line)) || '';
  if (!fields.company) fields.company = candidates.find(line => line !== fields.role && business.test(line)) || '';
  if (!fields.name) fields.name = candidates.find(line => ![fields.company, fields.role, fields.city].includes(line)
    && /^(?:[\p{L}\p{M}.'’–-]+\s+){1,4}[\p{L}\p{M}.'’–-]+$/u.test(line)) || '';
  return fields;
}

let connection;
function database() {
  if (connection) return connection;
  connection = new Promise((resolve, reject) => {
    const request = indexedDB.open('bbx-physical-cards-v1', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('photos');
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error('Close other BBX tabs and try saving again.'));
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => { db.close(); connection = undefined; };
      resolve(db);
    };
  }).catch(error => { connection = undefined; throw error; });
  return connection;
}

async function transact(mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('photos', mode);
    const request = operation(tx.objectStore('photos'));
    tx.oncomplete = () => resolve(request.result);
    tx.onabort = () => reject(tx.error || new Error('The photo transaction was interrupted.'));
    tx.onerror = () => reject(tx.error || new Error('The photos could not be stored.'));
  });
}

export const photoStore = {
  get: id => transact('readonly', store => store.get(id)),
  put: (id, photos) => transact('readwrite', store => store.put(photos, id)),
  remove: id => transact('readwrite', store => store.delete(id)),
  clear: () => transact('readwrite', store => store.clear())
};

// Both sides go into one photo record. A failed contact write must not leave a saved scan.
export async function commitScan(id, photos, writeContact, store = photoStore) {
  const previous = await store.get(id);
  await store.put(id, {front: photos.front, back: photos.back || null});
  try {
    await writeContact();
  } catch (error) {
    if (previous) await store.put(id, previous);
    else await store.remove(id);
    throw error;
  }
}
