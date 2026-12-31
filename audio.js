export class Soundtrack {
  constructor(config, muted, music = null) {
    this.config = config;
    this.muted = muted;
    this.level = .74;
    this.music = music;
    this.context = null;
    this.effectsGain = null;
    this.volumeFrame = 0;
    this.initialized = false;
    this.started = false;
    this.playAttempt = null;
    this.fireworkBuffers = new Map();
    this.fireworkVoices = new Set();
    this.fireworkBus = null;
    this.duck = 1;
    this.duckTimer = 0;
    if (music) {
      music.muted = muted;
      music.volume = this.musicVolume();
    }
  }

  unlock() {
    this.started = true;
    if (this.muted || document.hidden) return;
    this.startMusic();
    if (!this.initialized) this.setupEffects();
    if (this.context) {
      try {
        if (this.effectsGain) this.effectsGain.gain.value = .35;
        if (this.context.state !== 'running') this.context.resume()?.catch(() => {});
      } catch {}
    }
  }

  startMusic() {
    const music = this.music;
    if (!music) return;
    music.muted = false;
    if (!music.paused || this.playAttempt) return;
    try {
      const attempt = music.play();
      if (!attempt) {
        this.fade();
        return;
      }
      this.playAttempt = attempt;
      attempt.then(() => {
        if (this.playAttempt !== attempt) return;
        this.playAttempt = null;
        if (this.muted || document.hidden) this.pauseMusic();
        else this.fade();
      }, () => {
        // Let the next real interaction retry a blocked or interrupted request.
        if (this.playAttempt === attempt) this.playAttempt = null;
      });
    } catch {}
  }

  pauseMusic() {
    this.playAttempt = null;
    cancelAnimationFrame(this.volumeFrame);
    this.music?.pause();
  }

  setupEffects() {
    this.initialized = true;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      this.context = new AudioContext();
      this.effectsGain = this.context.createGain();
      this.effectsGain.gain.value = .35;
      this.effectsGain.connect(this.context.destination);
      // Keep overlapping reports from clipping while leaving existing UI cues untouched.
      this.fireworkBus = this.context.createDynamicsCompressor();
      this.fireworkBus.threshold.value = -15;
      this.fireworkBus.knee.value = 13;
      this.fireworkBus.ratio.value = 5;
      this.fireworkBus.attack.value = .003;
      this.fireworkBus.release.value = .23;
      this.fireworkBus.connect(this.effectsGain);
      this.loadFireworks();
    } catch {
      this.effectsGain = null;
    }
  }

  setMuted(value) {
    this.muted = Boolean(value);
    if (!this.muted) {
      this.unlock();
      return;
    }
    this.stopFireworks();
    if (this.music) this.music.muted = true;
    this.pauseMusic();
    if (this.effectsGain) this.effectsGain.gain.value = 0;
  }

  setLevel(level) {
    this.level = level;
    this.fade();
  }

  musicVolume() {
    return Math.min(1, (this.config.volume ?? .46) * this.level * this.duck);
  }

  fade(ms = 700) {
    if (!this.music || this.muted) return;
    const target = this.musicVolume();
    cancelAnimationFrame(this.volumeFrame);
    const initial = this.music.volume;
    const start = performance.now();
    const step = now => {
      const phase = Math.min(1, (now - start) / ms);
      this.music.volume = initial + (target - initial) * phase;
      if (phase < 1) this.volumeFrame = requestAnimationFrame(step);
    };
    this.volumeFrame = requestAnimationFrame(step);
  }

  syncVisibility() {
    if (document.hidden) {
      this.stopFireworks();
      this.pauseMusic();
      try {
        this.context?.suspend()?.catch(() => {});
      } catch {}
    } else if (this.started && !this.muted) {
      this.unlock();
    }
  }

  loadFireworks() {
    // Load on first user gesture alongside the original music; play() is not required
    // on these files. Decoding can complete while the visitor goes through Tiny's story.
    for (const name of ['launch', 'boom', 'crackle']) {
      fetch(new URL(`./assets/audio/fireworks-${name}.mp3`, import.meta.url))
        .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error('Firework sample unavailable')))
        .then(bytes => this.context.decodeAudioData(bytes))
        .then(buffer => this.fireworkBuffers.set(name, buffer))
        .catch(() => {}); // Existing Web Audio cue is available if an asset fails.
    }
  }

  duckMusic() {
    if (this.muted || document.hidden) return;
    this.duck = .30;
    this.fade(90);
    clearTimeout(this.duckTimer);
    this.duckTimer = setTimeout(() => {
      this.duck = 1;
      this.duckTimer = 0;
      this.fade(680);
    }, 950);
  }

  firework(name, pan = 0, amount = 1, subtle = false) {
    if (this.muted || document.hidden || this.context?.state !== 'running' || !this.effectsGain) return;
    const buffer = this.fireworkBuffers.get(name);
    if (!buffer || !this.fireworkBus) {
      // Nonblocking fallback for delayed decoding or browsers without audio assets.
      if (name === 'boom') this.cue(subtle ? 'firework-pop' : 'fireworks', amount);
      else if (subtle && name === 'launch') this.cue('firework-launch', amount);
      return;
    }
    if (this.fireworkVoices.size >= 10) return;
    if (name === 'boom' && !subtle) this.duckMusic();
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = name === 'launch' ? .94 + Math.random() * .15 : .92 + Math.random() * .16;
    const volume = this.context.createGain();
    volume.gain.value = Math.max(0, Math.min(1, amount)) * ({ launch: .58, boom: 1.6, crackle: .85 }[name] || .7);
    source.connect(volume);
    let panner;
    if (typeof this.context.createStereoPanner === 'function') {
      panner = this.context.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, pan));
      volume.connect(panner).connect(this.fireworkBus);
    } else volume.connect(this.fireworkBus);
    this.fireworkVoices.add(source);
    source.onended = () => {
      this.fireworkVoices.delete(source);
      source.disconnect(); volume.disconnect(); panner?.disconnect();
    };
    // Light arrives just before the distant air-pressure report.
    source.start(this.context.currentTime + (name === 'boom' ? .045 : 0));
  }

  stopFireworks() {
    for (const source of this.fireworkVoices) {
      try { source.stop(); } catch {}
    }
    this.fireworkVoices.clear();
    clearTimeout(this.duckTimer);
    this.duckTimer = 0;
    if (this.duck !== 1) {
      this.duck = 1;
      this.fade(400);
    }
  }

  cue(name, intensity = 0) {
    if (this.muted || !this.effectsGain || this.context.state !== 'running') return;
    const { currentTime: now } = this.context;
    if (name === 'fireworks') {
      this.noise(now, .48, 115, .58);
      this.noise(now + .095, .58, 1700, .28);
      this.noise(now + .39, .39, 210, .37);
    } else if (name === 'firework-launch') {
      this.tone(now, 310, 740, .14, .06);
      this.noise(now, .12, 1800, .05);
    } else if (name === 'firework-pop') {
      this.noise(now, .22, 165, .26);
      this.noise(now + .04, .28, 1950, .14);
    } else if (name === 'year-sneak') {
      const pitch = 310 + (intensity % 3) * 65;
      this.tone(now, pitch, pitch * 1.28, .055, .075);
    } else if (name === 'year-gasp') {
      this.tone(now, 330, 820, .14, .13);
      this.tone(now + .09, 760, 940, .08, .09);
    } else if (name === 'year-kick') {
      this.noise(now, .085, 210, .36);
      this.tone(now + .01, 155, 680, .15, .22);
      this.tone(now + .11, 660, 290, .14, .14);
      this.tone(now + .17, 740, 260, .42, .11);
    } else if (name === 'year-land') {
      this.noise(now, .06, 260, .18);
      this.tone(now, 520, 175, .13, .18);
      this.tone(now + .12, 260, 440, .11, .11);
    } else if (name === 'year-dance') {
      this.tone(now, 523, 587, .08, .09);
      this.tone(now + .11, 659, 784, .11, .1);
    } else if (name === 'letter') {
      this.noise(now, .31, 1600, .25);
      this.noise(now + .17, .25, 2300, .18);
      this.tone(now, 185, 100, .11, .12);
    } else if (name === 'wish') {
      this.tone(now, 410, 890, .58, .11);
      this.noise(now, .34, 2100, .1);
    } else if (name === 'count') {
      this.tone(now, 104 + intensity * 75, 74 + intensity * 45, .14, .32);
      this.noise(now + .01, .13, 1000 + intensity * 1500, .08);
    } else if (name === 'tiny-boop') {
      this.tone(now, 510, 790, .075, .095);
    } else if (name === 'tiny-love') {
      this.tone(now, 587, 659, .08, .085);
      this.tone(now + .085, 784, 988, .13, .095);
    } else if (name === 'tiny-grump') {
      this.tone(now, 255, 175, .095, .105);
      this.tone(now + .09, 210, 148, .085, .085);
    } else if (name === 'tiny-shake') {
      this.tone(now, 480, 660, .065, .08);
      this.tone(now + .07, 650, 470, .065, .08);
      this.tone(now + .14, 520, 740, .08, .085);
    } else if (name === 'charge') {
      this.tone(now, 265 + intensity * 390, 370 + intensity * 390, .12, .11);
    } else {
      this.tone(now, 455, 284, .085, .12);
    }
  }

  tone(when, frequency, end, duration, strength) {
    const osc = this.context.createOscillator();
    const envelope = this.context.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(frequency, when);
    osc.frequency.exponentialRampToValueAtTime(end, when + duration);
    envelope.gain.setValueAtTime(.001, when);
    envelope.gain.linearRampToValueAtTime(strength, when + .014);
    envelope.gain.exponentialRampToValueAtTime(.001, when + duration);
    osc.connect(envelope).connect(this.effectsGain);
    osc.start(when);
    osc.stop(when + duration + .01);
  }

  noise(when, duration, cutoff, strength) {
    const { sampleRate } = this.context;
    const buffer = this.context.createBuffer(1, Math.ceil(sampleRate * duration), sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const envelope = this.context.createGain();
    filter.type = cutoff < 300 ? 'lowpass' : 'bandpass';
    filter.frequency.value = cutoff;
    envelope.gain.setValueAtTime(.001, when);
    envelope.gain.linearRampToValueAtTime(strength, when + .016);
    envelope.gain.exponentialRampToValueAtTime(.001, when + duration);
    source.buffer = buffer;
    source.connect(filter).connect(envelope).connect(this.effectsGain);
    source.start(when);
  }
}
