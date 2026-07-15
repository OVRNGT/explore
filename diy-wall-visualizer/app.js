'use strict';

/* ============================== data ============================== */

const LS_KEY = 'wallviz.apiKey';
const LS_MODEL = 'wallviz.model';
const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';
const MAX_DIM = 1600; // photos are downscaled to this before upload (also strips EXIF/location)
const TIMEOUT_MS = 120000;

const MODELS = [
  { id: 'gemini-2.5-flash-image', label: 'Fast — Gemini 2.5 Flash Image (Nano Banana)' },
  { id: 'gemini-3-pro-image-preview', label: 'Best quality — Gemini 3 Pro Image (preview, pricier)' },
];

const COLORS = [
  { id: 'warmwhite', name: 'Warm White', hex: '#f2ede3', desc: 'soft warm white' },
  { id: 'greige', name: 'Greige', hex: '#b8afa1', desc: 'warm gray-beige' },
  { id: 'sage', name: 'Sage Green', hex: '#9caf88', desc: 'muted gray-green' },
  { id: 'olive', name: 'Olive', hex: '#7a8450', desc: 'earthy olive green' },
  { id: 'forest', name: 'Forest', hex: '#2f4a3c', desc: 'deep forest green' },
  { id: 'navy', name: 'Navy', hex: '#2c3e5b', desc: 'deep navy blue' },
  { id: 'dustyblue', name: 'Dusty Blue', hex: '#8ca6b4', desc: 'soft dusty blue' },
  { id: 'terracotta', name: 'Terracotta', hex: '#c06a4a', desc: 'warm terracotta' },
  { id: 'blush', name: 'Blush', hex: '#d8a99a', desc: 'dusty blush pink' },
  { id: 'mustard', name: 'Mustard', hex: '#ce9f3e', desc: 'golden mustard yellow' },
  { id: 'charcoal', name: 'Charcoal', hex: '#3e3b38', desc: 'soft charcoal' },
  { id: 'black', name: 'Soft Black', hex: '#232120', desc: 'soft black' },
];

const PROJECTS = [
  {
    id: 'paint', emoji: '🖌️', label: 'Fresh paint', finish: true,
    build: ({ walls, color, finish }) =>
      `Repaint ${walls}${color ? ` in ${color}` : ''}${finish}, with crisp clean edges at the ceiling, corners and trim.`,
  },
  {
    id: 'accent', emoji: '🎯', label: 'Accent wall', finish: true,
    build: ({ color, finish }) =>
      `Create an accent wall: paint the main wall facing the camera${color ? ` in ${color}` : ' in a bold, complementary color'}${finish}, and leave every other wall its current color.`,
  },
  {
    id: 'boardbatten', emoji: '🪵', label: 'Board & batten', finish: true,
    build: ({ walls, color, finish }) =>
      `Install board-and-batten on ${walls}: smooth panels with flat vertical battens roughly 30 cm apart and a simple top rail at three-quarter wall height${color ? `, all painted ${color}` : ''}${finish}. The wall above the rail keeps its current color unless the details say otherwise.`,
  },
  {
    id: 'wainscoting', emoji: '🏛️', label: 'Wainscoting', finish: true,
    build: ({ walls, color, finish }) =>
      `Add classic recessed-panel wainscoting with a chair rail to the lower third of ${walls}${color ? `, painted ${color}` : ', painted a crisp white'}${finish}. The upper wall keeps its current color unless the details say otherwise.`,
  },
  {
    id: 'shiplap', emoji: '🪚', label: 'Shiplap', finish: true,
    build: ({ walls, color, finish }) =>
      `Clad ${walls} in horizontal shiplap boards with subtle shadow gaps between boards${color ? `, painted ${color}` : ', in a bright white'}${finish}.`,
  },
  {
    id: 'wallpaper', emoji: '🌸', label: 'Wallpaper', finish: false,
    build: ({ walls, color, details }) =>
      `Hang wallpaper on ${walls}${color ? ` in tones of ${color}` : ''}, with clean seams and the pattern at a realistic print scale.${details ? '' : ' Choose a tasteful, modern pattern.'}`,
  },
  {
    id: 'brick', emoji: '🧱', label: 'Exposed brick', finish: false,
    build: ({ walls, color }) =>
      `Turn ${walls} into a realistic exposed-brick feature${color ? `, with the brick lime-washed in ${color}` : ', in natural red-brown brick with aged mortar joints'}.`,
  },
  {
    id: 'limewash', emoji: '🏺', label: 'Limewash', finish: false,
    build: ({ walls, color }) =>
      `Give ${walls} a soft, cloudy limewash plaster finish${color ? ` in ${color}` : ''}, with the gentle tonal movement typical of mineral paint.`,
  },
  {
    id: 'shelves', emoji: '📚', label: 'Floating shelves', finish: false,
    build: ({ walls, color }) =>
      `Mount two or three natural oak floating shelves on ${walls}, staggered, styled sparsely with books, small plants and ceramics${color ? `; also repaint that wall ${color}` : ''}.`,
  },
  {
    id: 'gallery', emoji: '🖼️', label: 'Gallery wall', finish: false,
    build: ({ walls, color }) =>
      `Hang a balanced gallery wall of framed art and photographs on ${walls}, mixing frame sizes with consistent spacing${color ? `; also repaint that wall ${color}` : ''}.`,
  },
  {
    id: 'tile', emoji: '◻️', label: 'Tile', finish: false,
    build: ({ walls, color, details }) =>
      `Tile ${walls}${color ? ` in ${color} tiles` : ''} with realistic grout lines at a believable scale${details ? '' : ', in a classic subway layout'}.`,
  },
  {
    id: 'mural', emoji: '🌈', label: 'Mural', finish: false,
    build: ({ walls, color }) =>
      `Paint a tasteful hand-painted mural on ${walls}${color ? ` built around ${color}` : ''}, following the homeowner's details for the design.`,
  },
  {
    id: 'custom', emoji: '✏️', label: 'Something else', finish: false,
    build: ({ details }) => details,
  },
];

