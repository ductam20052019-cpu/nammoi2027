import config from './config.js?v=visitor-1';
import { NightEffects } from './night.js?v=2027-playground-2';
import { Soundtrack } from './audio.js?v=persistent-audio-1';
import { TinyCharacter } from './tiny-character.js?v=companion-1';

const $ = selector => document.querySelector(selector);
const stage = $('#stage');
const film = $('.film');
const themeColor = $('meta[name="theme-color"]');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const query = new URLSearchParams(location.search);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const duration = (ms, still = 0) => motion.matches ? still : ms;

const sceneNames = ['intro', 'charge', 'memories', 'countdown', 'flight', 'letter', 'wishes', 'final'];
const soundLevels = { intro: .75, charge: .68, memories: .53, countdown: .79, flight: .68, letter: .49, wishes: .65, final: .82 };
const storage = {
  read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
    catch { return fallback; }
  },
  write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  },
};
const wishesKey = 'tiny-2027:wishes';
const soundKey = 'tiny-2027:muted';
const visitorKey = 'tiny-2027:visitor';
const graphemes = typeof Intl.Segmenter === 'function' && new Intl.Segmenter('vi', { granularity: 'grapheme' });
function limitName(value) {
  const text = value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/gu, '');
  const parts = graphemes ? graphemes.segment(text) : text;
  let count = 0, end = 0;
  for (const part of parts) {
    if (++count > 24) return text.slice(0, end);
    end += (part.segment ?? part).length;
  }
  return text;
}

// null means we haven't asked yet. An empty string remembers an explicit skip.
const visitor = {
  name: null,
  get address() { return this.name || 'bạn'; },
  get subject() { return this.name || 'Bạn'; },
  remember(name) {
    this.name = name;
    try { sessionStorage.setItem(visitorKey, name); } catch { /* Keep the in-memory choice. */ }
  },
};
try {
  const saved = sessionStorage.getItem(visitorKey);
  if (saved !== null) visitor.name = limitName(saved).trim();
} catch { /* Storage can be unavailable in private browsing. */ }
for (const [role, color] of Object.entries(config.colors)) {
  document.documentElement.style.setProperty(`--${role}`, color);
}
const sky = new NightEffects($('#night'), motion, config.colors);
const enableSound = query.get('sound') === 'on';
if (enableSound) {
  storage.write(soundKey, false);
  const address = new URL(location.href);
  address.searchParams.delete('sound');
  history.replaceState(history.state, '', address);
}
const sound = new Soundtrack(config.music, !enableSound && storage.read(soundKey, false) === true, $('#background-music'));
const soundButton = $('.sound');
const greet = $('#greeting');
const transitions = new AbortController();
const sceneMoods = {
  intro: 'sleepy',
  charge: 'sleepy',
  memories: 'sad',
  countdown: 'curious',
  flight: 'curious',
  letter: 'happy',
  wishes: 'curious',
  final: 'dancing',
};
const tinyActor = new TinyCharacter({
  root: $('.tiny-set'),
  stage,
  motion,
  onSound: cue => tryAudio(() => sound.cue(cue)),
});

let activeName = 'intro';
let scope;
let transitioning = false;

class SceneScope {
  constructor() {
    this.controller = new AbortController();
    this.timers = new Set();
    this.signal = this.controller.signal;
    this.signal.addEventListener('abort', () => {
      for (const timer of this.timers) clearTimeout(timer);
      this.timers.clear();
    }, { once: true });
  }

  after(ms, action) {
    const timer = setTimeout(() => {
      this.timers.delete(timer);
      if (!this.signal.aborted) action();
    }, ms);
    this.timers.add(timer);
  }

  on(target, type, action, options = {}) {
    target.addEventListener(type, action, { ...options, signal: this.signal });
  }

  stop() { this.controller.abort(); }
}

function afterAnimation(element, name, local, action) {
  const animation = element.getAnimations().find(item => item.animationName === name);
  const finish = () => { if (!local.signal.aborted) action(); };
  if (animation) animation.finished.then(finish, () => {});
  else finish();
  return animation;
}

function tryAudio(action) {
  try {
    action();
  } catch (error) {
    console.warn('Tiny audio is unavailable.', error);
  }
}

function syncAudioButton() {
  soundButton.setAttribute('aria-pressed', String(!sound.muted));
}

function interactiveFireworkCue(event, pan, amount) {
  tryAudio(() => sound.firework(event, pan, amount, true));
}

function launchSkyFirework(event, exactTarget = false) {
  if (document.hidden || (event.pointerType === 'mouse' && event.button !== 0)) return;
  if (event.target.closest('button, a, input, textarea, select, label, .goat-stage')) return;
  if (event.target.closest('.tiny-set') || tinyActor.isPointOnTiny(event.clientX, event.clientY)) return;

  const pt = sky.relative(event.clientX, event.clientY);
  if (!motion.matches) {
    sky.launchAt(pt.x, pt.y, { cue: interactiveFireworkCue, exactTarget });
  } else {
    interactiveFireworkCue('boom', clamp((pt.x / Math.max(1, sky.w)) * 2 - 1, -0.9, 0.9), 0.42);
  }
  tinyActor.onInteractiveFirework(event.clientX, event.clientY, false);
}

