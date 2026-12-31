import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pathToFileURL } from 'node:url';

const modulePath = process.env.TINY_PLAYWRIGHT_MODULE;
const { chromium, devices } = await import(modulePath ? pathToFileURL(modulePath).href : 'playwright');
const url = process.env.TINY_TEST_URL || 'http://127.0.0.1:4174/';
const key = 'tiny-2027:visitor';
let browser;
before(async () => {
  browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
});
after(async () => { await browser?.close(); });

async function visit(t, options = {}) {
  const page = await browser.newPage(options);
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  return page;
}

async function checkVisible(page, selector) {
  const el = page.locator(selector);
  await el.waitFor();
  const fits = await el.evaluate(node => {
    const box = node.getBoundingClientRect();
    return box.x >= -1 && box.right <= innerWidth + 1 && box.y >= -1 && box.bottom <= innerHeight + 1
      && node.scrollWidth <= node.clientWidth + 1;
  });
  assert.ok(fits, selector + ' should fit the viewport');
}

test('Vietnamese name, Enter, reload, change to nickname, explicit skip and remembered skip', async t => {
  const p = await visit(t, { reducedMotion: 'reduce' });
  await p.goto(url);
  const wake = p.locator('#wake-tiny');
  const input = p.locator('#visitor-name');
  const change = p.locator('#change-name');
  const greeting = p.locator('#greeting > div');
  await wake.dblclick();
  assert.deepEqual(await greeting.allTextContents(), ['Ơ, bạn đến rồi à? 👀', 'Khoan đã... Mình còn chưa biết tên bạn mà!']);
  await input.fill('   ');
  await input.press('Enter');
  assert.ok(await p.locator('#name-error').isVisible());
  await input.fill('  Nguyễn   Thùy Linh  '.normalize('NFD'));
  await input.press('Enter');
  assert.deepEqual(await greeting.allTextContents(), ['À há, Nguyễn Thùy Linh hả!', 'Mình nhớ rồi nha! 😆', 'Giờ thì cùng mình đón năm mới thôi nào!']);
  assert.equal(await p.evaluate(k => sessionStorage.getItem(k), key), 'Nguyễn Thùy Linh');
  assert.equal(await p.evaluate(k => localStorage.getItem(k), key), null);
  assert.equal(p.url(), url);
  await p.reload();
  assert.equal(await change.isVisible(), false);
  await wake.click();
  assert.match(await greeting.first().innerText(), /Nguyễn Thùy Linh/);
  assert.equal(await input.isVisible(), false);
  await change.click();
  assert.equal(await input.inputValue(), 'Nguyễn Thùy Linh');
  await input.fill('Mèo 🐾');
  await p.locator('#name-submit').dblclick();
  assert.equal(await greeting.first().innerText(), 'À há, Mèo 🐾 hả!');
  await p.reload();
  await wake.click();
  await change.click();
  await p.locator('#name-skip').click();
  assert.deepEqual(await greeting.allTextContents(), ['Bí ẩn thế nhỉ? 👀', 'Không sao, cùng mình đón năm mới thôi nào!']);
  await p.reload();
  await wake.click();
  assert.ok(await change.isVisible());
  assert.equal(await p.evaluate(k => sessionStorage.getItem(k), key), '');
  await p.locator('#charge-button').waitFor();
  assert.equal(await p.locator('#charge-message').innerText(), 'Bạn ơi, giúp mình một tay với!');
});

for (const mobile of [false, true]) {
  test(`personalized full story with music and replay on ${mobile ? 'mobile' : 'desktop'}`, { timeout: 100_000 }, async t => {
    const viewport = mobile ? { width: 320, height: 568 } : { width: 1280, height: 800 };
    const p = await visit(t, { ...(mobile ? devices['Pixel 7'] : {}), viewport });
    const name = mobile ? 'W'.repeat(24) : 'Ngọc Hân';
    const requests = [];
    p.on('request', request => requests.push(decodeURI(request.url()) + (request.postData() || '')));
    await p.clock.setFixedTime(new Date(mobile ? '2027-01-05T10:00:00+07:00' : '2026-12-31T18:00:00+07:00'));
    await p.goto(url);
    const press = selector => mobile ? p.locator(selector).tap() : p.locator(selector).click();
    const music = p.locator('#background-music');
    await press('#wake-tiny');
    await p.locator('#name-form').waitFor();
    const initialTime = await music.evaluate(a => a.currentTime);
    assert.ok(initialTime > 0);
    const input = p.locator('#visitor-name');
    await press('#visitor-name');
    if (mobile) await p.setViewportSize({ width: 320, height: 284 });
    await input.fill(mobile ? name + 'extra' : name);
    assert.equal(await input.inputValue(), name);
    await input.selectText();
    assert.equal(await input.evaluate(el => el.selectionEnd - el.selectionStart), name.length);
    assert.equal(await input.evaluate(el => getComputedStyle(el).userSelect), 'text');
    for (const selector of ['#name-submit', '#name-skip']) await checkVisible(p, selector);
    await press('#name-submit');
    if (mobile) await p.setViewportSize(viewport);
    await p.getByText(`À há, ${name} hả!`, { exact: true }).waitFor();
    await p.getByText('Giờ thì cùng mình đón năm mới thôi nào!', { exact: true }).waitFor();
    await checkVisible(p, '#greeting');
    assert.ok(await music.evaluate(a => !a.paused && !a.muted && a.currentTime > 0));
    async function personalized(selector) {
      await checkVisible(p, selector);
      assert.ok((await p.locator(selector).textContent()).includes(name), selector);
    }
    await personalized('#charge-message');
    for (let i = 0; i < 10; i++) await p.locator('#charge-button').press('Enter');
    await press('#portal-button');
    await personalized('#reflections p:first-child');
    await press('#farewell');
    await personalized('#countdown-invite');
    assert.equal(await p.locator('#new-year-clock').isVisible(), !mobile);
    await press('#experience-button');
    assert.equal(await p.locator('#countdown-invite').isVisible(), false);
    assert.equal(await p.locator('#countdown-clock b').innerText(), '10');
    await p.locator('#firework-button').waitFor();
    await personalized('#new-year-count');
    await press('#flight-next');
    await p.locator('#delivery').waitFor();
    await personalized('#flight-message');
    await press('#delivery');
    await press('#opening-envelope');
    await p.locator('#letter-next').waitFor();
    assert.equal(await p.locator('#recipient').textContent(), `Gửi ${name},`);
    await press('#letter-next');
    await personalized('#wish-form label');
    await press('#wish-next');
    await personalized('#final-title + p');
    assert.equal(p.url(), url);
    assert.ok(requests.every(request => !request.includes(name)));
    await press('#replay');
    await press('#wake-tiny');
    await press('#change-name');
    assert.equal(await input.inputValue(), name);
    await input.fill('Bắp');
    await press('#name-submit');
    await p.getByText('À há, Bắp hả!', { exact: true }).waitFor();
    await p.locator('#charge-button').waitFor();
    assert.equal(await p.locator('#charge-message').innerText(), 'Bắp ơi, giúp mình một tay với!');
    assert.ok(await music.evaluate(a => !a.paused && !a.muted && document.querySelectorAll('audio').length === 1));
  });
}
