// Every sound is worked out here, nothing is recorded. Glue, a pop, a pat and a puff of air, all quiet.
window.peelSound = (() => {
  let grain; const hiss_ = ctx => { if (grain && grain.sampleRate === ctx.sampleRate) return grain; const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0); let s = 7; for (let i = 0; i < d.length; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; d[i] = s / 2147483648; } return grain = b; };
  const env = (ctx, out, t, peak, up, down) => { const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + up); g.gain.exponentialRampToValueAtTime(.0001, t + up + down); g.connect(out); return g; };
  const hiss = (ctx, out, t, { kind = 'bandpass', freq, to = freq, q = 1, peak, up = .001, down, at = 0 }) => { const s = ctx.createBufferSource(); s.buffer = hiss_(ctx); const f = ctx.createBiquadFilter(); f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(freq, t); if (to !== freq) f.frequency.exponentialRampToValueAtTime(to, t + up + down); s.connect(f); f.connect(env(ctx, out, t, peak, up, down)); s.start(t, at % 1.8); s.stop(t + up + down + .02); };
  const tone = (ctx, out, t, { from, to = from, glide = .03, peak, up = .002, down }) => { const o = ctx.createOscillator(); o.frequency.setValueAtTime(from, t); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, t + glide); o.connect(env(ctx, out, t, peak, up, down)); o.start(t); o.stop(t + up + down + .02); };
  let n = 0; const any = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; };
  return (ctx, out, t, what, much) => {
    if (what === 'rip') { const a = any(), b = any(); hiss(ctx, out, t + a * .006, { freq: 1500 + b * 1900 + much * 1500, q: 1.3 + a, peak: .036 + .070 * much, up: .0015, down: .010 + .022 * (1 - much) + b * .008, at: a * 1.7 }); if (b > .72) hiss(ctx, out, t, { kind: 'lowpass', freq: 620, peak: .05 * (.4 + much), down: .018, at: b }); }
    if (what === 'pop') { tone(ctx, out, t, { from: 210, to: 430, glide: .035, peak: .10, down: .055 }); hiss(ctx, out, t, { freq: 2400, to: 900, q: .8, peak: .13, down: .06 }); }
    if (what === 'stick') { tone(ctx, out, t, { from: 128, to: 74, glide: .06, peak: .22 * much, up: .004, down: .10 }); hiss(ctx, out, t, { kind: 'lowpass', freq: 1500, to: 400, peak: .16 * much, up: .003, down: .06 }); }
    if (what === 'lie') { tone(ctx, out, t, { from: 118, to: 80, peak: .09, up: .004, down: .07 }); hiss(ctx, out, t, { kind: 'lowpass', freq: 900, peak: .07, up: .004, down: .05 }); }
    if (what === 'pat') { tone(ctx, out, t, { from: 140, to: 82, glide: .04, peak: .20, up: .003, down: .075 }); hiss(ctx, out, t, { kind: 'lowpass', freq: 1100, peak: .10, up: .002, down: .035 }); }
    if (what === 'puff') hiss(ctx, out, t, { freq: 900, to: 2600, q: 1.1, peak: .075 * (.6 + much * .5), up: .014, down: .085, at: any() });
  };
})();