function typeText(elements, lines, localScope, delay, complete, start = 0, stepSize = 2, linePause = delay * 4) {
  const characters = lines.map(line => Array.from(line));
  let line = 0, length = 0, done = false;

  function finish() {
    if (done || localScope.signal.aborted) return;
    done = true;
    elements.forEach((element, index) => {
      element.textContent = lines[index];
      element.classList.remove('running');
    });
    complete?.();
  }

  function step() {
    if (done) return;
    if (motion.matches || !characters.length) {
      finish();
      return;
    }
    const element = elements[line];
    element.classList.add('running');
    length += stepSize;
    element.textContent = characters[line].slice(0, length).join('');
    if (length >= characters[line].length) {
      element.classList.remove('running');
      line++;
      length = 0;
      if (line >= lines.length) finish();
      else localScope.after(linePause, step);
    } else {
      localScope.after(delay, step);
    }
  }

  if (start && !motion.matches) localScope.after(start, step);
  else step();
  return finish;
}

function go(name, immediate = false) {
  if (!sceneNames.includes(name) || transitioning) return;
  if (activeName === 'countdown') {
    const state = $('#countdown').dataset.countdownState;
    if (state !== 'CELEBRATION' || name !== 'flight') return;
  }
  transitioning = true;
  scope?.stop();
  const outgoing = document.getElementById(activeName);

  function switchScene() {
    stage.classList.remove('departing', 'charged', 'dissolving', 'celebrating', 'fireworks-playground', 'flying', 'wish-launched');
    outgoing.hidden = true;
    outgoing.classList.remove('current');
    sky.clearScene(name === 'countdown' && activeName === 'memories');
    activeName = name;
    stage.dataset.scene = name;
    if (name !== 'intro') setOpeningPhase();
    tinyActor.setScene(name, sceneMoods[name] || 'idle');
    scope = new SceneScope();
    const incoming = document.getElementById(name);
    incoming.hidden = false;
    incoming.classList.add('current');

    tryAudio(() => sound.setLevel(soundLevels[name]));
    const desktopFocus = incoming.querySelector('h1, h2');
    if (!immediate) {
      window.scrollTo(0, 0);
      if (name !== 'intro') desktopFocus.focus({ preventScroll: true });
    }
    transitioning = false;
    starters[name](scope);
    tinyActor.layout();
    if (name === 'intro' && !immediate) $('#wake-tiny').focus({ preventScroll: true });
  }

  if (immediate || motion.matches) {
    switchScene();
  } else {
    stage.classList.add('departing');
    setTimeout(switchScene, 255);
  }
}

function setOpeningPhase(phase) {
  if (phase) film.dataset.opening = phase;
  else delete film.dataset.opening;
  const showCity = !phase || phase === 'reveal';
  themeColor.content = showCity ? themeColor.dataset.cityColor : '#000000';
}

const newYearAt = Date.parse('2027-01-01T00:00:00+07:00');

