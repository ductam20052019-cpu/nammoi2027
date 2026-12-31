// Measure layout boxes, ignoring temporary entrance transforms and digit pulses.
const protectedContent = {
  charge: '.side-content > :not(.sr-only)',
  memories: '.farewell-copy > *',
  countdown: '#clock-view, #countdown-clock, #new-year-count, #year-act, .celebration-controls',
  flight: '#flight > *',
  letter: '#letter > *',
  wishes: '#wishes > *',
  final: '#final > *',
};

export function obstacles(scene) {
  return [...document.querySelectorAll(protectedContent[scene] + ', .sound')];
}

function box(element, stage) {
  let x = 0, y = 0;
  for (let e = element; e && e !== stage; e = e.offsetParent) {
    x += e.offsetLeft;
    y += e.offsetTop;
  }
  if (!stage.contains(element)) {
    const rect = element.getBoundingClientRect();
    x = rect.left - stage.getBoundingClientRect().left;
    y = rect.top - stage.getBoundingClientRect().top;
  }
  return { left: x, top: y, right: x + element.offsetWidth, bottom: y + element.offsetHeight };
}

const contains = (a, b) => a.left <= b.left && a.right >= b.right && a.top <= b.top && a.bottom >= b.bottom;

// Keep maximal empty rectangles. Any straight path within one is safe, even
// when a drag crosses a button or a visitor's long name wraps to a new line.
function subtract(areas, obstacle) {
  const result = [];
  for (const a of areas) {
    if (a.right <= obstacle.left || a.left >= obstacle.right || a.bottom <= obstacle.top || a.top >= obstacle.bottom) {
      result.push(a);
      continue;
    }
    if (obstacle.left > a.left) result.push({ ...a, right: obstacle.left });
    if (obstacle.right < a.right) result.push({ ...a, left: obstacle.right });
    if (obstacle.top > a.top) result.push({ ...a, bottom: obstacle.top });
    if (obstacle.bottom < a.bottom) result.push({ ...a, top: obstacle.bottom });
  }
  return result.filter((a, i) => !result.some((b, j) => i !== j && contains(b, a) && (j < i || !contains(a, b))));
}

export function measureSpace(stage, scene, elements, preferredSize) {
  const viewport = window.visualViewport;
  const rect = stage.getBoundingClientRect();
  const x = (viewport?.offsetLeft || 0) - rect.left;
  const y = (viewport?.offsetTop || 0) - rect.top;
  const bounds = {
    left: Math.max(0, x), top: Math.max(0, y),
    right: Math.min(rect.width, x + (viewport?.width || innerWidth)),
    bottom: Math.min(rect.height, y + (viewport?.height || innerHeight)),
  };
  let areas = [bounds];
  for (const element of elements) {
    if (element.offsetWidth && element.offsetHeight) areas = subtract(areas, box(element, stage));
  }

  const hero = scene === 'charge' || scene === 'final';
  const landscape = rect.width < 850 && rect.width > rect.height && rect.height <= 500;
  const side = landscape || (scene === 'charge' && rect.width >= 850);
  const envelope = scene === 'letter' && document.querySelector('.letter-stack:is([data-letter-phase="closed"],[data-letter-phase="flap"],[data-letter-phase="extracting"]) #opening-envelope');
  const mail = envelope && box(envelope, stage);
  let targetX = rect.width * .91, targetY = rect.height * .89;
  if (hero) {
    targetX = rect.width * (side ? (scene === 'charge' ? .75 : .23) : .5);
    targetY = rect.height * (side || scene === 'charge' ? .5 : .23);
  } else if (mail) {
    targetX = mail.right + preferredSize / 2;
    targetY = mail.bottom - preferredSize / 2;
  }
  let best = null;
  for (const area of areas) {
    const w = area.right - area.left, h = area.bottom - area.top;
    const size = Math.floor(Math.min(preferredSize, (w - 12) / 1.28, (h - 26) / 1.2));
    if (size < 36) continue;
    const margin = 6 + .14 * size;
    const minX = area.left + margin, maxX = area.right - size - margin;
    const minY = area.top + 20 + size * .14, maxY = area.bottom - size * 1.06 - 6;
    const homeX = Math.max(minX, Math.min(maxX, targetX - size / 2));
    const homeY = hero ? (minY + maxY) / 2 : Math.max(minY, Math.min(maxY, targetY - size / 2));
    const distance = Math.hypot(homeX + size / 2 - targetX, homeY + size / 2 - targetY);
    // On small phones prefer a wider lane below the sound control to
    // leaving a large mascot with nowhere to move alongside that control.
    const travel = maxX - minX;
    const score = size - distance * (mail ? .25 : .055)
      + (scene === 'final' ? Math.min(travel, 160) * .46 : Math.min(travel, 250) * .06);
    if (!best || score > best.score) best = { score, size, minX, maxX, minY, maxY, homeX, homeY, areas };
  }
  return best;
}

export function placeBubble(space, bubble, x, y) {
  const { size, areas } = space;
  bubble.style.removeProperty('max-width');
  const width = bubble.offsetWidth, height = bubble.offsetHeight;
  const center = x + size / 2;
  for (const area of areas) {
    const left = Math.max(area.left + 5, Math.min(area.right - width - 5, center - width / 2));
    const above = { left, right: left + width, top: y - height - 14, bottom: y };
    const side = center < (area.left + area.right) / 2 ? x + size * .9 : x + size * .1 - width;
    const beside = { left: side, right: side + width, top: y + size * .2, bottom: y + size * .2 + height };
    for (const candidate of [above, beside]) {
      if (!contains(area, candidate) || !contains(area, { left: center, right: center, top: y, bottom: y })) continue;
      bubble.style.left = (candidate.left - x) + 'px';
      bubble.style.top = (candidate.top - y) + 'px';
      bubble.style.setProperty('--tail', (center - candidate.left) + 'px');
      bubble.classList.toggle('beside', candidate === beside);
      return true;
    }
  }
  // On narrow charging layouts the clear space left of the hat is wider
  // than either side of the visor. Wrap the caption into this corner.
  for (const area of areas) {
    const right = x + size * .36;
    if (right > area.right || right - area.left < 110 || y < area.top) continue;
    bubble.style.maxWidth = Math.min(210, right - area.left - 8) + 'px';
    const top = Math.max(area.top + 6, y - 20);
    if (top + bubble.offsetHeight > Math.min(area.bottom, y + size * .23)) continue;
    bubble.style.left = (right - bubble.offsetWidth - x) + 'px';
    bubble.style.top = (top - y) + 'px';
    bubble.classList.add('beside');
    return true;
  }
  return false;
}
