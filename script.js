// --- State Aplikasi ---
const state = {
    hue: 210,           // 0 - 360
    saturation: 80,     // 0 - 100
    lightness: 50,      // 15 - 85
    harmony: 'complementary', // complementary, analogous, triadic, split, tetradic, monochromatic
    isDragging: false,
    colors: [],         // Array objek warna hasil kalkulasi
    deferredPrompt: null
};

// --- Elemen DOM ---
const canvas = document.getElementById('colorWheelCanvas');
const ctx = canvas.getContext('2d');
const lightnessSlider = document.getElementById('lightnessSlider');
const lightnessValue = document.getElementById('lightnessValue');
const harmonyButtons = document.querySelectorAll('.harmony-btn');
const paletteContainer = document.getElementById('paletteContainer');
const paletteStrip = document.getElementById('paletteStrip');
const btnInstallPwa = document.getElementById('btnInstallPwa');
const btnDownloadJpg = document.getElementById('btnDownloadJpg');
const btnDownloadJson = document.getElementById('btnDownloadJson');
const offlineBadge = document.getElementById('offlineBadge');
const toast = document.getElementById('toast');
const toastMessage = document.getElementById('toastMessage');

// --- Utility: Konversi HSL ke HEX & RGB ---
function hslToRgb(h, s, l) {
    s /= 100;
    l /= 100;
    const k = n => (n + h / 30) % 12;
    const a = s * Math.min(l, 1 - l);
    const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [
        Math.round(255 * f(0)),
        Math.round(255 * f(8)),
        Math.round(255 * f(4))
    ];
}

function rgbToHex(r, g, b) {
    return "#" + [r, g, b].map(x => {
        const hex = x.toString(16);
        return hex.length === 1 ? "0" + hex : hex;
    }).join("").toUpperCase();
}

function hslToHex(h, s, l) {
    const [r, g, b] = hslToRgb(h, s, l);
    return rgbToHex(r, g, b);
}

function normalizeHue(h) {
    return ((h % 360) + 360) % 360;
}

// Menentukan warna teks (hitam atau putih) agar kontras terbaca
function getContrastText(r, g, b) {
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminance > 0.55 ? '#111827' : '#FFFFFF';
}

// --- Kalkulasi Pola Harmoni ---
function calculateHarmonyColors() {
    const { hue, saturation, lightness, harmony } = state;
    let rawList = [];

    switch (harmony) {
        case 'complementary':
            rawList = [
                { h: hue, s: saturation, l: lightness, label: 'Utama' },
                { h: normalizeHue(hue + 180), s: saturation, l: lightness, label: 'Komplementer' }
            ];
            break;
        case 'analogous':
            rawList = [
                { h: normalizeHue(hue - 30), s: saturation, l: lightness, label: 'Analog -30°' },
                { h: hue, s: saturation, l: lightness, label: 'Utama' },
                { h: normalizeHue(hue + 30), s: saturation, l: lightness, label: 'Analog +30°' }
            ];
            break;
        case 'triadic':
            rawList = [
                { h: hue, s: saturation, l: lightness, label: 'Utama' },
                { h: normalizeHue(hue + 120), s: saturation, l: lightness, label: 'Triadik 1' },
                { h: normalizeHue(hue + 240), s: saturation, l: lightness, label: 'Triadik 2' }
            ];
            break;
        case 'split':
            rawList = [
                { h: hue, s: saturation, l: lightness, label: 'Utama' },
                { h: normalizeHue(hue + 150), s: saturation, l: lightness, label: 'Split 1' },
                { h: normalizeHue(hue + 210), s: saturation, l: lightness, label: 'Split 2' }
            ];
            break;
        case 'tetradic':
            rawList = [
                { h: hue, s: saturation, l: lightness, label: 'Utama' },
                { h: normalizeHue(hue + 90), s: saturation, l: lightness, label: 'Tetradik 1' },
                { h: normalizeHue(hue + 180), s: saturation, l: lightness, label: 'Tetradik 2' },
                { h: normalizeHue(hue + 270), s: saturation, l: lightness, label: 'Tetradik 3' }
            ];
            break;
        case 'monochromatic':
            rawList = [
                { h: hue, s: saturation, l: Math.max(15, lightness - 25), label: 'Gelap' },
                { h: hue, s: saturation, l: Math.max(15, lightness - 12), label: 'Agak Gelap' },
                { h: hue, s: saturation, l: lightness, label: 'Utama' },
                { h: hue, s: saturation, l: Math.min(90, lightness + 15), label: 'Terang' },
                { h: hue, s: saturation, l: Math.min(95, lightness + 28), label: 'Sangat Terang' }
            ];
            break;
    }

    state.colors = rawList.map(item => {
        const rgb = hslToRgb(item.h, item.s, item.l);
        const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
        return {
            ...item,
            h: Math.round(item.h),
            s: Math.round(item.s),
            l: Math.round(item.l),
            rgb: rgb,
            hex: hex,
            textColor: getContrastText(rgb[0], rgb[1], rgb[2])
        };
    });
}