function intro(local) {
  const face = $('#opening-face');
  const wake = $('#wake-tiny');
  const title = $('#intro-title');
  const spoken = $('#greeting-accessible');
  const form = $('#name-form');
  const input = $('#visitor-name');
  const error = $('#name-error');
  const change = $('#change-name');
  let dialogue;
  let eyeMotion;
  local.signal.addEventListener('abort', () => {
    eyeMotion?.cancel();
    dialogue?.stop();
  }, { once: true });
  const pendingWake = Boolean(wake.dataset.pending);
  delete wake.dataset.pending;
  let lastInput = -Infinity;
  let side = Math.random() < .5 ? -1 : 1;

  setOpeningPhase('sleep');
  wake.hidden = false;
  form.hidden = change.hidden = true;
  greet.hidden = false;
  title.hidden = true;
  face.dataset.expression = 'curious';
  face.classList.remove('blinking');
  face.removeAttribute('style');
  greet.replaceChildren();
  spoken.textContent = '';

  function gaze(x, y) {
    face.style.setProperty('--look-x', `${x}px`);
    face.style.setProperty('--look-y', `${y}px`);
    face.dataset.look = x < -10 ? 'left' : x > 10 ? 'right' : 'center';
  }
  gaze(0, 0);

  // The October 20 opening separates horizontal glances from the vertical blink.
  function glance() {
    if (film.dataset.opening !== 'sleep') return;
    if (!motion.matches && !document.hidden && performance.now() - lastInput > 1700) {
      const distance = innerWidth < 600 ? 24 : 38;
      const x = Math.random() < .15 ? 0 : side * distance * (.75 + Math.random() * .25);
      if (x) side *= -1;
      gaze(x, 0);
    }
    local.after(1100 + Math.random() * 1300, glance);
  }

  function blink() {
    if (film.dataset.opening === 'embers' || film.dataset.opening === 'reveal') return;
    if (!motion.matches && !document.hidden && face.dataset.expression !== 'surprised') {
      face.classList.add('blinking');
      local.after(150, () => face.classList.remove('blinking'));
    }
    local.after(2000 + Math.random() * 2000, blink);
  }

  function follow(event) {
    if (motion.matches || document.hidden || !['sleep', 'dialogue'].includes(film.dataset.opening)) return;
    lastInput = performance.now();
    gaze(clamp((event.clientX - innerWidth / 2) * .12, -40, 40),
      clamp((event.clientY - innerHeight / 2) * .083, -20, 20));
  }
  local.on(stage, 'pointermove', follow, { passive: true });
  local.on(stage, 'pointerdown', follow, { passive: true });
  if (!motion.matches) {
    local.after(1250, glance);
    local.after(1550, blink);
  }

  function speak(lines, complete) {
    dialogue?.stop();
    dialogue = new SceneScope();
    setOpeningPhase('dialogue');
    greet.hidden = false;
    greet.replaceChildren();
    spoken.textContent = lines.join(' ');

    const displays = lines.map(() => {
      const line = document.createElement('div');
      line.className = 'typing';
      greet.append(line);
      return line;
    });
    dialogue.after(duration(440), () => { face.dataset.expression = 'happy'; });
    typeText(displays, lines, dialogue, 29, () => {
      dialogue.after(duration(1100, 2400), complete);
    }, 330, 1, 230);
  }

  function reveal() {
    change.hidden = true;
    setOpeningPhase('embers');
    local.after(duration(780), () => {
      setOpeningPhase('reveal');
      title.hidden = false;
      tinyActor.setMood('excited', { action: 'act-joy', particles: 'spark', particleCount: 3 });
      local.after(duration(3500, 1550), () => go('charge'));
      local.after(duration(900), () => {
        if (!document.hidden && !motion.matches) sky.fireworks();
      });
    });
  }

  function fitKeyboard() {
    if (form.hidden) return;
    const viewport = window.visualViewport;
    const height = viewport?.height ?? innerHeight;
    const opening = $('#intro');
    opening.style.setProperty('--visible-height', `${height}px`);
    opening.style.setProperty('--viewport-top', `${viewport?.offsetTop ?? 0}px`);
    opening.classList.toggle('compact-name', height < 380);
  }
  local.on(window.visualViewport || window, 'resize', fitKeyboard);
  if (window.visualViewport) local.on(window.visualViewport, 'scroll', fitKeyboard);

  function moveEyesFrom(previousTop, celebrate = false) {
    if (motion.matches) return;
    eyeMotion?.cancel();
    const distance = previousTop - face.getBoundingClientRect().top;
    const poses = [{ transform: `translateY(${distance}px)` }];
    if (celebrate) poses.push(
      { transform: 'translateY(3px) scale(1.04,.93)', offset: .53 },
      { transform: 'translateY(-14px) rotate(3deg)', offset: .76 },
    );
    eyeMotion = face.animate([...poses, { transform: 'translateY(0)' }],
      { composite: 'add', duration: celebrate ? 780 : 420, easing: 'ease-in-out' });
  }

  function askName() {
    const previousTop = face.getBoundingClientRect().top;
    dialogue.stop();
    change.hidden = greet.hidden = true;
    spoken.textContent = '';
    setOpeningPhase('naming');
    face.dataset.expression = 'curious';
    gaze(0, motion.matches ? 0 : 5);
    error.textContent = '';
    // Older links can suggest a name, but only the visitor can confirm it.
    input.value = visitor.name ?? limitName(query.get('to') || '');
    form.hidden = false;
    fitKeyboard();
    moveEyesFrom(previousTop);
  }

  function answer(name) {
    if (form.hidden) return;
    const previousTop = face.getBoundingClientRect().top;
    visitor.remember(name);
    gaze(0, 0);
    input.blur();
    form.hidden = true;
    face.dataset.expression = 'surprised';
    speak(name ? [`À há, ${name} hả!`, 'Mình nhớ rồi nha! 😆', 'Giờ thì cùng mình đón năm mới thôi nào!']
      : ['Bí ẩn thế nhỉ? 👀', 'Không sao, cùng mình đón năm mới thôi nào!'], reveal);
    moveEyesFrom(previousTop, true);
  }

  function editName(event) {
    if (!motion.matches) gaze(Math.min(10, input.value.length - 6), 5);
    error.textContent = '';
    if (event.isComposing) return;
    const limited = limitName(input.value.trimStart().replace(/\s+/gu, ' '));
    if (limited !== input.value) input.value = limited;
  }
  local.on(input, 'input', editName);
  local.on(input, 'compositionend', editName);
  local.on(form, 'submit', event => {
    event.preventDefault();
    if (form.hidden) return;
    const name = limitName(input.value.trim().replace(/\s+/gu, ' ')).trim();
    if (name) answer(name);
    else {
      error.textContent = 'Nhập tên hoặc chọn “Bỏ qua” nhé.';
      input.focus();
    }
  });
  local.on($('#name-skip'), 'click', () => answer(''));
  local.on(change, 'click', () => { if (!change.hidden) askName(); });

  function beginWake(event) {
    if (film.dataset.opening !== 'sleep' || (event && !event.isTrusted)) return;
    tryAudio(() => sound.unlock());
    tinyActor.setMood('curious');
    wake.hidden = true;
    face.classList.remove('blinking');
    face.dataset.expression = 'surprised';
    if (visitor.name === null) {
      speak(config.dialogue, askName);
    } else {
      change.hidden = false;
      const lines = Date.now() >= newYearAt ? config.afterMidnightDialogue : ['Cùng mình đón năm mới nhé!'];
      speak([`Chào ${visitor.address}, mình lại gặp nhau rồi! 👀`, ...lines], reveal);
    }
  }

  local.on(wake, 'click', beginWake);
  wake.dataset.ready = 'true';
  if (pendingWake) beginWake();
}

