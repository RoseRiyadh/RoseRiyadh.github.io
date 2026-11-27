'use strict';
// Fictional seed data. No backend, tracking, sign-in, or external data service.
const STORAGE_KEY = 'bbx-wallet-demo-v1';
const THEMES = ['violet','lime','peach','ink','blue','pink'];
const CATEGORIES = ['All','Design','Technology','Product','Business'];
const seedCards = [
  {id:'amelia',name:'Amelia Lawson',role:'Creative Director',company:'Studio North',email:'amelia@example.com',phone:'+44 7700 900101',city:'Edinburgh, UK',category:'Design',theme:'violet',favorite:true,note:'Met at the design meetup. Interested in a brand collaboration. Catch up next week.',owned:false},
  {id:'marcus',name:'Marcus Kim',role:'Founder',company:'Forma Labs',email:'marcus@example.com',phone:'+44 7700 900102',city:'London, UK',category:'Technology',theme:'lime',favorite:true,note:'Building a small product team. Send the introduction we discussed.',owned:false},
  {id:'sofia',name:'Sofia Navarro',role:'Product Lead',company:'Meridian',email:'sofia@example.com',phone:'+44 7700 900103',city:'Amsterdam, NL',category:'Product',theme:'peach',favorite:false,note:'',owned:false},
  {id:'oliver',name:'Oliver Chen',role:'Software Engineer',company:'Orbit Works',email:'oliver@example.com',phone:'+44 7700 900104',city:'Berlin, DE',category:'Technology',theme:'ink',favorite:false,note:'Discussed API design and developer experience. Share the reading list.',owned:false},
  {id:'leila',name:'Leila Haddad',role:'Strategy Consultant',company:'Common Ground',email:'leila@example.com',phone:'+44 7700 900105',city:'Dubai, UAE',category:'Business',theme:'blue',favorite:false,note:'',owned:false},
  {id:'daniel',name:'Daniel Brooks',role:'Brand Designer',company:'Fieldwork',email:'daniel@example.com',phone:'+44 7700 900106',city:'Manchester, UK',category:'Design',theme:'pink',favorite:false,note:'',owned:false}
];
const seedMine = {id:'jamie',name:'Jamie Davis',role:'Product Designer',company:'Independent',email:'jamie@example.com',phone:'+44 7700 900100',city:'Edinburgh, UK',category:'Design',theme:'ink',favorite:false,note:'',owned:true};
const initialState = () => ({cards:structuredClone(seedCards),mine:[structuredClone(seedMine)]});
const textField = (value,max=500) => typeof value==='string'?value.slice(0,max):'';
function cleanCard(card){
  if(!card||typeof card!=='object'||!textField(card.id)||!textField(card.name))return null;
  return {id:textField(card.id,80),name:textField(card.name,65),role:textField(card.role,70),company:textField(card.company,70),email:textField(card.email,120),phone:textField(card.phone,40),city:textField(card.city,80),category:CATEGORIES.includes(card.category)&&card.category!=='All'?card.category:'Business',theme:THEMES.includes(card.theme)?card.theme:'violet',favorite:!!card.favorite,note:textField(card.note,4000),owned:!!card.owned,hasScan:card.hasScan===true};
}
let storageAvailable=true;
function loadState(){try{const stored=localStorage.getItem(STORAGE_KEY);if(!stored)return initialState();const p=JSON.parse(stored);if(!Array.isArray(p.cards)||!Array.isArray(p.mine))return initialState();return{cards:p.cards.slice(0,200).map(cleanCard).filter(Boolean).map(c=>({...c,owned:false})),mine:p.mine.slice(0,100).map(cleanCard).filter(Boolean).map(c=>({...c,owned:true}))};}catch{storageAvailable=false;return initialState();}}
let state=loadState();let view='wallet';let category='All';let query='';let toastTimer;
const app=document.getElementById('app');const dialog=document.getElementById('dialog');const content=document.getElementById('dialog-content');
const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const initials = name => name.trim().split(/\s+/).slice(0,2).map(p=>p[0]).join('').toUpperCase();
const allCards = () => [...state.cards,...state.mine];
const getCard = id => allCards().find(c=>c.id===id);
function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(state));return true;}catch{storageAvailable=false;toast('Browser storage is unavailable. Changes last for this session.');return false;}}
function toast(message){const t=document.getElementById('toast');clearTimeout(toastTimer);t.textContent=message;t.hidden=false;toastTimer=setTimeout(()=>{t.hidden=true;},4500);}
let releaseGallery;
function clearGallery() { releaseGallery?.(); releaseGallery = undefined; }
dialog.addEventListener('close', clearGallery);
function showDialog(title,html){clearGallery();document.getElementById('dialog-title').textContent=title;content.innerHTML=html;if(!dialog.open)dialog.showModal();}
document.getElementById('dialog-close').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();}});
function cardFace(card){return `<div class="card-face theme-${card.theme}"><div class="card-topline"><span class="card-monogram">${esc(initials(card.name))}</span><span class="card-bbx">bbx.</span></div><div><h3>${esc(card.name)}</h3><p>${[card.role,card.company].filter(Boolean).map(esc).join(' · ')}</p></div><div class="card-bottom"><span>${esc(card.city)}</span><span class="card-chip">${esc(card.category)}</span></div></div>`;}
function cardMarkup(card){return `<article class="wallet-card"><button class="card-open" data-action="detail" data-id="${esc(card.id)}" aria-label="Open ${esc(card.name)}'s card">${cardFace(card)}<div class="card-meta"><strong>${card.owned?'Your virtual card':'↳ '+esc(card.company||'Independent')}</strong><span>${card.hasScan?'Scanned card':card.note?'▤ Private note':'View card'}</span></div></button>${card.owned?'':`<button class="favorite-button" data-action="favorite" data-id="${esc(card.id)}" aria-label="${card.favorite?'Remove '+esc(card.name)+' from':'Add '+esc(card.name)+' to'} favorites" aria-pressed="${card.favorite}">${card.favorite?'★':'☆'}</button>`}</article>`;}
function render(){
  const favoriteCount=state.cards.filter(c=>c.favorite).length;
  const mine=state.mine[0];
  app.innerHTML=`<div class="app-shell"><aside class="sidebar" aria-label="Wallet sidebar"><a class="sidebar-brand" href="index.html"><span class="brand">bbx<span class="brand-square"></span></span><small>Business<br>Wallet</small></a><span class="workspace-label">YOUR WORKSPACE</span><nav class="app-nav" aria-label="Wallet navigation">${[['wallet','▦','My wallet',state.cards.length],['favorites','☆','Favorites',favoriteCount],['mine','◈','My cards',state.mine.length],['notes','▤','Private notes',state.cards.filter(c=>c.note).length]].map(([id,icon,label,count])=>`<button data-view="${id}" class="${view===id?'active':''}" ${view===id?'aria-current="page"':''}><span class="nav-icon" aria-hidden="true">${icon}</span>${label}<span class="nav-count">${String(count).padStart(2,'0')}</span></button>`).join('')}</nav><div class="sidebar-bottom"><div class="demo-notice"><strong>A little space to explore.</strong>Fictional contacts. Real interactions. Your changes stay in this browser.</div><a href="index.html#engineering">Behind the build</a><a href="index.html">View the case study</a><div class="user-profile"><span class="avatar avatar-purple">JD</span><div><strong>Jamie Davis</strong><small>Demo workspace</small></div></div></div></aside><main class="app-main" id="app-main"><header class="app-topbar"><a class="mobile-app-brand" href="index.html" aria-label="BBX case study">bbx.</a><div class="breadcrumb">Workspace <span>/ &nbsp;${({wallet:'My wallet',favorites:'Favorites',mine:'My cards',notes:'Private notes'})[view]}</span></div><div class="app-topbar-right"><a href="index.html" class="text-link">Project case study</a><span class="demo-badge">DEMO</span><span class="avatar avatar-purple" style="width:31px;height:31px;font-size:.6rem">JD</span></div></header><div class="app-content"><div class="app-welcome"><div><span class="eyebrow">YOUR PEOPLE. YOUR POSSIBILITIES.</span><h1>${({wallet:'Your circle, organized.',favorites:'The people you come back to.',mine:'Make an introduction.',notes:'Keep the context close.'})[view]}</h1><p>${({wallet:'Good connections are worth keeping.',favorites:'Your favorite connections, all in one place.',mine:'A little personality. A lasting first impression.',notes:'A space for the details only you need to know.'})[view]}</p></div><div class="wallet-actions">${view==='mine'?'':'<button class="button button-dark" data-action="scan">Scan a card</button>'}<button class="button ${view==='mine'?'button-dark':'button-ghost'}" data-action="create">${view==='mine'?'Create a card':'Add a card'}</button></div></div><div class="app-layout"><section aria-label="${view==='notes'?'Private notes':'Business cards'}"><div class="app-banner"><div><h2>A card is just the beginning.</h2><p>Keep the details. Follow up with purpose.<br>Turn introductions into something more.</p></div><span class="banner-symbol" aria-hidden="true">✦</span></div><div class="wallet-controls"><div class="wallet-tab-title">${({wallet:'All connections',favorites:'Favorites',mine:'Your virtual cards',notes:'Private notes'})[view]} <span id="result-count"></span></div><label class="search-wrap"><span aria-hidden="true">⌕</span><input id="contact-search" type="search" placeholder="${view==='notes'?'Search notes…':'Find a connection…'}" aria-label="${view==='notes'?'Search private notes':'Search contacts'}" value="${esc(query)}" autocomplete="off"></label></div>${view!=='notes'?`<div class="filter-row" aria-label="Filter by field">${CATEGORIES.map(c=>`<button class="filter-chip ${category===c?'active':''}" data-category="${c}" aria-pressed="${category===c}">${c}</button>`).join('')}</div>`:''}<div id="results" class="${view==='notes'?'note-list':'cards-grid'}"></div></section><aside class="context-panel" aria-label="Wallet information"><section class="context-box"><h2>My business card <span>YOUR IDENTITY</span></h2>${mine?`<div class="my-mini-card"><span class="mini-brand">bbx.</span><div><h3>${esc(mine.name)}</h3><p>${esc(mine.role)}</p></div><div class="card-bottom"><span>${esc(mine.city)}</span><span>✦</span></div></div><div class="context-card-buttons"><button data-action="edit" data-id="${esc(mine.id)}">Edit card</button><button data-action="share" data-id="${esc(mine.id)}">Share card</button></div>`:`<p class="context-info">Make your first virtual business card.</p><button class="button button-small button-dark" data-action="create-owned">Create a card</button>`}</section><section class="context-box"><h2>The little details <span>PRIVATE</span></h2>${state.cards.filter(c=>c.note).slice(0,2).map(c=>`<div class="reminder"><span class="avatar avatar-${c.theme==='ink'?'purple':c.theme}">${esc(initials(c.name))}</span><div><strong>${esc(c.name)}</strong><p>${esc(c.note.slice(0,96))}${c.note.length>96?'…':''}</p></div></div>`).join('')||'<p class="context-info">Add a note to a connection to see it here.</p>'}</section><p class="context-info"><strong>A portfolio, brought to life.</strong><br>Backend & system design by Rose R. Salim.<br>This web demo uses browser-local data.</p></aside></div><footer class="app-footer"><span>BBX Business Wallet · Portfolio demo</span><button data-action="reset">Reset demo data</button></footer></div></main></div>`;
  renderResults();
  document.getElementById('contact-search').addEventListener('input',event=>{query=event.target.value;renderResults();});
}
function renderResults(){
  let cards=view==='mine'?state.mine:state.cards;
  if(view==='favorites')cards=cards.filter(c=>c.favorite);
  if(view==='notes')cards=cards.filter(c=>c.note);
  else if(category!=='All')cards=cards.filter(c=>c.category===category);
  const term=query.trim().toLowerCase();
  cards=cards.filter(c=>[c.name,c.role,c.company,c.city,c.category,...(view==='notes'?[c.note]:[])].join(' ').toLowerCase().includes(term));
  document.getElementById('result-count').textContent=String(cards.length).padStart(2,'0');
  document.getElementById('results').innerHTML=cards.length?(view==='notes'?cards.map(c=>`<article class="note-entry"><h3>${esc(c.name)} <span class="private-pill">Private</span></h3><p>${esc(c.note)}</p><button class="button button-ghost button-small" data-action="detail" data-id="${esc(c.id)}">View card & edit note</button></article>`).join(''):cards.map(cardMarkup).join('')):`<div class="empty-state"><h2>${term?'No matching connections.':view==='favorites'?'Your favorites start here.':view==='notes'?'A little context goes a long way.':'Make room for a new connection.'}</h2><p>${term?'Try a name, company, city, or another search.':view==='favorites'?'Tap the star on a card to keep it close.':view==='notes'?'Open a contact and save a private note.':'Create a business card to get started.'}</p><button class="button button-small button-ghost" data-action="${term?'clear-search':view==='mine'?'create-owned':'all-connections'}">${term?'Clear search':view==='mine'?'Create a card':'View all connections'}</button></div>`;
}
function safeEmail(email){return /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email);}
function detailLines(card){return `<div class="detail-lines"><div><span>Email</span>${safeEmail(card.email)?`<a href="mailto:${esc(card.email)}">${esc(card.email)}</a>`:`<strong>${esc(card.email||'Not provided')}</strong>`}</div><div><span>Phone</span><strong>${esc(card.phone||'Not provided')}</strong></div><div><span>Location</span><strong>${esc(card.city||'Not provided')}</strong></div></div>`;}
function showDetail(id){const c=getCard(id);if(!c)return;showDialog(c.owned?'Your virtual business card':'A connection worth keeping',`${cardFace(c)}${detailLines(c)}${c.hasScan?'<section id="scan-gallery" class="scan-gallery" aria-label="Scanned card photos"></section>':''}${!c.owned?`<form id="note-form"><label class="field">Private note<textarea id="private-note" maxlength="4000" placeholder="Where did you meet? What should you remember?">${esc(c.note)}</textarea><span class="field-help">Only stored in this browser. Notes are never included in shared cards.</span></label><button class="button button-dark button-small" type="submit">Save note</button></form>`:''}<div class="dialog-actions"><button class="button button-ghost" data-action="edit" data-id="${esc(c.id)}">Edit card</button><button class="button button-ghost" data-action="download" data-id="${esc(c.id)}">Download contact</button><button class="button button-dark" data-action="share" data-id="${esc(c.id)}">Share card</button></div>`);openGallery(c);document.getElementById('note-form')?.addEventListener('submit',event=>{event.preventDefault();c.note=document.getElementById('private-note').value.trim();const ok=save();render();if(ok)toast(c.note?'Private note saved.':'Private note removed.');});}
function showEditor(id,owned=false){
  const existing=id?getCard(id):null;
  const c=existing||{name:'',role:'',company:'',email:'',phone:'',city:'',category:'Design',theme:'violet',owned};
  const fields=[['name','Full name','text',65,true],['role','Job title','text',70,!c.hasScan],['company','Company','text',70,false],['city','City & country','text',80,false],['email','Email','email',120,false],['phone','Phone','tel',40,false]];
  showDialog(existing?'Edit business card':owned?'Create your virtual card':'Add a new connection',`<p class="privacy-note">Try this with sample information. Cards and changes are saved in this browser. Shared links contain the card details you choose to share.</p><form id="card-form"><div class="form-grid">${fields.map(([key,label,type,max,required])=>`<label class="field">${label}${required?' *':''}<input name="${key}" type="${type}" value="${esc(c[key])}" maxlength="${max}" ${required?'required':''} ${key==='name'?'autocomplete="off"':''}></label>`).join('')}</div><label class="field">Field<select name="category">${CATEGORIES.slice(1).map(cat=>`<option ${c.category===cat?'selected':''}>${cat}</option>`).join('')}</select></label><fieldset style="border:0;padding:0;margin:0"><legend class="field" style="margin-bottom:12px">Card color</legend><div class="theme-options">${THEMES.map(theme=>`<input class="theme-option theme-${theme}" type="radio" name="theme" value="${theme}" aria-label="${theme} card color" ${c.theme===theme?'checked':''}>`).join('')}</div></fieldset><div id="editor-preview">${cardFace({...c,name:c.name||'Your name',role:c.role||'Your title',city:c.city||'Your city'})}</div><div class="dialog-actions"><button class="button button-ghost" type="button" data-action="cancel">Cancel</button><button class="button button-dark" type="submit">${existing?'Save changes':owned?'Create my card':'Add connection'}</button></div>${existing?'<button class="delete-button" type="button" id="delete-card">Remove this card</button>':''}</form>`);
  const form=document.getElementById('card-form');
  form.addEventListener('input',()=>{const f=new FormData(form);document.getElementById('editor-preview').innerHTML=cardFace({...c,...Object.fromEntries(f),name:f.get('name')||'Your name',role:f.get('role')||'Your title',city:f.get('city')||'Your city'});});
  form.addEventListener('submit',event=>{event.preventDefault();const f=Object.fromEntries(new FormData(form));const name=f.name.trim();const role=f.role.trim();if(!name||(!role&&!c.hasScan)){toast(c.hasScan?'Please add a name.':'Please add a name and job title.');return;}const card=cleanCard({...c,...f,name,role,id:existing?.id||'card-'+crypto.randomUUID()});if(existing)Object.assign(existing,card);else (owned?state.mine:state.cards).push(card);const ok=save();query='';category='All';if(!existing)view=owned?'mine':'wallet';dialog.close();render();if(ok)toast(existing?'Card updated.':owned?'Your virtual card is ready.':'Connection added.');});
  document.getElementById('delete-card')?.addEventListener('click',()=>{showDialog('Remove this card?',`<p>This removes ${esc(existing.name)}’s card${existing.hasScan?', including its scanned photos':''}${existing.note?' and its private note':''} from this browser’s demo.</p><div class="dialog-actions"><button class="button button-ghost" data-action="cancel">Keep card</button><button class="button button-dark" id="confirm-delete">Remove card</button></div>`);document.getElementById('confirm-delete').addEventListener('click', event => finishRemoval(existing, event.currentTarget));});
}
function openGallery(card) {
  if (!card.hasScan) return;
  const host = document.getElementById('scan-gallery');
  import('./scanner.js').then(({mountGallery}) => {
    if (host.isConnected && dialog.open) {
      releaseGallery = mountGallery(host, card.id, () => launchScanner(card));
    }
  }).catch(() => { if (host.isConnected) host.textContent = 'The photo viewer could not load. Refresh to try again.'; });
}