const BUSY_PHRASES = [
  'Prepping the wall…',
  'Taping the edges…',
  'Mixing your color…',
  'Rolling on the first coat…',
  'Second coat, for good measure…',
  'Letting it dry…',
  'Standing back to admire…',
];

/* ============================== state ============================== */

const state = {
  photo: null,          // { dataUrl, w, h }
  results: [],          // { id, after, prompt, label, ts }
  currentId: null,
  lastGen: null,        // { prompt, label } of the last full generation (for variations)
  projectId: 'paint',
  colorId: 'sage',
  customHex: '#9caf88',
  busy: false,
};

const settings = {
  get apiKey() { return localStorage.getItem(LS_KEY) || ''; },
  set apiKey(v) { v ? localStorage.setItem(LS_KEY, v) : localStorage.removeItem(LS_KEY); },
  get model() { return localStorage.getItem(LS_MODEL) || MODELS[0].id; },
  set model(v) { localStorage.setItem(LS_MODEL, v); },
};

/* ============================== dom ============================== */

const $ = (sel) => document.querySelector(sel);

const els = {
  dropzone: $('#dropzone'), cameraInput: $('#cameraInput'), fileInput: $('#fileInput'),
  photoEmpty: $('#photoEmpty'), photoFilled: $('#photoFilled'), photoPreview: $('#photoPreview'),
  projectChips: $('#projectChips'), colorRow: $('#colorRow'), colorName: $('#colorName'),
  customColorInput: $('#customColorInput'), finishField: $('#finishField'), finishSelect: $('#finishSelect'),
  detailsInput: $('#detailsInput'), keepFurniture: $('#keepFurniture'),
  generateBtn: $('#generateBtn'), ctaLabel: $('.cta-label'), statusLine: $('#statusLine'), errorBox: $('#errorBox'),
  keyCallout: $('#keyCallout'),
  stagePlaceholder: $('#stagePlaceholder'), resultCard: $('#resultCard'),
  compare: $('#compare'), beforeImg: $('#beforeImg'), afterImg: $('#afterImg'), compareRange: $('#compareRange'),
  resultCaption: $('#resultCaption'), downloadBtn: $('#downloadBtn'), shareBtn: $('#shareBtn'),
  variationBtn: $('#variationBtn'), refineForm: $('#refineForm'), refineInput: $('#refineInput'), refineBtn: $('#refineBtn'),
  historyStrip: $('#historyStrip'), startOverBtn: $('#startOverBtn'),
  settingsDialog: $('#settingsDialog'), settingsNote: $('#settingsNote'), apiKeyInput: $('#apiKeyInput'),
  toggleKeyBtn: $('#toggleKeyBtn'), modelSelect: $('#modelSelect'), clearDataBtn: $('#clearDataBtn'),
};

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()));