// --- Gambar Roda Warna di Canvas ---
function drawWheel() {
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const size = rect.width;

    if (canvas.width !== size * dpr || canvas.height !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const radius = size / 2 - 6;

    // Gambar roda spektrum warna dengan radial gradient
    for (let angle = 0; angle < 360; angle += 1) {
        const startAngle = (angle - 1) * Math.PI / 180;
        const endAngle = (angle + 1) * Math.PI / 180;

        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, radius, startAngle, endAngle);
        ctx.closePath();

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `hsl(${angle}, 0%, ${state.lightness}%)`);
        grad.addColorStop(1, `hsl(${angle}, 100%, ${state.lightness}%)`);

        ctx.fillStyle = grad;
        ctx.fill();
    }

    // Gambar garis penghubung pola harmoni
    if (state.colors.length > 1) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 2;
        state.colors.forEach((c, idx) => {
            const rad = c.h * Math.PI / 180;
            const dist = (c.s / 100) * radius;
            const x = cx + Math.cos(rad) * dist;
            const y = cy + Math.sin(rad) * dist;
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        });
        if (state.harmony === 'triadic' || state.harmony === 'tetradic') {
            ctx.closePath();
        }
        ctx.stroke();
    }

    // Gambar titik indikator (handles) untuk setiap warna
    state.colors.forEach((c, idx) => {
        const rad = c.h * Math.PI / 180;
        const dist = (c.s / 100) * radius;
        const x = cx + Math.cos(rad) * dist;
        const y = cy + Math.sin(rad) * dist;

        const isMain = (state.harmony === 'monochromatic' && c.label === 'Utama') || (state.harmony !== 'monochromatic' && idx === 0);
        const handleRadius = isMain ? 12 : 8;

        // Bayangan halus
        ctx.beginPath();
        ctx.arc(x, y, handleRadius + 2, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.fill();

        // Lingkaran putih luar
        ctx.beginPath();
        ctx.arc(x, y, handleRadius, 0, Math.PI * 2);
        ctx.fillStyle = c.hex;
        ctx.fill();
        ctx.lineWidth = isMain ? 3 : 2;
        ctx.strokeStyle = '#ffffff';
        ctx.stroke();
    });
}

// --- Update Tampilan Slider Lightness ---
function updateSliderBackground() {
    const hexDark = hslToHex(state.hue, state.saturation, 15);
    const hexMid = hslToHex(state.hue, state.saturation, 50);
    const hexLight = hslToHex(state.hue, state.saturation, 85);
    lightnessSlider.style.background = `linear-gradient(to right, ${hexDark}, ${hexMid}, ${hexLight})`;
    lightnessValue.textContent = `${state.lightness}%`;
}

