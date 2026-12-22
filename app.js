js

let isDragging = false;

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  isDragging = true;
  if (canvas.setPointerCapture) {
    try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  }
  pickFromPointer(e.clientX, e.clientY);
}, { passive: false });

canvas.addEventListener('pointermove', (e) => {
  if (!isDragging) return;
  e.preventDefault();
  pickFromPointer(e.clientX, e.clientY);
}, { passive: false });

canvas.addEventListener('pointerup', () => {
  isDragging = false;
});
canvas.addEventListener('pointercancel', () => {
  isDragging = false;
});

// Tambahan khusus Android 9 / Brave agar sentuhan di wheel tidak memicu scroll halaman
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
canvas.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
