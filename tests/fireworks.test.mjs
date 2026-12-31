import test from 'node:test';
import assert from 'node:assert/strict';
import { CelebrationShow, digitMask } from '../celebration.js';
import { Soundtrack } from '../audio.js';

// A deterministic Canvas fixture lets CI test the timeline and all draw coordinates
// even on hosts that cannot install Chromium. Browser integration is covered separately.
const createContext = () => {
  const finite = (...args) => assert.ok(args.every(Number.isFinite), 'non-finite drawing coordinate');
  return {
    save() {}, restore() {}, beginPath() {}, stroke() {},
    moveTo: finite, lineTo: finite, quadraticCurveTo: finite, fillRect: finite,
    createLinearGradient(...args) { finite(...args); return { addColorStop() {} }; },
    createRadialGradient(...args) { finite(...args); return { addColorStop() {} }; },
  };
};
globalThis.document = { hidden: false, createElement() {
  return { getContext() {
    return { fillText() {}, getImageData() {
      const data = new Uint8ClampedArray(88 * 112 * 4);
      for (let y = 18; y < 94; y++) for (let x = 18; x < 70; x++) {
        if (y < 29 || y > 82 || x < 29 || x > 58) data[(y * 88 + x) * 4 + 3] = 255;
      }
      return { data };
    } };
  } };
} };

test('golden glyph points fit their normalized digit bounds', () => {
  const points = digitMask('0', 215);
  assert.equal(points.length, 215);
  assert.ok(points.every(([x, y]) => Math.abs(x) < .5 && Math.abs(y) < .54));
});

for (const [name, lite, width, height] of [
  ['desktop', false, 1280, 800], ['small phone', true, 320, 610], ['landscape phone', true, 640, 320],
]) {
  test(name + ': all cues occur once, 2027 remains within stage, resize and replay cleanly', () => {
    const ctx = createContext(), cues = [];
    const show = new CelebrationShow({ lite, cue: (kind, pan, amount) => {
      assert.ok(pan >= -1 && pan <= 1 && amount > 0 && amount <= 1);
      cues.push([kind, show.age]);
    }});
    const layout = show.layout(width, height);
    assert.ok(layout.y - .5 * layout.size >= 0);
    assert.ok(layout.y + .5 * layout.size < height * .35);
    let sawFour = false, ended = false;
    for (let i = 0; i < 530; i++) {
      // Rotate/resize while the show is in progress.
      const w = i > 200 ? height : width, h = i > 200 ? width : height;
      const active = show.draw(ctx, 1 / 50, w, h);
      if (show.digits.length === 4) sawFour = true;
      assert.ok(show.sparks.length <= (lite ? 450 : 1000));
      if (!active) { ended = true; break; }
    }
    assert.ok(sawFour, 'all four digits visible together');
    assert.ok(ended, 'show finishes and frees particles');
    assert.equal(cues.filter(c => c[0] === 'launch').length, show.schedule.length);
    assert.equal(cues.filter(c => c[0] === 'boom').length, show.schedule.length);
    assert.ok(cues.some(c => c[0] === 'crackle'));
    assert.ok(cues.find(c => c[0] === 'boom')[1] > cues[0][1] + .6);
    assert.equal(show.sparks.length + show.digits.length + show.rockets.length, 0);
    assert.equal(new CelebrationShow({ lite }).age, 0);
  });
}

test('sound cues pan, duck and respect mute; pending voices stop immediately', () => {
  const s = new Soundtrack({}, false), starts = [];
  const node = () => ({
    connect(next) { return next; }, disconnect() {},
    gain: { value: 0 }, pan: { value: 0 }, playbackRate: { value: 1 },
  });
  s.context = { currentTime: 10, state: 'running', createGain: node, createStereoPanner: node,
    createBufferSource() { return { ...node(), start(t) { starts.push(t); }, stop() { this.stopped = true; this.onended(); } }; }
  };
  s.effectsGain = node(); s.fireworkBus = node();
  s.fireworkBuffers.set('boom', {}); s.fireworkBuffers.set('launch', {});
  s.firework('launch', -.7, .7);
  s.firework('boom', .7, .9);
  assert.deepEqual(starts, [10, 10.045]);
  assert.equal(s.duck, .30);
  assert.equal(s.fireworkVoices.size, 2);
  s.stopFireworks();
  assert.equal(s.fireworkVoices.size, 0);
  assert.equal(s.duck, 1);
  s.muted = true; s.firework('boom', 0, 1);
  assert.equal(starts.length, 2);
  s.muted = false; document.hidden = true;
  s.firework('boom', 0, 1);
  assert.equal(starts.length, 2);
  document.hidden = false;
});