function writeScannedContact(id, fields, editing) {
  const current = localStorage.getItem(STORAGE_KEY) ? loadState() : state;
  const previous = current.cards.find(card => card.id === id);
  if (editing && !previous) throw new RangeError('This contact was removed. Close the scanner and add it as a new card.');
  if (!previous && current.cards.length >= 200) throw new RangeError('This demo wallet holds 200 contacts. Remove a card and try again.');
  const card = cleanCard({...previous, ...fields, id, owned: false, hasScan: true});
  if (!card) throw new RangeError('Enter a name or business name for this contact.');
  const cards = previous ? current.cards.map(item => item.id === id ? card : item) : [card, ...current.cards];
  const next = {...current, cards};
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  state = next;
}

async function launchScanner(card = null) {
  try {
    const {openScanner} = await import('./scanner.js');
    if (dialog.open) dialog.close();
    const clearScanLink = () => {
      if (location.hash === '#scan') history.replaceState(null, '', location.pathname + location.search);
    };
    openScanner({
      card,
      writeContact: writeScannedContact,
      onSaved(id) {
        clearScanLink();
        view = 'wallet'; category = 'All'; query = '';
        render();
        showDetail(id);
        toast('Scanned card saved.');
      },
      onCancel() {
        clearScanLink();
        if (card && getCard(card.id)) showDetail(card.id);
      }
    });
  } catch {
    toast('The scanner could not load. Refresh the wallet and try again.');
  }
}

