// --- State Aplikasi ---
const state = {
    h: 210, // 0 - 360
    s: 80,  // 0 - 100
    l: 55,  // 10 - 90
    harmony: 'triadic',
    isDragging: false
};

// --- Elemen DOM ---
const wheelContainer = document.getElementById('wheelContainer');
const canvas = document.getElementById('colorWheel');
const ctx = canvas.getContext('2d');
const harmonyLines = document.getElementById('harmonyLines');
const handlesLayer = document.getElementById('handlesLayer');
const hueSlider = document.getElementById('hueSlider');
const satSlider = document.getElementById('satSlider');
const lightSlider = document.getElementById('lightSlider');
const hueVal = document.getElementById('hueVal');
const satVal = document.getElementById('satVal');
const lightVal = document.getElementById('lightVal');
const paletteGrid = document.getElementById('paletteGrid');
const harmonyButtons = document.querySelectorAll('.harmony-btn');
const randomBtn = document.getElementById('randomBtn');
const copyAllBtn = document.getElementById('copyAllBtn');
const toast = document.getElementById('toast');
const toastText = document.getElementById('toastText');

let toastTimer = null;

// --- Helper Konversi Warna ---
function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    s /= 100;
    l /= 100;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;

    if (0 <= h && h < 60) { r = c; g = x; b = 0; }
    else if (60 <= h && h < 120) { r = x; g = c; b = 0; }
    else if (120 <= h && h < 180) { r = 0; g = c; b = x; }
    else if (180 <= h && h < 240) { r = 0; g = x; b = c; }
    else if (240 <= h && h < 300) { r = x; g = 0; b = c; }
    else if (300 <= h && h < 360) { r = c; g = 0; b = x; }

    return {
        r: Math.round((r + m) * 255),
        g: Math.round((g + m) * 255),
        b: Math.round((b + m) * 255)
    };
}

function rgbToHex(r, g, b) {
    return '#' + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? '0' + hex : hex;
    }).join('').toUpperCase();
}

function hslToHex(h, s, l) {
    const { r, g, b } = hslToRgb(h, s, l);
    return rgbToHex(r, g, b);
}

function getContrastColor(h, s, l) {
    const { r, g, b } = hslToRgb(h, s, l);
    const yiq = ((r * 299) + (g * 587) + (b * 114)) / 1000;
    return yiq >= 135 ? '#0f172a' : '#ffffff';
}

// --- Copy Clipboard ---
function copyToClipboard(text, message) {
    if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text)
            .then(() => showToast(message || `Disalin: ${text}`))
            .catch(() => fallbackCopy(text, message));
    } else {
        fallbackCopy(text, message);
    }
}

function fallbackCopy(text, message) {
    const tempInput = document.createElement('textarea');
    tempInput.value = text;
    tempInput.style.position = 'fixed';
    tempInput.style.opacity = '0';
    document.body.appendChild(tempInput);
    tempInput.select();
    try {
        document.execCommand('copy');
        showToast(message || `Disalin: ${text}`);
    } catch (err) {
        showToast('Gagal menyalin teks');
    }
    document.body.removeChild(tempInput);
}

function showToast(msg) {
    toastText.textContent = msg;
    toast.classList.remove('opacity-0', 'translate-y-2');
    toast.classList.add('opacity-100', 'translate-y-0');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toast.classList.remove('opacity-100', 'translate-y-0');
        toast.classList.add('opacity-0', 'translate-y-2');
    }, 2000);
}

// --- Menggambar Roda Warna ---
function drawWheel() {
    const rect = wheelContainer.getBoundingClientRect();
    const size = Math.max(200, Math.floor(rect.width));
    canvas.width = size;
    canvas.height = size;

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
    ctx.putImageData(imageData, 0, 0);
}

// --- Pola Harmoni ---
function getHarmonyColors() {
    const { h, s, l, harmony } = state;
    const wrap = (deg) => ((deg % 360) + 360) % 360;

    switch (harmony) {
        case 'complementary':
            return [
                { label: 'Utama', h, s, l },
                { label: 'Komplementer', h: wrap(h + 180), s, l }
            ];
        case 'analogous':
            return [
                { label: 'Analog -30°', h: wrap(h - 30), s, l },
                { label: 'Utama', h, s, l },
                { label: 'Analog +30°', h: wrap(h + 30), s, l }
            ];
        case 'triadic':
            return [
                { label: 'Utama', h, s, l },
                { label: 'Triad +120°', h: wrap(h + 120), s, l },
                { label: 'Triad +240°', h: wrap(h + 240), s, l }
            ];
        case 'split':
            return [
                { label: 'Utama', h, s, l },
                { label: 'Split +150°', h: wrap(h + 150), s, l },
                { label: 'Split +210°', h: wrap(h + 210), s, l }
            ];
        case 'tetradic':
            return [
                { label: 'Utama', h, s, l },
                { label: 'Square +90°', h: wrap(h + 90), s, l },
                { label: 'Square +180°', h: wrap(h + 180), s, l },
                { label: 'Square +270°', h: wrap(h + 270), s, l }
            ];
        case 'monochromatic':
            return [
                { label: 'Gelap', h, s: Math.min(100, s + 5), l: Math.max(15, l - 25) },
                { label: 'Utama', h, s, l },
                { label: 'Terang', h, s: Math.max(10, s - 15), l: Math.min(90, l + 22) },
                { label: 'Pucat', h, s: Math.max(5, s - 30), l: Math.min(94, l + 35) }
            ];
        default:
            return [{ label: 'Utama', h, s, l }];
    }
}

