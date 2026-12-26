// The six stickers, drawn in code. Each gets a picture, its outline with a white border, and a list of edge points.
window.makeArt = (() => {
  const BOX = 440, FINE = window.FINE || 1, PX = 768 * FINE, FIELD = 384, BORDER = 15, REACH = 48;      // units across, picture pixels, outline pixels, white border, how far the outline is known
  const K = PX / BOX, P = d => new Path2D(d), TAU = Math.PI * 2;
  const canvas = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const open = (c, k) => { const g = c.getContext('2d', { willReadFrequently: true }); g.setTransform(k, 0, 0, k, c.width / 2, c.height / 2); g.lineCap = g.lineJoin = 'round'; return g; };

  // one tile of even noise: every value from 0 to 1 used equally, so a shade turns into dots of the right number
  const N = 256, noise = new Float32Array(N * N);
  { let s = 11; const r = () => (s = Math.imul(s ^ s >>> 15, 1 | s), s ^= s + Math.imul(s ^ s >>> 7, 61 | s), s = s + 0x6D2B79F5 | 0, ((s ^ s >>> 14) >>> 0) / 4294967296); for (let i = 0; i < noise.length; i++) noise[i] = r(); }

  function pen(g) {
    const spare = canvas(PX), h = open(spare, K);
    const circle = (x, y, r, ry = r, a = 0) => { const p = new Path2D(); p.ellipse(x, y, r, ry, a, 0, TAU); return p; };
    const fill = (path, color) => { g.fillStyle = color; g.fill(typeof path === 'string' ? P(path) : path); };
    const line = (path, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.stroke(typeof path === 'string' ? P(path) : path); };
    // shading in dots, the way a print does it. `paint` lays down soft grey, the dots follow it
    function dots(clip, color, paint) {
      h.save(); h.setTransform(1, 0, 0, 1, 0, 0); h.clearRect(0, 0, PX, PX); h.restore(); h.save(); h.setTransform(g.getTransform()); h.clip(typeof clip === 'string' ? P(clip) : clip); paint(h); h.restore();
      const im = h.getImageData(0, 0, PX, PX), d = im.data, v = parseInt(color.slice(1), 16), r = v >> 16, gg = v >> 8 & 255, b = v & 255;
      for (let y = 0, i = 0; y < PX; y++) for (let x = 0; x < PX; x++, i += 4) {
        const a = d[i + 3]; if (!a) continue;
        const n = noise[((y / FINE | 0) % N) * N + (x / FINE | 0) % N], on = a / 255 - n; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = on > .12 ? 255 : on > 0 ? on / .12 * 255 : 0;
      }
      h.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(spare, 0, 0); g.restore();
    }
    const radial = (x, y, r0, r1, stops) => h => { const s = h.createRadialGradient(x, y, r0, x, y, r1); stops.forEach(([o, a]) => s.addColorStop(o, `rgba(0,0,0,${a})`)); h.fillStyle = s; h.fillRect(-BOX, -BOX, BOX * 2, BOX * 2); };
    const linear = (x0, y0, x1, y1, stops) => h => { const s = h.createLinearGradient(x0, y0, x1, y1); stops.forEach(([o, a]) => s.addColorStop(o, `rgba(0,0,0,${a})`)); h.fillStyle = s; h.fillRect(-BOX, -BOX, BOX * 2, BOX * 2); };
    return { g, circle, fill, line, dots, radial, linear };
  }

  const draw = {
    tangerine({ g, circle, fill, line, dots, radial }) {
      const R = 152; fill(circle(0, 0, R), '#f0641a'); dots(circle(0, 0, R), '#c63f0c', radial(-46, -56, 120, 226, [[0, 0], [1, .95]]));
      fill(circle(0, 0, R - 15), '#ffe8c4');
      const n = 10;
      for (let i = 0; i < n; i++) {
        g.save(); g.rotate(i / n * TAU + .16);
        const w = Math.PI / n, r0 = 17, r1 = R - 25, t = w - .045, x0 = r0 * Math.cos(t * .5), y0 = r0 * Math.sin(t * .5), x1 = r1 * Math.cos(t), y1 = r1 * Math.sin(t), c = 13;
        const s = new Path2D(); s.moveTo(x0, 0); s.quadraticCurveTo(x0, -y0, x0 + 6, -y0 - 2); s.lineTo(x1 - c, -y1 + c * .30); s.quadraticCurveTo(x1, -y1, r1 * Math.cos(t * .74), -r1 * Math.sin(t * .74)); s.arc(0, 0, r1, -t * .74, t * .74); s.quadraticCurveTo(x1, y1, x1 - c, y1 - c * .30); s.lineTo(x0 + 6, y0 + 2); s.quadraticCurveTo(x0, y0, x0, 0); s.closePath();
        fill(s, '#ff9226'); dots(s, '#ee5f12', radial(0, 0, 58, r1 + 14, [[0, 0], [1, .82]]));
        for (const [a, b, d, l] of [[.10, 52, 17, 3.4], [-.42, 74, 15, 3.2], [.50, 84, 13, 3], [-.05, 98, 14, 3.2]]) { g.save(); g.rotate(a * w); line(`M${b} 0h${d}`, '#ffc56e', l); g.restore(); }
        g.restore();
      }
      fill(circle(0, 0, 8), '#ffe8c4');
    },
    banana({ fill, line, dots, linear, radial, g }) {
      g.rotate(.30); g.translate(0, -14); g.scale(1.03, 1.03);
      const fruit = 'M-38 6C-44-52-40-116-16-150C-6-164 14-164 24-150C46-116 48-52 42 6L6 54Z', back = 'M-30-6C-66-18-104 2-122 46C-128 62-112 70-102 56C-90 36-70 26-46 34Z', side = 'M34-8C72-22 112-4 132 40C138 56 122 66 110 52C96 32 74 24 50 34Z';
      const body = 'M-46-2C-52 60-44 116-18 156C-14 163-13 170-14 178C-14 188 14 188 14 178C13 170 15 163 19 156C46 114 56 58 50-4C30 10 18 22 6 46C-6 22-24 8-46-2Z', front = 'M6 46C-6 22-24 8-46-2C-40-14-22-18-10-10C2-2 6 12 6 46Z';
      fill(fruit, '#fff0c6'); dots(fruit, '#e8bd74', linear(-20, 0, 60, 6, [[0, 0], [.35, .06], [1, .9]])); dots(fruit, '#d99b4c', linear(0, -50, 0, 34, [[0, 0], [1, .75]]));
      line('M-14-132C-24-98-26-60-22-26', '#ffffff', 7); line('M8-118C12-88 12-58 10-34', '#ecc988', 3.4);
      fill(back, '#fbd560'); dots(back, '#e59a1f', linear(-60, -4, -108, 60, [[0, .1], [1, .8]])); fill(side, '#fbd560'); dots(side, '#e59a1f', linear(50, -10, 118, 58, [[0, .1], [1, .85]]));
      fill(body, '#f8b91f'); dots(body, '#d9760f', linear(-10, 80, 56, 92, [[0, 0], [.45, .12], [1, .95]])); dots(body, '#d9760f', linear(0, -10, 0, 44, [[0, .5], [1, 0]]));
      line('M-24 34C-28 78-22 118-4 150', '#ffdf73', 7); line('M20 40C22 84 14 122 4 152', '#e2901a', 3.4);
      fill('M-15 170C-14 164 15 164 15 170C16 180 14 192 0 192C-14 192-16 180-15 170Z', '#4b2c1c');
    },
    onion({ g, fill, line, dots, radial, linear }) {
      g.translate(0, 8);
      const bulb = 'M0-172C6-150 14-128 40-112C104-74 146-32 146 30C146 100 84 146 0 146C-84 146-146 100-146 30C-146-32-104-74-40-112C-14-128-6-150 0-172Z';
      for (const [x, b] of [[-26, -14], [-9, -5], [9, 6], [26, 16]]) line(`M${x} 136Q${x + b * .3} 156 ${x + b} 168`, '#b98a63', 5);
      const at = (s, y = 0, w = 1) => { const p = new Path2D(); p.addPath(P(bulb), new DOMMatrix([s * w, 0, 0, s, 0, 30 * (1 - s) + y])); return p; };
      fill(at(1), '#7c1f4c'); dots(at(1), '#4d0d2d', linear(-20, -20, 150, 120, [[0, 0], [1, .95]])); line('M-118 34C-120-10-98-42-62-68', '#b4507f', 7);
      const rings = [[.875, '#fbe4ea'], [.800, '#c65a8d'], [.755, '#fbe4ea'], [.630, '#cf6c9a'], [.585, '#fbe4ea'], [.455, '#d681a8'], [.410, '#fbe4ea'], [.275, '#df98b8'], [.232, '#fbe4ea'], [.110, '#cf6c9a']];
      rings.forEach(([s, c], i) => { const p = at(s, i * 1.2, 1 - i * .012); fill(p, c); if (c === '#fbe4ea') dots(p, '#e3a0bb', linear(-40 * s, 0, 150 * s, 90 * s, [[0, 0], [.3, .05], [1, .85]])); });
    },
    egg({ g, fill, line, dots, radial, linear }) {
      g.rotate(-.16); g.translate(0, 6);
      const egg = 'M0-166C66-166 122-66 122 18C122 98 70 150 0 150C-70 150-122 98-122 18C-122-66-66-166 0-166Z', shell = 'M-121 2L-92 34L-66-6L-36 40L-6 0L24 44L54 4L84 38L121-2C122 4 122 11 122 18C122 98 70 150 0 150C-70 150-122 98-122 18Z';
      fill(egg, '#fff6e4'); dots(egg, '#e2bf8b', radial(-34, -66, 66, 208, [[0, 0], [.35, .08], [1, 1]]));
      { g.save(); g.translate(0, -9); g.clip(P(egg)); fill(shell, '#dbb27c'); g.restore(); }
      fill(shell, '#6fb3bd'); dots(shell, '#2f6f80', radial(-40, 10, 60, 190, [[0, 0], [.3, .10], [1, 1]]));
      for (const [x, y, r] of [[-70, 62, 5], [-44, 96, 3.5], [-22, 66, 3], [8, 112, 5.5], [30, 78, 3.5], [60, 104, 4], [76, 62, 5], [-86, 40, 2.6], [46, 130, 2.8], [-14, 130, 3], [-58, 118, 3], [96, 44, 3]]) fill(new Path2D(`M${x - r} ${y}a${r} ${r * .86} 0 1 0 ${2 * r} 0a${r} ${r * .86} 0 1 0 ${-2 * r} 0`), '#24596a');
      line('M-58-74C-46-104-32-122-14-134', '#ffffff', 12); line('M-98 56C-94 78-84 96-72 108', '#a9d8dd', 8);
    },
    prawn({ g, fill, line, dots, radial, linear }, foil) {
      // body: rings along an arc, thick at the head and thin at the tail
      const cx = 12, cy = 8, at = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r], A0 = -2.75, A1 = 1.72, n = 7, mid = 96;
      const wide = t => 64 * Math.pow(1 - t, .55) * (1 - .15 * t) + 17, rad = t => mid + 6 * Math.sin(t * 3);
      for (const [x0, y0, x1, y1, x2, y2] of [[-104, -58, -150, -120, -70, -164], [-104, -52, -178, -90, -166, -150]]) line(`M${x0} ${y0}C${x1} ${y1} ${x2 - 30} ${y2} ${x2 + 60} ${y2 + 4}`, '#e2503f', 4.5);
      { const [x, y] = at(A1 + .06, rad(1)); g.save(); g.translate(x, y); g.rotate(A1 + Math.PI / 2 + .12);
        for (const [r, l] of [[-.62, 66], [.66, 62], [-.2, 78], [.24, 76]]) { g.save(); g.rotate(r); const f = `M-2-7C${l * .4}-20 ${l}-18 ${l} 0C${l} 18 ${l * .4} 20-2 7Z`; fill(f, '#f4664f'); dots(f, '#b9251f', linear(0, 0, l, 0, [[0, .9], [.7, .1], [1, 0]])); line(`M10 0H${l - 16}`, '#ffb39d', 3); g.restore(); } g.restore(); }
      for (let i = 0; i < 6; i++) { const t = .12 + i * .115, a = A0 + (A1 - A0) * t, [x, y] = at(a, rad(t) - wide(t) * .42), [u, v] = at(a + .20, rad(t) - wide(t) * .5 - 30 + i * 2.4); line(`M${x} ${y}Q${(x + u) / 2 + 6} ${(y + v) / 2} ${u} ${v}`, '#e2503f', 7); }
      const ring = (t0, t1, b) => { const p = new Path2D(), m = 14, o = [], q = []; for (let i = 0; i <= m; i++) { const t = t0 + (t1 - t0) * i / m, a = A0 + (A1 - A0) * t, w = wide(t) * .5, k = Math.sin(i / m * Math.PI) * b; o.push(at(a, rad(t) + w + k)); q.push(at(a, rad(t) - w)); } p.moveTo(...o[0]); o.slice(1).forEach(v => p.lineTo(...v)); q.reverse().forEach(v => p.lineTo(...v)); p.closePath(); return p; };
      for (let i = n - 1; i >= 1; i--) { const t0 = .07 + (i - 1) * .93 / (n - 1), t1 = Math.min(1, t0 + .93 / (n - 1) + .022), p = ring(t0, t1, 4); fill(p, '#ff8a70'); foil(p, i); dots(p, '#d8402f', h => { const a = A0 + (A1 - A0) * t1, b = A0 + (A1 - A0) * (t0 + .02), [x0, y0] = at(a, mid), [x1, y1] = at(b, mid); const s = h.createLinearGradient(x0, y0, x1, y1); s.addColorStop(0, 'rgba(0,0,0,.95)'); s.addColorStop(.42, 'rgba(0,0,0,.12)'); s.addColorStop(1, 'rgba(0,0,0,0)'); h.fillStyle = s; h.fillRect(-300, -300, 600, 600); }); }
      const head = 'M-60-96C-92-104-134-84-160-36C-166-26-156-20-146-24C-150-8-138 4-120 6C-96 8-74 0-56-22C-44-40-44-74-60-96Z';
      fill(head, '#ff8a70'); foil(P(head), 0); dots(head, '#d8402f', linear(-130, -70, -84, 14, [[0, 0], [.45, .08], [1, .95]]));
      line('M-134-40C-120-62-102-76-84-80', '#ffd5c6', 7); g.fillStyle = '#2a1020'; g.beginPath(); g.arc(-110, -40, 10, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-113, -43.5, 3.2, 0, TAU); g.fill();
    },
    apple({ g, fill, line, dots, radial, linear, circle }) {
      g.translate(0, 12);
      const body = 'M0-100C-34-128-92-128-124-92C-160-50-152 26-118 84C-94 124-60 150-28 146C-14 144-8 140 0 140C8 140 14 144 28 146C60 150 94 124 118 84C152 26 160-50 124-92C92-128 34-128 0-100Z';
      line('M2-96C0-122 6-144 22-162', '#4b2c1c', 13); const leaf = 'M16-124C28-166 74-184 118-170C108-128 62-106 16-124Z'; fill(leaf, '#4f8f3c'); dots(leaf, '#1f5a35', linear(60, -160, 70, -112, [[0, 0], [1, .95]])); line('M26-128C52-140 78-152 100-162', '#8fbf62', 4);
      fill(body, '#df2f2b'); dots(body, '#8c0f2c', radial(-44, -36, 74, 224, [[0, 0], [.35, .10], [1, 1]])); dots(body, '#8c0f2c', radial(0, -112, 4, 54, [[0, 1], [1, 0]]));
      dots(body, '#ff7a4d', radial(-66, -34, 0, 74, [[0, .62], [1, 0]])); line('M-108-20C-112-50-98-76-74-88', '#ffd9c4', 13); fill(circle(-104, 12, 6.5), '#ffd9c4');
      for (const [x, y] of [[-30, 40], [22, 66], [62, 10], [-64, 72], [6, 6], [84, 58], [-8, 104], [46, -46], [36, 112], [-84, 40], [98, -20]]) fill(circle(x, y, 2.6), '#ffb27a');
    },
  };

  // distance to the nearest set pixel, exact (Felzenszwalb and Huttenlocher)
  function near(f, n) {
    const a = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
    const run = (o, step) => { for (let i = 0; i < n; i++) a[i] = f[o + i * step]; let k = 0; v[0] = 0; z[0] = -1e20; z[1] = 1e20; for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (a[q] + q * q - a[r] - r * r) / (2 * q - 2 * r); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = 1e20; } k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = v[k]; f[o + q * step] = (q - r) * (q - r) + a[r]; } };
    for (let x = 0; x < n; x++) run(x, n); for (let y = 0; y < n; y++) run(y * n, 1);
    for (let i = 0; i < f.length; i++) f[i] = Math.sqrt(f[i]); return f;
  }
  // the distance to an outline that is only known roughly: `rough(i)` is right near the line, negative inside. Starting from parts of a pixel keeps the cut smooth
  const field = (rough, n) => { const i = new Float64Array(n * n), o = new Float64Array(n * n), f = new Float32Array(n * n); for (let k = 0; k < i.length; k++) { const e = rough(k); i[k] = e <= -1 ? 1e12 : Math.min(0, e) ** 2; o[k] = e >= 1 ? 1e12 : Math.max(0, e) ** 2; } near(i, n); near(o, n); for (let k = 0; k < f.length; k++) f[k] = o[k] - i[k]; return f; };
  function soften(f, n, times) { for (let q = 0; q < times; q++) for (const s of [1, n]) { const g = f.slice(); for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const i = y * n + x; f[i] = (g[i - s] + 2 * g[i] + g[i + s]) / 4; } } return f; }

  function one(name) {
    const art = canvas(PX), g = open(art, K), shine = canvas(FIELD), sg = open(shine, FIELD / BOX);
    const foil = (path, i) => { sg.fillStyle = `rgb(0,${255},${40 + i * 30})`; sg.fill(path); };
    g.save(); draw[name](pen(g), foil); g.restore();
    // the outline: the drawing, grown by the border, with tight corners filled in
    const n = FIELD, k = n / BOX, small = canvas(n), s = small.getContext('2d', { willReadFrequently: true }); s.drawImage(art, 0, 0, n, n); const a = s.getImageData(0, 0, n, n).data;
    const plug = name === 'prawn' ? [12, 20, 62] : [0, 0, 0];      // a cutter leaves no hole in the middle
    const part = v => v < 1 ? 2 : v > 254 ? -2 : .5 - v / 255, grown = field(i => Math.min(part(a[i * 4 + 3]), (Math.hypot((i % n + .5) / k - BOX / 2 - plug[0], ((i / n | 0) + .5) / k - BOX / 2 - plug[1]) - plug[2]) * k), n), wide = field(i => grown[i] - (BORDER + 26) * k, n), edge = soften(field(i => wide[i] + 26 * k, n), n, 9);
    const aux = new Float32Array(n * n * 4), sh = sg.getImageData(0, 0, n, n).data;
    for (let i = 0; i < n * n; i++) { aux[i * 4] = Math.max(-REACH, Math.min(REACH, edge[i] / k)); aux[i * 4 + 1] = sh[i * 4 + 3] / 255; aux[i * 4 + 2] = sh[i * 4 + 2] / 255; aux[i * 4 + 3] = 1; }
    const sd = (x, y) => { const past = Math.hypot(Math.max(0, Math.abs(x) - BOX / 2), Math.max(0, Math.abs(y) - BOX / 2)); x = Math.max(0, Math.min(n - 1.001, (x + BOX / 2) * k - .5)); y = Math.max(0, Math.min(n - 1.001, (y + BOX / 2) * k - .5)); const i = x | 0, j = y | 0, u = x - i, v = y - j, o = j * n + i; return ((edge[o] * (1 - u) + edge[o + 1] * u) * (1 - v) + (edge[o + n] * (1 - u) + edge[o + n + 1] * u) * v) / k + past; };
    // points round the edge, by walking out from the middle and then along it
    const pts = []; for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const e = edge[y * n + x]; if (e <= 0 && e > -1.2 && (x + y) % 2 === 0) { const X = (x + .5) / k - BOX / 2, Y = (y + .5) / k - BOX / 2, h = 1.5, gx = sd(X + h, Y) - sd(X - h, Y), gy = sd(X, Y + h) - sd(X, Y - h), l = Math.hypot(gx, gy) || 1, e2 = sd(X, Y); pts.push([X - gx / l * e2, Y - gy / l * e2]); } }
    let mx = 0, my = 0, c = 0; for (let y = 0; y < n; y += 3) for (let x = 0; x < n; x += 3) if (edge[y * n + x] < 0) { mx += x; my += y; c++; }
    const middle = [mx / c / k - BOX / 2, my / c / k - BOX / 2];
    return { name, art, aux, n, sd, pts, middle, box: BOX, reach: REACH, clear: { prawn: [-110, -40, 60] }[name] };      // clear: no air gets caught over an eye
  }
  return { BOX, REACH, names: ['tangerine', 'egg', 'banana', 'onion', 'prawn', 'apple'], one };
})();
