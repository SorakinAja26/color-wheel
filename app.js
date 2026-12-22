const wheelContainer = document.getElementById('wheelContainer');
const canvas = document.getElementById('wheelCanvas');
const ctx = canvas.getContext('2d');
const wheelMarkers = document.getElementById('wheelMarkers');
const paletteGrid = document.getElementById('paletteGrid');
const lightSlider = document.getElementById('lightSlider');
const lightValue = document.getElementById('lightValue');
const statusBadge = document.getElementById('statusBadge');
const randomBtn = document.getElementById('randomBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const downloadPngBtn = document.getElementById('downloadPngBtn');
const downloadJsonBtn = document.getElementById('downloadJsonBtn');
const toastEl = document.getElementById('toast');

const state = {
  h: 225,
  s: 80,
  l: 55,
  harmony: 'complementary'
};

let toastTimer = null;
let redrawRaf = null;

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 1800);
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function normalizeHue(h) {
  return ((h % 360) + 360) % 360;
}

function hslToRgb(h, s, l) {
  h = normalizeHue(h) / 360;
  s = clamp(s, 0, 100) / 100;
  l = clamp(l, 0, 100) / 100;

  if (s === 0) {
    const g = Math.round(l * 255);
    return { r: g, g, b: g };
  }

  const hue2rgb = (p, q, t) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;

  return {
    r: Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    g: Math.round(hue2rgb(p, q, h) * 255),
    b: Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  };
}

function rgbToHex({ r, g, b }) {
  return '#' + [r, g, b].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
}

function hslToHex(h, s, l) {
  return rgbToHex(hslToRgb(h, s, l));
}

function getContrastColor(h, s, l) {
  const { r, g, b } = hslToRgb(h, s, l);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#0f172a' : '#f8fafc';
}

function getHarmonyColors() {
  const { h, s, l } = state;
  switch (state.harmony) {
    case 'analogous':
      return [
        { label: 'Base', h, s, l },
        { label: 'Analog -30°', h: normalizeHue(h - 30), s, l },
        { label: 'Analog +30°', h: normalizeHue(h + 30), s, l }
      ];
    case 'triadic':
      return [
        { label: 'Base', h, s, l },
        { label: 'Triad +120°', h: normalizeHue(h + 120), s, l },
        { label: 'Triad +240°', h: normalizeHue(h + 240), s, l }
      ];
    case 'split':
      return [
        { label: 'Base', h, s, l },
        { label: 'Split +150°', h: normalizeHue(h + 150), s, l },
        { label: 'Split +210°', h: normalizeHue(h + 210), s, l }
      ];
    case 'tetradic':
      return [
        { label: 'Base', h, s, l },
        { label: 'Shift +90°', h: normalizeHue(h + 90), s, l },
        { label: 'Opp +180°', h: normalizeHue(h + 180), s, l },
        { label: 'Shift +270°', h: normalizeHue(h + 270), s, l }
      ];
    case 'monochromatic':
      return [
        { label: 'Dark', h, s, l: clamp(l - 22, 12, 90) },
        { label: 'Base', h, s, l },
        { label: 'Soft', h, s: clamp(s - 18, 10, 100), l: clamp(l + 16, 12, 92) },
        { label: 'Light', h, s: clamp(s - 30, 8, 100), l: clamp(l + 28, 12, 95) }
      ];
    case 'complementary':
    default:
      return [
        { label: 'Base', h, s, l },
        { label: 'Complement', h: normalizeHue(h + 180), s, l },
        { label: 'Base Tint', h, s: clamp(s - 25, 10, 100), l: clamp(l + 20, 12, 92) },
        { label: 'Comp Shade', h: normalizeHue(h + 180), s, l: clamp(l - 18, 12, 85) }
      ];
  }
}

function drawWheel() {
  const rect = wheelContainer.getBoundingClientRect();
  const size = Math.floor(rect.width);
  if (!size || size < 40) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(size * dpr);
  canvas.height = Math.floor(size * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const radius = size / 2;
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x - radius;
      const dy = y - radius;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist <= radius) {
        let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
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

  const offscreen = document.createElement('canvas');
  offscreen.width = size;
  offscreen.height = size;
  offscreen.getContext('2d').putImageData(imgData, 0, 0);

  ctx.clearRect(0, 0, size, size);
  ctx.drawImage(offscreen, 0, 0, size, size);
}

function renderMarkers(colors) {
  const size = wheelContainer.getBoundingClientRect().width;
  if (!size) return;
  const rCenter = size / 2;

  wheelMarkers.innerHTML = colors
    .map((c, idx) => {
      const rad = (c.h * Math.PI) / 180;
      const dist = (clamp(c.s, 0, 100) / 100) * (rCenter - 10);
      const x = rCenter + Math.cos(rad) * dist;
      const y = rCenter + Math.sin(rad) * dist;
      return `<span class="wheel-marker ${idx === 0 ? 'primary' : ''}" style="left:${x}px;top:${y}px;background:${hslToHex(c.h, c.s, c.l)}"></span>`;
    })
    .join('');
}

function copyText(text, label = 'Tersalin!') {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => showToast(label)).catch(() => fallbackCopy(text, label));
  } else {
    fallbackCopy(text, label);
  }
}

function fallbackCopy(text, label) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  document.execCommand('copy');
  document.body.removeChild(ta);
  showToast(label);
}

