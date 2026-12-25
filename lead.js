// Chat and photo box. Both send the same thing: name, contact, address, message and photos.
// Before the site goes live, put the address of the service that emails him between the quotes below.
const LIVE_URL = '';
const onThisPc = ['localhost', '127.0.0.1'].includes(location.hostname);
const LEAD_URL = onThisPc ? '/lead' : LIVE_URL;
const MAX_PHOTOS = 6;

// On this computer, problems go into preview-error.log through the preview server.
function report(what, err) {
  console.error(what, err);
  if (onThisPc) fetch('/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ what, error: String(err?.stack || err) }) }).catch(() => {});
}
addEventListener('error', e => report('Running the page', e.error || e.message));
addEventListener('unhandledrejection', e => report('Running the page', e.reason));

const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

// Shrinks a photo so it sends quickly from a phone.
async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image(); img.src = url; await img.decode();
    const s = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = el('canvas'); c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .8);
  } finally { URL.revokeObjectURL(url); }
}

// Handles picking, previewing and removing photos. Tap a photo to remove it.
function photoPicker(input, thumbs, say) {
  let photos = [], busy = Promise.resolve();
  const draw = () => thumbs.replaceChildren(...photos.map((src, i) => {
    const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', `Remove photo ${i + 1}`);
    const img = el('img'); img.src = src; img.alt = ''; b.append(img, el('i', '', '×'));
    b.onclick = () => { photos.splice(i, 1); draw(); }; return b;
  }));
  const add = files => busy = busy.then(async () => {
    say('');
    for (const f of files) {
      if (photos.length >= MAX_PHOTOS) { say(`That's the limit: ${MAX_PHOTOS} photos.`); break; }
      try { photos.push(await shrink(f)); } catch (e) { report(`Reading photo ${f.name}`, e); say(`Couldn't open ${f.name}. Try a JPG or a screenshot of it.`); }
    }
    draw();
  });
  input.onchange = () => { add([...input.files]); input.value = ''; };
  return { add, get: async () => { await busy; return photos; }, clear: () => { photos = []; draw(); } };
}

async function sendLead(lead) {
  if (!LEAD_URL) throw new Error('No sending address is set yet (LIVE_URL in lead.js)');
  const r = await fetch(LEAD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(lead) });
  if (!r.ok) throw new Error(`The server answered ${r.status}`);
}
const SENT = onThisPc ? 'Test worked. Saved on this computer only, nobody was emailed.' : "Got it. We'll get back to you soon.";
const FAILED = "That didn't go through. Please call us instead.";

// Photo box
{
  const form = document.querySelector('#photos'), drop = form.querySelector('.drop'), btn = form.querySelector('.btn');
  const say = t => form.querySelector('.say').textContent = t;
  const pick = photoPicker(form.querySelector('[type=file]'), form.querySelector('.thumbs'), say);
  drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
  drop.ondragleave = () => drop.classList.remove('over');
  drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); pick.add([...e.dataTransfer.files]); };
  form.onsubmit = async e => {
    e.preventDefault(); btn.disabled = true;
    try {
      const photos = await pick.get();
      if (!photos.length) { say('Add at least one photo first.'); return; }
      say('Sending...');
      await sendLead({ from: 'Photo box', name: form.elements.name.value, contact: form.elements.contact.value, message: form.elements.message.value, photos });
      form.reset(); pick.clear(); say(SENT);
    } catch (err) { report('Sending photos', err); say(FAILED); } finally { btn.disabled = false; }
  };
}

// Chat: asks a few set questions, then sends the answers
{
  const box = document.querySelector('#chat'), log = box.querySelector('.log'), form = box.querySelector('form'), open = document.querySelector('.chatbtn');
  const QUESTIONS = [
    ['name', "Hi! I'll take your info and pass it along. What's your name?", 'Your name', 'name'],
    ['contact', "What's the best phone number or email for you?", 'Phone or email', 'on'],
    ['address', 'What city or address is the job at?', 'City or address', 'street-address'],
    ['message', "What's going on? Leak, smell, sewer, or finding buried lines?", 'Tell us about it', 'off'],
  ];
  let step = 0, lead = { from: 'Chat' }, pick, started = false;
  const add = (text, me) => { log.append(el('p', me ? 'me' : '', text)); log.scrollTop = log.scrollHeight; };
  const button = (text, cls) => el('button', 'btn ' + cls, text);

  function ask() {
    const [, text, hint, fill] = QUESTIONS[step]; add(text);
    const f = el('input', 'field'); f.placeholder = hint; f.setAttribute('aria-label', hint); f.required = true; f.maxLength = 1000; f.autocomplete = fill;
    form.replaceChildren(f, button('Send', '')); f.focus();
    form.onsubmit = e => {
      e.preventDefault(); const v = f.value.trim(); if (!v) return;
      add(v, true); lead[QUESTIONS[step][0]] = v; ++step < QUESTIONS.length ? ask() : askPhotos();
    };
  }
  function askPhotos() {
    add('Got photos of it? Add them here, or just hit Send.');
    const label = el('label', 'btn blue', 'Add photos'), input = el('input', 'hide'); input.type = 'file'; input.accept = 'image/*'; input.multiple = true; label.append(input);
    const thumbs = el('div', 'thumbs'), send = button('Send', ''); thumbs.style.cssText = 'flex-basis:100%;margin:0';
    pick = photoPicker(input, thumbs, t => t && add(t));
    form.replaceChildren(thumbs, label, send); send.focus();
    form.onsubmit = async e => {
      e.preventDefault(); send.disabled = true;
      try { await sendLead({ ...lead, photos: await pick.get() }); add(SENT); again(); }
      catch (err) { report('Sending the chat', err); add(FAILED); send.disabled = false; }
    };
  }
  function again() {
    form.replaceChildren(button('Start over', 'blue'));
    form.onsubmit = e => { e.preventDefault(); step = 0; lead = { from: 'Chat' }; log.replaceChildren(); ask(); };
  }
  const show = on => { box.hidden = !on; open.hidden = on; open.style.display = on ? 'none' : ''; open.setAttribute('aria-expanded', on);
    if (on && !started) { started = true; ask(); } else if (on) form.querySelector('input,button')?.focus(); else open.focus(); };
  open.onclick = () => show(true);
  box.querySelector('header button').onclick = () => show(false);
  box.onkeydown = e => { if (e.key === 'Escape') show(false); };
}
