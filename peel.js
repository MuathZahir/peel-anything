// How a sticker bends, sticks and lets go. No drawing here: this file only knows numbers, and the page and the film both use it.
//
// Units are film pixels: the view is 1080 across, x to the right, y down, z toward you.
//
// The bend is the curve of a long strip pulled off glue. With the loose end pulled at an angle A and the stiffness length L,
// the slope at distance s from the crease is  A - 4 atan(tan(A/4) exp(-s/L)).  It has an exact position too, so the same few lines
// run here (to find L from where the hand is) and in the vertex shader (to place every point).
window.Peel = (() => {
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const turn = (a, b) => { let d = (b - a) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
  const rot = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };
  const DEPTH = 2400;                       // how far the eye is from the paper

  // where the strip is, s along it from the crease: [away from the crease, up, slope]
  function curve(s, A, L) {
    if (s <= 0 || Math.abs(A) < 1e-5) return [s, 0, 0];
    const h = A / 2, sech0 = Math.sin(h), tanh0 = Math.cos(h), o = Math.atanh(clamp(tanh0, -.9999999, .9999999)) + s / L, sech = Math.sign(h) / Math.cosh(o), tanh = Math.tanh(o);
    const c = s - 2 * L * (tanh - tanh0), n = 2 * L * (sech0 - sech), ca = Math.cos(A), sa = Math.sin(A);
    return [ca * c + sa * n, sa * c - ca * n, A - 4 * Math.atan(Math.tan(h / 2) * Math.exp(-s / L))];
  }
  // the stiffness length that puts the point at distance c exactly `a` over, for a pull at angle A
  function fit(a, c, A, min) {
    let lo = Math.log(min), hi = Math.log(c * 60 + 60);
    if (c - curve(c, A, min)[0] <= a) return min;
    for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (c - curve(c, A, Math.exp(m))[0] > a) lo = m; else hi = m; }
    return Math.exp((lo + hi) / 2);
  }

  const TIGHT = 23, EASY = 43;              // the sharpest bend paper takes, and the one the glue gives way at
  const HOLD = 74;                          // how high a free sticker is held
  const angle = a => lerp(1.25, 2.93, smooth(0, 105, a));

  function sticker(art, x, y, r) {
    // edge points a hand can start from: only the ones that stick out
    const p = art.pts, hull = []; { const q = p.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]), X = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const half = l => { const h = []; for (const v of l) { while (h.length > 1 && X(h.at(-2), h.at(-1), v) <= 0) h.pop(); h.push(v); } h.pop(); return h; }; hull.push(...half(q), ...half(q.reverse())); }
    const grips = p.filter(v => hull.some((a, i) => { const b = hull[(i + 1) % hull.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return Math.abs((b[0] - a[0]) * (v[1] - a[1]) - (b[1] - a[1]) * (v[0] - a[0])) / l < 1.6 && ((v[0] - a[0]) * (b[0] - a[0]) + (v[1] - a[1]) * (b[1] - a[1])) / l > -2 && ((v[0] - a[0]) * (b[0] - a[0]) + (v[1] - a[1]) * (b[1] - a[1])) / l < l + 2; }));
    return { art, hull, grips, home: [x, y, r], x, y, r, z: 0, mode: 'flat', g: [0, 0], n: 0, phi: 0, c: 0, a: 0, m: 0, A: 0, L: 60, far: 0, near: 0, vA: 0, va: 0, wx: 0, wy: 0, spin: 0, off: [0, 0, 0], sway: [0, 0], bubbles: [], riders: [], on: null, tilt: 0, tease: 0, seed: art.name.length * 7.3, wait: 0 };
  }

  const reach = (s, phi, g = s.g) => { const x = Math.cos(phi), y = Math.sin(phi); let lo = 1e9, hi = -1e9; for (const p of s.hull) { const u = (p[0] - g[0]) * x + (p[1] - g[1]) * y; if (u < lo) lo = u; if (u > hi) hi = u; } return [lo, hi]; };
  const local = (s, x, y) => rot(x - s.x, y - s.y, -s.r);
  // the direction straight into the sticker from an edge point: the one that leaves the least of it behind the point
  function inward(s, g) { let best = 0, most = -1e9; for (let i = 0; i < 48; i++) { const a = i / 48 * Math.PI * 2, lo = reach(s, a, g)[0]; const v = lo + .02 * (Math.cos(a) * (s.art.middle[0] - g[0]) + Math.sin(a) * (s.art.middle[1] - g[1])); if (v > most) { most = v; best = a; } } return best; }
  // where a flat point of the sticker is now, in the view
  function where(s, q) {
    const cx = Math.cos(s.phi), cy = Math.sin(s.phi), dx = q[0] - s.g[0], dy = q[1] - s.g[1], u = dx * cx + dy * cy, v = dy * cx - dx * cy, k = s.c - u;
    let X = u, Y = v, Z = 0; if (k > 0) { const e = s.on ? Math.max(0, k - s.c) : 0, [f, z] = curve(k - e, s.A, s.L); X = s.c - f - e * Math.cos(s.tilt); Z = z + e * Math.sin(s.tilt); Y += e ? s.m + e * clamp(2 * s.m / Math.max(s.c, 1), -.7, .7) : s.m * lean(k, s.c); }      // what hangs over the edge of the sticker below goes straight on
    const w = rot(s.g[0] + X * cx - Y * cy, s.g[1] + X * cy + Y * cx, s.r); return [s.x + w[0], s.y + w[1], s.z + Z];
  }
  const lean = (k, c) => { const t = k / Math.max(c, 1); return t < 1 ? t * t : 2 * t - 1; };

  function world(arts, places) {
    let id = 7; const rnd = () => { id = Math.imul(id, 1664525) + 1013904223 | 0; return (id >>> 0) / 4294967296; };
    const list = arts.map((a, i) => sticker(a, ...places[i])), order = list.map((_, i) => i);
    const w = { list, order, eye: [540, 675], bounds: [0, 0, 1080, 1350], hand: { x: 0, y: 0, down: false }, held: null, rub: null, over: null, edge: 34, time: 0, noise: [], calm: false };
    const say = (what, much = 1, s) => w.noise.push([w.time, what, much, s ? s.art.name : '']);
    const lift = (x, y, z) => { const k = 1 - z / DEPTH; return [w.eye[0] + (x - w.eye[0]) * k, w.eye[1] + (y - w.eye[1]) * k]; };     // the place at height z that looks like it is under the hand
    const top = s => { for (const p of [s, ...s.riders]) { const i = list.indexOf(p); order.splice(order.indexOf(i), 1); order.push(i); } };
    const AWAY = ['held', 'land', 'home'], away = s => AWAY.includes(s.mode) || s.on && s.on.mode !== 'loose';

    // stickers stuck on top of this one come along: they bend at the same crease, seen from their own middle
    const onto = (s, q) => rot(q[0] - s.rel[0], q[1] - s.rel[1], -s.rel[2]);
    const rest = s => { if (s.on) { const [x, y, r] = rest(s.on), q = rot(s.rel[0], s.rel[1], r); return [x + q[0], y + q[1], r + s.rel[2]]; } return s.mode === 'land' ? [...s.to, s.r] : s.mode === 'home' ? s.goal : [s.x, s.y, s.r]; };      // where it lies, or will once it has landed
    const touch = (a, b) => { const A = rest(a), B = rest(b); return [[a, A, b, B], [b, B, a, A]].some(([a, A, b, B]) => [b.art.middle, ...b.art.pts].some(p => { const q = rot(p[0], p[1], B[2]); return a.art.sd(...rot(B[0] + q[0] - A[0], B[1] + q[1] - A[1], -A[2])) < -3; })); };
    // everything stuck on top of a sticker, and on top of that
    function over(s) { const pile = [s]; for (const i of order.slice(order.indexOf(list.indexOf(s)) + 1)) { const p = list[i], m = (p.on || p).mode; if (m !== 'held' && m !== 'peel' && pile.some(u => touch(u, p))) pile.push(p); } return pile.slice(1); }
    const lie = s => { s.mode = 'loose'; s.va = Math.max(s.va, 200); };
    const under = s => { for (const u of list) if (u.mode === 'tease' && [s, ...s.riders].some(p => touch(u, p))) lie(u); };      // whatever comes down on a raised edge presses it flat
    const down = s => s.riders.every(p => p.tilt < .02);
    const settled = s => { let yes = true; for (const p of over(s)) if (p.mode !== 'flat' && p.on !== s) { yes = false; if (p.mode === 'tease') lie(p); } return yes; };
    function load(s) { s.riders = over(s); for (const p of s.riders) { p.mode = 'ride'; p.on = s; p.tilt = 0; p.rel = [...local(s, p.x, p.y), p.r - s.r]; } }
    function ride(s, dt) { for (const p of s.riders) { p.tilt += (curve(s.c, s.A, s.L)[2] - p.tilt) * (1 - Math.exp(-dt * 14)); const q = rot(p.rel[0], p.rel[1], s.r); p.x = s.x + q[0]; p.y = s.y + q[1]; p.r = s.r + p.rel[2]; p.g = onto(p, s.g); p.grip = onto(p, s.grip || [0, 0]); p.phi = s.phi - p.rel[2]; for (const k of ['z', 'c', 'A', 'L', 'm', 'sway']) p[k] = s[k]; } }

    function hit(x, y) { let best = null; for (let i = order.length - 1; i >= 0; i--) { const s = list[order[i]]; if (away(s)) continue; const [a, b] = local(s, x, y), d = s.art.sd(a, b); if (d <= 0) return [s, a, b, d]; if (d < w.edge * .8 && (!best || d < best[3])) best = [s, a, b, d]; } return best; }      // what is under the hand, or else the nearest edge

    function choose(s, a, b, dx, dy) {       // which edge point the hand takes. With a direction it is the edge behind the hand
      let best = null, least = 1e9;
      for (const p of s.grips) { const X = p[0] - a, Y = p[1] - b, v = dx === undefined ? Math.hypot(X, Y) : (X * dx + Y * dy) + .75 * Math.abs(X * dy - Y * dx); if (v < least) { least = v; best = p; } }
      s.g = best.slice(); s.n = inward(s, s.g); s.phi = s.n; [s.near, s.far] = reach(s, s.phi); load(s);
    }
    function take(s, a, b, dx, dy) {
      if (s.mode === 'flat') { choose(s, a, b, dx, dy); s.c = 0; s.a = 0; s.m = 0; s.A = angle(0); s.L = EASY; }
      const p = where(s, s.g); s.grab = [p[0] - w.hand.x, p[1] - w.hand.y]; s.grip0 = w.start ? [p[0] - w.start.x, p[1] - w.start.y] : s.grab.slice(); s.mode = 'peel'; s.tease = 0; s.yank = s.go = 0; s.last = null; w.held = s; w.rub = null; say('take', 1, s);
    }

    w.down = (x, y) => {
      w.hand.x = w.hand.px = x; w.hand.y = w.hand.py = y; w.hand.vx = w.hand.vy = 0; w.hand.down = true; if (w.held) return;
      const h = hit(x, y); if (!h) return; const [s, a, b, d] = h; w.start = { s, a, b, x, y, edge: d > -w.edge };
      const up = s.mode === 'loose' || s.mode === 'tease', g = up && where(s, s.g);
      if (s.on || !settled(s) || up && Math.hypot(g[0] - x, g[1] - y) > 110) { if (up) lie(s); w.start.wait = true; }      // something is still coming down on it, or another edge is up: that lies down first, then this one comes
      else if (up || w.start.edge || s.mode === 'peel') take(s, a, b); else w.rub = s;
    };
    w.move = (x, y) => { w.hand.x = x; w.hand.y = y; };
    w.up = () => { w.hand.down = false; if (w.start) w.start.wait = false; const s = w.held; w.held = null; w.rub = null; if (!s) return; if (s.mode === 'held') land(s); else if (s.mode === 'peel') { s.mode = s.yank || s.go ? s.mode : 'loose'; s.va = 0; if (s.yank || s.go) s.last = { ...w.hand }; } };      // it finishes coming off by itself, where the hand let go

    // the nearest place where nothing in the pile ends up outside the window
    function keep(s, x, y) { const b = w.bounds, e = 70, all = [s, ...s.riders].map(p => { const q = rot(...p.art.middle, p.r); return [p.x - s.x + q[0], p.y - s.y + q[1]]; }); return [x, y].map((v, i) => { const m = all.map(q => q[i]); return Math.max(b[i] + e - Math.min(...m), Math.min(b[i + 2] - e - Math.max(...m), v)); }); }
    function land(s) {
      s.mode = 'land'; s.t = 0; const grip = rot(...s.grip, s.r), h = s.last || w.hand, f = lift(h.x, h.y, 0), glide = .05;
      s.to = keep(s, f[0] + clamp(h.vx * glide, -50, 50) - grip[0], f[1] + clamp(h.vy * glide, -50, 50) - grip[1]); s.last = null; under(s);
      s.from = [s.x, s.y, s.z, s.A, s.L, s.r]; s.bubbles = [];
      const n = 3; for (let i = 0; i < n; i++) for (let k = 0; k < 40; k++) { const a = rnd() * 6.283, q = [s.art.middle[0] + Math.cos(a) * rnd() * 120, s.art.middle[1] + Math.sin(a) * rnd() * 130], R = 24 + rnd() * 14; if (s.art.sd(...q) < -R - 16 && !(s.art.clear && Math.hypot(q[0] - s.art.clear[0], q[1] - s.art.clear[1]) < R + s.art.clear[2]) && s.bubbles.every(b => Math.hypot(b.x - q[0], b.y - q[1]) > b.R + R + 20)) { s.bubbles.push({ x: q[0], y: q[1], R, h: 0, up: 0, sx: 0, sy: 0 }); break; } }
    }
    w.home = s => { if (w.held === s) w.held = null; if (w.rub === s) w.rub = null; if (w.start && w.start.s === s) w.start.wait = false; s.last = null; if (s.on) { s.on.riders = s.on.riders.filter(p => p !== s); s.on = null; } s.goal = s.home; s.mode = 'home'; s.t = 0; s.from = [s.x, s.y, s.r]; s.bubbles = []; s.c = s.a = s.m = 0; s.A = 0; top(s); under(s); };

    // the crease follows the hand, but never so far round that it would lift an edge the hand is not holding
    function steer(s, qx, qy, dt) {
      const l = Math.hypot(qx, qy); if (l < 14) return; const want = Math.atan2(qy, qx); if (Math.abs(turn(s.n, want)) > 1.9) return;
      const ok = p => reach(s, p)[0] > -.30 * s.c - 5; let lo = 0, hi = 1; const d = turn(s.n, want);
      if (!ok(want)) { for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (ok(s.n + d * m)) lo = m; else hi = m; } hi = lo; }
      s.phi += turn(s.phi, s.n + d * hi) * (1 - Math.exp(-dt * 13)); [s.near, s.far] = reach(s, s.phi);
    }
    const glue = s => EASY * (1 - .16 * Math.sin(s.c * .21 + s.seed) - .10 * Math.sin(s.c * .53 + s.seed * 2) - .20 * (1 - smooth(10, 70, s.c)));   // smaller number: it holds harder here

    function free(s) {
      s.grip = [lerp(s.g[0], s.art.middle[0], .55), lerp(s.g[1], s.art.middle[1], .55)]; const p = where(s, s.grip), o = s.last || w.hand, h = lift(o.x, o.y, HOLD);
      s.off = [p[0] - h[0], p[1] - h[1], p[2] - HOLD]; s.c = Math.max(s.far, s.c); s.mode = 'held'; s.vA = 0; s.spin = 0; s.sway = [0, 0]; s.sv = [0, 0]; s.yank = s.go = 0; say('pop', 1, s);
      s.wait = s.last ? .16 : 0;
    }

    function step(s, dt) {
      const h = s.last || w.hand, near = s.c; if (s.last) { const k = Math.exp(-dt * 26); s.last.vx *= k; s.last.vy *= k; }
      if (s.mode === 'peel') {
        for (const i of [0, 1]) s.grab[i] += (s.grip0[i] - s.grab[i]) * (1 - Math.exp(-dt * 14));      // if the hand was ahead of the paper, the paper catches up
        const tip = where(s, s.g), f = lift(h.x + s.grab[0], h.y + s.grab[1], tip[2]), q = local(s, f[0], f[1]), qx = q[0] - s.g[0], qy = q[1] - s.g[1];
        const cn = Math.cos(s.n), sn = Math.sin(s.n), into = qx * cn + qy * sn, out = Math.max(0, -into);
        if (!s.yank) steer(s, qx, qy, dt);
        const cx = Math.cos(s.phi), cy = Math.sin(s.phi); let a = qx * cx + qy * cy, m = qy * cx - qx * cy;
        if (s.c < 60 && out > 58) s.yank = s.yank || .0001;
        if (s.yank) {                       // pulled away from the sticker: it holds, then comes off in one go
          s.yank += dt; const v = 700 + s.yank * 9000; s.c += v * dt; s.A += (1.15 - s.A) * (1 - Math.exp(-dt * 20)); s.L = lerp(s.L, 60, 1 - Math.exp(-dt * 12)); s.a = s.c - curve(s.c, s.A, s.L)[0]; const k = 1 - Math.exp(-dt * 16), g = where(s, s.g); s.x += (f[0] - g[0]) * k; s.y += (f[1] - g[1]) * k; s.m *= 1 - k;
          if (s.c >= s.far) free(s); return;
        }
        a = Math.max(a, 3 + 5 * smooth(0, 55, out)); s.grown = Math.min(1, (s.grown || 0) + dt * 9);
        s.c = Math.max(s.c, 15 * smooth(0, 1, s.grown) + 16 * smooth(0, 55, out)); s.a = a; s.m += (clamp(m, -.62 * s.c, .62 * s.c) - s.m) * (1 - Math.exp(-dt * 60)); s.A = angle(a);
        const last = s.far * .66, loose = smooth(last, s.far, s.c + 30);
        s.L = fit(a, s.c, s.A, TIGHT); const g = glue(s), pull = g / s.L;                            // the tighter the bend, the harder it pulls at the glue
        if (pull > 1) s.c += Math.min(2600, 620 * Math.pow(pull - 1, 1.25)) * dt; if (s.c > last) s.go = 1; if (s.go) s.c += (240 + 3600 * loose) * dt;      // with a third left it gives up, faster and faster
        const most = curve(s.c, s.A, TIGHT)[0]; if (s.c - most < a) s.c += (a - (s.c - most)) / (1 - Math.cos(s.A));
        const slack = .60 * a + 96 * (1 - Math.exp(-a / 55)) + 16; if (!s.go && s.c > slack) s.c += (slack - s.c) * (1 - Math.exp(-dt * 9));
        s.L = fit(a, s.c, s.A, TIGHT); if (s.c >= s.far - 1) free(s);
      } else if (s.mode === 'loose') {      // let go early: it lies back down
        s.grown = 0; s.va = Math.min(s.va + 2600 * dt, 380 + s.a * 4.2); s.a = Math.max(0, s.a - s.va * dt); s.m *= Math.exp(-dt * 9); s.A = angle(s.a);
        const want = .56 * s.a + 62 * (1 - Math.exp(-s.a / 46)); s.c += (want - s.c) * (1 - Math.exp(-dt * 15)); s.L = fit(s.a, Math.max(s.c, 2), s.A, TIGHT);
        if (s.a < .6) { if (s.c > 4) { s.a = 0; } if (s.c < 1.5 && down(s)) { flat(s); say('lie', .5, s); } }
      } else if (s.mode === 'tease') {      // the edge comes up under a hovering pointer, or by itself
        s.a += (s.tease - s.a) * (1 - Math.exp(-dt * (s.quick || 12))); const want = s.a * .75 + 26 * (1 - Math.exp(-s.a / 9)) + 48 * (1 - Math.exp(-s.a / 60)); s.c += (want - s.c) * (1 - Math.exp(-dt * 14)); s.still = Math.abs(want - s.c) < .05 && Math.abs(s.tease - s.a) < .05; s.A = angle(s.a); s.m *= .9; s.L = fit(s.a, Math.max(s.c, 2), s.A, TIGHT);
        if (s.tease === 0 && s.a < .25) flat(s);
      } else if (s.mode === 'held') {
        s.vA += (-120 * (s.A - .10) - 12 * s.vA) * dt; s.A += s.vA * dt; s.L += (s.far * .42 - s.L) * (1 - Math.exp(-dt * 9)); s.m *= Math.exp(-dt * 12); s.c = s.far;
        const k = Math.exp(-dt * 10); s.off[0] *= k; s.off[1] *= k; s.off[2] *= k;
        // it hangs behind the hand and swings
        const g = rot(s.art.middle[0] - s.g[0], s.art.middle[1] - s.g[1], s.r), sp = Math.hypot(h.vx, h.vy), l = Math.hypot(...g) || 1, side = (g[0] * -h.vy + g[1] * h.vx) / l;
        s.spin += (side * .030 - s.spin * 7) * dt; s.r += s.spin * dt;
        for (const i of [0, 1]) { const want = clamp((i ? h.vy : h.vx) * .0000024, -.0026, .0026); s.sv[i] += (300 * (want - s.sway[i]) - 17 * s.sv[i]) * dt; s.sway[i] += s.sv[i] * dt; }
        const p = lift(h.x, h.y, HOLD); s.x = s.y = s.z = 0; const at = where(s, s.grip); s.x = p[0] + s.off[0] - at[0]; s.y = p[1] + s.off[1] - at[1]; s.z = HOLD + s.off[2] - at[2];
        if (s.wait > 0 && (s.wait -= dt) <= 0) land(s);
      } else if (s.mode === 'land') {       // touches at the far side first, and the hand's side comes down last
        s.t += dt; const D = .46, t = s.t / D, k = smooth(0, .42, t); s.x = lerp(s.from[0], s.to[0], k); s.y = lerp(s.from[1], s.to[1], k); s.z = s.from[2] * (1 - smooth(0, .46, t));
        s.A = lerp(s.from[3], .62, smooth(0, .3, t)) * (1 - .25 * smooth(.6, 1, t)); s.L = lerp(s.from[4], 88, smooth(0, .4, t)); const c = lerp(s.far, 0, Math.pow(smooth(.12, 1, t), .9)); s.c = c; s.sway[0] *= .9; s.sway[1] *= .9;
        const cx = Math.cos(s.phi), cy = Math.sin(s.phi); for (const b of s.bubbles) if (!b.up && (b.x - s.g[0]) * cx + (b.y - s.g[1]) * cy > c) b.up = 1; if (!s.pat && t > .4) { s.pat = 1; say('stick', 1, s); }
        if (t >= 1 && down(s)) { s.pat = 0; for (const b of s.bubbles) b.up = 1; flat(s); }
      } else if (s.mode === 'home') {
        s.t += dt; const t = clamp(s.t / (w.calm ? .01 : .62)), k = t * t * (3 - 2 * t); s.x = lerp(s.from[0], s.goal[0], k); s.y = lerp(s.from[1], s.goal[1], k); s.r = s.from[2] + turn(s.from[2], s.goal[2]) * k; s.z = 90 * Math.sin(Math.PI * Math.min(1, k)); s.c = 0; if (t >= 1) { flat(s); say('stick', .4, s); }
      }
      if (s.mode === 'peel' && s.c > near && s.c > 18) { s.tore = (s.tore || 0) + s.c - near; while (s.tore > 5.5) { s.tore -= 5.5; say('rip', clamp((s.c - near) / dt / 900, .12, 1), s); } }
    }
    function flat(s) { const r = s.riders; s.riders = []; s.on = null; for (const p of r) flat(p); s.mode = 'flat'; s.c = s.a = s.m = s.A = s.z = 0; s.va = 0; s.tease = 0; s.grown = 0; s.sway = [0, 0]; }

    function air(s, dt) {                    // the air caught under a sticker: a finger pushes it, and it leaves at the edge
      const h = w.hand, f = local(s, h.x, h.y);
      for (const b of s.bubbles) {
        if (b.up) { b.age = (b.age || 0) + dt; const left = b.gone ? 0 : 1 - smooth(5, 9, b.age); b.h += (left - b.h) * (1 - Math.exp(-dt * (b.gone ? 26 : 9))); if (b.age > 9.4) b.gone = 1; }      // left alone, the air finds its own way out
        if (w.rub === s && h.down) { const X = b.x - f[0], Y = b.y - f[1], d = Math.hypot(X, Y) || 1, R = b.R + 34; if (d < R) { const k = (R - d) * (1 - Math.exp(-dt * 40)); b.x += X / d * k; b.y += Y / d * k; } }
        if (!b.gone && b.up && s.art.sd(b.x, b.y) > -b.R * .55) { b.gone = 1; say('puff', b.R / 30, s); }
      }
      if (s.bubbles.some(b => b.gone && b.h < .01)) s.bubbles = s.bubbles.filter(b => !(b.gone && b.h < .01));
    }

    w.step = dt => {
      w.time += dt; const h = w.hand; if (h.px === undefined) { h.px = h.x; h.py = h.y; h.vx = h.vy = 0; }
      const k = 1 - Math.exp(-dt * 26); h.vx += ((h.x - h.px) / dt - h.vx) * k; h.vy += ((h.y - h.py) / dt - h.vy) * k; h.px = h.x; h.py = h.y;
      // pressing in the middle: once it moves, rub the air out if some lies ahead, or peel from the edge behind the hand. A long pull always peels
      if (w.rub && w.start) { const s = w.rub, p = w.start, X = h.x - p.x, Y = h.y - p.y, l = Math.hypot(X, Y); if (l > 9) { const d = rot(X / l, Y / l, -s.r), air = !w.rubbing && s.bubbles.some(b => { const x = b.x - p.a, y = b.y - p.b, on = x * d[0] + y * d[1], R = b.R + 14; return !b.gone && on > -R && on < 230 && Math.abs(x * d[1] - y * d[0]) < R; });
        if (air) w.rubbing = true; else if ((!w.rubbing || s.art.sd(...local(s, h.x, h.y)) > 170) && s.mode === 'flat' && settled(s)) take(s, p.a, p.b, d[0], d[1]); } }
      if (!w.rub) w.rubbing = false;
      if (w.start && w.start.wait && w.start.s.mode === 'flat' && settled(w.start.s)) { const p = w.start; p.wait = false; if (p.edge) take(p.s, p.a, p.b); else w.rub = p.s; }
      for (const s of list) { if (s.mode !== 'flat' && s.mode !== 'ride') { step(s, dt); if (s.riders.length) { if (s.mode === 'loose' || s.mode === 'land') s.m *= Math.exp(-dt * 14); ride(s, dt); } } if (s.bubbles.length) air(s, dt); }
      if (w.held && w.held.mode === 'held' && order.at(-1) !== list.indexOf(w.held)) top(w.held);
    };
    w.tease = (s, x, y, much, quick) => { if (s.mode === 'flat') { if (!much || over(s).length) return; choose(s, ...local(s, x, y)); s.c = s.a = 0; s.L = EASY; s.A = angle(0); s.mode = 'tease'; } if (s.mode === 'tease') { if (much !== s.tease) s.still = false; s.tease = much; s.quick = quick; } };
    w.fit = () => { for (const s of list) if (s.mode === 'land') s.to = keep(s, ...s.to); }; w.over = over; w.hit = hit; w.where = where; w.local = local; w.top = top; w.busy = () => !!w.held || list.some(s => (s.mode !== 'flat' && !(s.mode === 'tease' && s.still && s.tease) && s.mode !== 'ride') || s.bubbles.length);
    return w;
  }
  return { world, curve, fit, where, local, rot, lean, turn, smooth, clamp, lerp, DEPTH, HOLD };
})();