// --- Update UI ---
function updateUI() {
    hueSlider.value = Math.round(state.h);
    satSlider.value = Math.round(state.s);
    lightSlider.value = Math.round(state.l);

    hueVal.textContent = `${Math.round(state.h)}°`;
    satVal.textContent = `${Math.round(state.s)}%`;
    lightVal.textContent = `${Math.round(state.l)}%`;

    satSlider.style.background = `linear-gradient(to right, hsl(${state.h}, 0%, ${state.l}%), hsl(${state.h}, 100%, ${state.l}%))`;
    lightSlider.style.background = `linear-gradient(to right, #111827, hsl(${state.h}, ${state.s}%, 50%), #f8fafc)`;

    harmonyButtons.forEach(btn => {
        if (btn.dataset.harmony === state.harmony) {
            btn.className = 'harmony-btn px-4 py-2 rounded-xl text-sm font-semibold border border-slate-900 bg-slate-900 text-white shadow-sm transition';
        } else {
            btn.className = 'harmony-btn px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 transition';
        }
    });

    const colors = getHarmonyColors();
    const size = wheelContainer.getBoundingClientRect().width;
    const radius = size / 2;

    handlesLayer.innerHTML = '';
    harmonyLines.setAttribute('viewBox', `0 0 ${size} ${size}`);
    harmonyLines.innerHTML = '';

    colors.forEach((c) => {
        const rad = (c.h * Math.PI) / 180;
        const dist = (c.s / 100) * radius;
        const x = radius + Math.cos(rad) * dist;
        const y = radius + Math.sin(rad) * dist;

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('x1', radius);
        line.setAttribute('y1', radius);
        line.setAttribute('x2', x);
        line.setAttribute('y2', y);
        line.setAttribute('stroke', 'rgba(255,255,255,0.75)');
        line.setAttribute('stroke-width', '2');
        harmonyLines.appendChild(line);

        const handle = document.createElement('div');
        handle.className = `handle ${c.label === 'Utama' ? 'primary' : ''}`;
        handle.style.left = `${x}px`;
        handle.style.top = `${y}px`;
        handle.style.backgroundColor = hslToHex(c.h, c.s, c.l);
        handlesLayer.appendChild(handle);
    });

    paletteGrid.innerHTML = '';
    colors.forEach((c) => {
        const hex = hslToHex(c.h, c.s, c.l);
        const rgb = hslToRgb(c.h, c.s, c.l);
        const rgbStr = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
        const hslStr = `hsl(${Math.round(c.h)}, ${Math.round(c.s)}%, ${Math.round(c.l)}%)`;
        const textColor = getContrastColor(c.h, c.s, c.l);

        const card = document.createElement('div');
        card.className = 'rounded-2xl overflow-hidden border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col bg-white';
        card.innerHTML = `
            <div class="h-28 p-3 flex flex-col justify-between cursor-pointer group relative" style="background-color: ${hex}; color: ${textColor};">
                <span class="text-xs font-semibold opacity-90">${c.label}</span>
                <div class="flex items-center justify-between">
                    <span class="text-lg font-bold tracking-wide">${hex}</span>
                    <span class="text-[11px] font-medium px-2 py-0.5 rounded-full bg-black/15 backdrop-blur-sm opacity-90 group-hover:opacity-100">Salin</span>
                </div>
            </div>
            <div class="p-3 space-y-1.5 text-xs text-slate-600">
                <button class="copy-rgb w-full flex justify-between items-center px-2 py-1 rounded-lg hover:bg-slate-100 transition">
                    <span class="font-medium text-slate-400">RGB</span>
                    <span class="font-mono text-slate-700">${rgb.r}, ${rgb.g}, ${rgb.b}</span>
                </button>
                <button class="copy-hsl w-full flex justify-between items-center px-2 py-1 rounded-lg hover:bg-slate-100 transition">
                    <span class="font-medium text-slate-400">HSL</span>
                    <span class="font-mono text-slate-700">${Math.round(c.h)}°, ${Math.round(c.s)}%, ${Math.round(c.l)}%</span>
                </button>
            </div>
        `;

        card.querySelector('div').addEventListener('click', () => copyToClipboard(hex, `Hex disalin: ${hex}`));
        card.querySelector('.copy-rgb').addEventListener('click', () => copyToClipboard(rgbStr, `RGB disalin: ${rgbStr}`));
        card.querySelector('.copy-hsl').addEventListener('click', () => copyToClipboard(hslStr, `HSL disalin: ${hslStr}`));

        paletteGrid.appendChild(card);
    });
}

