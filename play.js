// The page: the same table as the film, with your hand instead of a script.
(async () => {
  const $ = s => document.querySelector(s), view = $('#view'), keys = $('#keys'), say = $('#say'), back = $('#back'), mute = $('#mute'), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const breath = () => new Promise(r => setTimeout(r)), Name = s => s[0].toUpperCase() + s.slice(1);
  window.ART = []; for (const n of makeArt.names) { ART.push(makeArt.one(n)); await breath(); }
  const world = makeTable(), worm = makeWorm(world); world.hand.x = 540; world.hand.y = 1500;

  let stage; try { stage = createStage(view, { hole: HOLE }); const bad = stage.check(); if (bad.length) throw new Error(bad.join('\n')); } catch (e) { console.warn(e.message); return flat(); }
  view.addEventListener('webglcontextlost', e => e.preventDefault()); view.addEventListener('webglcontextrestored', () => location.reload());

  const gentle = () => { world.calm = calm.matches; }; gentle(); calm.addEventListener('change', gentle);

  // ---------- size ----------
  let W = 0, H = 0, S = 1, sharp = 1, dirty = true;
  function size() {
    W = innerWidth; H = innerHeight; S = Math.max(Math.min((W - 204) / 892, (H - 22) / 1180), Math.min((W - 24) / 892, (H - 108) / 1180));      // room for the two icons, beside the sheet or above it
     const d = Math.min(devicePixelRatio || 1, 2.5) * sharp; view.width = Math.max(1, Math.round(W * d)); view.height = Math.max(1, Math.round(H * d));
    world.bounds = [540 - W / 2 / S, 675 - H / 2 / S, 540 + W / 2 / S, 675 + H / 2 / S]; world.edge = Math.max(34, 22 / S); dirty = true;
    for (const s of world.list) if (s.mode === 'flat') { const b = world.bounds, m = 40; s.x = Peel.clamp(s.x, b[0] + m, b[2] - m); s.y = Peel.clamp(s.y, b[1] + m, b[3] - m); }      // a smaller window never loses one
    world.fit(); places(); wake();
  }
  const at = e => [540 + (e.clientX - W / 2) / S, 675 + (e.clientY - H / 2) / S];

  // ---------- sound ----------
  let audio, out, loud = true;
  const listen = () => { if (!loud) return; try { if (!audio) { audio = new (window.AudioContext || webkitAudioContext)(); out = audio.createGain(); out.gain.value = 1.5; out.connect(audio.destination); } if (audio.state === 'suspended') audio.resume(); } catch {} };
  function hear() { let rips = 0; for (const [, what, much] of world.noise.splice(0)) { if (!loud || !audio || audio.state !== 'running' || what === 'take' || (what === 'rip' && rips++ > 2)) continue; peelSound(audio, out, audio.currentTime + rips * .004, what, much); } }
  const quiet = () => { loud = !loud; mute.setAttribute('aria-pressed', loud); if (loud) listen(); }; mute.onclick = quiet;

  // ---------- the loop: it runs only while something moves ----------
  let aim = [540, 1500], on = false, last = 0, extra = 0, idle = 0, seen = '', slow = [], first = 0, settled = false, raf = 0;
  function tick(now) {
    const gap = now - last; last = now; let dt = Math.min(.05, gap / 1000) + extra; const n = Math.floor(dt * 240); extra = dt - n / 240;
    const h = world.hand, hx = h.x, hy = h.y; for (let i = 0; i < n; i++) { if (script) robot(1 / 240); else world.move(hx + (aim[0] - hx) * (i + 1) / n, hy + (aim[1] - hy) * (i + 1) / n); world.step(1 / 240); if (calm.matches) worm.next = 9; worm.step(1 / 240); } hear(); tidy();
    const busy = world.busy() || !!script || id !== null || Math.hypot(aim[0] - h.x, aim[1] - h.y) > .01 && !script, look = [worm.open, worm.rise, worm.lid, ...worm.look].map(v => v.toFixed(2)).join();
    if (busy || dirty || look !== seen) { stage.draw(world, { x: 540, y: 675, scale: S * view.width / W }, worm.open > .002 || worm.bare > 0 ? worm : null); dirty = busy; seen = look; if (gap > 4 && gap < 600) slow.push(gap); idle = 0; } else idle += gap;
    if (slow.length >= 45 || (slow.length > 7 && slow.reduce((a, b) => a + b) > 1200)) { const mid = slow.sort((a, b) => a - b)[slow.length >> 1]; slow = []; if (mid > 24 && !settled) { first = first || mid; if (sharp > .5) sharp = sharp > .75 ? .7 : .5; else { settled = true; if (mid > first * .8) sharp = 1; } size(); stage.draw(world, { x: 540, y: 675, scale: S * view.width / W }, worm); } }      // a slow device gets fewer pixels, not fewer frames. If that changes nothing (a phone saving its battery), it gets them back
    if (busy || dirty || (worm.busy() && (!calm.matches || idle < 2000))) raf = requestAnimationFrame(tick); else on = false;
  }
  function wake() { idle = 0; if (on || document.hidden) return; on = true; last = performance.now(); extra = idle = 0; raf = requestAnimationFrame(t => { last = Math.min(last, t); tick(t); }); }

  // ---------- hand ----------
  let id = null, hover = null, touched = false;
  view.addEventListener('pointerdown', e => {
    if (id !== null || e.button > 0) return; if (script) stop(); listen(); touched = true; rest(); const p = aim = at(e); world.down(...p); id = e.pointerId; try { view.setPointerCapture(id); } catch {} if (hover && world.held !== hover) world.tease(hover, 0, 0, 0); hover = null; cursor(p, e); wake();
  });
  view.addEventListener('pointermove', e => { if (id !== null && e.pointerId !== id) return; const p = at(e); aim = p; if (id === null && e.pointerType === 'mouse') over(p); cursor(p, e); rest(); wake(); });
  const drop = e => { if (e.pointerId !== id) return; listen(); id = null; world.move(...(aim = at(e))); world.up(); cursor(aim, e); wake(); };
  view.addEventListener('pointerup', drop); view.addEventListener('pointercancel', drop);
  view.addEventListener('contextmenu', e => { if (id !== null) e.preventDefault(); });
  view.addEventListener('pointerleave', () => { if (hover) { world.tease(hover, 0, 0, 0); hover = null; wake(); } });
  function over(p) {                          // the edge under the pointer comes up a little, to say it can
    if (script || calm.matches) return; const h = world.hit(...p), s = h && h[3] > -world.edge ? h[0] : null, far = hover && Math.hypot(...world.where(hover, hover.g).slice(0, 2).map((v, i) => v - p[i])) > 90;
    if (hover && (hover !== s || far)) { world.tease(hover, 0, 0, 0); hover = null; } if (s && !hover && s.mode === 'flat') { world.tease(s, ...p, 11, 16); hover = s; }
  }
  const cursor = (p, e) => { if (e.pointerType === 'mouse') view.style.cursor = id !== null && (world.held || world.rub) ? 'grabbing' : world.hit(...p) ? 'grab' : ''; };

  // ---------- keyboard: a small robot hand does the peeling ----------
  let script = null;
  const buttons = world.list.map(s => { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Peel the ' + s.art.name; b.onclick = () => press(s); b.onkeydown = e => { if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault(); const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (d && script?.s === s) { e.preventDefault(); const k = e.shiftKey ? 120 : 45; script.to = [Peel.clamp(script.to[0] + d[0] * k, world.bounds[0] + 40, world.bounds[2] - 40), Peel.clamp(script.to[1] + d[1] * k, world.bounds[1] + 40, world.bounds[3] - 40)]; wake(); } if (e.key === 'Escape' && script?.s === s) { stop(true); wake(); } }; b.onblur = () => { if (script?.s === s) press(s); }; keys.append(b); return b; });
  function press(s) {
    listen(); touched = true; rest(); if (script) { const was = script.s; if (was.mode !== 'held') { script.drop = true; return; } script = null; aim = [world.hand.x, world.hand.y]; world.up(); say.textContent = Name(was.art.name) + ' is stuck down.'; wake(); if (was === s) return; } if (id !== null || (s.mode !== 'flat' && s.mode !== 'tease')) return;
    let best = 0, g = s.mode === 'tease' ? s.g : null; if (!g) for (const p of s.grips) { const at = world.where(s, p); if (world.hit(at[0], at[1])?.[0] !== s) continue; const q = Peel.rot(p[0], p[1], s.r), v = q[1] - q[0] * .8; if (!g || v > best) { best = v; g = p; } } if (!g) { say.textContent = Name(s.art.name) + ' is under another sticker.'; return; } const p = world.where(s, g); aim = [p[0], p[1]]; world.down(p[0], p[1]); if (world.held !== s && !world.start?.wait) { world.up(); return; }
    script = { s, t: 0, from: [p[0], p[1]], by: null, to: [s.x, s.y - 30] }; say.textContent = Name(s.art.name) + ' is in your hand. Arrow keys move it, Enter sticks it down, Escape puts it back.'; wake();
  }
  function robot(dt) { if (!script) return; const r = script, h = world.hand; if (!r.by) { if (world.held !== r.s) { if (!world.start.wait) { script = null; world.up(); } return; } const d = r.s.n + r.s.r; r.by = [Math.cos(d) * r.s.far * 1.5, Math.sin(d) * r.s.far * 1.5]; } r.t += dt; if (r.drop && r.s.mode === 'held' && (r.hung = (r.hung || 0) + dt) > .35) return press(r.s); if (r.s.mode === 'peel') { const k = Math.min(1.35, r.t / .75), e = k < 1 ? k * k * (3 - 2 * k) : k; world.move(r.from[0] + r.by[0] * e, r.from[1] + r.by[1] * e); } else { const k = 1 - Math.exp(-dt * 9); world.move(h.x + (r.to[0] - h.x) * k, h.y + (r.to[1] - h.y) * k); } }
  function stop(home) { const s = script.s; script = null; aim = [world.hand.x, world.hand.y]; if (home) { world.hand.down = false; world.home(s); say.textContent = Name(s.art.name) + ' is back in its place.'; } else world.up(); }
  function places() { buttons.forEach((b, i) => { const s = world.list[i], X = s.hull.map(p => Peel.rot(...p, s.r)[0]), Y = s.hull.map(p => Peel.rot(...p, s.r)[1]), x = Math.min(...X) - 6, y = Math.min(...Y) - 6; b.style.width = (Math.max(...X) + 6 - x) * S + 'px'; b.style.height = (Math.max(...Y) + 6 - y) * S + 'px'; b.style.transform = `translate(${W / 2 + (s.x + x - 540) * S}px,${H / 2 + (s.y + y - 675) * S}px)`; }); }
  let where = ''; function tidy() { const k = world.list.map(s => Math.round(s.x) + ',' + Math.round(s.y)).join(); if (k === where) return; where = k; places(); back.hidden = !world.list.some(s => Math.hypot(s.x - s.home[0], s.y - s.home[1]) > 6); }
  back.onclick = () => { if (script) stop(); world.list.filter(s => Math.hypot(s.x - s.home[0], s.y - s.home[1]) > 6 || Math.abs(Peel.turn(s.r, s.home[2])) > .02).forEach((s, i) => setTimeout(() => { world.home(s); wake(); }, calm.matches ? 0 : i * 90)); say.textContent = 'Every sticker is back in its place.'; if (document.activeElement === back) buttons[0].focus({ preventScroll: true }); wake(); };
  addEventListener('keydown', e => { if (e.key === 'm' && !e.metaKey && !e.ctrlKey && !e.altKey) quiet(); });

  // ---------- left alone, whoever is under there has a look ----------
  let timer; const wait = ms => new Promise(r => setTimeout(r, ms));
  function rest() { clearTimeout(timer); if (!calm.matches) timer = setTimeout(peek, touched ? 22000 : 3000); }
  async function peek() {
    const s = worm.cover(); if (s && !world.busy() && !world.over(s).length && !document.hidden && id === null && !script) {
      const mine = () => s.mode === 'tease' && worm.peek; worm.peek = true; world.tease(s, HOLE[0] + 90, HOLE[1] + 4, 196, 6); wake(); const looks = [[700, { look: [.8, -.3], lid: .12 }], [650, { look: [-.7, .1], lid: .12 }], [650, { look: [0, .1], lid: .12 }], [130, { look: [0, .1], lid: 1 }], [450, { look: [0, .1], lid: .2 }]];
      for (const [ms, l] of looks) { if (!mine()) break; worm.script = l; await wait(ms); } worm.script = null; if (s.mode === 'tease') world.tease(s, 0, 0, 0, 10); wake(); setTimeout(() => { worm.peek = false; }, 700);
    } rest();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (id !== null) { id = null; world.up(); } cancelAnimationFrame(raf); on = false; } else { dirty = true; wake(); } });

  addEventListener('resize', size); size(); document.body.classList.add('ready'); rest();
  if (calm.matches) { world.tease(world.by.apple, HOLE[0] + 90, HOLE[1] + 4, 40, 400); wake(); }      // with less motion the edge is simply up already
  window.page = { world, worm, peek, get sharp() { return sharp; }, get running() { return on; }, at: (x, y) => [W / 2 + (x - 540) * S, H / 2 + (y - 675) * S], get S() { return S; } };

  function flat() {                           // no WebGL 2: the same sheet, lying still
    document.body.classList.add('plain', 'ready'); const g = view.getContext('2d') || document.createElement('canvas').getContext('2d'), k = Math.min((innerWidth - 24) / 892, (innerHeight - 160) / 1180), B = makeArt.BOX; view.width = innerWidth; view.height = innerHeight; g.translate(innerWidth / 2 - 540 * k, innerHeight / 2 - 40 - 675 * k); g.scale(k, k); g.fillStyle = '#a9c8bd'; g.beginPath(); g.roundRect ? g.roundRect(94, 85, 892, 1180, 30) : g.rect(94, 85, 892, 1180); g.fill();
    for (const s of world.list) { const c = document.createElement('canvas'), n = c.width = c.height = 300, h = c.getContext('2d'), im = h.createImageData(n, n); for (let i = 0; i < n * n; i++) { im.data.fill(253, i * 4, i * 4 + 3); im.data[i * 4 + 3] = 255 * Peel.clamp(.5 - s.art.sd(((i % n) + .5) / n * B - B / 2, ((i / n | 0) + .5) / n * B - B / 2) * n / B); } h.putImageData(im, 0, 0); g.save(); g.translate(s.x, s.y); g.rotate(s.r); g.drawImage(c, -B / 2, -B / 2, B, B); g.drawImage(s.art.art, -B / 2, -B / 2, B, B); g.restore(); }
    const p = document.createElement('p'); p.className = 'sorry'; p.textContent = 'They only peel in a browser with WebGL 2.'; document.body.append(p);
  }
})();