function charge(local) {
  const button = $('#charge-button');
  const hint = $('#charge-hint');
  const meter = $('#charge-meter');
  const readout = $('#charge-value');
  const portal = $('#portal-button');
  const status = $('#charge-status');
  const message = $('#charge-message');

  let energy = 0;
  let held = null;
  let lastFrame = 0;
  let burst = 0;
  let frame = 0;
  let displayed = -1;
  button.hidden = false;
  hint.hidden = false;
  portal.hidden = true;
  status.textContent = '';
  message.textContent = `${visitor.subject} ơi, giúp mình một tay với!`;

  function stopHold() {
    if (held !== null) {
      try {
        if (button.hasPointerCapture?.(held)) button.releasePointerCapture(held);
      } catch {}
    }
    held = null;
    cancelAnimationFrame(frame);
    lastFrame = 0;
  }

  function add(amount) {
    if (energy >= 100) return;
    energy = Math.min(100, energy + amount);
    update();
    tinyActor.setChargeProgress(energy, amount === 10);
    if (energy < 100) return;
    stopHold();
    stage.classList.add('charged');
    tinyActor.celebrateCharge();
    message.textContent = 'Đầy pin rồi! Cánh cổng ánh sáng đã mở.';
    status.textContent = 'Năng lượng của Tiny đã đạt 100%.';
    spark(23, 1.4);
    sound.cue('wish');
    local.after(duration(440), () => {
      const moveFocus = document.activeElement === button;
      button.hidden = true;
      hint.hidden = true;
      portal.hidden = false;
      if (moveFocus) portal.focus({ preventScroll: true });
    });
  }

  function update() {
    const percent = Math.floor(energy);
    if (percent === displayed) return;
    displayed = percent;
    meter.value = percent;
    readout.textContent = `${percent}%`;
  }

  function spark(amount = 10, power = 1) {
    const { x, y } = sky.pointFor(button);
    sky.sparks(x, y, amount, power);
  }

  function tick(now) {
    if (held === null || document.hidden || energy >= 100) return;
    if (lastFrame) {
      add(Math.min(45, now - lastFrame) * .049);
      if (now - burst > 155 && energy < 100) {
        spark(5);
        sound.cue('charge', energy / 100);
        burst = now;
      }
    }
    lastFrame = now;
    if (held !== null) frame = requestAnimationFrame(tick);
  }

  local.on(button, 'pointerdown', event => {
    if ((event.pointerType === 'mouse' && event.button !== 0) || held !== null || energy >= 100) return;
    held = event.pointerId;
    try { button.setPointerCapture?.(held); } catch {}
    add(10);
    spark();
    sound.cue('charge', energy / 100);
    if (held !== null) frame = requestAnimationFrame(tick);
  });
  local.on(button, 'click', event => {
    if (event.detail !== 0 && window.PointerEvent) return;
    add(10);
    spark();
    sound.cue('charge', energy / 100);
  });
  for (const action of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    local.on(button, action, event => {
      if (event.pointerId === held) stopHold();
    });
  }
  local.on(window, 'blur', stopHold);
  local.on(document, 'visibilitychange', () => { if (document.hidden) stopHold(); });
  local.signal.addEventListener('abort', stopHold, { once: true });
  update();
}

function memories(local) {
  const reflections = $('#reflections');
  reflections.replaceChildren();
  config.reflections(visitor.address).forEach((line, index) => {
    const p = document.createElement('p');
    p.textContent = line;
    if (!motion.matches) {
      p.classList.add('pending');
      local.after(290 + index * 680, () => p.classList.remove('pending'));
    }
    reflections.append(p);
  });

  const farewell = $('#farewell');
  farewell.disabled = false;
  local.on(farewell, 'click', () => {
    farewell.disabled = true;
    tinyActor.setMood('curious', { action: 'act-bounce', actionMs: 480 });
    sky.dissolve($('#memories-title'));
    stage.classList.add('dissolving');
    local.after(duration(980), () => go('countdown'));
  });
}