/* ============================== photo intake ============================== */

async function acceptFile(file) {
  if (!file) return;
  if (!file.type.startsWith('image/')) {
    showError('That file isn’t an image — try a JPG, PNG or WebP.');
    return;
  }
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('decode failed'));
      i.src = url;
    });
    const scale = Math.min(1, MAX_DIM / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.getContext('2d').drawImage(img, 0, 0, w, h);
    state.photo = { dataUrl: canvas.toDataURL('image/jpeg', 0.9), w, h };
    state.results = [];
    state.currentId = null;
    state.lastGen = null;
    hideError();
    setStatus('');
    renderPhoto();
    renderResult();
  } catch {
    showError('Couldn’t read that image — try a regular JPG or PNG instead.');
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderPhoto() {
  const has = !!state.photo;
  els.photoEmpty.hidden = has;
  els.photoFilled.hidden = !has;
  if (has) els.photoPreview.src = state.photo.dataUrl;
  else els.photoPreview.removeAttribute('src');
}

/* ============================== plan controls ============================== */

function renderProjectChips() {
  els.projectChips.innerHTML = '';
  for (const p of PROJECTS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(p.id === state.projectId));
    b.textContent = `${p.emoji} ${p.label}`;
    b.addEventListener('click', () => {
      state.projectId = p.id;
      for (const c of els.projectChips.children) c.setAttribute('aria-checked', 'false');
      b.setAttribute('aria-checked', 'true');
      els.finishField.hidden = !p.finish;
    });
    els.projectChips.appendChild(b);
  }
  els.finishField.hidden = !currentProject().finish;
}

function renderSwatches() {
  els.colorRow.innerHTML = '';

  const none = document.createElement('button');
  none.type = 'button';
  none.className = 'swatch none';
  none.setAttribute('role', 'radio');
  none.setAttribute('aria-label', 'Keep current color');
  none.title = 'Keep current color';
  none.addEventListener('click', () => selectColor('none'));
  none.dataset.colorId = 'none';
  els.colorRow.appendChild(none);

  for (const c of COLORS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'swatch';
    b.style.setProperty('--sw', c.hex);
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-label', c.name);
    b.title = c.name;
    b.dataset.colorId = c.id;
    b.addEventListener('click', () => selectColor(c.id));
    els.colorRow.appendChild(b);
  }

  const custom = document.createElement('button');
  custom.type = 'button';
  custom.className = 'swatch custom';
  custom.setAttribute('role', 'radio');
  custom.setAttribute('aria-label', 'Custom color');
  custom.title = 'Custom color…';
  custom.textContent = '+';
  custom.dataset.colorId = 'custom';
  custom.addEventListener('click', () => {
    selectColor('custom');
    els.customColorInput.click();
  });
  els.colorRow.appendChild(custom);

  els.customColorInput.addEventListener('input', () => {
    state.customHex = els.customColorInput.value;
    selectColor('custom');
  });

  selectColor(state.colorId);
}

function selectColor(id) {
  state.colorId = id;
  for (const s of els.colorRow.children) {
    s.setAttribute('aria-checked', String(s.dataset.colorId === id));
  }
  const custom = els.colorRow.querySelector('.swatch.custom');
  if (id === 'custom') {
    custom.classList.add('picked');
    custom.style.setProperty('--sw', state.customHex);
    custom.textContent = '';
    els.colorName.textContent = `Custom ${state.customHex}`;
  } else {
    custom.classList.remove('picked');
    custom.style.removeProperty('--sw');
    custom.textContent = '+';
    els.colorName.textContent = id === 'none' ? 'keep current color' : COLORS.find((c) => c.id === id).name;
  }
}

const currentProject = () => PROJECTS.find((p) => p.id === state.projectId);

function colorPhrase() {
  if (state.colorId === 'none') return null;
  if (state.colorId === 'custom') return `the exact paint color with hex code ${state.customHex}`;
  const c = COLORS.find((x) => x.id === state.colorId);
  return `${c.name} (a ${c.desc}, close to hex ${c.hex})`;
}

