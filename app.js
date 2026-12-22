const wheelContainer = document.getElementById('wheelContainer');
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const wheelMarkers = document.getElementById('wheelMarkers');
const lightSlider = document.getElementById('lightSlider');
const lightValue = document.getElementById('lightValue');
const harmonyButtons = Array.from(document.querySelectorAll('.harmony-btn'));
const paletteGrid = document.getElementById('paletteGrid');
const statusBadge = document.getElementById('statusBadge');
const randomBtn = document.getElementById('randomBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const downloadJsonBtn = document.getElementById('downloadJsonBtn');
const toast = document.getElementById('toast');

const state = {
  h: 210,
  s: 80,
  l: 50,
  harmony: 'analogous'
};

let toastTimer = null;
let isDragging = false;
let redrawQueued = false;

function showToast(msg) {
  toast.textContent = msg;
  toast.classList.remove('opacity-0');
  toast.classList.add('opacity-100');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('opacity-100');
    toast.classList.add('opacity-0');
  }, 1800);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;

  let r1 = 0, g1 = 0, b1 = 0;
  if (h < 60) { r1 = c; g1 = x; }
  else if (h < 120) { r1 = x; g1 = c; }
  else if (h < 180) { g1 = c; b1 = x; }
  else if (h < 240) { g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; b1 = c; }
  else { r1 = c; b1 = x; }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255)
  };
}

function rgbToHex({ r, g, b }) {
  return '#' + [r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hslToHex(h, s, l) {
  return rgbToHex(hslToRgb(h, s, l));
}

function getContrastColor(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.55 ? '#0f172a' : '#ffffff';
}

function getHarmonyColors() {
  const { h, s, l } = state;
  switch (state.harmony) {
    case 'complementary':
      return [
        { label: 'Base', h, s, l },
        { label: 'Complement', h: (h + 180) % 360, s, l },
        { label: 'Soft Base', h, s: clamp(s * 0.55, 15, 100), l: clamp(l + 22, 15, 92) },
        { label: 'Deep Accent', h: (h + 180) % 360, s: clamp(s * 0.85, 20, 100), l: clamp(l - 22, 12, 85) }
      ];
    case 'triadic':
      return [
        { label: 'Primary', h, s, l },
        { label: 'Triad 1', h: (h + 120) % 360, s, l },
        { label: 'Triad 2', h: (h + 240) % 360, s, l }
      ];
    case 'tetradic':
      return [
        { label: 'Color 1', h, s, l },
        { label: 'Color 2', h: (h + 90) % 360, s, l },
        { label: 'Color 3', h: (h + 180) % 360, s, l },
        { label: 'Color 4', h: (h + 270) % 360, s, l }
      ];
    case 'monochromatic':
      return [
        { label: 'Lightest', h, s: clamp(s * 0.6, 10, 100), l: 82 },
        { label: 'Light', h, s, l: 65 },
        { label: 'Base', h, s, l: clamp(l, 20, 80) },
        { label: 'Dark', h, s, l: 32 },
        { label: 'Darkest', h, s: clamp(s * 0.75, 15, 100), l: 18 }
      ];
    case 'analogous':
    default:
      return [
        { label: 'Analog -30°', h: (h + 330) % 360, s, l },
        { label: 'Base', h, s, l },
        { label: 'Analog +30°', h: (h + 30) % 360, s, l },
        { label: 'Accent', h: (h + 180) % 360, s: clamp(s * 0.7, 20, 100), l: clamp(l + 12, 20, 85) }
      ];
  }
}

function drawWheel() {
  const rect = wheelContainer.getBoundingClientRect();
  const size = Math.floor(rect.width);
  if (!size || size < 50) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(size * dpr);
  canvas.height = Math.floor(size * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const radius = size / 2;
  const imageData = ctx.createImageData(size, size);
  const data = imageData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius;
      const dy = y - radius;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= radius) {
        let angle = Math.atan2(dy, dx) * (180 / Math.PI);
        if (angle < 0) angle += 360;
        const sat = (dist / radius) * 100;
        const { r, g, b } = hslToRgb(angle, sat, state.l);

        const idx = (y * size + x) * 4;
        data[idx] = r;
        data[idx + 1] = g;
        data[idx + 2] = b;
        data[idx + 3] = 255;
      }
    }
  }

  const temp = document.createElement('canvas');
  temp.width = size;
  temp.height = size;
  temp.getContext('2d').putImageData(imageData, 0, 0);

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(temp, 0, 0, size, size);
}

function renderMarkers() {
  const rect = wheelContainer.getBoundingClientRect();
  const size = rect.width;
  if (!size) return;

  const radius = size / 2;
  const colors = getHarmonyColors();
  wheelMarkers.innerHTML = '';

  colors.forEach((c) => {
    const rad = (c.h * Math.PI) / 180;
    const dist = (c.s / 100) * radius;
    const x = radius + Math.cos(rad) * dist;
    const y = radius + Math.sin(rad) * dist;

    const marker = document.createElement('div');
    marker.className = 'wheel-marker';
    marker.style.left = `${x}px`;
    marker.style.top = `${y}px`;
    marker.style.backgroundColor = hslToHex(c.h, c.s, c.l);
    wheelMarkers.appendChild(marker);
  });
}

function renderPalette() {
  const colors = getHarmonyColors();
  paletteGrid.innerHTML = '';

  colors.forEach((c) => {
    const hex = hslToHex(c.h, c.s, c.l);
    const rgb = hslToRgb(c.h, c.s, c.l);
    const fg = getContrastColor(c.h, c.s, c.l);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'text-left rounded-2xl overflow-hidden border border-slate-200 bg-white shadow-sm hover:shadow transition group';
    card.innerHTML = `
      <div class="h-24 p-3 flex flex-col justify-between" style="background:${hex};color:${fg};">
        <span class="text-xs font-semibold opacity-90">${c.label}</span>
        <span class="text-lg font-mono font-bold tracking-wide">${hex}</span>
      </div>
      <div class="px-3 py-2.5 flex items-center justify-between text-xs text-slate-600">
        <span>RGB ${rgb.r}, ${rgb.g}, ${rgb.b}</span>
        <span class="font-medium text-slate-900">Salin</span>
      </div>
    `;
    card.addEventListener('click', () => copyText(hex, `Disalin ${hex}`));
    paletteGrid.appendChild(card);
  });
}

function updateUI() {
  lightSlider.value = String(state.l);
  lightValue.textContent = `${state.l}%`;
  harmonyButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.harmony === state.harmony);
  });
  renderMarkers();
  renderPalette();
}

function scheduleRedraw(forceWheel = true) {
  if (redrawQueued) return;
  redrawQueued = true;
  requestAnimationFrame(() => {
    redrawQueued = false;
    if (forceWheel) drawWheel();
    updateUI();
  });
}

function pickFromPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const size = rect.width;
  if (!size) return;

  const radius = size / 2;
  const dx = clientX - (rect.left + radius);
  const dy = clientY - (rect.top + radius);
  const dist = Math.min(Math.sqrt(dx * dx + dy * dy), radius);

  let angle = Math.atan2(dy, dx) * (180 / Math.PI);
  if (angle < 0) angle += 360;

  state.h = Math.round(angle);
  state.s = Math.round((dist / radius) * 100);
  scheduleRedraw(false);
}

async function copyText(text, message) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    showToast(message);
  } catch {
    showToast('Gagal menyalin');
  }
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body