// --- Interaksi Mouse / Touch ---
function handlePointer(e) {
    const rect = wheelContainer.getBoundingClientRect();
    const radius = rect.width / 2;
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    const dx = clientX - (rect.left + radius);
    const dy = clientY - (rect.top + radius);

    let angle = Math.atan2(dy, dx) * (180 / Math.PI);
    if (angle < 0) angle += 360;

    const dist = Math.min(radius, Math.sqrt(dx * dx + dy * dy));
    const sat = (dist / radius) * 100;

    state.h = angle;
    state.s = sat;
    updateUI();
}

wheelContainer.addEventListener('mousedown', (e) => {
    state.isDragging = true;
    handlePointer(e);
});
window.addEventListener('mousemove', (e) => {
    if (state.isDragging) handlePointer(e);
});
window.addEventListener('mouseup', () => {
    state.isDragging = false;
});

wheelContainer.addEventListener('touchstart', (e) => {
    state.isDragging = true;
    handlePointer(e);
}, { passive: true });
window.addEventListener('touchmove', (e) => {
    if (state.isDragging) handlePointer(e);
}, { passive: true });
window.addEventListener('touchend', () => {
    state.isDragging = false;
});

// --- Sliders & Tombol ---
hueSlider.addEventListener('input', (e) => {
    state.h = parseFloat(e.target.value);
    updateUI();
});
satSlider.addEventListener('input', (e) => {
    state.s = parseFloat(e.target.value);
    updateUI();
});
lightSlider.addEventListener('input', (e) => {
    state.l = parseFloat(e.target.value);
    drawWheel();
    updateUI();
});

harmonyButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        state.harmony = btn.dataset.harmony;
        updateUI();
    });
});

randomBtn.addEventListener('click', () => {
    state.h = Math.floor(Math.random() * 360);
    state.s = 50 + Math.floor(Math.random() * 45);
    state.l = 35 + Math.floor(Math.random() * 35);
    drawWheel();
    updateUI();
});

copyAllBtn.addEventListener('click', () => {
    const hexes = getHarmonyColors().map(c => hslToHex(c.h, c.s, c.l)).join(', ');
    copyToClipboard(hexes, 'Semua kode Hex berhasil disalin!');
});

window.addEventListener('resize', () => {
    drawWheel();
    updateUI();
});

window.addEventListener('load', () => {
    drawWheel();
    updateUI();
    initPWA();
});

// --- PWA ---
function initPWA(if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
)
{
    const iconSvg = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 512 512'%3E%3Cdefs%3E%3ClinearGradient id='g' x1='0%25' y1='100%25' x2='100%25' y2='0%25'%3E%3Cstop offset='0%25' stop-color='%23f43f5e'/%3E%3Cstop offset='50%25' stop-color='%23fbbf24'/%3E%3Cstop offset='100%25' stop-color='%236366f1'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='512' height='512' rx='112' fill='url(%23g)'/%3E%3Ccircle cx='256' cy='256' r='120' fill='none' stroke='white' stroke-width='32'/%3E%3C/svg%3E";

    const manifest = {
        name: "Color Wheel Generator",
        short_name: "ColorWheel",
        description: "Generator roda warna interaktif dengan pola harmoni dan salin kode Hex/RGB/HSL instan.",
        start_url: ".",
        display: "standalone",
        background_color: "#f8fafc",
        theme_color: "#0f172a",
        icons: [
            { src: iconSvg, sizes: "192x192", type: "image/svg+xml" },
            { src: iconSvg, sizes: "512x512", type: "image/svg+xml" }
        ]
    };

    const manifestBlob = new Blob([JSON.stringify(manifest)], { type: 'application/json' });
    const manifestURL = URL.createObjectURL(manifestBlob);
    document.getElementById('pwa-manifest').setAttribute('href', manifestURL);

    if ('serviceWorker' in navigator) {
        const swCode = `
            const CACHE_NAME = 'color-wheel-v1';
            self.addEventListener('install', (e) => self.skipWaiting());
            self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));
            self.addEventListener('fetch', (e) => {
                e.respondWith(fetch(e.request).catch(() => caches.match(e.request)));
            });
        `;
        try {
            const swBlob = new Blob([swCode], { type: 'application/javascript' });
            const swURL = URL.createObjectURL(swBlob);
            navigator.serviceWorker.register(swURL).catch(() => {});
        } catch (err) {}
    }

    let deferredPrompt = null;
    const installBtn = document.getElementById('installPwaBtn');

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        installBtn.classList.remove('hidden');
    });

    installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;
        if (outcome === 'accepted') {
            showToast('Aplikasi sedang di-install!');
        }
        deferredPrompt = null;
        installBtn.classList.add('hidden');
    });

    window.addEventListener('appinstalled', () => {
        installBtn.classList.add('hidden');
        showToast('Color Wheel berhasil di-install!');
    });
}