/* ============================== prompt building ============================== */

function buildPrompt() {
  const p = currentProject();
  const details = els.detailsInput.value.trim();
  const finishVal = els.finishSelect.value;
  const parts = {
    walls: document.querySelector('input[name="walls"]:checked').value === 'all'
      ? 'all visible walls'
      : 'the main wall facing the camera',
    color: colorPhrase(),
    finish: p.finish ? ` with ${finishVal === 'eggshell' ? 'an' : 'a'} ${finishVal} finish` : '',
    details,
  };

  const instruction = p.build(parts);
  const keep = els.keepFurniture.checked;

  const lines = [
    'You are editing a real photo of a homeowner\'s room to preview a DIY makeover.',
    '',
    `Project: ${instruction}`,
  ];
  if (details && p.id !== 'custom') lines.push(`Homeowner's details: ${details}`);
  lines.push(
    '',
    'Rules for the edit:',
    '- Same room, same camera angle, same framing and perspective — the result must read as a photo taken from the exact same spot.',
    keep
      ? '- Keep all furniture, decor, flooring, ceiling, windows, doors, trim, outlets, switches and light fixtures exactly as they are — change only what the project describes.'
      : '- You may lightly restyle decor so the room complements the new wall, but keep the same furniture layout.',
    '- Match the original lighting, shadows and white balance so it looks like a genuine photograph of the finished project, not a render.',
    '- No added text, watermarks, borders or people.',
    '- Photorealistic.',
  );
  return lines.join('\n');
}

function buildRefinePrompt(text) {
  return [
    `Apply this small adjustment to the photo: ${text}`,
    '',
    'Change nothing else. Same room, same camera angle, same framing, same lighting. Photorealistic, no added text or watermarks.',
  ].join('\n');
}

/* ============================== gemini api ============================== */

function splitDataUrl(dataUrl) {
  const [head, b64] = dataUrl.split(',');
  const mime = (head.match(/^data:([^;]+)/) || [])[1] || 'image/jpeg';
  return { mime, b64 };
}