function countdown(local) {
  const scene = $('#countdown');
  const clockView = $('#clock-view');
  const liveClock = $('#new-year-clock');
  const units = liveClock.querySelectorAll('b');
  const experience = $('#experience-button');
  $('#countdown-invite').textContent = `${visitor.subject} sẵn sàng chưa nào?`;
  const clock = $('#countdown-clock');
  const number = clock.querySelector('b');
  const again = $('#celebration-experience');
  const celebration = $('#celebration');
  const act = $('#year-act');
  const yearCount = $('#new-year-count');
  const year = $('#new-year');
  const flight = $('#flight-next');
  const fireworkBtn = $('#firework-button');
  const fireworkHint = $('#firework-hint');
  const horse = act.querySelector('.year-horse');
  const goat = act.querySelector('.year-goat');
  const goatStage = act.querySelector('.goat-stage');
  const goatBubble = act.querySelector('.goat-bubble');
  const countdownSeconds = 10;
  const secondMs = 1_000;
  const goatTricks = ['jump', 'jig', 'buck'];
  const goatQuips = [
    'Bắn nữa đi, năm mới mà!',
    '2027 phải rực rỡ thế này chứ!',
    'Từ từ, hết ngân sách pháo hoa rồi!',
  ];
  let trickIndex = 0, goatQuipIndex = 0, goatTrickTimer = 0, goatQuipTimer = 0;
  let seconds, remaining, startedAt, timer;
  let midnightTimer;
  let cycle;

  function setState(state) {
    clearTimeout(midnightTimer);
    scene.dataset.countdownState = state;
    const waiting = state === 'WAITING';
    clockView.hidden = !waiting && state !== 'POST_MIDNIGHT';
    liveClock.hidden = $('#new-year-label').hidden = !waiting;
    $('#new-year-welcome').hidden = state !== 'POST_MIDNIGHT';
    experience.disabled = clockView.hidden;
    if (!clockView.hidden) {
      experience.textContent = waiting ? 'Trải nghiệm giao thừa ngay' : 'Trải nghiệm lại giao thừa';
    }
    clock.hidden = state !== 'MANUAL_COUNTDOWN';
    celebration.hidden = state !== 'YEAR_TRANSITION' && state !== 'CELEBRATION';
    tinyActor.onCountdownState(state);
  }

  // Only a visible visitor already waiting at the deadline gets the live transition.
  function updateWaitingClock(resuming = false) {
    if (local.signal.aborted || scene.dataset.countdownState !== 'WAITING') return;
    clearTimeout(midnightTimer);
    if (document.hidden) return;
    const ms = newYearAt - Date.now();
    if (ms <= 0) {
      if (resuming) setState('POST_MIDNIGHT');
      else beginYear();
      return;
    }
    const total = Math.ceil(ms / 1000);
    const values = [Math.floor(total / 86400), Math.floor(total / 3600) % 24, Math.floor(total / 60) % 60, total % 60];
    units.forEach((unit, i) => { unit.textContent = String(values[i]).padStart(2, '0'); });
    midnightTimer = setTimeout(updateWaitingClock, ms % 1000 || 1000);
  }

  async function mountSprite(actor, file) {
    if (actor.firstElementChild) return;
    try {
      const response = await fetch(file, { signal: local.signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const source = await response.text();
      if (local.signal.aborted) return;
      const sprite = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
      if (sprite.localName !== 'svg') throw new Error('SVG không hợp lệ');
      actor.replaceChildren(sprite);
    } catch (error) {
      if (!local.signal.aborted) console.warn('Không tải được nhân vật giao thừa.', error);
    }
  }

  mountSprite(horse, './assets/images/new-year-horse.svg');
  mountSprite(goat, './assets/images/new-year-goat.svg');

  function displaySecond() {
    number.textContent = String(seconds);
    if (document.hidden) return;
    const intensity = 1 - seconds / countdownSeconds;
    tryAudio(() => {
      sound.setLevel(.78 + intensity * .65);
      sound.cue('count', intensity);
    });
    tinyActor.onCountdownTick(seconds, clock);
    if (motion.matches) return;
    clock.classList.remove('pulse');
    void clock.offsetWidth;
    clock.classList.add('pulse');
    const point = sky.pointFor(clock);
    sky.sparks(point.x, point.y, 8 + (11 - seconds) * 2, 1.4);
  }

  function beginYear() {
    if (local.signal.aborted || !['WAITING', 'MANUAL_COUNTDOWN'].includes(scene.dataset.countdownState)) return;
    setState('YEAR_TRANSITION');
    number.textContent = '';
    clock.classList.remove('pulse');
    if (motion.matches) {
      finishYear();
      return;
    }
    act.dataset.phase = 'entrance';
    tinyActor.onYearApproach(act);
    const entrance = afterAnimation(horse, 'year-horse-entrance', cycle, impactYear);
    const runtime = entrance?.effect.getTiming().duration ?? 0;
    [0.18, 0.31, 0.44].forEach((step, index) => {
      yearCue('entrance', runtime * step, 'year-sneak', index);
    });
    yearCue('entrance', runtime * 0.73, 'year-gasp');
  }

  function yearCue(phase, delay, cue, amount) {
    cycle.after(delay, () => {
      if (act.dataset.phase === phase && !document.hidden) tryAudio(() => sound.cue(cue, amount));
    });
  }

  function finishYear() {
    if (scene.dataset.countdownState !== 'YEAR_TRANSITION') return;
    setState('CELEBRATION');
    stage.classList.add('celebrating', 'fireworks-playground');
    act.dataset.phase = 'complete';
    tinyActor.onFireworksCelebration();
    year.setAttribute('aria-label', '2027');
    yearCount.textContent = visitor.name ? `Chúc mừng năm mới, ${visitor.name}!` : 'Chúc bạn năm mới vui vẻ!';
    tryAudio(() => {
      sound.setLevel(1.12);
    });
    if (!document.hidden) {
      const showing = sky.midnightFireworks((event, pan, amount) => {
        tryAudio(() => sound.firework(event, pan, amount));
      });
      if (!showing) tryAudio(() => sound.cue('fireworks'));
      year.focus({ preventScroll: true });
    }
    fireworkHint.hidden = false;
    fireworkBtn.hidden = false;
    flight.hidden = flight.disabled = false;
    again.hidden = again.disabled = false;
  }

  function impactYear() {
    act.dataset.phase = 'impact';
    tinyActor.onYearImpact();
    if (!document.hidden) {
      const hit = sky.pointFor(act.querySelector('.year-impact'));
      tryAudio(() => sound.cue('year-kick'));
      sky.sparks(hit.x, hit.y, 18, 1.35);
      sky.confettiBurst?.(hit.x, hit.y, 30);
    }
    afterAnimation(act.querySelector('.year-exit'), 'year-eject-arc', cycle, dropYear);
  }

  function dropYear() {
    act.dataset.phase = 'drop';
    tinyActor.setMood('happy');
    year.setAttribute('aria-label', '2027');
    cycle.after(240, () => {
      if (act.dataset.phase === 'drop' && !document.hidden) {
        tryAudio(() => sound.cue('year-land'));
        const landed = sky.pointFor(act.querySelector('.year-slot'));
        sky.confettiBurst?.(landed.x, landed.y - 14, 52);
      }
    });
    yearCue('drop', 420, 'year-dance');
    afterAnimation(goat, 'year-goat-victory-dance', cycle, finishYear);
  }

  function pauseSecond(pausedAt = performance.now()) {
    if (startedAt === undefined) return;
    clearTimeout(timer);
    const elapsed = Math.max(0, pausedAt - startedAt);
    remaining = Math.max(0, remaining - elapsed);
    startedAt = undefined;
  }

  function resumeSecond() {
    if (scene.dataset.countdownState !== 'MANUAL_COUNTDOWN' || document.hidden || startedAt !== undefined) return;
    startedAt = performance.now();
    timer = setTimeout(advanceSecond, Math.ceil(remaining));
  }

  function advanceSecond() {
    if (scene.dataset.countdownState !== 'MANUAL_COUNTDOWN' || document.hidden || local.signal.aborted) return;
    pauseSecond();
    if (remaining > 0) {
      resumeSecond();
      return;
    }
    if (--seconds === 0) {
      beginYear();
      return;
    }
    // Give every digit its full second, even when the previous callback ran late.
    remaining = secondMs;
    displaySecond();
    resumeSecond();
  }

  function resetCycle() {
    pauseSecond();
    if (cycle) {
      cycle.stop();
      sound.stopFireworks();
      sky.clearScene();
      stage.classList.remove('celebrating', 'fireworks-playground');
    }
    cycle = new SceneScope();
    clearTimeout(goatTrickTimer);
    clearTimeout(goatQuipTimer);
    trickIndex = goatQuipIndex = 0;
    delete goatStage.dataset.trick;
    goatBubble.classList.remove('is-quip');
    goatBubble.textContent = '2027 tới rồi, né ra coi!';
    clock.classList.remove('pulse');
    number.textContent = '';
    act.dataset.phase = 'ready';
    tinyActor.setScene('countdown', 'curious');
    year.setAttribute('aria-label', '2026');
    yearCount.textContent = '';
    fireworkHint.hidden = true;
    fireworkBtn.hidden = true;
    flight.hidden = flight.disabled = true;
    again.hidden = again.disabled = true;
  }

  function startManual() {
    setState('MANUAL_COUNTDOWN');
    seconds = countdownSeconds;
    remaining = secondMs;
    displaySecond();
    resumeSecond();
    clock.focus({ preventScroll: true });
  }

  local.on(experience, 'click', () => {
    if (!['WAITING', 'POST_MIDNIGHT'].includes(scene.dataset.countdownState)) return;
    startManual();
  });
  local.on(again, 'click', () => {
    if (scene.dataset.countdownState !== 'CELEBRATION') return;
    resetCycle();
    startManual();
  });
  local.on(flight, 'click', () => {
    if (scene.dataset.countdownState !== 'CELEBRATION') return;
    tryAudio(() => sound.cue('tap'));
    go('flight');
  });
  local.on(fireworkBtn, 'click', () => {
    if (scene.dataset.countdownState !== 'CELEBRATION') return;
    if (!motion.matches) {
      sky.launchSalvo(interactiveFireworkCue);
      if (goatStage && !goatStage.dataset.trick) {
        goatStage.dataset.trick = 'cheer';
        clearTimeout(goatTrickTimer);
        goatTrickTimer = setTimeout(() => { delete goatStage.dataset.trick; }, 600);
      }
    } else {
      interactiveFireworkCue('boom', 0, 0.45);
    }
    tinyActor.onInteractiveFirework(innerWidth * 0.5, innerHeight * 0.24, true);
  });
  local.on(goatStage, 'click', event => {
    if (scene.dataset.countdownState !== 'CELEBRATION') return;
    event.stopPropagation();
    const trick = goatTricks[trickIndex % goatTricks.length];
    trickIndex++;
    clearTimeout(goatTrickTimer);
    delete goatStage.dataset.trick;
    if (!motion.matches) void goatStage.offsetWidth;
    goatStage.dataset.trick = trick;
    tryAudio(() => sound.cue('year-dance'));
    if (!motion.matches) {
      const pt = sky.pointFor(goatStage);
      sky.confettiBurst?.(pt.x, pt.y - 16, 22);
    }
    goatTrickTimer = setTimeout(() => {
      delete goatStage.dataset.trick;
    }, 980);

    // Show playful goat quip occasionally without colliding with Tiny's bubble
    if (goatBubble && !document.querySelector('.tiny-speech.is-visible') && trickIndex % 2 === 1) {
      clearTimeout(goatQuipTimer);
      goatBubble.textContent = goatQuips[goatQuipIndex % goatQuips.length];
      goatQuipIndex++;
      goatBubble.classList.remove('is-quip');
      if (!motion.matches) void goatBubble.offsetWidth;
      goatBubble.classList.add('is-quip');
      goatQuipTimer = setTimeout(() => {
        goatBubble.classList.remove('is-quip');
      }, 2150);
    }
  });
  local.on(stage, 'pointerdown', event => {
    if (scene.dataset.countdownState === 'CELEBRATION') launchSkyFirework(event);
  }, { passive: true });
  local.on(document, 'visibilitychange', event => {
    updateWaitingClock(true);
    if (document.hidden) {
      pauseSecond(event.timeStamp);
      sound.stopFireworks();
    } else {
      resumeSecond();
    }
  });
  local.on(motion, 'change', () => {
    if (!motion.matches) return;
    sound.stopFireworks();
    if (scene.dataset.countdownState === 'YEAR_TRANSITION') {
      cycle.stop();
      finishYear();
    }
  });
  local.signal.addEventListener('abort', () => {
    pauseSecond();
    clearTimeout(midnightTimer);
    clearTimeout(goatTrickTimer);
    clearTimeout(goatQuipTimer);
    stage.classList.remove('fireworks-playground');
    cycle.stop();
    sound.stopFireworks();
    sky.celebrationShow = null;
  }, { once: true });
  resetCycle();
  setState(Date.now() < newYearAt ? 'WAITING' : 'POST_MIDNIGHT');
  updateWaitingClock();
}

function flight(local) {
  const delivery = $('#delivery');
  const message = $('#flight-message');
  delivery.hidden = true;
  delivery.disabled = false;
  message.textContent = 'Lời chúc đang trên đường tới chỗ bạn…';
  stage.classList.add('flying');
  sky.planeTrail($('.plane'));

  let remaining = duration(2790);
  let startedAt = 0;
  let timer = 0;
  let arrived = false;

  function arrive() {
    if (arrived || local.signal.aborted) return;
    arrived = true;
    clearTimeout(timer);
    timer = 0;
    stage.classList.remove('flying');
    delivery.hidden = false;
    message.textContent = `Mình có một món quà nhỏ dành cho ${visitor.address} đây!`;
    tinyActor.setMood('excited', { action: 'act-bounce', particles: 'spark', particleCount: 3 });
    const point = sky.pointFor(delivery);
    sky.sparks(point.x, point.y, 19);
  }

  function pause() {
    if (!timer) return;
    clearTimeout(timer);
    timer = 0;
    remaining = Math.max(0, remaining - (performance.now() - startedAt));
  }

  function schedule() {
    if (arrived || local.signal.aborted || document.hidden || timer) return;
    if (remaining <= 0) {
      arrive();
      return;
    }
    startedAt = performance.now();
    timer = setTimeout(arrive, remaining);
  }

  local.on(document, 'visibilitychange', () => {
    if (document.hidden) pause();
    else schedule();
  });
  local.signal.addEventListener('abort', () => {
    clearTimeout(timer);
    timer = 0;
  }, { once: true });

  schedule();
}

function letter(local) {
  const stack = $('.letter-stack');
  const tray = $('.letter-envelope');
  const envelope = $('#opening-envelope');
  const flap = envelope.querySelector('.envelope-flap');
  const insert = envelope.querySelector('.envelope-insert');
  const paper = $('#letter-paper');
  const heading = $('#recipient');
  const next = $('#letter-next');
  stack.dataset.letterPhase = 'closed';
  tray.hidden = false;
  envelope.disabled = false;
  paper.hidden = true;
  next.hidden = true;
  paper.style.removeProperty('--letter-from');
  heading.textContent = `Gửi ${visitor.address},`;
  $('.letter .kicker').textContent = `✦  Từ ${config.sender}, gửi bạn  ✦`;
  $('#signature').textContent = `Thương mến, ${config.sender} ♡`;
  $('#letter-copy').replaceChildren(...config.letter.map(line => {
    const paragraph = document.createElement('p');
    paragraph.textContent = line;
    return paragraph;
  }));

  function finish() {
    stack.dataset.letterPhase = 'open';
    tray.hidden = true;
    paper.style.removeProperty('--letter-from');
    tinyActor.onLetterOpened();
    next.hidden = false;
    heading.focus({ preventScroll: true });
  }

  function expand() {
    const from = insert.getBoundingClientRect();
    stack.dataset.letterPhase = 'expanding';
    paper.hidden = false;
    const to = paper.getBoundingClientRect();
    paper.style.setProperty('--letter-from', `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`);
    afterAnimation(paper, 'letter-expand', local, finish);
  }

  local.on(envelope, 'click', () => {
    envelope.disabled = true;
    tryAudio(() => sound.cue('letter'));
    if (motion.matches) {
      paper.hidden = false;
      finish();
      return;
    }
    stack.dataset.letterPhase = 'flap';
    tinyActor.presentLetter();
    afterAnimation(flap, 'letter-flap-open', local, () => {
      stack.dataset.letterPhase = 'extracting';
      tinyActor.peekAtLetter(insert);
      afterAnimation(insert, 'letter-extract', local, expand);
    });
  }, { once: true });
}

function wishes(local) {
  $('#wish-form label').textContent = `Năm 2027, ${visitor.address} mong muốn điều gì nhỉ?`;
  const form = $('#wish-form');
  const input = $('#wish');
  const status = $('#wish-status');
  const next = $('#wish-next');
  const submit = form.querySelector('button');
  const orbit = $('.wish-orbit');
  const saved = storage.read(wishesKey, []);
  const previous = Array.isArray(saved) ? saved.filter(entry => entry && typeof entry.text === 'string') : [];
  form.hidden = false;
  submit.disabled = false;
  input.value = '';
  input.setCustomValidity('');
  status.textContent = '';
  next.textContent = 'Đi tiếp ⟶';
  sky.restoreLanterns(previous.length);

  local.on(input, 'input', () => input.setCustomValidity(''));
  local.on(form, 'submit', event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) {
      input.setCustomValidity('Bạn hãy viết một điều ước trước nhé.');
      input.reportValidity();
      return;
    }
    if (submit.disabled) return;
    submit.disabled = true;
    const stored = storage.write(wishesKey, [...previous, { text, at: new Date().toISOString() }].slice(-12));
    stage.classList.add('wish-launched');
    sky.lantern(orbit);
    tinyActor.watchLantern(orbit);
    sound.cue('wish');
    status.textContent = stored
      ? 'Điều ước của bạn đã bay lên và được lưu trên thiết bị này.'
      : 'Điều ước đã bay lên. Trình duyệt đang chặn lưu trên thiết bị.';
    form.hidden = true;
    next.textContent = 'Ngắm bầu trời năm mới ⟶';
    next.focus({ preventScroll: true });
  });
}