async function finishRemoval(card, button) {
  if (button.disabled) return;
  button.disabled = true;
  // Read the current wallet before deleting so a second tab's new scans are included.
  const current = storageAvailable && localStorage.getItem(STORAGE_KEY) ? loadState() : state;
  const next = card ? {
    cards: current.cards.filter(item => item.id !== card.id),
    mine: current.mine.filter(item => item.id !== card.id)
  } : initialState();
  const hasPhotos = card ? card.hasScan : current.cards.some(item => item.hasScan);
  try {
    if (hasPhotos) {
      const {photoStore} = await import('./scan-core.js');
      const before = localStorage.getItem(STORAGE_KEY);
      const after = JSON.stringify(next);
      localStorage.setItem(STORAGE_KEY, after);
      try {
        if (card) await photoStore.remove(card.id);
        else await photoStore.clear();
      } catch (error) {
        if (localStorage.getItem(STORAGE_KEY) === after) {
          if (before === null) localStorage.removeItem(STORAGE_KEY);
          else localStorage.setItem(STORAGE_KEY, before);
        }
        throw error;
      }
      state = next;
    } else {
      state = next;
      save();
    }
    if (!card) { view = 'wallet'; category = 'All'; query = ''; }
    dialog.close();
    render();
    toast(card ? 'Card removed.' : 'Demo reset.');
  } catch {
    button.disabled = false;
    let message = content.querySelector('[data-removal-error]');
    if (!message) {
      message = document.createElement('p');
      message.dataset.removalError = '';
      message.setAttribute('role','alert');
      content.append(message);
    }
    message.textContent = 'The stored contact and photos could not be removed. Please try again.';
  }
}