// --- Render Kartu Palet & Strip ---
function renderPaletteUI() {
    paletteContainer.innerHTML = '';
    paletteStrip.innerHTML = '';

    state.colors.forEach(color => {
        // Kartu warna
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'group flex flex-col rounded-xl overflow-hidden border border-gray-200 hover:border-gray-400 transition shadow-sm text-left bg-white focus:outline-none focus:ring-2 focus:ring-gray-900';
        card.onclick = () => copyToClipboard(color.hex);

        card.innerHTML = `
            <div class="w-full h-28 flex items-end justify-between p-3 transition-transform" style="background-color: ${color.hex}; color: ${color.textColor}">
                <span class="text-xs font-medium opacity-90">${color.label}</span>
                <span class="opacity-0 group-hover:opacity-100 transition-opacity text-[11px] font-medium px-2 py-0.5 rounded bg-black/20 text-white backdrop-blur-sm">Salin</span>
            </div>
            <div class="p-3 flex items-center justify-between bg-white">
                <div>
                    <div class="font-mono text-sm font-semibold text-gray-900">${color.hex}</div>
                    <div class="text-xs text-gray-400 mt-0.5">HSL(${color.h}, ${color.s}%, ${color.l}%)</div>
                </div>
                <div class="text-gray-400 group-hover:text-gray-900 transition">
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg>
                </div>
            </div>
        `;
        paletteContainer.appendChild(card);

        // Strip pratinjau
        const stripItem = document.createElement('div');
        stripItem.className = 'flex-1 h-full cursor-pointer transition-opacity hover:opacity-90 flex items-center justify-center';
        stripItem.style.backgroundColor = color.hex;
        stripItem.title = `Klik untuk salin ${color.hex}`;
        stripItem.onclick = () => copyToClipboard(color.hex);
        paletteStrip.appendChild(stripItem);
    });
}

// --- Update Tombol Harmoni Aktif ---
function updateHarmonyButtons() {
    harmonyButtons.forEach(btn => {
        const isActive = btn.dataset.harmony === state.harmony;
        if (isActive) {
            btn.className = 'harmony-btn px-3 py-2 text-xs font-semibold rounded-lg border border-gray-900 bg-gray-900 text-white transition text-left shadow-sm';
        } else {
            btn.className = 'harmony-btn px-3 py-2 text-xs font-medium rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 transition text-left';
        }
    });
}

// --- Fungsi Refresh Keseluruhan ---
function updateAll() {
    calculateHarmonyColors();
    updateSliderBackground();
    updateHarmonyButtons();
    drawWheel();
    renderPaletteUI();
}

// --- Interaksi Mouse / Touch pada Roda Warna ---
function handlePointerInput(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    const x = clientX - rect.left - rect.width / 2;
    const y = clientY - rect.top - rect.height / 2;
    const radius = rect.width / 2 - 6;

    let angle = Math.atan2(y, x) * (180 / Math.PI);
    state.hue = normalizeHue(angle);

    const distance = Math.sqrt(x * x + y * y);
    state.saturation = Math.min(100, Math.max(0, (distance / radius) * 100));

    updateAll();
}

canvas.addEventListener('mousedown', (e) => {
    state.isDragging = true;
    handlePointerInput(e);
});
window.addEventListener('mousemove', (e) => {
    if (state.isDragging) handlePointerInput(e);
});
window.addEventListener('mouseup', () => {
    state.isDragging = false;
});

// Dukungan layar sentuh (Touch)
canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    state.isDragging = true;
    handlePointerInput(e);
}, { passive: false });
canvas.addEventListener('touchmove', (e) => {
    if (state.isDragging) {
        e.preventDefault();
        handlePointerInput(e);
    }
}, { passive: false });
window.addEventListener('touchend', () => {
    state.isDragging = false;
});

// Slider kecerahan
lightnessSlider.addEventListener('input', (e) => {
    state.lightness = parseInt(e.target.value, 10);
    updateAll();
});

// Tombol pola harmoni
harmonyButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        state.harmony = btn.dataset.harmony;
        updateAll();
    });
});

// --- Fitur Salin HEX (Clipboard API + Fallback execCommand untuk iFrame) ---
let toastTimeout;
async function copyToClipboard(hexText) {
    if (navigator.clipboard && window.isSecureContext) {
        try {
            await navigator.clipboard.writeText(hexText);
            showToast(`Disalin: ${hexText}`);
            return;
        } catch (err) {
            // Lanjut ke fallback di bawah
        }
    }

    const tempInput = document.createElement('textarea');
    tempInput.value = hexText;
    document.body.appendChild(tempInput);
    tempInput.select();
    try {
        document.execCommand('copy');
        showToast(`Disalin: ${hexText}`);
    } catch (err) {
        showToast('Gagal menyalin kode');
    }
    document.body.removeChild(tempInput);
}

function showToast(msg) {
    toastMessage.textContent = msg;
    toast.classList.remove('opacity-0');
    toast.classList.add('opacity-100');
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove('opacity-100');
        toast.classList.add('opacity-0');
    }, 1800);
}