function final(local) {
  $('#final-greeting').textContent = `Chúc ${visitor.address} có một năm 2027 thật rực rỡ!`;
  const status = $('#share-status');
  const link = $('#share-link');
  const shareData = {
    title: 'Chúc mừng năm mới 2027!',
    text: 'Mình gửi bạn một món quà nhỏ đầu năm. Cùng đón năm 2027 nhé!',
    url: $('meta[property="og:url"]').content,
  };
  let sharing = false;
  link.hidden = true;
  status.textContent = '';
  stage.classList.add('fireworks-playground');
  sky.fireworks();
  local.after(duration(3500, 0), () => {
    if (!document.hidden && !motion.matches) sky.fireworks();
  });
  local.on($('#replay'), 'click', () => {
    go('intro');
  });
  local.on(stage, 'pointerdown', event => launchSkyFirework(event, true), { passive: true });
  local.on($('#final-firework-button'), 'click', () => {
    if (!motion.matches) sky.launchSalvo(interactiveFireworkCue);
    else interactiveFireworkCue('boom', 0, 0.45);
    tinyActor.onInteractiveFirework(innerWidth * 0.5, innerHeight * 0.24, true);
  });
  local.on(document, 'visibilitychange', () => { if (document.hidden) sound.stopFireworks(); });
  local.on(motion, 'change', () => { if (motion.matches) sound.stopFireworks(); });
  local.signal.addEventListener('abort', () => sound.stopFireworks(), { once: true });
  local.on($('#share'), 'click', async () => {
    if (sharing) return;
    sharing = true;
    link.hidden = true;
    status.textContent = '';
    try {
      if (typeof navigator.share === 'function') {
        try {
          await navigator.share(shareData);
          return;
        } catch (error) {
          if (error.name === 'AbortError' || local.signal.aborted) return;
        }
      }
      try {
        await navigator.clipboard.writeText(shareData.url);
        if (!local.signal.aborted) status.textContent = 'Đã sao chép link! Gửi cho bạn bè cùng đón năm mới nhé!';
      } catch {
        if (local.signal.aborted) return;
        link.value = shareData.url;
        link.hidden = false;
        link.focus();
        link.select();
        status.textContent = 'Sao chép liên kết bên dưới để chia sẻ.';
      }
    } finally {
      sharing = false;
    }
  });
}

const starters = { intro, charge, memories, countdown, flight, letter, wishes, final };

function firstGesture(event) {
  if (!event.isTrusted || sound.muted || event.target.closest?.('.sound')) return;
  if (film.dataset.opening === 'sleep') return;
  if ((!sound.context || sound.context.state === 'running') && (!sound.music || !sound.music.paused)) {
    return;
  }
  tryAudio(() => sound.unlock());
}

for (const action of ['pointerup', 'click', 'keydown']) {
  document.addEventListener(action, firstGesture, { capture: true, signal: transitions.signal });
}
soundButton.addEventListener('click', () => {
  sound.setMuted(!sound.muted);
  syncAudioButton();
  storage.write(soundKey, sound.muted);
});
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('tab-hidden', document.hidden);
  sound.syncVisibility();
});
stage.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button || button.id === 'wake-tiny' || button.disabled || transitioning) return;
  if (button.id !== 'charge-button' && !button.classList.contains('firework-button')) sound.cue('tap');
  if (button.dataset.go) go(button.dataset.go);
});
for (const id of ['#opening-envelope', '#delivery']) {
  $(id).append($('#envelope-template').content.cloneNode(true));
}
syncAudioButton();
go('intro', true);