async function callGemini({ model, apiKey, mime, b64, prompt }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  let res, data;
  try {
    res = await fetch(`${API_BASE}${model}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: mime, data: b64 } }] }],
        generationConfig: { responseModalities: ['TEXT', 'IMAGE'] },
      }),
      signal: controller.signal,
    });
    data = await res.json().catch(() => null);
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    const err = new Error(data?.error?.message || `Request failed (HTTP ${res.status}).`);
    err.status = res.status;
    throw err;
  }

  const parts = data?.candidates?.[0]?.content?.parts ?? [];
  const imgPart = parts.find((p) => p.inlineData?.data);
  if (imgPart) {
    return `data:${imgPart.inlineData.mimeType || 'image/png'};base64,${imgPart.inlineData.data}`;
  }

  const text = parts.map((p) => p.text).filter(Boolean).join(' ').trim();
  const block = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason;
  throw new Error(
    text
      ? `The model replied with text instead of an image: “${text.slice(0, 240)}”`
      : `No image came back${block ? ` (reason: ${block})` : ''} — try rewording your details.`,
  );
}

async function generateImage(sourceDataUrl, prompt) {
  const { mime, b64 } = splitDataUrl(sourceDataUrl);
  const order = [settings.model, ...MODELS.map((m) => m.id).filter((id) => id !== settings.model)];
  let lastErr = null;
  for (const model of order) {
    try {
      return await callGemini({ model, apiKey: settings.apiKey, mime, b64, prompt });
    } catch (err) {
      // Only fall through to the next model when this one isn't available for the key.
      if (err.status === 404) { lastErr = err; continue; }
      throw err;
    }
  }
  throw lastErr || new Error('No image model is available for this API key.');
}

function friendlyError(err) {
  if (err.name === 'AbortError') return 'Timed out after 2 minutes — the model may be busy. Try again.';
  if (err instanceof TypeError) return 'Couldn’t reach Google’s API — check your internet connection and try again.';
  const msg = err.message || String(err);
  if (/api key not valid|api_key_invalid|permission/i.test(msg) || err.status === 401 || err.status === 403) {
    return 'Google rejected the API key — open Settings (⚙) and double-check it. Keys are free at aistudio.google.com/apikey.';
  }
  if (err.status === 429) {
    return 'Rate or quota limit reached for your key. Free-tier keys allow a limited number of images — wait a bit and try again.';
  }
  if (err.status === 404) {
    return 'The image models weren’t available for this key. In Settings, make sure the model name is right, and that your key has access to Gemini image generation.';
  }
  return msg;
}

/* ============================== generation flows ============================== */

async function runGeneration({ source, prompt, label }) {
  if (state.busy) return;
  if (!settings.apiKey) {
    openSettings('Add your (free) Google AI Studio key below, then hit Generate again.');
    return;
  }
  hideError();
  setBusy(true);
  try {
    const after = await generateImage(source, prompt);
    const result = { id: uid(), after, prompt, label, ts: Date.now() };
    state.results.push(result);
    state.currentId = result.id;
    renderResult();
    setStatus('Done! Drag the slider to compare.');
    els.resultCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showError(friendlyError(err));
    setStatus('');
  } finally {
    setBusy(false);
  }
}

function onGenerate() {
  if (!state.photo) {
    showError('Add a photo of your wall first — that’s step 1.');
    els.dropzone.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const p = currentProject();
  const details = els.detailsInput.value.trim();
  if (p.id === 'custom' && !details) {
    showError('For “Something else”, describe the project in the details box.');
    els.detailsInput.focus();
    return;
  }
  const prompt = buildPrompt();
  const colorLabel = state.colorId === 'none' ? '' : ` · ${els.colorName.textContent}`;
  const label = `${p.label}${colorLabel}`;
  state.lastGen = { prompt, label };
  runGeneration({ source: state.photo.dataUrl, prompt, label });
}

function onVariation() {
  if (!state.lastGen || !state.photo) return;
  runGeneration({
    source: state.photo.dataUrl,
    prompt: `${state.lastGen.prompt}\n\nRender a noticeably different, equally tasteful take on the same brief than you might have tried before (different tone, pattern or arrangement).`,
    label: `${state.lastGen.label} · variation`,
  });
}

function onRefine(e) {
  e.preventDefault();
  const text = els.refineInput.value.trim();
  const current = state.results.find((r) => r.id === state.currentId);
  if (!text || !current) return;
  els.refineInput.value = '';
  runGeneration({ source: current.after, prompt: buildRefinePrompt(text), label: `${current.label} · refined` });
}

/* ============================== result rendering ============================== */

function renderResult() {
  const current = state.results.find((r) => r.id === state.currentId);
  const has = !!current;
  els.resultCard.hidden = !has;
  els.stagePlaceholder.hidden = has;
  if (!has) return;

  els.compare.style.setProperty('--ar', `${state.photo.w} / ${state.photo.h}`);
  els.beforeImg.src = state.photo.dataUrl;
  els.afterImg.src = current.after;
  els.compareRange.value = 50;
  els.compare.style.setProperty('--pos', '50%');
  els.resultCaption.textContent = `${current.label} — AI preview, so treat colors and sizes as a vibe, not a measurement.`;

  els.historyStrip.innerHTML = '';
  state.results.forEach((r, i) => {
    const t = document.createElement('img');
    t.src = r.after;
    t.alt = `Version ${i + 1}: ${r.label}`;
    t.title = r.label;
    t.className = r.id === state.currentId ? 'active' : '';
    t.setAttribute('role', 'option');
    t.addEventListener('click', () => {
      state.currentId = r.id;
      renderResult();
    });
    els.historyStrip.appendChild(t);
  });
}

function setBusy(busy) {
  state.busy = busy;
  els.generateBtn.disabled = busy;
  els.generateBtn.classList.toggle('busy', busy);
  els.variationBtn.disabled = busy;
  els.refineBtn.disabled = busy;
  if (busy) {
    let i = 0;
    setStatus(BUSY_PHRASES[0]);
    state.phraseTimer = setInterval(() => {
      i = (i + 1) % BUSY_PHRASES.length;
      setStatus(BUSY_PHRASES[i]);
    }, 2400);
  } else {
    clearInterval(state.phraseTimer);
  }
}

function setStatus(msg) { els.statusLine.textContent = msg; }

function showError(msg) {
  els.errorBox.textContent = msg;
  els.errorBox.hidden = false;
}

function hideError() { els.errorBox.hidden = true; }

/* ============================== save / share ============================== */

function onDownload() {
  const current = state.results.find((r) => r.id === state.currentId);
  if (!current) return;
  const a = document.createElement('a');
  const n = state.results.indexOf(current) + 1;
  a.href = current.after;
  a.download = `wall-preview-${n}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

async function onShare() {
  const current = state.results.find((r) => r.id === state.currentId);
  if (!current) return;
  try {
    const blob = await (await fetch(current.after)).blob();
    const file = new File([blob], 'wall-preview.png', { type: blob.type || 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: 'My wall makeover preview' });
    } else {
      onDownload();
    }
  } catch (err) {
    if (err.name !== 'AbortError') onDownload();
  }
}

/* ============================== settings ============================== */

function openSettings(note) {
  els.apiKeyInput.value = settings.apiKey;
  els.modelSelect.value = settings.model;
  els.settingsNote.textContent = note || '';
  els.settingsNote.hidden = !note;
  els.settingsDialog.showModal();
}

function refreshKeyCallout() {
  els.keyCallout.hidden = !!settings.apiKey;
}

/* ============================== wiring ============================== */

function init() {
  renderProjectChips();
  renderSwatches();
  refreshKeyCallout();

  for (const m of MODELS) {
    const o = document.createElement('option');
    o.value = m.id;
    o.textContent = m.label;
    els.modelSelect.appendChild(o);
  }

  $('#takePhotoBtn').addEventListener('click', () => els.cameraInput.click());
  $('#choosePhotoBtn').addEventListener('click', () => els.fileInput.click());
  $('#replaceBtn').addEventListener('click', () => els.fileInput.click());
  $('#removePhotoBtn').addEventListener('click', () => {
    state.photo = null;
    state.results = [];
    state.currentId = null;
    renderPhoto();
    renderResult();
  });
  els.cameraInput.addEventListener('change', () => { acceptFile(els.cameraInput.files[0]); els.cameraInput.value = ''; });
  els.fileInput.addEventListener('change', () => { acceptFile(els.fileInput.files[0]); els.fileInput.value = ''; });

  ['dragenter', 'dragover'].forEach((t) => els.dropzone.addEventListener(t, (e) => {
    e.preventDefault();
    els.dropzone.classList.add('dragover');
  }));
  ['dragleave', 'drop'].forEach((t) => els.dropzone.addEventListener(t, (e) => {
    e.preventDefault();
    els.dropzone.classList.remove('dragover');
  }));
  els.dropzone.addEventListener('drop', (e) => acceptFile(e.dataTransfer?.files?.[0]));
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());
  document.addEventListener('paste', (e) => {
    const f = e.clipboardData?.files?.[0];
    if (f) acceptFile(f);
  });

  els.generateBtn.addEventListener('click', onGenerate);
  els.variationBtn.addEventListener('click', onVariation);
  els.refineForm.addEventListener('submit', onRefine);
  els.downloadBtn.addEventListener('click', onDownload);
  els.startOverBtn.addEventListener('click', () => {
    state.results = [];
    state.currentId = null;
    state.lastGen = null;
    renderResult();
    setStatus('');
  });

  if (navigator.share) els.shareBtn.hidden = false;
  els.shareBtn.addEventListener('click', onShare);

  els.compareRange.addEventListener('input', () => {
    els.compare.style.setProperty('--pos', `${els.compareRange.value}%`);
  });

  $('#settingsBtn').addEventListener('click', () => openSettings());
  $('#calloutSettingsBtn').addEventListener('click', () => openSettings());
  els.toggleKeyBtn.addEventListener('click', () => {
    els.apiKeyInput.type = els.apiKeyInput.type === 'password' ? 'text' : 'password';
  });
  els.clearDataBtn.addEventListener('click', () => {
    settings.apiKey = '';
    els.apiKeyInput.value = '';
    refreshKeyCallout();
  });
  els.settingsDialog.addEventListener('close', () => {
    if (els.settingsDialog.returnValue === 'save') {
      settings.apiKey = els.apiKeyInput.value.trim();
      settings.model = els.modelSelect.value;
      refreshKeyCallout();
      hideError();
    }
  });
}

init();
