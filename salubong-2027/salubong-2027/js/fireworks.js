// Pixel fireworks on a canvas. Only ever receives the visitor's NAME.
const FIREWORK_COLORS = ['#FFD700', '#36C5FF', '#FF4545', '#A855F7', '#34D399', '#FF7CE5', '#FFFFFF'];
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function createFireworks(canvas, opts) {
  const { mode, name = '', onDone = () => {}, onCount = () => {} } = opts;
  const ctx = canvas.getContext('2d');
  const patterns = ['burst', 'diamond', 'ring', 'willow'];
  const timers = [];
  let rockets = [], particles = [], sparks = [];
  let width = 800, height = 450, alpha = 0, frame = 0, raf = 0, done = false;

  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const colorOf = (c) => (c && c !== 'random' ? c : pick(FIREWORK_COLORS.slice(0, -1)));
  const later = (ms, fn) => timers.push(setTimeout(fn, ms));

  function nameSparks() {
    const text = name.trim().slice(0, 24);
    if (!text) return [];
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.floor(width));
    off.height = Math.max(1, Math.floor(height));
    const o = off.getContext('2d');
    const size = Math.max(18, Math.min(68,
      Math.floor((width * 0.78) / Math.max(text.length * 0.92, 4)), Math.floor(height * 0.14)));
    const mid = height * 0.38;
    o.font = `700 ${size}px "Press Start 2P", "Silkscreen", monospace`;
    o.textAlign = 'center';
    o.textBaseline = 'middle';
    o.fillText(text, width / 2, mid);
    const data = o.getImageData(0, 0, off.width, off.height).data;
    const step = Math.max(3, Math.floor(size / 10));
    const out = [];
    for (let y = Math.max(0, Math.floor(mid - size)); y < Math.min(off.height, mid + size); y += step) {
      for (let x = 0; x < off.width; x += step) {
        if (data[(y * off.width + x) * 4 + 3] > 140) {
          const r = Math.random();
          out.push({ x, y, color: r > 0.78 ? '#FFFFFF' : r > 0.4 ? '#FFE566' : '#FFD700',
            size: Math.max(2, step - 1), phase: Math.random() * 6.28 });
        }
      }
    }
    return out;
  }

  function launch(x, y, color, pattern, isName) {
    const startX = x ?? width * (0.18 + Math.random() * 0.64);
    const goal = y ?? height * (0.16 + Math.random() * 0.34);
    rockets.push({
      x: startX + (Math.random() - 0.5) * 26, y: height + 8,
      vx: (Math.random() - 0.5) * 0.7,
      vy: -(7.5 + Math.sqrt(Math.max(80, height - goal)) * 0.22),
      targetY: goal, color: colorOf(color), isName, trail: [],
      pattern: !pattern || pattern === 'random' ? pick(patterns) : pattern,
    });
  }

  function explode({ x, y, color, pattern }) {
    const small = width < 640;
    if (particles.length > (small ? 260 : 480)) return;
    const second = colorOf('random');
    const add = (vx, vy, more) => particles.push({ x, y, vx, vy, size: small ? 4 : 5, color,
      alpha: 1, decay: 0.012 + Math.random() * 0.008, gravity: 0.055, drag: 0.962, ...more });
    const count = { burst: small ? 34 : 58, diamond: small ? 28 : 44, ring: small ? 30 : 48, willow: small ? 28 : 48 }[pattern];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      if (pattern === 'diamond') {
        const v = small ? 3.2 : 4.2;
        add(Math.sign(c) * Math.abs(c) ** 1.5 * v, Math.sign(s) * Math.abs(s) ** 1.5 * v,
          { color: i % 3 ? color : '#FFFFFF', twinkle: true });
      } else if (pattern === 'ring') {
        add(c * 3.8, s * 3.8, { color: i % 2 ? second : color });
      } else if (pattern === 'willow') {
        const r = Math.random() * 6.28, v = 1.4 + Math.random() * 3.4;
        add(Math.cos(r) * v, Math.sin(r) * v - 0.6,
          { color: i % 3 ? '#FFD700' : '#FFFFFF', gravity: 0.09, drag: 0.975, decay: 0.01, twinkle: true });
      } else {
        const v = 1.8 + Math.random() * (small ? 3.2 : 4.6);
        add(c * v, s * v, { color: pick([color, second, '#FFFFFF']), twinkle: Math.random() > 0.55 });
      }
    }
  }

  function drawStill() {
    ctx.clearRect(0, 0, width, height);
    [[0.2, 0.26, '#36C5FF'], [0.8, 0.24, '#A855F7'], [0.34, 0.2, '#FF4545'], [0.68, 0.32, '#34D399']]
      .forEach(([px, py, c]) => {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          ctx.fillStyle = i % 2 ? '#FFD700' : c;
          ctx.fillRect(width * px + Math.cos(a) * 34, height * py + Math.sin(a) * 34, 4, 4);
        }
      });
    if (mode !== 'ambient') nameSparks().forEach((p) => { ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); });
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    width = rect.width;
    height = rect.height;
    if (sparks.length) sparks = nameSparks();
    if (reducedMotion()) drawStill();
  }

  function render() {
    frame++;
    ctx.clearRect(0, 0, width, height);
    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.trail.push([r.x, r.y]);
      if (r.trail.length > 10) r.trail.shift();
      r.x += r.vx; r.y += r.vy; r.vy += 0.095;
      r.trail.forEach(([tx, ty], n) => {
        ctx.globalAlpha = ((n + 1) / r.trail.length) * 0.75;
        ctx.fillStyle = n > r.trail.length - 4 ? '#FFE566' : r.color;
        ctx.fillRect(tx - 2, ty - 2, 4, 4);
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(r.x - 3, r.y - 3, 6, 6);
      if (r.y <= r.targetY || r.vy >= -0.6) {
        explode(r);
        if (r.isName) { sparks = nameSparks(); alpha = 0.08; }
        rockets.splice(i, 1);
      }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.vx *= p.drag; p.vy = p.vy * p.drag + p.gravity;
      p.x += p.vx; p.y += p.vy; p.alpha -= p.decay;
      if (p.alpha <= 0.02) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = p.alpha * (p.twinkle ? 0.6 + 0.4 * Math.sin(frame * 0.4 + i) : 1);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    if (sparks.length) {
      alpha = Math.min(1, alpha + 0.045);
      sparks.forEach((p) => {
        ctx.globalAlpha = alpha * (0.78 + 0.22 * Math.sin(frame * 0.14 + p.phase));
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x, p.y, p.size, p.size);
      });
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(render);
  }

  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  resize();

  if (reducedMotion()) {
    drawStill();
    if (mode === 'automated') later(600, onDone);
  } else {
    if (mode === 'ambient') {
      launch(width * 0.22, height * 0.28, '#FF4545', 'burst');
      launch(width * 0.78, height * 0.26, '#36C5FF', 'diamond');
      timers.push(setInterval(() => { if (!document.hidden) launch(); }, 1400));
    } else if (mode === 'automated') {
      onCount(3);
      later(850, () => onCount(2));
      later(1700, () => onCount(1));
      later(2550, () => {
        onCount(null);
        launch(width * 0.5, height * 0.34, '#FFD700', 'willow', true);
        launch(width * 0.2, height * 0.28, '#36C5FF', 'diamond');
        launch(width * 0.8, height * 0.26, '#A855F7', 'ring');
      });
      [3500, 4200, 4950, 5800].forEach((ms) => later(ms, () => launch()));
      later(6200, () => { done = true; onDone(); });
      timers.push(setInterval(() => { if (done && !document.hidden) launch(); }, 2100));
    } else {
      launch(width * 0.3, height * 0.28, '#36C5FF', 'diamond');
      launch(width * 0.7, height * 0.26, '#FFD700', 'burst');
      sparks = nameSparks();
    }
    raf = requestAnimationFrame(render);
  }

  return {
    launch(x, y, color, pattern) { if (!reducedMotion()) launch(x, y, color, pattern); },
    destroy() {
      cancelAnimationFrame(raf);
      timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
      observer.disconnect();
      onCount(null);
    },
  };
}
