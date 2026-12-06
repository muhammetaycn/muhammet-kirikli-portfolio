(() => {
  'use strict';
  const sequence = document.querySelector('.signal-sequence');
  if (!sequence) return;

  const stage = sequence.querySelector('.signal-stage');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const wide = matchMedia('(min-width: 780px) and (min-height: 610px)');
  const cursorLayer = document.createElement('canvas');
  cursorLayer.className = 'scroll-cursors';
  cursorLayer.setAttribute('aria-hidden', 'true');
  const context = cursorLayer.getContext('2d');
  const cursorShape = context && typeof Path2D === 'function' && new Path2D('M 1 1 L 2 18 L 6 14 L 9.5 21 L 13 19 L 9 12 L 15 11 Z');
  const colors = ['#fff0d7', '#ffc29c', '#f4df9d', '#ffe3c4'];
  const copper = '#e38b58';
  const targetSelector = [
    '#home h1', '.hero-art', '.project-conduit button', '#work h2', '#project-list', '.project-preview',
    '#signal h2', '.signal-layer', '#lab h2', '.lab-tabs', '.lab-viewport', '#about h2',
    '#capability-map', '.about-right', '.background-columns > div', '#rhythm h2',
    '.rhythm-panel', '#contact h2', '.contact-link'
  ].join(',');
  const workers = [...document.querySelectorAll(targetSelector)].map((node, index) => ({
    node, index, color: colors[index % colors.length], state: 'waiting', progress: -1, start: 0, duration: 0, tilt: 0, trail: []
  }));
  const signalWorkerStart = workers.findIndex(({node}) => node.classList.contains('signal-layer'));
  for (const worker of workers) {
    worker.node.classList.add('construction-target');
    for (const path of worker.node.querySelectorAll(':scope.signal-layer > .signal-trace')) {
      path.setAttribute('pathLength', '1');
    }
    setProgress(worker, 0);
  }
  let targetsDirty = true;
  let cursorFrame = 0;
  let nextStart = 0;
  let painted = false;
  let cursorWidth = 0;
  let cursorHeight = 0;
  let pixelRatio = 0;
  if (cursorShape) document.body.append(cursorLayer);
  let frame = 0;
  let lastProgress = -1;
  let enabled = false;
  sequence.classList.add('has-signal-layout');
  const clamp = value => Math.max(0, Math.min(1, value));
  const easeOut = value => 1 - (1 - value) ** 3;
  const easeInOut = value => value < .5 ? 4 * value ** 3 : 1 - (2 - 2 * value) ** 3 / 2;

  function paint() {
    frame = 0;
    const bounds = sequence.getBoundingClientRect();
    const height = window.innerHeight;
    const start = height * .88;
    const end = wide.matches ? 92 - (bounds.height - stage.offsetHeight) : height * .26;
    const progress = Math.round(Math.max(0, Math.min(1, (start - bounds.top) / (start - end))) * 1000) / 1000;
    if (progress === lastProgress) return;
    sequence.style.setProperty('--signal-progress', progress);
    lastProgress = progress;
    targetsDirty = true;
  }

  function schedule() {
    if (enabled && !document.hidden && !frame) frame = requestAnimationFrame(paint);
  }

  function drawArrow(x, y, size, rotation, color, opacity) {
    context.save();
    context.translate(x, y);
    context.rotate(rotation);
    context.scale(size, size);
    context.globalAlpha = opacity;
    context.fillStyle = color;
    context.strokeStyle = '#191a17';
    context.lineWidth = 1.5;
    context.lineJoin = 'round';
    context.fill(cursorShape);
    context.stroke(cursorShape);
    context.restore();
  }

  function setProgress(worker, value) {
    const progress = Math.round(value * 1000) / 1000;
    if (progress === worker.progress) return;
    worker.progress = progress;
    worker.node.style.setProperty('--construction-progress', progress);
    worker.node.toggleAttribute('data-building', progress < 1);
  }

  function finish(worker) {
    worker.state = 'built';
    worker.trail.length = 0;
    setProgress(worker, 1);
  }

  function paintCursors(now) {
    cursorFrame = requestAnimationFrame(paintCursors);
    const width = document.documentElement.clientWidth;
    const height = innerHeight;
    const ratio = Math.min(devicePixelRatio || 1, 1.5);
    if (width !== cursorWidth || height !== cursorHeight || ratio !== pixelRatio) {
      cursorWidth = width;
      cursorHeight = height;
      pixelRatio = ratio;
      cursorLayer.width = Math.round(width * ratio);
      cursorLayer.height = Math.round(height * ratio);
      targetsDirty = true;
    }
    if (targetsDirty) measureWorkers(height);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (painted) context.clearRect(0, 0, width, height);
    painted = false;
    const limit = width < 760 ? 3 : 5;
    let busy = workers.filter(worker => worker.state === 'building').length;
    for (const worker of workers) {
      if (worker.state === 'queued' && busy < limit) {
        const rect = worker.node.getBoundingClientRect();
        if (rect.bottom < 0) {
          finish(worker);
          continue;
        }
        if (rect.top > height) continue;
        busy++;
        worker.state = 'building';
        worker.start = Math.max(now, nextStart);
        worker.duration = 1250 + Math.min(650, rect.width * .6);
        nextStart = worker.start + 170;
      }
      if (worker.state === 'building' && paintConstruction(worker, now, width, height)) painted = true;
    }
  }

  function measureWorkers(height) {
    targetsDirty = false;
    const reach = document.documentElement.scrollHeight - height - scrollY < 4 ? height : height * .86;
    for (const worker of workers) {
      if (worker.state !== 'waiting') continue;
      const {node, index} = worker;
      const rect = node.getBoundingClientRect();
      if (rect.bottom < 0 || !rect.width) finish(worker);
      else if (node.classList.contains('signal-layer')
        ? lastProgress > .12 + (index - signalWorkerStart) * .16
        : rect.top < reach) worker.state = 'queued';
    }
  }

  function paintConstruction(worker, now, viewWidth, viewHeight) {
    const elapsed = (now - worker.start) / worker.duration;
    if (elapsed < 0) return false;
    if (elapsed >= 1) {
      finish(worker);
      return false;
    }
    const rect = worker.node.getBoundingClientRect();
    const {left, right} = rect;
    const top = Math.max(viewWidth <= 760 ? 75 : 96, rect.top);
    const bottom = Math.max(top, Math.min(viewHeight - 8, rect.bottom));
    const arrive = easeOut(clamp(elapsed / .22));
    const drop = clamp((elapsed - .22) / .08);
    const sweep = easeInOut(clamp((elapsed - .22) / .6));
    const follow = easeInOut(clamp((elapsed - .3) / .52));
    const leave = clamp((elapsed - .82) / .18);
    const scan = left + (right - left) * sweep;
    const scanBottom = left + (right - left) * follow;
    setProgress(worker, sweep);

    context.save();
    context.globalAlpha = (1 - leave) * .85;
    context.strokeStyle = copper;
    context.fillStyle = copper;
    context.lineWidth = 1.3;
    context.lineCap = 'round';
    if (drop > 0) {
      context.beginPath();
      context.moveTo(left, top);
      context.lineTo(scan, top);
      context.moveTo(left, top);
      context.lineTo(left, top + (bottom - top) * easeOut(drop));
      if (follow > 0) {
        context.moveTo(left, bottom);
        context.lineTo(scanBottom, bottom);
      }
      context.stroke();
      context.globalAlpha *= .55;
      context.beginPath();
      context.moveTo(scan, top);
      context.lineTo(scanBottom, top + (bottom - top) * easeOut(drop));
      context.stroke();
      context.globalAlpha /= .55;
      context.fillRect(left - 2, top - 2, 4, 4);
      if (drop === 1) context.fillRect(left - 2, bottom - 2, 4, 4);
      if (sweep > .995) context.fillRect(right - 2, top - 2, 4, 4);
      if (follow > .995) context.fillRect(right - 2, bottom - 2, 4, 4);
    }
    const pulse = clamp((elapsed - .21) / .16);
    if (pulse > 0 && pulse < 1) {
      context.globalAlpha = (1 - pulse) * .8;
      context.beginPath();
      context.arc(left, top, 4 + pulse * 18, 0, Math.PI * 2);
      context.stroke();
    }

    let x;
    let y;
    if (elapsed < .22) {
      const rest = 1 - arrive;
      x = rest * rest * (left - 170) + 2 * rest * arrive * (left - 60) + arrive * arrive * left;
      y = rest * rest * (top - 90) + 2 * rest * arrive * (top + 6) + arrive * arrive * top;
    } else {
      x = scan + 120 * leave * leave;
      y = top + Math.sin(sweep * Math.PI) * Math.min((bottom - top) * .35, 22) + 70 * leave * leave;
    }
    const alpha = clamp(elapsed / .08) * (1 - leave);
    const trail = worker.trail;
    const lastX = trail.length ? left + trail[trail.length - 3] : x;
    trail.push(x - left, y - rect.top, now);
    while (trail.length > 6 && now - trail[2] > 280) trail.splice(0, 3);
    for (let i = 3; i < trail.length; i += 3) {
      const life = 1 - (now - trail[i + 2]) / 280;
      context.globalAlpha = life * .7 * alpha;
      context.lineWidth = .6 + life * 2.2;
      context.beginPath();
      context.moveTo(left + trail[i - 3], rect.top + trail[i - 2]);
      context.lineTo(left + trail[i], rect.top + trail[i + 1]);
      context.stroke();
    }
    context.restore();
    worker.tilt += (Math.max(-.4, Math.min(.4, (x - lastX) * .03)) - worker.tilt) * .2;
    const press = 1.05 - .14 * Math.exp(-(((elapsed - .22) / .035) ** 2));
    drawArrow(x, y, press * (viewWidth < 760 ? .85 : 1), worker.tilt, worker.color, alpha);
    return true;
  }

  function stopCursors() {
    if (cursorFrame) cancelAnimationFrame(cursorFrame);
    cursorFrame = 0;
    cursorLayer.classList.remove('is-moving');
  }

  function onScroll() {
    targetsDirty = true;
    schedule();
  }

  function sync() {
    const next = !reduced.matches && !document.body.classList.contains('motion-paused');
    if (next !== enabled) {
      enabled = next;
      if (enabled) {
        sequence.classList.add('is-scrubbing');
        if (!document.hidden) paint();
      } else {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
      }
    }
    if (reduced.matches) {
      sequence.classList.remove('is-scrubbing');
      sequence.style.removeProperty('--signal-progress');
      lastProgress = -1;
    }
    if (!enabled || document.hidden || document.body.classList.contains('surface-covered')) stopCursors();
    else if (cursorShape && !cursorFrame) {
      targetsDirty = true;
      cursorLayer.classList.add('is-moving');
      cursorFrame = requestAnimationFrame(paintCursors);
    }
    if (enabled && !document.hidden) schedule();
  }

  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll, { passive: true });
  if (typeof ResizeObserver === 'function') new ResizeObserver(onScroll).observe(document.querySelector('main'));
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  sync();
})();
