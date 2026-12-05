// ══════════════════════════════════════════
// FX.JS — animaciones que no se pueden hacer solo con CSS
// ══════════════════════════════════════════
const sinMovimiento = () => document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches;

// Lluvia de papelitos desde la tribuna
function papelitos(colors, n, parent, before) {
  if (sinMovimiento()) return;
  const cv = document.createElement('canvas');
  cv.className = 'fx-papelitos';
  const W = cv.width = innerWidth, H = cv.height = innerHeight;
  parent.insertBefore(cv, before);
  const ctx = cv.getContext('2d');
  n = Math.round(n * Math.min(1, 0.3 + W / 1800));
  const rnd = (a, b) => a + Math.random() * (b - a);
  const bits = Array.from({ length: n }, (_, i) => {
    const lado = i % 2 ? 1 : -1;
    return {
      x: lado > 0 ? -10 : W + 10, y: H * rnd(0.35, 0.75),
      vx: lado * rnd(0.2, 1.15) * W, vy: -rnd(0.5, 1.5) * H,
      w: rnd(6, 13), h: rnd(9, 20), r: rnd(0, 6), vr: rnd(-7, 7), f: rnd(4, 11),
      c: colors[i % colors.length],
    };
  });
  let last = performance.now(), t = 0;
  (function frame(now) {
    const dt = Math.min(0.04, Math.max(0, (now - last) / 1000)); last = now; t += dt;
    ctx.clearRect(0, 0, W, H);
    for (const b of bits) {
      b.vx *= 1 - 2.2 * dt;
      b.vy += (H * 0.28 - b.vy) * 2.4 * dt; // el aire los frena: caen flotando
      b.x += (b.vx + Math.sin(t * 3 + b.f) * 45) * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      ctx.save();
      ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.scale(1, Math.cos(t * b.f));
      ctx.fillStyle = b.c; ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      ctx.restore();
    }
    if (cv.isConnected && t < 5 && bits.some(b => b.y < H + 20)) requestAnimationFrame(frame); else cv.remove();
  })(last);
}

// La pelota del que puja vuela hasta el precio
function flyBall(from, to) {
  if (!from || !to || sinMovimiento()) return;
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  const ball = from.cloneNode();
  ball.className = 'fx-ball';
  Object.assign(ball.style, { left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px` });
  document.body.appendChild(ball);
  const dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2;
  ball.animate([
    { transform: 'none' },
    { transform: `translate(${dx / 2}px, ${dy / 2 - 120}px) scale(1.9) rotate(${Math.sign(dx) * 260}deg)` },
    { transform: `translate(${dx}px, ${dy}px) scale(0.7) rotate(${Math.sign(dx) * 520}deg)`, opacity: 0.3 },
  ], { duration: 420, easing: 'ease-in' }).onfinish = () => ball.remove();
}

// El número nuevo entra desde abajo, como un marcador
function rollPrice(el, text, delay = 0) {
  el.textContent = text;
  el.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }],
    { duration: 420, delay, fill: 'backwards', easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)' });
}

// Cada elemento aparece donde estaba el otro y viaja a su lugar
function swapFlip(a, b) {
  if (!a || !b) return;
  const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
  const mover = (el, de, hasta, alto) => el.animate([
    { transform: `translate(${de.left - hasta.left}px, ${de.top - hasta.top}px)`, zIndex: 5 },
    { transform: `translate(${(de.left - hasta.left) / 2}px, ${(de.top - hasta.top) / 2 + alto}px) scale(1.12)`, zIndex: 5 },
    { transform: 'none', zIndex: 5 },
  ], { duration: sinMovimiento() ? 1 : 620, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' });
  mover(a, rb, ra, -34);
  mover(b, ra, rb, 34);
}
