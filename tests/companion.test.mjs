import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.TINY_PLAYWRIGHT_MODULE;
const { chromium, devices } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const url = process.env.TINY_TEST_URL || 'http://127.0.0.1:4174/';
const evidence = process.env.TINY_FRAMES;

for (const touch of [false, true]) {
  const label = touch ? 'touch' : 'desktop';
  test('Tiny companion with normal animation timing on ' + label, { timeout: 125000 }, async t => {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
    t.after(() => browser.close());
    const page = await browser.newPage(touch ? { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } }
      : { viewport: { width: 1280, height: 800 } });
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    const tiny = page.locator('.tiny-set');
    const wait = ms => page.waitForTimeout(ms);
    const press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
    const state = name => page.locator('.tiny-set[data-tiny-state="' + name + '"]').waitFor();
    const body = page.locator('.tiny');
    const center = async () => {
      const box = await body.boundingBox();
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const tap = async () => {
      const { x, y } = await center();
      if (touch) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
    };
    async function frame(name) {
      if (evidence) {
        await mkdir(evidence, { recursive: true });
        await page.screenshot({ path: join(evidence, label + '-' + name + '.jpg'), quality: 85, scale: 'css' });
      }
      const collisions = await body.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const problems = [];
        if (getComputedStyle(el).visibility !== 'visible') problems.push('hidden');
        if (rect.left < 0 || rect.top < 0 || rect.bottom > innerHeight || rect.right > innerWidth) problems.push(rect.toJSON());
        for (const node of document.querySelectorAll('.sound, .current :is(h2, button, p, input, textarea, label, .letter-paper, .goat-stage, #countdown-clock)')) {
          const b = node.getBoundingClientRect();
          if (b.width && b.height && rect.left < b.right && rect.right > b.left && rect.top < b.bottom && rect.bottom > b.top)
            problems.push(node.id || node.className);
        }
        return problems;
      });
      assert.deepEqual(collisions, [], label + ' ' + name);
    }
    const cdp = await page.context().newCDPSession(page);
    async function drag() {
      const start = await center();
      const { width, height } = page.viewportSize();
      const x = start.x < width / 2 ? width - 1 : 1;
      if (touch) {
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: height - 1 }] });
      } else {
        await page.mouse.move(start.x, start.y);
        await page.mouse.down();
        await page.mouse.move(x, height - 1, { steps: 6 });
      }
      await page.locator('[data-travel="dragging"]').waitFor({ timeout: 2500 });
      const scene = await page.locator('#stage').getAttribute('data-scene');
      await frame(scene + '-drag-' + width);
      assert.ok(Math.abs((await center()).x - start.x) > 20);
      if (touch) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      else await page.mouse.up();
      await page.locator('.act-land').waitFor({ timeout: 1200 });
      await state('happy');
      await wait(400);
      await frame(scene + '-land-' + width);
    }
    await page.clock.setFixedTime(new Date(touch ? '2027-01-02T20:00:00+07:00' : '2026-12-31T19:30:00+07:00'));
    await page.goto(url);
    await press('#wake-tiny');
    await page.locator('#visitor-name').fill('Mây');
    await press('#name-submit');
    await page.locator('#charge-button').waitFor();
    await press('#charge-button');
    await frame('charge');
    for (let i = 0; i < 9; i++) await page.locator('#charge-button').press('Enter');
    await page.locator('.act-jump').waitFor();
    await press('#portal-button');
    await page.locator('#memories.current').waitFor();
    await wait(500);
    await frame('memories');
    await press('#farewell');
    await page.locator('#experience-button').waitFor();
    await frame('waiting');
    await press('#experience-button');
    await page.locator('#countdown-clock b').waitFor();
    await frame('countdown');
    await page.locator('#year-act[data-phase="impact"]').waitFor();
    await state('surprised');
    await frame('kick');
    await page.locator('#year-act[data-phase="drop"]').waitFor();
    await state('happy');
    await press('#firework-button');
    await frame('salvo');
    await drag();
    await wait(800);
    await tap();
    await state('surprised');
    await state('happy');
    await wait(1450);
    for (let i = 0; i < 3; i++) await tap();
    await page.locator('[data-travel="running"]').waitFor({ timeout: 1500 });
    await wait(210);
    await frame('run');
    await page.locator('[data-travel]').waitFor({ state: 'detached' });
    await frame('caught');
    assert.match(await page.locator('.tiny-speech').textContent(), /Ê ê|Đừng chọt|Bạn nghịch|Bắt được/);
    assert.ok(await page.locator('.tiny-speech').isVisible());
    await press('#flight-next');
    await page.locator('#delivery').waitFor();
    await frame('flight');
    await press('#delivery');
    await page.locator('#opening-envelope').waitFor();
    await wait(550);
    await frame('approach');
    await press('#opening-envelope');
    await page.locator('.act-present').waitFor();
    await wait(230);
    await frame('present');
    await page.locator('.act-peek').waitFor();
    await frame('peek');
    await page.locator('#letter-next').waitFor();
    await wait(600);
    await frame('read');
    await press('#letter-next');
    await page.fill('#wish', 'Mong cả nhà bình an');
    await press('#wish-form button');
    await wait(750);
    await frame('wish');
    await state('happy');
    await press('#wish-next');
    await page.locator('.act-wave').waitFor();
    await wait(300);
    await frame('wave');
    await press('#final-firework-button');
    await state('dancing');
    if (touch) {
      await page.setViewportSize({ width: 320, height: 568 });
      await wait(500);
    }
    await drag();
    await page.locator('.tiny-particle.is-zzz').first().waitFor({ timeout: 22000 });
    await state('sleepy');
    await wait(820);
    await frame('sleep');
    await tap();
    await state('surprised');
    await frame('wake');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await tap();
    assert.equal(await page.locator('.tiny-set [class*="act-"], .tiny-particle').count(), 0);
    if (!touch) await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.evaluate(() => {
      const film = document.querySelector('.film');
      const observer = new MutationObserver(() => {
        if (film.dataset.opening !== 'sleep') return;
        const style = getComputedStyle(document.querySelector('.tiny-set'));
        window.firstReplayFrame = [style.opacity, style.visibility];
        observer.disconnect();
      });
      observer.observe(film, { attributes: true, attributeFilter: ['data-opening'] });
    });
    await press('#replay');
    await page.locator('#wake-tiny').waitFor();
    assert.deepEqual(await page.evaluate(() => window.firstReplayFrame), ['0', 'hidden']);
    assert.equal(await tiny.getAttribute('data-travel'), null);
    assert.equal(await tiny.getAttribute('data-play'), null);
    assert.equal(await tiny.evaluate(el => getComputedStyle(el).opacity), '0');
    assert.deepEqual(errors, []);
  });
}