// --- Fitur Download JSON ---
btnDownloadJson.addEventListener('click', () => {
    const exportData = {
        harmony: state.harmony,
        generatedAt: new Date().toISOString(),
        palette: state.colors.map(c => ({
            label: c.label,
            hex: c.hex,
            rgb: { r: c.rgb[0], g: c.rgb[1], b: c.rgb[2] },
            hsl: { h: c.h, s: c.s, l: c.l }
        }))
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `palette-${state.harmony}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('File JSON diunduh!');
});

// --- Fitur Download JPG ---
btnDownloadJpg.addEventListener('click', () => {
    const exportCanvas = document.createElement('canvas');
    const eCtx = exportCanvas.getContext('2d');
    const width = 1200;
    const height = 630;
    exportCanvas.width = width;
    exportCanvas.height = height;

    // Background putih
    eCtx.fillStyle = '#FFFFFF';
    eCtx.fillRect(0, 0, width, height);

    // Header teks
    eCtx.fillStyle = '#111827';
    eCtx.font = 'bold 32px Inter, sans-serif';
    eCtx.fillText(`Color Palette — ${state.harmony.toUpperCase()}`, 48, 68);

    eCtx.fillStyle = '#6B7280';
    eCtx.font = '18px Inter, sans-serif';
    eCtx.fillText('Generated with Color Wheel Generator', 48, 100);

    // Gambar blok warna
    const count = state.colors.length;
    const padding = 48;
    const availableWidth = width - padding * 2;
    const colWidth = availableWidth / count;
    const blockTop = 140;
    const blockHeight = 380;

    state.colors.forEach((c, i) => {
        const x = padding + i * colWidth;

        // Blok warna
        eCtx.fillStyle = c.hex;
        eCtx.fillRect(x, blockTop, colWidth, blockHeight);

        // Label bawah HEX
        eCtx.fillStyle = '#111827';
        eCtx.font = 'bold 22px monospace';
        eCtx.fillText(c.hex, x + 8, blockTop + blockHeight + 38);

        // Sublabel HSL
        eCtx.fillStyle = '#6B7280';
        eCtx.font = '14px Inter, sans-serif';
        eCtx.fillText(`HSL(${c.h}, ${c.s}%, ${c.l}%)`, x + 8, blockTop + blockHeight + 62);
    });

    const jpgUrl = exportCanvas.toDataURL('image/jpeg', 0.95);
    const a = document.createElement('a');
    a.href = jpgUrl;
    a.download = `palette-${state.harmony}.jpg`;
    a.click();
    showToast('Gambar JPG diunduh!');
});

// --- PWA Install & Status Offline ---
window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    state.deferredPrompt = e;
    btnInstallPwa.classList.remove('hidden');
});

btnInstallPwa.addEventListener('click', async () => {
    if (!state.deferredPrompt) {
        showToast('Gunakan menu browser untuk Add to Home Screen');
        return;
    }
    state.deferredPrompt.prompt();
    const { outcome } = await state.deferredPrompt.userChoice;
    state.deferredPrompt = null;
    btnInstallPwa.classList.add('hidden');
    if (outcome === 'accepted') {
        showToast('PWA berhasil diinstal!');
    }
});

window.addEventListener('appinstalled', () => {
    state.deferredPrompt = null;
    btnInstallPwa.classList.add('hidden');
    showToast('Color Wheel siap dipakai offline!');
});

function updateNetworkStatus() {
    if (offlineBadge) {
        offlineBadge.classList.toggle('hidden', navigator.onLine);
    }
}

window.addEventListener('online', updateNetworkStatus);
window.addEventListener('offline', updateNetworkStatus);

function registerServiceWorker() {
    if ('serviceWorker' in navigator && window.isSecureContext) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('./sw.js').catch(() => {
                // Abaikan jika gagal di lingkungan non-server
            });
        });
    }
}

// Responsif saat ukuran layar berubah
window.addEventListener('resize', () => {
    drawWheel();
});

// Inisialisasi awal saat DOM selesai dimuat
document.addEventListener('DOMContentLoaded', () => {
    updateNetworkStatus();
    registerServiceWorker();
    updateAll();
});
