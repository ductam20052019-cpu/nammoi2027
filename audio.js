export class Soundtrack {
  constructor(config, muted) {
    this.config = config;
    this.muted = muted;
    this.level = .74;
    this.music = null;
    this.context = null;
    this.musicGain = null;
    this.effectsGain = null;
    this.volumeFrame = 0;
  }

  unlock() {
    if (this.muted || document.hidden) return;
    if (!this.music) this.setup();
    if (this.context?.state !== 'running') this.context?.resume().catch(() => {});
    if (this.music?.paused) {
      this.music.play().then(() => this.fade()).catch(() => {});
    }
  }

  setup() {
    if (this.config.src) {
      this.music = new Audio();
      this.music.preload = 'none';
      this.music.loop = true;
      this.music.setAttribute('playsinline', '');
      this.music.src = this.config.src;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    try {
      this.context = new AudioContext();
      this.effectsGain = this.context.createGain();
      this.effectsGain.gain.value = .35;
      this.effectsGain.connect(this.context.destination);
      if (this.music) {
        this.musicGain = this.context.createGain();
        this.musicGain.gain.value = 0;
        this.context.createMediaElementSource(this.music).connect(this.musicGain);
        this.musicGain.connect(this.context.destination);
      }
    } catch {
      this.musicGain = null;
    }
  }

  setMuted(value) {
    this.muted = value;
    if (!value) {
      this.unlock();
      this.fade();
      return;
    }
    cancelAnimationFrame(this.volumeFrame);
    if (this.effectsGain) this.effectsGain.gain.setValueAtTime(0, this.context.currentTime);
    if (this.music) this.music.muted = true;
    this.music?.pause();
  }

  setLevel(level) {
    this.level = level;
    this.fade();
  }

  fade() {
    if (!this.music || this.muted) return;
    this.music.muted = false;
    const target = Math.min(1, (this.config.volume ?? .46) * this.level);
    if (this.effectsGain) this.effectsGain.gain.setValueAtTime(.35, this.context.currentTime);
    if (this.musicGain) {
      const { currentTime } = this.context;
      const param = this.musicGain.gain;
      param.cancelScheduledValues(currentTime);
      param.setTargetAtTime(target, currentTime, .24);
      return;
    }
    cancelAnimationFrame(this.volumeFrame);
    const initial = this.music.volume;
    const start = performance.now();
    const step = now => {
      const phase = Math.min(1, (now - start) / 700);
      this.music.volume = initial + (target - initial) * phase;
      if (phase < 1) this.volumeFrame = requestAnimationFrame(step);
    };
    this.volumeFrame = requestAnimationFrame(step);
  }

  syncVisibility() {
    if (document.hidden) {
      cancelAnimationFrame(this.volumeFrame);
      this.music?.pause();
      this.context?.suspend().catch(() => {});
    } else if (this.music || this.context) {
      this.unlock();
    }
  }

  cue(name, intensity = 0) {
    if (this.muted || !this.effectsGain || this.context.state !== 'running') return;
    const { currentTime: now } = this.context;
    if (name === 'fireworks') {
      this.noise(now, .48, 115, .58);
      this.noise(now + .095, .58, 1700, .28);
      this.noise(now + .39, .39, 210, .37);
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
