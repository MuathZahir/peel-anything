// The table as it starts, and who lives under the apple. Used by the page and by the film.
window.HOLE = [806, 1086, 62];
window.makeTable = () => {
  const PLACES = { tangerine: [318, 282, -.10], egg: [756, 286, .10], banana: [316, 672, -.06], onion: [762, 662, .07], prawn: [318, 1076, .05], apple: [756, 1070, -.06] };
  const names = makeArt.names, arts = window.ART || (window.ART = names.map(makeArt.one)), world = Peel.world(arts, names.map(n => PLACES[n]));
  world.by = Object.fromEntries(world.list.map(s => [s.art.name, s])); return world;
};
window.makeWorm = world => {
  const [X, Y, R] = HOLE, { clamp, smooth } = Peel, spots = []; for (let i = 0; i < 24; i++) { const r = Math.sqrt((i + .5) / 24) * R * .8, a = i * 2.39996; spots.push([X + r * Math.cos(a), Y + r * Math.sin(a)]); }
  const w = { open: 0, rise: 1, lid: 1, look: [0, 0], awake: 0, seen: 0, blink: 0, next: 3, aim: [0, 0], hold: 0, script: null, bare: 0 };
  const covered = (x, y) => world.list.some(s => { if (['held', 'home'].includes((s.on || s).mode)) return false; const q = Peel.local(s, x, y); if (s.art.sd(...q) > 0) return false; if (s.c <= 0) return true; return (q[0] - s.g[0]) * Math.cos(s.phi) + (q[1] - s.g[1]) * Math.sin(s.phi) > s.c; });
  w.cover = () => world.list.find(s => s.mode === 'flat' && s.art.sd(...Peel.local(s, X, Y)) < -20);
  w.step = dt => {
    const bare = spots.filter(p => !covered(...p)).length / spots.length, h = world.hand, near = (a, k) => 1 - Math.exp(-dt * k); w.bare = bare;
    w.open += (smooth(.0, .55, bare) - w.open) * near(0, 7);
    if (bare > .30) w.seen += dt; else if (bare < .02) { w.seen = 0; if (!w.peek) w.awake = 0; }
    if (w.seen > 1.15) w.awake = 1; if (w.peek) w.awake = 1;                                                             // the light wakes it up
    const dx = h.x - X, dy = h.y - Y, d = Math.hypot(dx, dy) || 1, shy = !w.script && !world.held && bare > .5 && d < R * 1.5 && h.x > 0;
    w.rise += ((shy ? 0 : 1) - w.rise) * near(0, shy ? 16 : 3.5);
    w.hold -= dt; const want = w.script?.look || [dx / d * Math.min(1, d / 120), dy / d * Math.min(1, d / 120)];
    if (w.hold < 0 && Math.hypot(want[0] - w.aim[0], want[1] - w.aim[1]) > .12) { w.aim = want; w.hold = w.script?.look ? 0 : .22; }         // eyes move in jumps
    for (const i of [0, 1]) w.look[i] += (w.aim[i] - w.look[i]) * near(0, 26);
    w.next -= dt; if (w.next < 0 && !w.script) { w.blink = .17; w.next = 2.4 + (Math.sin(world.time * 91) + 1) * 1.6; } w.blink = Math.max(0, w.blink - dt);
    const lids = w.blink > 0 ? 1 : !w.awake ? 1 : w.script?.lid ?? (w.peek ? .16 : shy ? .55 : .34); w.lid += (lids - w.lid) * near(0, w.blink > 0 ? 45 : w.lid > .9 && w.seen < 2.2 && !w.peek ? 5 : 22);
  };
  w.busy = () => w.bare > 0 || w.open > .003; return w;
};