function renderPalette(colors) {
  paletteGrid.innerHTML = colors
    .map((c) => {
      const hex = hslToHex(c.h, c.s, c.l);
      const rgb = hslToRgb(c.h, c.s, c.l);
      const fg = getContrastColor(c.h, c.s, c.l);
      return `
        <article class="rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 shadow-sm">
          <button type="button" data-copy="${hex}" class="w-full h-24 p-3.5 flex flex-col justify-between text-left transition active:scale-[0.99]" style="background:${hex};color:${fg}">
            <span class="text-[11px] font-semibold uppercase tracking-wider opacity-85">${c.label}</span>
            <span class="text-lg font-mono font-bold">${hex}</span>
          </button>
          <div class="px-3.5 py-2.5 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>RGB ${rgb.r}, ${rgb.g}, ${rgb.b}</span>
            <span>HSL ${Math.round(c.h)}° ${Math.round(c.s)}% ${Math.round(c.l)}%</span>
          </div>
        </article>
      `;
    })
    .join('');

  paletteGrid.querySelectorAll('[data-copy]').forEach((btn) => {
    btn.addEventListener('click', () => copyText(btn.dataset.copy, `Salin ${btn.dataset.copy}`));
  });
}

function updateUI() {
  const colors = getHarmonyColors();
  lightValue.textContent = `${Math.round(state.l)}%`;
  lightSlider.value = String(Math.round(state.l));

  document.querySelectorAll('.harmony-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.harmony === state.harmony);
  });

  renderMarkers(colors);
  renderPalette(colors);
}

function scheduleRedraw(redrawWheel = true) {
  cancelAnimationFrame(redrawRaf);
  redrawRaf = requestAnimationFrame(() => {
    if (redrawWheel) drawWheel();
    updateUI();
  });
}

function pickFromPointer(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const radius = rect.width / 2;
  const dx = clientX - rect.left - radius;
  const dy = clientY - rect.top - radius;
  const dist = Math.min(Math.sqrt(dx * dx + dy * dy), radius);

  let angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angle < 0) angle += 360;

  state.h = Math.round(angle);
  state.s = Math.round(clamp((dist / radius) * 100, 5, 100));
  scheduleRedraw(false);
}

let isDragging = false;
canvas.addEventListener('pointerdown', (e) => {
  isDragging = true;
  canvas.setPointerCapture(e.pointerId);
  pickFromPointer(e.clientX, e.clientY);
});
canvas.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  pickFromPointer(e.clientX, e.clientY);
});
canvas.addEventListener('pointerup', () => {
  isDragging = false;
});
canvas.addEventListener('pointercancel', () => {
  isDragging = false;
});

lightSlider.addEventListener('input', (e) => {
  state.l = Number(e.target.value);
  scheduleRedraw(true);
});

document.querySelectorAll('.harmony-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.harmony = btn.dataset.harmony;
    scheduleRedraw(false);
  });
});

randomBtn.addEventListener('click', () => {
  state.h = Math.floor(Math.random() * 360);
  state.s = Math.floor(55 + Math.random() * 40);
  scheduleRedraw(false);
});

copyAllBtn.addEventListener('click', () => {
  const hexes = getHarmonyColors().map((c) => hslToHex(c.h, c.s, c.l));
  copyText(hexes.join(', '), 'Semua Hex tersalin!');
});

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

downloadPngBtn.addEventListener('click', () => {
  const colors = getHarmonyColors();
  const swatchW = 240;
  const swatchH = 300;
  const headerH = 68;

  const out = document.createElement('canvas');
  out.width = colors.length * swatchW;
  out.height = swatchH + headerH;
  const octx = out.getContext('2d');

  octx.fillStyle = '#0f172a';
  octx.fillRect(0, 0, out.width, headerH);
  octx.fillStyle = '#f8fafc';
  octx.font = 'bold 22px Inter, sans-serif';
  octx.fillText(`Color Wheel — ${state.harmony}`, 24, 42);

  colors.forEach((c, i) => {
    const hex = hslToHex(c.h, c.s, c.l);
    const x = i * swatchW;
    octx.fillStyle = hex;
    octx.fillRect(x, headerH, swatchW, swatchH);

    octx.fillStyle = getContrastColor(c.h, c.s, c.l);
    octx.font = '600 16px Inter, sans-serif';
    octx.fillText(c.label, x + 20, headerH + 36);
    octx.font = 'bold 26px monospace';
    octx.fillText(hex, x + 20, headerH + swatchH - 28);
  });

  out.toBlob((blob) => {
    if (!blob) return showToast('Gagal export PNG');
    triggerDownload(blob, `palette-${state.harmony}.png`);
    showToast('PNG terunduh');
  }, 'image/png');
});

downloadJsonBtn.addEventListener('click', () => {
  const payload = {
    harmony: state.harmony,
    generatedAt: new Date().toISOString(),
    colors: getHarmonyColors().map((c) => ({
      label: c.label,
      hex: hslToHex(c.h, c.s, c.l),
      rgb: hslToRgb(c.h, c.s, c.l),
      hsl: { h: Math.round(c.h), s: Math.round(c.s), l: Math.round(c.l) }
    }))
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  triggerDownload(blob, `palette-${state.harmony}.json`);
  showToast('JSON terunduh');
});

function syncNetworkBadge() {
  const online = navigator.onLine;
  statusBadge.textContent = online ? 'Online' : 'Offline';
  statusBadge.className = online
    ? 'text-[11px] px-2 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800'
    : 'text-[11px] px-2 py-0.5 rounded-full bg-amber-950 text-amber-300 border border-amber-800';
}

window.addEventListener('online', () => {
  syncNetworkBadge();
  scheduleRedraw(true);
});
window.addEventListener('offline', syncNetworkBadge);
window.addEventListener('pageshow', () => scheduleRedraw(true));
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) scheduleRedraw(true);
});

if ('ResizeObserver' in window) {
  new ResizeObserver(() => scheduleRedraw(true)).observe(wheelContainer);
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

syncNetworkBadge();
scheduleRedraw(true);
