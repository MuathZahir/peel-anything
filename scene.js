// Draws one moment of the table: the sheet, the stickers as they lie or bend, their shadows, and the hole. WebGL 2, no library.
window.createStage = (canvas, opts = {}) => {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: !!opts.keep, powerPreference: 'high-performance' }); if (!gl) throw new Error('no WebGL 2');
  const SHEET = [540, 675, 446, 590], HOLE = opts.hole, LIGHTS = opts.lights || 28, DEPTH = Peel.DEPTH;

  const HEAD = `#version 300 es
precision highp float; precision highp int;
uniform vec2 uRes, uEye, uAt; uniform float uScale;
vec4 toClip(vec3 p){ float w = 1. - p.z / ${DEPTH.toFixed(1)}; vec2 q = ((uEye - uAt) * w + p.xy - uEye) * uScale * 2. / uRes; return vec4(q.x, -q.y, 0., w); }
float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float soft(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
`;
  // the bend, the same lines as curve() in peel.js
  const BEND = `
in vec2 aAt; uniform vec4 uPose, uFold; uniform vec3 uGrab, uSway; uniform vec4 uSpan; uniform vec2 uGrip; uniform float uLean;
out vec2 vQ; centroid out float vS; out float vTh, vZ; out vec3 vN;
vec3 bend(){
  float c = uFold.x, A = uFold.y, L = uFold.z, pad = 16.; vec2 d = vec2(cos(uGrab.z), sin(uGrab.z)), e = vec2(-d.y, d.x);
  float top = max(c - uSpan.x + pad, .001), s = aAt.x < 0. ? mix(0., c - uSpan.y - pad, -aAt.x) : top * (exp(2.6 * aAt.x) - 1.) / (exp(2.6) - 1.), u = c - s, v = mix(uSpan.z - pad, uSpan.w + pad, aAt.y);
  vQ = uGrab.xy + d * u + e * v; vS = s; float X = u, Z = 0., th = 0., k = v;
  if (s > 0. && abs(A) > 1e-4) {
    float over = max(0., s - uFold.w), b = s - over, h = A * .5, s0 = sin(h), t0 = cos(h), o = atanh(clamp(t0, -.999999, .999999)) + b / L, sc = sign(h) / cosh(min(o, 40.)), tn = tanh(min(o, 40.)), C = b - 2. * L * (tn - t0), N = 2. * L * (s0 - sc);
    X = c - (cos(A) * C + sin(A) * N); Z = sin(A) * C - cos(A) * N; th = A - 4. * atan(tan(h * .5) * exp(-b / L)); if (over > 0.) { th = uSway.z; X -= over * cos(th); Z += over * sin(th); }
    float t = s / max(c, 1.); k += over > 0. ? uLean + over * clamp(2. * uLean / max(c, 1.), -.7, .7) : uLean * (t < 1. ? t * t : 2. * t - 1.);
  }
  float tn_ = th + .30 * smoothstep(.0, 1.4, A) * smoothstep(0., 1., s / max(top, 90.)); vec3 n = vec3(d * sin(tn_), cos(tn_));      // paper that has been bent keeps a little curl, so its light changes all the way to the edge
   vec2 q = uGrab.xy + d * X + e * k; float w = length(uSway.xy);
  if (w > 1e-7) { vec2 a = uSway.xy / w; float r = dot(q - uGrip, a); Z += .5 * w * r * r; n.xy -= a * w * r * n.z; }
  float cr = cos(uPose.z), sr = sin(uPose.z); mat2 R = mat2(cr, sr, -sr, cr); vTh = th; vZ = Z + uPose.w; vN = normalize(vec3(R * n.xy, n.z));
  return vec3(uPose.xy + R * q, vZ);
}`;
  const AUX = `uniform sampler2D tAux; const float BOX = ${makeArt.BOX.toFixed(1)}; float edge(vec2 q){ return texture(tAux, q / BOX + .5).r; }`;
  const LIGHT = `const vec3 L = vec3(-.4205, -.5507, .7210);
uniform sampler2D tShade; vec3 shaded(vec3 c, float k){ return c * mix(vec3(1), vec3(.43, .44, .50), k); }`;

  const SHADERS = {
    sticker: [HEAD + BEND + `out vec3 vP; void main(){ vP = bend(); gl_Position = toClip(vP); }`, HEAD + AUX + LIGHT + `
in vec2 vQ; centroid in float vS; in float vTh, vZ; in vec3 vN, vP; out vec4 o;      // centroid: a pixel on the crease asks where it is really covered, so neither half skips it
 uniform sampler2D tArt; uniform vec4 uAir[3]; uniform vec4 uPose, uFold; uniform float uPart;
float window_(vec3 r){ vec3 a = normalize(cross(L, vec3(0, 1, 0))), b = cross(a, L); if (dot(r, L) < 0.) return 0.; vec2 p = vec2(dot(r, a), dot(r, b)); vec2 e = smoothstep(vec2(.25, .44), vec2(.10, .24), abs(p)); return e.x * e.y; }
void main(){
  if (uPart > .5 && (uPart < 1.5 ? vS > 0. : vS <= 0.)) discard; if (uPart > 2.5 && (uPart < 3.5) != gl_FrontFacing) discard;
  float sd = edge(vQ), fw = max(fwidth(sd), .001), a = clamp(.5 - sd / fw, 0., 1.), low = 1. - smoothstep(1., 9., vZ);
  float cr = cos(uPose.z), sr = sin(uPose.z); vec2 lit = vec2(-cr * .6 - sr * .8, sr * .6 - cr * .8);           // toward the light, in the sticker's own directions
  float under = max(0., edge(vQ + lit * 3.)), rim = (.30 * exp(-under / 2.2) + .16 * exp(-under / 7.)) * low * step(-1., sd);
  if (a <= 0. && rim < .004) discard;
  vec3 n = normalize(vN), V = normalize(vec3(uEye, ${DEPTH.toFixed(1)}) - vP); bool front = gl_FrontFacing; vec4 art = texture(tArt, vQ / BOX + .5); vec2 aux = texture(tAux, vQ / BOX + .5).gb;
  float bump = 0.; vec2 g = vec2(0); if (low > 0.) for (int i = 0; i < 3; i++) { vec4 b = uAir[i]; if (b.w <= 0.) continue; vec2 e = (vQ - b.xy) / b.z; float r = dot(e, e); if (r < 1.) { g += e * 4. * (1. - r) * .46 * b.w; bump = max(bump, (1. - r) * b.w); } }
  if (bump > 0.) n = normalize(n + vec3(mat2(cr, sr, -sr, cr) * g, 0.));
  vec3 col; float shade = texture(tShade, gl_FragCoord.xy / uRes).r * (1. - smoothstep(1., 8., vZ)); if (uPart > .5) shade *= (1. - smoothstep(0., 14., vS)) * smoothstep(1.3, 2.1, uFold.y);      // a sticker that is being peeled shades only the part still down
  if (front) {
    float d = (dot(n, L) + .30) / (L.z + .30), spec = window_(reflect(-V, n));
    vec3 ink = mix(vec3(.992, .988, .975), art.rgb / max(art.a, .001), art.a);
    if (aux.x > .02) {                                                             // rainbow foil: the colour depends on the slope
      float ph = n.x * 2.3 + n.y * 1.9 + vQ.x * .0034 - vQ.y * .0046 + aux.y * 1.7 + dot(vP.xy, vec2(.0021, -.0016)), gl = hash(floor(vQ * .9)); vec3 r = .5 + .5 * cos(6.2832 * (ph + vec3(0., .33, .67)));
      float li = dot(ink, vec3(.3, .55, .15)), bent = smoothstep(.02, .42, length(n.xy)); r = mix(vec3(.80), r, .62 + .38 * bent); ink = mix(ink, mix(vec3(li), vec3(1), .42) * (.50 + .72 * r), (.58 + .34 * bent) * aux.x); ink += aux.x * (.10 + .5 * spec) * step(.93, fract(gl * 7. + ph * 1.6)); spec *= 1.25;
    }
    col = ink * mix(.48, 1., clamp(d, 0., 1.12)); col *= 1. - .30 * smoothstep(.5, 1.9, vTh); col += spec * vec3(1., .985, .95) * (.26 + .12 * art.a);
    if (bump > 0.) col *= 1. - .10 * smoothstep(0., .3, bump) * (1. - smoothstep(.3, .8, bump));
    col += .05 * smoothstep(-3.2, -1.2, sd) * (1. - smoothstep(-1.2, -.2, sd));
  } else {
    n = -n; float d = (dot(n, L) + .62) / (L.z + .62), f = soft(vQ * vec2(.55, .10)) * .5 + soft(vQ.yx * vec2(.35, .07) + 9.) * .5;
    col = vec3(.985, .972, .945) * (1. - .028 * f - .014 * hash(floor(vQ * 1.6))); col = mix(col, col * mix(vec3(1), art.rgb / max(art.a, .001), .5), .11 * art.a);
    col *= mix(.36, 1.0, clamp(d, 0., 1.1)); col += .10 * window_(reflect(-V, n)); col = mix(col, col * vec3(1.03, .985, .93), .5 * (1. - smoothstep(.5, 1., d)));
    col *= 1. - .10 * smoothstep(-1.9, -.4, sd);
  }
  col = shaded(col, shade); o = vec4(col * a, a + (1. - a) * rim); o.rgb += vec3(.02, .06, .06) * (1. - a) * rim;
}`],
    shadow: [HEAD + BEND + `flat out float vW; void main(){ vec3 p = bend(); float i = float(gl_InstanceID), r = sqrt((i + .5) / ${LIGHTS}.) * .34, a = i * 2.39996; p.xy += p.z * (vec2(.40, .52) + r * vec2(cos(a), sin(a))); vW = 1. / ${LIGHTS}.; gl_Position = toClip(vec3(p.xy, 0.)); }`, HEAD + AUX + `
in vec2 vQ; centroid in float vS; in float vTh, vZ; in vec3 vN; flat in float vW; out vec4 o; void main(){ float sd = edge(vQ), f = max(fwidth(sd), .001); o = vec4(clamp(.5 - sd / f, 0., 1.) * vW * smoothstep(.4, 5., vZ) / (1. + vZ / 620.)); }`],
    blur: [`#version 300 es
in vec2 aAt; out vec2 vU; void main(){ vU = aAt; gl_Position = vec4(aAt * 2. - 1., 0., 1.); }`, `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D tMap; uniform vec2 uStep; void main(){ o = texture(tMap, vU) * .30 + (texture(tMap, vU + uStep * 1.3) + texture(tMap, vU - uStep * 1.3)) * .25 + (texture(tMap, vU + uStep * 3.) + texture(tMap, vU - uStep * 3.)) * .10; }`],
    table: [`#version 300 es
in vec2 aAt; void main(){ gl_Position = vec4(aAt * 2. - 1., 0., 1.); }`, HEAD + `out vec4 o;
float box(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
void main(){
  vec2 p = (vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y) - uRes * .5) / uScale + uAt, c = vec2(${SHEET[0]}., ${SHEET[1]}.), b = vec2(${SHEET[2]}., ${SHEET[3]}.);
  float light = dot(p - c, vec2(-.60, -.80)) / 900., px = 1. / uScale;
  vec3 desk = vec3(.945, .902, .835) * (1. + .055 * light) * (1. - .010 * hash(floor(p * 1.1)) - .016 * soft(p * .02) - .012 * soft(p * vec2(.3, .012)));
  float d = box(p - c, b, 30.), s1 = box(p - c - vec2(3., 5.), b, 30.), s2 = box(p - c - vec2(12., 18.), b, 34.);
  desk *= mix(vec3(1), vec3(.45, .40, .36), .42 * exp(-max(s1, 0.) / 4.) + .20 * (1. - smoothstep(-14., 44., s2)));
  vec3 sheet = vec3(.645, .775, .728) * (1. + .075 * light) * (1. - .016 * soft(p * vec2(.05, .6)) - .010 * hash(floor(p * 1.3)));
  float sheen = smoothstep(.0, .30, light) * smoothstep(.62, .34, light); sheet += .030 * sheen;
  sheet += .10 * smoothstep(-3.4, -1.4, d) * smoothstep(.2, -.9, d);
  vec2 q = p - vec2(540., ${SHEET[1] + SHEET[3] - 34}.); vec3 inks[6] = vec3[6](vec3(.96, .45, .11), vec3(.44, .70, .74), vec3(.97, .73, .13), vec3(.49, .12, .30), vec3(1., .54, .44), vec3(.87, .18, .17));
  for (int i = 0; i < 6; i++) { float r = length(q - vec2((float(i) - 2.5) * 25., 0.)) - 7.; sheet = mix(sheet, inks[i] * .97, clamp(.5 - r / px, 0., 1.)); }
  for (int i = 0; i < 4; i++) { vec2 m = abs(p - c) - b + 32.; m = vec2(sign(p.x - c.x) * (i % 2 == 0 ? -1. : 1.) > 0. ? 99. : m.x, sign(p.y - c.y) * (i < 2 ? -1. : 1.) > 0. ? 99. : m.y); float k = min(max(abs(m.x), abs(m.y) - 9.), max(abs(m.y), abs(m.x) - 9.)) - .75; sheet = mix(sheet, sheet * .62, clamp(.5 - k / px, 0., 1.)); }
  o = vec4(mix(desk, sheet, clamp(.5 - d / px, 0., 1.)), 1.);
}`],
    slot: [HEAD + `in vec2 aAt; uniform vec4 uPose; out vec2 vQ; void main(){ vQ = (aAt - .5) * ${makeArt.BOX.toFixed(1)}; float c = cos(uPose.z), s = sin(uPose.z); gl_Position = toClip(vec3(uPose.xy + mat2(c, s, -s, c) * vQ, 0.)); }`, HEAD + AUX + `
in vec2 vQ; out vec4 o; uniform vec4 uPose; void main(){ float sd = edge(vQ), px = max(fwidth(sd), .001), cr = cos(uPose.z), sr = sin(uPose.z); vec2 l = vec2(-cr * .6 - sr * .8, sr * .6 - cr * .8);
  float cut = clamp(1.1 - abs(sd) / max(px, 1.), 0., 1.), lip = clamp(1.1 - abs(edge(vQ + l * 2.)) / max(px, 1.1), 0., 1.), in_ = clamp(.5 - sd / px, 0., 1.);
  vec4 c = vec4(vec3(1), .10 * in_); c = mix(c, vec4(vec3(1), .42), lip * .8); c = mix(c, vec4(.13, .26, .24, .50), cut); o = vec4(c.rgb * c.a, c.a); }`],
    hole: [HEAD + `in vec2 aAt; uniform vec4 uHole; out vec2 vP; void main(){ vP = (aAt - .5) * 2.5 * uHole.z; gl_Position = toClip(vec3(uHole.xy + vP, 0.)); }`, HEAD + LIGHT + `
in vec2 vP; out vec4 o; uniform vec4 uHole, uWorm; uniform vec2 uLook; uniform float uT;
vec3 ball(vec2 p, float r, vec3 c, float k){ vec2 q = p / r; float z = sqrt(max(0., 1. - dot(q, q))); float d = max(0., dot(vec3(q, z), normalize(vec3(-.5, -.62, .62)))); return c * mix(vec3(.30, .26, .34), vec3(1.05), d) * k + .16 * k * pow(max(0., dot(vec3(q, z), normalize(vec3(-.36, -.44, .82)))), 26.); }
void main(){
  float px = 1. / uScale, H = uHole.z, r = length(vP), open = uWorm.x, rise = uWorm.y, lid = uWorm.z, in_ = clamp(.5 - (r - H) / px, 0., 1.);
  float lipA = clamp(.5 - (r - H - 3.) / px, 0., 1.) * (1. - in_); vec2 l = normalize(vec2(-.6, -.8));
  vec3 col = mix(vec3(.055, .030, .034), vec3(.20, .115, .095), smoothstep(-.4, 1.1, dot(vP, -l) / H) * (.25 + .75 * open)); col *= mix(.55, 1., smoothstep(H, H * .7, length(vP + l * -9.) ));
  float s = mix(.72, 1., rise), dim = mix(.10, 1., open) * mix(.55, 1., rise); vec2 c = vec2(0., mix(20., 5., rise)) + uLook * 3.;
  vec3 skin = vec3(.80, .84, .34);
  for (int i = 2; i >= 0; i--) { float R = (46. - float(i) * 3.) * s; vec2 q = vP - c - vec2(float(i) * 9., float(i) * 19.) * s; float e = length(q) - R; col = mix(col, ball(q, R, skin * (1. - .20 * float(i)), dim * (1. - .22 * float(i))), clamp(.5 - e / px, 0., 1.)); if (i > 0) col *= 1. - .35 * clamp(1. - abs(length(vP - c - vec2(float(i - 1) * 9., float(i - 1) * 19.) * s) - R - 2.) / 6., 0., 1.); }
  for (int i = 0; i < 2; i++) {
    float sx = i == 0 ? -1. : 1., R = 17.5 * s; vec2 q = vP - c - vec2(sx * 18.2, -8.) * s - uLook * 5. * s; float e = length(q) - R; float in2 = clamp(.5 - e / px, 0., 1.); if (in2 <= 0.) continue;
    vec3 w = ball(q, R, vec3(1., .985, .95), mix(.50, 1., open) * mix(.7, 1., rise)); w += .16 * open; vec2 pq = q - uLook * 7.6 * s; w = mix(w, vec3(.05, .03, .05), clamp(.5 - (length(pq) - 7.6 * s) / px, 0., 1.)); w = mix(w, vec3(1), .95 * clamp(.5 - (length(pq + vec2(2.6, 3.0) * s) - 2.1 * s) / px, 0., 1.));
    float cut = mix(-R * 1.1, R * 1.1, lid) + .10 * q.x * sx * (1. - lid), k = clamp(.5 + (cut - q.y) / px, 0., 1.); vec3 lc = ball(q, R, skin * .93, dim); lc = mix(lc, lc * .42, clamp(1.2 - abs(q.y - cut) / 1.7, 0., 1.)); w = mix(w, lc, k); col = mix(col, w, in2);
  }
  float rimDark = smoothstep(H - 24., H, length(vP - l * -7.)); col *= 1. - .62 * rimDark * smoothstep(-.1, .8, dot(normalize(vP + 1e-4), l));
  vec3 lip = mix(vec3(.50, .63, .59), vec3(.90, .96, .93), smoothstep(-.5, .8, dot(normalize(vP + 1e-4), -l)));
  col = mix(lip, col, in_); float a = max(in_, lipA); col = shaded(col, texture(tShade, gl_FragCoord.xy / uRes).r * mix(.35, .85, 1. - in_)); o = vec4(col * a, a);
}`],
    copy: [`#version 300 es
in vec2 aAt; out vec2 vU; void main(){ vU = aAt; gl_Position = vec4(aAt * 2. - 1., 0., 1.); }`, `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D tMap; ` + LIGHT + ` void main(){ o = vec4(shaded(texture(tMap, vU).rgb, texture(tShade, vU).r), 1.); }`],
  };
  const prog = {};
  function program(name) {
    if (prog[name]) return prog[name]; const p = gl.createProgram(), sh = SHADERS[name].map((src, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; });
    gl.bindAttribLocation(p, 0, 'aAt'); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(name + ': ' + sh.map(s => gl.getShaderInfoLog(s)).join(' ') + gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return prog[name] = { p, u };
  }
  let now; const use = name => { now = program(name); gl.useProgram(now.p); return now; };
  const f = (n, ...v) => now.u[n] && gl['uniform' + v.length + 'f'](now.u[n], ...v), tex = (n, i, t) => { if (!now.u[n]) return; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(now.u[n], i); };

  // a mesh whose rows crowd together at the crease, listed from the stuck end to the loose end so nearer paper is drawn later
  const ROWS = 88, COLS = 10, vao = gl.createVertexArray(), quad = gl.createVertexArray(); let count = 0;
  { const v = [], ix = []; for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) v.push(r < 4 ? (r - 4) / 4 : (r - 4) / (ROWS - 4), c / COLS); for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const a = r * (COLS + 1) + c, b = a + COLS + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } count = ix.length;
    gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.bindVertexArray(quad); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); }

  const texture = (w, h, src, fmt, mip) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!mip); const [a, b, c = gl.UNSIGNED_BYTE] = fmt === 'r' ? [gl.R8, gl.RED] : fmt === 'field' ? [gl.RGBA16F, gl.RGBA, gl.FLOAT] : [gl.RGBA8, gl.RGBA]; if (src && src.getContext) gl.texImage2D(gl.TEXTURE_2D, 0, a, b, c, src); else gl.texImage2D(gl.TEXTURE_2D, 0, a, w, h, 0, b, c, src || null); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR); if (mip) { gl.generateMipmap(gl.TEXTURE_2D); const x = gl.getExtension('EXT_texture_filter_anisotropic'); if (x) gl.texParameteri(gl.TEXTURE_2D, x.TEXTURE_MAX_ANISOTROPY_EXT, 4); } return t; };
  const target = (w, h, fmt) => { const t = texture(w, h, null, fmt), b = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, b); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, b, w, h }; };
  const pics = new Map(); const pic = s => { let p = pics.get(s.art); if (!p) { p = { art: texture(0, 0, s.art.art, 'rgba', true), aux: texture(s.art.n, s.art.n, s.art.aux, 'field'), }; pics.set(s.art, p); } return p; };

  let size = '', table, shA, shB, tableKey = '', dark = false;
  function sizes() { const w = canvas.width, h = canvas.height, k = w + 'x' + h; if (k === size) return; for (const t of [table, shA, shB]) if (t) { gl.deleteTexture(t.t); gl.deleteFramebuffer(t.b); } size = k; const m = Math.max(1, Math.round(3 * Math.min(1, Math.min(w, h) / 900))); table = target(w, h, 'rgba'); shA = target(Math.ceil(w / m), Math.ceil(h / m), 'r'); shB = target(shA.w, shA.h, 'r'); tableKey = ''; }
  let view; const look = () => { f('uRes', canvas.width, canvas.height); f('uEye', ...view.eye); f('uAt', view.x, view.y); f('uScale', view.scale); };
  const strip = () => { gl.bindVertexArray(quad); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };

  function pose(s) {
    const cx = Math.cos(s.phi), cy = Math.sin(s.phi); let lo = 1e9, hi = -1e9, a = 1e9, b = -1e9; for (const p of s.hull) { const X = p[0] - s.g[0], Y = p[1] - s.g[1], u = X * cx + Y * cy, v = Y * cx - X * cy; lo = Math.min(lo, u); hi = Math.max(hi, u); a = Math.min(a, v); b = Math.max(b, v); }
    f('uPose', s.x, s.y, s.r, s.z); f('uFold', s.c, s.A, Math.max(1, s.L), s.on ? s.c : 1e6); f('uGrab', s.g[0], s.g[1], s.phi); f('uSpan', lo, hi, a, b); f('uLean', s.m); const w = Peel.rot(s.sway[0], s.sway[1], -s.r); f('uSway', w[0], w[1], s.tilt); f('uGrip', ...(s.grip || [0, 0]));
    const p = pic(s); tex('tArt', 0, p.art); tex('tAux', 1, p.aux);
  }
  // `world` from peel.js, `at` = { x, y, scale }, `worm` = { open, rise, lid, look: [x, y] }
  function draw(world, at, worm) {
    sizes(); view = { ...at, eye: world.eye }; const W = canvas.width, H = canvas.height, up = world.list.filter(s => s.mode !== 'flat'); gl.disable(gl.DEPTH_TEST); gl.disable(gl.CULL_FACE); gl.frontFace(gl.CCW);
    const key = [view.x, view.y, view.scale].join();
    if (key !== tableKey) { tableKey = key; gl.bindFramebuffer(gl.FRAMEBUFFER, table.b); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); use('table'); look(); strip(); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); use('slot'); look(); for (const s of world.list) { f('uPose', s.home[0], s.home[1], s.home[2], 0); tex('tAux', 1, pic(s).aux); strip(); } }
    if (up.length || dark) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, shA.b); gl.viewport(0, 0, shA.w, shA.h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); dark = !!up.length;
      if (up.length) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); use('shadow'); look(); for (const s of up) { pose(s); gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, LIGHTS); } gl.disable(gl.BLEND); use('blur'); for (const k of [.8, 1.7]) { gl.bindFramebuffer(gl.FRAMEBUFFER, shB.b); tex('tMap', 0, shA.t); f('uStep', k / shA.w, 0); strip(); gl.bindFramebuffer(gl.FRAMEBUFFER, shA.b); tex('tMap', 0, shB.t); f('uStep', 0, k / shA.h); strip(); } }
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.disable(gl.BLEND); use('copy'); tex('tMap', 0, table.t); tex('tShade', 2, shA.t); strip();
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (worm) { use('hole'); look(); f('uHole', ...HOLE, 0); f('uWorm', worm.open, worm.rise, worm.lid, 0); f('uLook', ...worm.look); f('uT', 0); tex('tShade', 2, shA.t); strip(); }
    use('sticker'); look(); tex('tShade', 2, shA.t); const one = (s, part) => { pose(s); f('uPart', part); for (let i = 0; i < 3; i++) { const b = s.bubbles[i]; if (now.u['uAir[' + i + ']'] === undefined) now.u['uAir[' + i + ']'] = gl.getUniformLocation(now.p, 'uAir[' + i + ']'); f('uAir[' + i + ']', ...(b ? [b.x, b.y, b.R, b.h] : [0, 0, 1, 0])); } gl.bindVertexArray(vao); gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0); };
    for (const i of world.order) { const s = world.list[i]; one(s, s.mode === 'flat' ? 0 : 1); } for (const i of world.order) { const s = world.list[i], r = s.riders; if (s.mode === 'flat' || s.on) continue; if (!r.length) { one(s, 2); continue; } for (const p of [s, ...r]) one(p, 3); for (const p of [...r.slice().reverse(), s]) one(p, 4); }      // folded over, a pile is upside down
  }
  const check = () => Object.keys(SHADERS).map(n => { try { program(n); return ''; } catch (e) { return e.message; } }).filter(Boolean);
  return { draw, check, gl, HOLE };
};
