const TAU = Math.PI * 2;
const random = (min, max) => min + Math.random() * (max - min);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export class NightEffects {
  constructor(canvas, reduced, palette) {
    this.canvas = canvas;
    this.context = canvas.getContext('2d');
    this.reduced = reduced;
    this.lite = matchMedia('(pointer: coarse)').matches || navigator.hardwareConcurrency <= 4;
    this.palette = [palette.gold, palette.pink, '#b79df9', '#a7daff', palette.cream];
    this.stars = Array.from({ length: this.lite ? 56 : 111 }, () => ({
      x: Math.random(), y: Math.random(), phase: random(0, TAU),
      size: random(.4, 1.45), light: random(.23, .81),
    }));
    this.bits = [];
    this.rockets = [];
    this.bursts = [];
    this.lanterns = [];
    this.frame = 0;
    this.last = 0;
    this.clock = 0;
    this.nextMeteor = 3;
    this.meteor = null;
    this.trail = null;
    this.morph = null;
    this.w = 0;
    this.h = 0;
    this.frameLoop = this.frameLoop.bind(this);
    this.resize = this.resize.bind(this);
    this.sync = this.sync.bind(this);
    if (!this.context) return;

    const observer = new ResizeObserver(this.resize);
    observer.observe(canvas);
    document.addEventListener('visibilitychange', this.sync);
    if (reduced.addEventListener) reduced.addEventListener('change', this.sync);
    else reduced.addListener(this.sync);
    this.resize();
  }

  resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h || (this.w === w && this.h === h)) return;
    const oldWidth = this.w || w;
    const oldHeight = this.h || h;
    this.w = w;
    this.h = h;
    const dpr = Math.min(devicePixelRatio || 1, this.lite ? 1.2 : 1.65, Math.sqrt(1_500_000 / (w * h)));
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.context.setTransform(this.canvas.width / w, 0, 0, this.canvas.height / h, 0, 0);
    if (this.morph) {
      for (const p of this.morph.points) {
        p.x *= w / oldWidth;
        p.tx *= w / oldWidth;
        p.y *= h / oldHeight;
        p.ty *= h / oldHeight;
      }
    }
    this.sync();
  }

  sync() {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
    this.last = 0;
    if (document.hidden || !this.context) return;
    if (this.reduced.matches) {
      this.clearScene();
      this.draw(0);
      return;
    }
    this.frame = requestAnimationFrame(this.frameLoop);
  }

  clearScene(keepMorph = false) {
    this.bits.length = 0;
    this.rockets.length = 0;
    this.bursts.length = 0;
    this.lanterns.length = 0;
    this.trail = null;
    this.meteor = null;
    if (!keepMorph) this.morph = null;
  }

  relative(x, y) {
    const rect = this.canvas.getBoundingClientRect();
    return { x: x - rect.left, y: y - rect.top };
  }

  pointFor(element) {
    const rect = element.getBoundingClientRect();
    return this.relative(rect.left + rect.width / 2, rect.top + rect.height / 2);
  }

  sparks(x, y, amount = 10, power = 1) {
    if (this.reduced.matches || !this.context) return;
    for (let i = 0; i < amount; i++) {
      const angle = random(0, TAU);
      const speed = random(30, 150) * power;
      this.bits.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 23,
        life: random(.3, .9), age: 0, color: this.palette[i % 5], size: random(.8, 2.4), kind: 'spark',
      });
    }
  }

  yearPoints(element, numeral) {
    const scratch = document.createElement('canvas');
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const size = parseFloat(style.fontSize);
    const spacing = parseFloat(style.letterSpacing) || 0;
    scratch.width = Math.ceil(size * 3.5);
    scratch.height = Math.ceil(size * 1.4);
    const ctx = scratch.getContext('2d', { willReadFrequently: true });
    if (!ctx) return [];
    ctx.font = `${size}px ${style.fontFamily}`;
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'alphabetic';
    const width = ctx.measureText(numeral).width + spacing * (numeral.length - 1);
    let nextX = (scratch.width - width) / 2;
    for (const digit of numeral) {
      ctx.fillText(digit, nextX, size);
      nextX += ctx.measureText(digit).width + spacing;
    }
    const { data } = ctx.getImageData(0, 0, scratch.width, scratch.height);
    const center = this.relative(rect.left + rect.width / 2, rect.top + rect.height / 2);
    const points = [];
    const target = this.lite ? 610 : 2200;
    let seen = 0;
    for (let y = 0; y < scratch.height; y++) {
      for (let x = 0; x < scratch.width; x++) {
        if (data[(y * scratch.width + x) * 4 + 3] < 125) continue;
        seen++;
        const point = { x: center.x + x - scratch.width / 2, y: center.y + y - size * .72 };
        if (points.length < target) points.push(point);
        else {
          const slot = Math.floor(Math.random() * seen);
          if (slot < target) points[slot] = point;
        }
      }
    }
    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [points[i], points[j]] = [points[j], points[i]];
    }
    return points;
  }

  dissolve(element) {
    if (this.reduced.matches || !this.context) return;
    const points = this.yearPoints(element, '2026').map((p, i) => ({
      ...p, tx: random(.04, .96) * this.w, ty: random(.08, .78) * this.h,
      size: random(.65, 1.9), color: this.palette[i % 5],
    }));
    this.morph = { points, age: 0, forming: false };
  }

  form(element) {
    if (this.reduced.matches || !this.context) return;
    const old = this.morph?.points || [];
    const points = this.yearPoints(element, '2027').map((p, i) => ({
      x: old[i]?.x ?? random(.03, .97) * this.w,
      y: old[i]?.y ?? random(.07, .9) * this.h,
      tx: p.x, ty: p.y, size: random(.65, 2.1), color: this.palette[i % 5],
    }));
    this.morph = { points, age: 0, forming: true };
  }

  fireworks(grand = false) {
    if (this.reduced.matches || !this.context) return;
    const positions = grand
      ? [[.18,.31], [.81,.29], [.48,.16], [.30,.45], [.69,.43], [.91,.19], [.11,.19]]
      : [[.23,.27], [.77,.30], [.59,.16]];
    positions.forEach(([x, y], i) => {
      this.rockets.push({ x, y, delay: i * (grand ? .29 : .63), age: 0, color: this.palette[i % 5], grand });
    });
    if (!grand) return;
    for (let i = 0; i < (this.lite ? 45 : 95); i++) {
      this.bits.push({
        x: random(.05,.95) * this.w, y: random(.03,.29) * this.h,
        vx: random(-32,32), vy: random(-33,57), life: random(2.2,3.8), age: -.45,
        color: this.palette[i % 5], size: random(2,4), spin: random(-7,7), kind: 'confetti',
      });
    }
    this.nextMeteor = this.clock + 1.3;
  }

  burst(rocket) {
    const count = this.lite ? 42 : 86;
    const x = rocket.x * this.w;
    const y = rocket.y * this.h;
    const scale = clamp(Math.min(this.w, this.h) / 550, .62, 1.25);
    this.bursts.push({ x, y, age: 0, color: rocket.color });
    for (let i = 0; i < count; i++) {
      const angle = i / count * TAU;
      const speed = random(55, 185) * scale * (rocket.grand ? 1.25 : 1);
      this.bits.push({
        x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
        life: random(.88,2.05), age: 0, color: i % 4 ? rocket.color : this.palette[4],
        size: random(.85, 2.3), kind: 'firework',
      });
    }
  }

  planeTrail(element) {
    if (this.reduced.matches || !this.context) return;
    this.trail = { element, points: [], age: 0 };
  }

  lantern(element) {
    if (this.reduced.matches || !this.context) return;
    const point = this.pointFor(element);
    this.lanterns.push({ ...point, age: 0, drift: random(-38, 48), size: 8, glow: .75 });
  }

  restoreLanterns(count) {
    if (this.reduced.matches || !this.context) return;
    this.lanterns = Array.from({ length: Math.min(7, count) }, (_, i) => ({
      x: this.w * (.16 + i * .11), y: this.h * (.39 + (i % 3) * .05),
      age: 9 + i, drift: 8, size: 5, glow: .52,
    }));
  }

  frameLoop(now) {
    this.frame = requestAnimationFrame(this.frameLoop);
    if (this.last && now - this.last < (this.lite ? 29 : 15)) return;
    const dt = this.last ? Math.min(.05, (now - this.last) / 1000) : 0;
    this.last = now;
    this.clock += dt;
    this.draw(dt);
  }

  draw(dt) {
    const { context: ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = this.palette[4];
    for (const s of this.stars) {
      const t = this.clock;
      ctx.globalAlpha = s.light * (.73 + .27 * Math.sin(s.phase + t * 1.34));
      ctx.fillRect(s.x * w + Math.sin(t * .2 + s.phase) * s.size * 2, s.y * h * .82, s.size, s.size);
    }
    ctx.globalAlpha = 1;
    if (this.reduced.matches) return;
    this.drawMeteor(ctx, dt);
    this.drawTrail(ctx, dt);
    this.drawMorph(ctx, dt);
    this.drawLanterns(ctx, dt);
    for (const rocket of this.rockets) {
      rocket.age += dt;
      const phase = (rocket.age - rocket.delay) / .64;
      if (phase < 0) continue;
      if (phase >= 1) {
        this.burst(rocket);
        rocket.done = true;
        continue;
      }
      const x = rocket.x * w;
      const y = (.91 + (rocket.y - .91) * Math.pow(phase, .72)) * h;
      ctx.strokeStyle = rocket.color;
      ctx.globalAlpha = .8;
      ctx.beginPath();
      ctx.moveTo(x, y + 13);
      ctx.lineTo(x, y);
      ctx.stroke();
    }
    this.rockets = this.rockets.filter(p => !p.done);
    for (const glow of this.bursts) {
      glow.age += dt;
      const radius = 12 + glow.age * 107;
      ctx.fillStyle = glow.color;
      ctx.globalAlpha = Math.max(0, .17 * (1 - glow.age / .53));
      ctx.beginPath();
      ctx.arc(glow.x, glow.y, radius, 0, TAU);
      ctx.fill();
    }
    this.bursts = this.bursts.filter(p => p.age < .53);
    const limit = this.lite ? 420 : 1050;
    if (this.bits.length > limit) this.bits.splice(0, this.bits.length - limit);
    for (const p of this.bits) {
      p.age += dt;
      if (p.age < 0 || p.age >= p.life) continue;
      this.drawParticle(ctx, p, dt);
    }
    this.bits = this.bits.filter(p => p.age < p.life);
    ctx.globalAlpha = 1;
  }

  drawParticle(ctx, p, dt) {
    const ox = p.x, oy = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - (p.kind === 'firework' ? .7 : .9) * dt;
    p.vy += (p.kind === 'confetti' ? 36 : 77) * dt;
    p.vy *= 1 - .5 * dt;
    const alpha = Math.pow(1 - p.age / p.life, .93);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    if (p.kind === 'confetti') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.age * p.spin);
      ctx.fillRect(-p.size / 2, -p.size * .6, p.size, p.size * 1.7);
      ctx.restore();
      return;
    }
    ctx.fillRect(p.x, p.y, p.size, p.size);
    if (p.kind !== 'firework') return;
    ctx.lineWidth = p.size * .64;
    ctx.strokeStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x + (ox - p.x) * 3.8, p.y + (oy - p.y) * 3.8);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    ctx.globalAlpha = alpha * .25;
    const reflection = this.h * .81 + Math.max(0, this.h * .76 - p.y) * .24;
    ctx.fillRect(p.x + Math.sin(p.age * 7) * 4, reflection, p.size * 4.3, 1);
  }

  drawMeteor(ctx, dt) {
    if (this.clock >= this.nextMeteor) {
      this.nextMeteor = this.clock + random(5.5, 9.4);
      this.meteor = { x: random(.38,.86) * this.w, y: random(.06,.27) * this.h, age: 0 };
    }
    if (!this.meteor) return;
    const m = this.meteor;
    m.age += dt;
    if (m.age > .9) {
      this.meteor = null;
      return;
    }
    m.x -= 210 * dt;
    m.y += 105 * dt;
    const line = ctx.createLinearGradient(m.x, m.y, m.x + 65, m.y - 33);
    line.addColorStop(0, '#fff1c9');
    line.addColorStop(1, '#f5c7ff00');
    ctx.globalAlpha = Math.sin(m.age / .9 * Math.PI) * .78;
    ctx.strokeStyle = line;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x + 65, m.y - 33);
    ctx.stroke();
  }

  drawTrail(ctx, dt) {
    if (!this.trail) return;
    const t = this.trail;
    t.age += dt;
    if (t.age < 2.68 && t.age > .14 && dt) {
      const { x, y } = this.pointFor(t.element);
      t.points.push({ x: x - 13, y: y + 11, age: 0 });
    }
    for (let i = 1; i < t.points.length; i++) {
      const prev = t.points[i - 1], p = t.points[i];
      p.age += dt;
      ctx.globalAlpha = Math.max(0, .76 - p.age * .83);
      ctx.strokeStyle = this.palette[0];
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      ctx.fillStyle = this.palette[4];
      if (i % 4 === 0) ctx.fillRect(p.x + 4, p.y + Math.sin(i) * 7, 1.7, 1.7);
    }
    if (t.age > 3.8) this.trail = null;
  }

  drawMorph(ctx, dt) {
    if (!this.morph) return;
    const m = this.morph;
    if (!m.forming && m.age > 5.1) return;
    m.age += dt;
    const ease = Math.min(.17, (m.forming ? 4.6 : 1.3) * dt);
    const alpha = m.forming ? Math.min(1, m.age * 3) * clamp(2.3 - m.age, 0, 1) : .84 * Math.exp(-m.age * .70);
    ctx.globalAlpha = alpha;
    for (const p of m.points) {
      p.x += (p.tx - p.x) * ease;
      p.y += (p.ty - p.y) * ease;
      if (alpha < .025) continue;
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    if (m.forming && alpha < .02 && m.age > 1) this.morph = null;
  }

  drawLanterns(ctx, dt) {
    for (const p of this.lanterns) {
      p.age += dt;
      const phase = Math.min(p.age / 4.9, 1);
      const y = p.y - Math.min(p.age * 34, p.y * .69);
      const x = p.x + phase * p.drift + Math.sin(p.age * 1.8) * 6;
      const size = p.size * (1 - phase * .75);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, size * 4);
      glow.addColorStop(0, '#ffdf9fbd');
      glow.addColorStop(1, '#f6a46c00');
      ctx.globalAlpha = p.glow;
      ctx.fillStyle = glow;
      ctx.fillRect(x - size * 4, y - size * 4, size * 8, size * 8);
      ctx.fillStyle = this.palette[0];
      ctx.fillRect(x - size * .42, y - size * .64, size * .84, size * 1.28);
    }
    if (this.lanterns.length > 10) this.lanterns.splice(0, this.lanterns.length - 10);
  }
}