function publicCard(card){const {name,role,company,email,phone,city,category,theme}=card;return {name,role,company,email,phone,city,category,theme};}
function makeShareUrl(card){const bytes=new TextEncoder().encode(JSON.stringify(publicCard(card)));let binary='';bytes.forEach(b=>binary+=String.fromCharCode(b));const url=new URL('demo.html',location.href);url.hash='card='+btoa(binary).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return url.href;}
async function copyText(value){try{await navigator.clipboard.writeText(value);toast('Card link copied.');}catch{toast('Copy is unavailable. Select and copy the link from the field.');}}
function showShare(id){const c=getCard(id);if(!c)return;const url=makeShareUrl(c);showDialog('Good connections travel.',`${cardFace(c)}<p class="privacy-note">This link includes the visible card details. Anyone with it can view them. Private notes and favorites are excluded. Existing shared links stay accessible even if you edit or remove the local card.</p><label class="field" for="share-link">Shareable card link</label><div class="share-url"><input id="share-link" readonly value="${esc(url)}"><button class="button button-dark button-small" id="copy-link">Copy</button></div><div class="dialog-actions"><button class="button button-ghost" data-action="download" data-id="${esc(c.id)}">Download contact</button><a class="button button-dark" href="${esc(url)}" target="_blank" rel="noopener">Preview shared card</a></div>`);document.getElementById('copy-link').addEventListener('click',()=>copyText(url));document.getElementById('share-link').addEventListener('click',event=>event.target.select());}
const vcfEscape=value=>String(value||'').replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');
function foldVcfLine(line){const chunks=[];let part='';let length=0;for(const char of line){const size=new TextEncoder().encode(char).length;if(length+size>75){chunks.push(part);part=' ';length=1;}part+=char;length+=size;}chunks.push(part);return chunks.join('\r\n');}
function downloadVcard(card){const name=card.name.trim().split(/\s+/);const first=name.shift()||'';const last=name.join(' ');const lines=['BEGIN:VCARD','VERSION:3.0',`N:${vcfEscape(last)};${vcfEscape(first)};;;`,`FN:${vcfEscape(card.name)}`,`ORG:${vcfEscape(card.company)}`,`TITLE:${vcfEscape(card.role)}`,`EMAIL;TYPE=INTERNET:${vcfEscape(card.email)}`,`TEL;TYPE=CELL:${vcfEscape(card.phone)}`,`ADR;TYPE=WORK:;;;${vcfEscape(card.city)};;;`,'END:VCARD'];const blob=new Blob([lines.map(foldVcfLine).join('\r\n')+'\r\n'],{type:'text/vcard;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=card.name.replace(/[^\p{L}\p{N}-]+/gu,'-').slice(0,70)+'.vcf';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);toast('Contact file downloaded.');}
function resetDemo(){showDialog('Start with a fresh circle?',`<p>This clears saved cards, scanned photos, favorites, and private notes in this browser, then restores the sample contacts.</p><div class="dialog-actions"><button class="button button-ghost" data-action="cancel">Keep my changes</button><button class="button button-dark" id="confirm-reset">Reset demo</button></div>`);document.getElementById('confirm-reset').addEventListener('click', event => finishRemoval(null, event.currentTarget));}
document.addEventListener('click',event=>{
  const button=event.target.closest('[data-action],[data-view],[data-category]');if(!button)return;
  if(button.dataset.view){view=button.dataset.view;query='';category='All';render();return;}
  if(button.dataset.category){category=button.dataset.category;render();return;}
  const {action,id}=button.dataset;
  if(action==='detail')showDetail(id);
  else if(action==='favorite'){const c=getCard(id);if(c){c.favorite=!c.favorite;save();render();}}
  else if(action==='scan')void launchScanner();
  else if(action==='create')showEditor(null,view==='mine');
  else if(action==='create-owned')showEditor(null,true);
  else if(action==='edit')showEditor(id);
  else if(action==='share')showShare(id);
  else if(action==='download'){const c=getCard(id);if(c)downloadVcard(c);}
  else if(action==='cancel')dialog.close();
  else if(action==='reset')resetDemo();
  else if(action==='clear-search'){query='';render();}
  else if(action==='all-connections'){view='wallet';category='All';query='';render();}
});
function readSharedCard(){
  if(!location.hash.startsWith('#card='))return false;
  try{const encoded=location.hash.slice(6);if(encoded.length>12000)throw new Error('Oversized card');const binary=atob(encoded.replace(/-/g,'+').replace(/_/g,'/'));const bytes=Uint8Array.from(binary,c=>c.charCodeAt(0));const raw=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));const c=cleanCard({...raw,id:'shared',owned:false,favorite:false,note:'',hasScan:false});if(!c)throw new Error('Invalid card');app.innerHTML=`<div class="shared-banner"><span>A business card, shared with you.</span><a class="text-link" href="demo.html">Open your wallet</a></div><main class="shared-view" id="app-main"><a class="brand" href="index.html">bbx<span class="brand-square"></span></a>${cardFace(c)}${detailLines(c)}<div class="dialog-actions"><button class="button button-ghost" id="save-shared">Save to demo wallet</button><button class="button button-dark" id="download-shared">Download contact</button></div><p class="shared-disclaimer">BBX portfolio demo. This card is self-described, unverified, and encoded in the shared link. No private notes are shared. Saving adds it only to this browser.</p></main>`;document.getElementById('download-shared').addEventListener('click',()=>downloadVcard(c));document.getElementById('save-shared').addEventListener('click',()=>{if(state.cards.some(card=>card.name===c.name&&card.email===c.email)){toast('This connection is already in your demo wallet.');return;}state.cards.push({...c,id:'card-'+crypto.randomUUID()});const ok=save();if(ok)toast('Connection saved to your demo wallet.');});return true;}catch{render();toast('That card link could not be opened. Your wallet is ready below.');return true;}}
function openWalletRoute() {
  if (readSharedCard()) return;
  render();
  if (location.hash === '#scan') void launchScanner();
}
window.addEventListener('hashchange', openWalletRoute);
openWalletRoute();
if(!storageAvailable)toast('Browser storage is unavailable. Changes last for this session.');
