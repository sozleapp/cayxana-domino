import { furnish } from "./people.js";
import * as T from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { set, ends, options } from "./rules.mjs";
import { createMatch, apply, view, tile } from "./match.mjs";
import { reconcile } from "./table.mjs";
import { createFlat } from "./flat.mjs";
import cafe from "./cafe.mp3";
import { decide, BOTS, LEVELS } from "./bots.mjs";
const $ = (s) => document.querySelector(s),
  canvas = $("canvas"),
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(76, 1, 0.1, 80),
  renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = T.PCFShadowMap;
renderer.shadowMap.autoUpdate = false; // tick() decides when shadows redraw
const pi = Math.PI,
  rand = Math.random,
  vec = (...v) => new T.Vector3(...v),
  group = (p = scene) => {
    let g = new T.Group();
    p.add(g);
    return g;
  };
function mesh(p, geo, m, x = 0, y = 0, z = 0) {
  let a = new T.Mesh(geo, m);
  p.add(a);
  a.position.set(x, y, z);
  a.receiveShadow = true;
  return a;
}
const mat = (color, opts = {}) =>
    new T.MeshStandardMaterial({ color, ...opts }),
  box = (p, w, h, d, r, m, ...v) =>
    mesh(p, new RoundedBoxGeometry(w, h, d, 3, r), m, ...v);
function plane(p, w, h, m, x, y, z) {
  let a = mesh(p, new T.PlaneGeometry(w, h), m, x, y, z);
  a.rotation.x = -pi / 2;
  return a;
}
function texture(w, h, fn) {
  let c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  let g = c.getContext("2d");
  fn(g, w, h);
  let t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function grain(g, w, h, wood) {
  let a = g.getImageData(0, 0, w, h),
    d = a.data;
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++, k += 4) {
      let j = y + 5 * Math.sin(x * 0.012 + y * 0.04) + 2 * Math.sin(0.03 * x);
      let n = wood
        ? Math.sin(j * 0.55) * 7 +
          Math.sin(j * 0.11) * 11 +
          Math.sin(j * 2) * 5 +
          rand() * 16 -
          8
        : 50 * (rand() - 0.5) + (((x + y) % 3) - 1) * 6;
      for (let i = 0; i < 3; i++) d[k + i] += n;
    }
  g.putImageData(a, 0, 0);
}
function star(g, x, y, r) {
  g.save();
  g.translate(x, y);
  g.beginPath();
  for (let i = 0; i < 16; i++) {
    let a = (i * pi) / 8,
      s = i % 2 ? r * 0.54 : r;
    g.lineTo(Math.cos(a) * s, Math.sin(a) * s);
  }
  g.closePath();
  g.stroke();
  g.rotate(pi / 4);
  g.strokeRect(-r * 0.27, -r * 0.27, r * 0.54, r * 0.54);
  g.restore();
}
let walnut = texture(2048, 1024, (g, w, h) => {
  g.fillStyle = "#753a1f";
  g.fillRect(0, 0, w, h);
  grain(g, w, h, true);
  g.strokeStyle = "#dca65c";
  g.lineWidth = 2;
  for (let i of [22, 30, 62, 69]) g.strokeRect(i, i, w - 2 * i, h - 2 * i);
  for (let i = 46; i < w - 40; i += 28)
    for (let j of [46, h - 46]) star(g, i, j, 13);
});
let felt = texture(2048, 1152, (g, w, h) => {
  let l = g.createRadialGradient(810, 500, 50, 960, 560, 1080);
  l.addColorStop(0, "#236658");
  l.addColorStop(0.76, "#104539");
  l.addColorStop(1, "#072e28");
  g.fillStyle = l;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#dcb866ab";
  g.lineWidth = 2;
  for (let i of [25, 33, 54]) g.strokeRect(i, i, w - 2 * i, h - 2 * i);
  for (let x of [1, -1])
    for (let y of [1, -1]) {
      g.save();
      g.translate(x === 1 ? 0 : w, y === 1 ? 0 : h);
      g.scale(x, y);
      star(g, 118, 118, 57);
      for (let i = 0; i < 2; i++) {
        g.beginPath();
        g.moveTo(57, 185);
        g.lineTo(156, 185);
        g.lineTo(215, 127);
        g.lineTo(310, 127);
        g.stroke();
        star(g, 325, 127, 15);
        g.transform(0, 1, 1, 0, 0, 0);
      }
      g.restore();
    }
  grain(g, w, h, false);
});
let table = group(),
  wood = mat(0xffffff, { map: walnut, roughness: 0.38 }),
  green = mat(0xffffff, { map: felt, roughness: 1 });
box(table, 21, 0.68, 11.6, 0.18, wood, 0, -0.38, 0.8);
plane(table, 20.72, 11.36, wood, 0, -0.037, 0.8);
box(table, 19.15, 0.08, 10.04, 0.04, mat(0xb6823c), 0, -0.061, 0.78);
plane(table, 19, 9.92, green, 0, 0, 0.78);
let light = new T.DirectionalLight(0xffe2b7, 2.14);
light.position.set(-12, 14, -3);
scene.add(light, new T.HemisphereLight(0xfff4e4, 0xe2baa1, 0.91));
light.castShadow = true;
light.shadow.mapSize.set(2048, 2048);
Object.assign(light.shadow.camera, {
  left: -12,
  right: 12,
  top: 10,
  bottom: -10,
  near: 0.1,
  far: 35,
});
light.shadow.bias = -0.00022;
light.shadow.normalBias = 0.012;
light.shadow.radius = 4;
let sun = texture(1024, 512, (g, w, h) => {
  g.filter = "blur(12px)";
  g.transform(1, 0.18, 0.74, 1, -380, -125);
  g.fillStyle = "#ffad4f";
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) g.fillRect(i * 182, j * 200, 156, 178);
  g.resetTransform();
  g.globalCompositeOperation = "destination-in";
  let l = g.createLinearGradient(0, 0, 780, 0);
  l.addColorStop(0, "white");
  l.addColorStop(1, "transparent");
  g.fillStyle = l;
  g.fillRect(0, 0, w, h);
});
plane(
  table,
  20.6,
  11.32,
  new T.MeshBasicMaterial({
    map: sun,
    transparent: true,
    opacity: 0.22,
    blending: T.AdditiveBlending,
    depthWrite: false,
  }),
  0,
  0.003,
  0.8,
);
const shade = texture(128, 128, (g) => {
  let l = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  l.addColorStop(0, "#0c0300ed");
  l.addColorStop(0.65, "#09030088");
  l.addColorStop(1, "#0000");
  g.fillStyle = l;
  g.fillRect(0, 0, 128, 128);
});
function shadow(p, w, d, x, z) {
  return plane(
    p,
    w,
    d,
    new T.MeshBasicMaterial({
      map: shade,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
    }),
    x,
    0.009,
    z,
  );
}
const ivory = mat(0xffefcf, { roughness: 0.32 }),
  dark = mat(0x172826),
  brass = mat(0xe5ad58, { metalness: 0.32, roughness: 0.28 });
function face(t) {
  return texture(256, 512, (g) => {
    g.fillStyle = "#fff3d7";
    g.fillRect(0, 0, 256, 512);
    g.fillStyle = "#574129";
    g.fillRect(9, 254, 238, 4);
    t.forEach((n, i) => {
      let dot = (a, b) => {
        let x = 128 + a * 78,
          y = 128 + i * 256 + b * 77;
        for (let [r, c, dy] of [
          [29, "#fffefa", 2],
          [28, "#9c8465", -1],
          [26, "#17130e", 1],
          [21, "#221f1b", 4],
        ]) {
          g.fillStyle = c;
          g.beginPath();
          g.arc(x, y + dy, r, 0, 2 * pi);
          g.fill();
        }
      };
      if (n % 2) dot(0, 0);
      if (n >= 2) {
        dot(-1, 1);
        dot(1, -1);
      }
      if (n >= 4) {
        dot(-1, -1);
        dot(1, 1);
      }
      if (n === 6) {
        dot(-1, 0);
        dot(1, 0);
      }
    });
  });
}
let back = mat(0xffffff, {
  map: texture(256, 512, (g) => {
    g.fillStyle = "#172d2d";
    g.fillRect(0, 0, 256, 512);
    g.strokeStyle = "#d29d55";
    g.lineWidth = 4;
    for (let i of [12, 24]) g.strokeRect(i, i, 256 - 2 * i, 512 - 2 * i);
    star(g, 128, 256, 94);
    star(g, 128, 256, 65);
    for (let y of [88, 424]) star(g, 128, y, 43);
  }),
});
let pieces = new Map(),
  bodyGeo = new RoundedBoxGeometry(0.98, 0.44, 1.98, 4, 0.073),
  studGeo = new T.SphereGeometry(0.052, 14, 10);
for (let t of set) {
  let g = group();
  let body = mesh(g, bodyGeo, ivory);
  body.castShadow = true;
  plane(
    g,
    0.861,
    1.861,
    mat(0xffffff, { map: face(t), roughness: 0.34 }),
    0,
    0.221,
    0,
  );
  mesh(g, studGeo, brass, 0, 0.214, 0);
  let lid = box(g, 0.958, 0.049, 1.946, 0.024, dark, 0, -0.202, 0);
  plane(g, 0.898, 1.87, back, 0, -0.228, 0).rotation.x = pi / 2;
  g.userData = { t, body, shadow: shadow(scene, 1, 1, 0, 0) };
  pieces.set(t, g);
}
let decor = group(),
  steam = [];
// The saucer and sugar stay on the table; the glass, tea and steam form their
// own group that pivots at the glass waist, so a hand can lift and tilt it.
const WAIST = 1.0;
function tea(x, z) {
  let p = group(decor);
  p.position.set(x, 0, z);
  shadow(p, 3.7, 3.7, 0, 0);
  let held = group(p),
    inner = group(held);
  held.position.y = WAIST;
  inner.position.y = -WAIST;
  function lathe(points, m, to = p) {
    let a = mesh(
      to,
      new T.LatheGeometry(
        points.map((v) => new T.Vector2(...v)),
        64,
      ),
      m,
    );
    a.castShadow = !m.transparent;
    return a;
  }
  function rim(r, y, m, s = 0.018, to = p) {
    let a = mesh(to, new T.TorusGeometry(r, s, 8, 72), m, 0, y, 0);
    a.rotation.x = pi / 2;
    return a;
  }
  let china = mat(0xffedd2, { side: T.DoubleSide }),
    blue = mat(0x164775);
  lathe(
    [
      [0, 0.04],
      [0.75, 0.04],
      [1.28, 0.2],
      [1.31, 0.255],
      [1.28, 0.28],
      [0.72, 0.114],
      [0, 0.114],
    ],
    china,
  );
  for (let [r, y, c, s] of [
    [1.28, 0.28, brass, 0.026],
    [1.16, 0.25, blue, 0.055],
    [1.04, 0.218, brass, 0.012],
    [0.79, 0.14, blue, 0.02],
  ])
    rim(r, y, c, s);
  for (let i = 0; i < 40; i++) {
    let a = (i * pi) / 20;
    mesh(
      p,
      studGeo,
      china,
      1.16 * Math.cos(a),
      0.295,
      1.16 * Math.sin(a),
    ).scale.setScalar(0.62);
  }
  let glass = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexShader: `varying vec3 n,v;void main(){n=normalMatrix*normal;vec4 a=modelViewMatrix*vec4(position,1.);v=-a.xyz;gl_Position=projectionMatrix*a;}`,
    fragmentShader: `varying vec3 n,v;void main(){vec3 N=normalize(n);float f=pow(1.-abs(dot(N,normalize(v))),2.);float h=pow(max(0.,1.-abs(N.x+.74)),35.)+.55*pow(max(0.,1.-abs(N.x-.88)),55.);gl_FragColor=vec4(1.,.9,.69,.04+.6*f+.68*h);}`,
  });
  let profile = [
    [0.36, 0.12],
    [0.45, 0.17],
    [0.46, 0.26],
    [0.5, 0.37],
    [0.54, 0.58],
    [0.52, 0.76],
    [0.43, 1.04],
    [0.396, 1.23],
    [0.415, 1.4],
    [0.48, 1.62],
    [0.555, 1.82],
  ];
  lathe(profile, glass, inner);
  rim(0.555, 1.82, china, 0.013, inner);
  rim(0.45, 0.19, glass, 0.044, inner);
  rim(0.521, 1.73, brass, 0.012, inner);
  let liquid = lathe(
    [
      [0, 0.26],
      ...profile.slice(2, 9).map(([r, y]) => [r - 0.026, y]),
      [0.435, 1.57],
      [0, 1.57],
    ],
    new T.MeshPhysicalMaterial({
      color: 0x611000,
      emissive: 0x290200,
      roughness: 0.16,
      side: T.DoubleSide,
    }),
    inner,
  );
  // the surface is a separate disc so it can stay level while the glass tilts
  let top = group(inner),
    surface = mesh(
      top,
      new T.CylinderGeometry(0.43, 0.43, 0.01, 64),
      mat(0x431004, { roughness: 0.1 }),
    ),
    ring = rim(0.432, 0.01, mat(0xcb530c), 0.014, top);
  top.position.y = 1.57;
  // inner radius of the glass at height y, for the tea surface
  let radius = (y) => {
    for (let i = 1; i < profile.length; i++)
      if (profile[i][1] >= y) {
        let [r0, y0] = profile[i - 1],
          [r1, y1] = profile[i];
        return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0) - 0.026;
      }
    return 0.43;
  };
  for (let i = 0; i < 2; i++)
    box(
      p,
      0.265,
      0.27,
      0.27,
      0.036,
      china,
      -0.68 + i * 0.32,
      0.316,
      0.57 + i * 0.19,
    ).rotation.y = i + 0.4;
  for (let i = 0; i < 10; i++) {
    let a = new T.Sprite(
      new T.SpriteMaterial({
        map: shade,
        color: 0xffffff,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    inner.add(a);
    a.userData.cup = p;
    steam.push([a, i / 10]);
  }
  p.userData = {
    held,
    inner,
    top,
    level: 1,
    setLevel(L) {
      // tea from the bottom (y 0.26) up to the brim line (1.57)
      L = Math.max(0, Math.min(1, L));
      this.level = L;
      let y = 0.26 + 1.31 * L;
      liquid.scale.y = Math.max(0.001, L);
      liquid.position.y = 0.26 * (1 - L);
      liquid.visible = top.visible = L > 0.015;
      top.position.y = y;
      let k = radius(y) / 0.43;
      top.scale.set(k, 1, k);
    },
  };
  return p;
}
let cup = tea(6, 2.25),
  other = tea(-5.68, -2.83);
let mist = texture(64, 64, (g) => {
  let l = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  l.addColorStop(0, "#fff4d8");
  l.addColorStop(1, "#fff0");
  g.fillStyle = l;
  g.fillRect(0, 0, 64, 64);
});
steam.forEach(([a]) => (a.material.map = mist));
let dustGeo = new T.BufferGeometry(),
  dust = new Float32Array(125 * 3);
for (let i = 0; i < dust.length; i += 3) {
  dust[i] = -10 + 11 * rand();
  dust[i + 1] = 0.15 + 5.6 * rand();
  dust[i + 2] = -5 + 7 * rand();
}
dustGeo.setAttribute("position", new T.BufferAttribute(dust, 3));
let motes = new T.Points(
  dustGeo,
  new T.PointsMaterial({
    map: mist,
    size: 0.048,
    color: 0xffdb85,
    opacity: 0.42,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  }),
);
scene.add(motes);
// The match engine (match.mjs) owns the rules. These are the scene's copies:
// tile arrays keep identity with `set`, so pieces.get(t) works on them.
let game,
  hands,
  stock,
  board,
  turn,
  scores = [0, 0],
  round = 1,
  level = LEVELS.includes(localStorage.getItem("cayxana.level"))
    ? localStorage.getItem("cayxana.level")
    : "medium",
  seed = (Math.random() * 2 ** 32) >>> 0,
  busy = false,
  over = false,
  selected,
  hover,
  drag,
  targets = [],
  notice = "",
  aspect,
  ratio,
  ctx,
  bus;
// Audio settings: master, effects (tiles, breath, tea) and room ambience each
// have their own gain. Saved per device.
let audio = { master: true, fx: true, room: true };
try {
  Object.assign(audio, JSON.parse(localStorage.getItem("cayxana.audio")));
} catch {}
const quiet = () => !ctx || !audio.master || !audio.fx;
function mix(instant) {
  if (!bus) return;
  let t = ctx.currentTime;
  for (let [k, on, v] of [
    ["master", audio.master, 1],
    ["fx", audio.fx, 1],
    ["room", audio.room, 0.5],
  ]) {
    let g = bus[k].gain;
    g.cancelScheduledValues(t);
    // master mute silences already scheduled sounds at once
    if (instant || k === "master") g.value = on ? v : 0;
    else g.setTargetAtTime(on ? v : 0, t, 0.08);
  }
}
function clack(vol = 1, out = bus?.fx) {
  if (quiet() && out === bus?.fx) return;
  let b = ctx.createBuffer(1, 3400, ctx.sampleRate),
    a = b.getChannelData(0),
    last = 0;
  for (let i = 0; i < a.length; i++) {
    last = 0.6 * last + 0.4 * (rand() * 2 - 1);
    a[i] =
      vol *
      last *
      (Math.exp(-i / 275) + 0.38 * (i > 850 ? Math.exp((850 - i) / 270) : 0));
  }
  let s = ctx.createBufferSource();
  s.buffer = b;
  s.connect(out);
  s.start();
}
function startAudio() {
  if (ctx) return ctx.resume();
  ctx = new AudioContext();
  bus = {
    master: ctx.createGain(),
    fx: ctx.createGain(),
    room: ctx.createGain(),
  };
  let limit = ctx.createDynamicsCompressor();
  limit.threshold.value = -6;
  limit.ratio.value = 12;
  bus.fx.connect(bus.master);
  bus.room.connect(bus.master);
  bus.master.connect(limit).connect(ctx.destination);
  mix(true);
  roomBed();
}
document.addEventListener("pointerdown", startAudio);
// Suspend with the app so nothing piles up or doubles while hidden.
document.addEventListener("visibilitychange", () => {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else ctx.resume();
});
function soundIcon() {
  let off = !audio.master;
  $("#waves").setAttribute(
    "d",
    off ? "M16 9l6 6m0-6-6 6" : "M15 8q4 4 0 8m3-11q7 7 0 14",
  );
  $("#sound").ariaLabel = "Səs ayarları";
}
function setAudio(k, on) {
  audio[k] = on;
  localStorage.setItem("cayxana.audio", JSON.stringify(audio));
  mix();
  soundIcon();
}
$("#sound").onclick = () => {
  startAudio();
  let rows = [
    ["master", "Bütün səslər", "Aşağıdakıların hamısı"],
    ["fx", "Effektlər", "Daşlar, zərbələr və çay"],
    ["room", "Çayxana", "Uzaqdan söhbət və stəkan səsləri"],
  ];
  popup(
    "Səs",
    rows
      .map(
        ([k, name, info]) =>
          `<button class="pick" data-k="${k}" aria-pressed="${audio[k]}">${name} · ${audio[k] ? "Açıq" : "Bağlı"}<span>${info}</span></button>`,
      )
      .join(""),
    "Hazır",
  );
  for (let b of modal.querySelectorAll(".pick"))
    b.onclick = () => {
      let k = b.dataset.k;
      setAudio(k, !audio[k]);
      b.ariaPressed = String(audio[k]);
      b.firstChild.textContent = b.firstChild.textContent.replace(
        /Açıq|Bağlı/,
        audio[k] ? "Açıq" : "Bağlı",
      );
      if (audio[k] && k !== "room") clack();
    };
};
soundIcon();
// ---- Room ambience: self-synthesised, no recordings. A murmur bed whose
// filters drift at unrelated rates, plus sparse random clinks, stirring
// spoons, chair scrapes and distant tiles so no loop is conspicuous.
function roomBed() {
  // A real café: "Restaurant ambience" (pdsounds.org, public domain, via
  // Wikimedia Commons), mono, loop seam crossfaded at build time. Low-passed
  // and kept very quiet so it sits behind the tiles like a far room.
  fetch(cafe)
    .then((r) => r.arrayBuffer())
    .then((d) => ctx.decodeAudioData(d))
    .then((buf) => {
      let src = ctx.createBufferSource(),
        lp = ctx.createBiquadFilter(),
        g = ctx.createGain();
      lp.type = "lowpass";
      lp.frequency.value = 2600;
      g.gain.setValueAtTime(0, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.16, ctx.currentTime + 3);
      src.buffer = buf;
      src.loop = true;
      src.connect(lp).connect(g).connect(bus.room);
      src.start(0, rand() * buf.duration);
    })
    .catch(() => {}); // no ambience is better than an error
}
function ring(freqs, vol, delay = 0, decay = 0.35, out = bus.room) {
  let t = ctx.currentTime + delay;
  for (let f of freqs) {
    let o = ctx.createOscillator(),
      g = ctx.createGain();
    o.frequency.value = f * (0.985 + rand() * 0.03);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + decay + 0.05);
  }
}
let roomAt = 0;
function roomEvent(time) {
  if (!bus || !audio.master || !audio.room || time < roomAt) return;
  roomAt = time + 4000 + rand() * 10000;
  let k = rand();
  if (k < 0.45) ring([2350, 4120, 6050], 0.006 + rand() * 0.008);
  else if (k < 0.75)
    for (let i = 0, n = 3 + Math.floor(rand() * 4); i < n; i++)
      ring([3300 + rand() * 900, 5200], 0.004, i * (0.13 + rand() * 0.05), 0.12);
  else {
    let lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 1200;
    lp.connect(bus.room);
    clack(0.06 + rand() * 0.06, lp);
  }
}
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
let modal = $("dialog");
function popup(title, message, action, fn, extra = "") {
  modal.innerHTML =
    "<h1>" +
    title +
    "</h1><p>" +
    message +
    '</p><button class="gold">' +
    action +
    "</button>" +
    extra;
  modal.dataset.kind = "";
  $("dialog button.gold").onclick = () => {
    modal.close();
    fn?.();
  };
  if (!modal.open) modal.showModal();
}
modal.oncancel = (e) => {
  if (over) e.preventDefault();
};
$("#help").onclick = () => {
  popup(
    "Necə oynanılır",
    "Açıq uclardan birinə uyğun rəqəmli daş qoy. Daşa toxun və ya onu uca doğru sürüşdür. Hər iki uc uyğun gəlsə, hansı tərəfə qoyacağını seç. Yaxından baxmaq üçün Boşluq düyməsini bas və ya təkəri fırlat.<br><br>Uyğun daş yoxdursa, bazardan götür. Bazar boşdursa, növbəni ötür. Əlini birinci bitirən rəqibin əlindəki xalları qazanır. İki dəfə ardıcıl keçiləndə əlində az xal qalan fərqi qazanır.<br><br>İlk raundu ən böyük dublu olan açır. Sonra açan tərəf hər raund növbə ilə dəyişir. 50 xala ilk çatan qalib gəlir.<br><br>Rəşadın səviyyəsini dəyişmək üçün xal cədvəlində adının yanındakı düyməyə toxun. Dostla oynamaq üçün yuxarıdakı qlobus düyməsinə bas.<br><br><span style='font-size:11px'>Baş modeli <a style='color:inherit' href='https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/LeePerrySmith'>Infinite, 3D Head Scan</a> (Lee Perry-Smith / Infinite Realities, <a style='color:inherit' href='https://creativecommons.org/licenses/by/3.0/'>CC BY 3.0</a>) əsasında uyğunlaşdırılıb.</span>",
    "Davam et",
    null,
    '<button id="reset">Yeni oyun</button>',
  );
  $("#reset").onclick = () =>
    popup(
      "Yeni oyun?",
      "Hər iki tərəfin xalı sıfırlanacaq.",
      "Yenidən başla",
      () => {
        location.reload();
      },
      '<button onclick="this.parentNode.close()">Ləğv et</button>',
    );
};
function opponent() {
  popup(
    "Rəqibini seç",
    "Səviyyə Rəşadın növbəti gedişindən etibarən necə oynadığını dəyişir. O, yalnız öz daşlarını, masanı və daşların sayını görür." +
      LEVELS.map(
        (l) =>
          `<button class="pick" data-level="${l}" aria-pressed="${l === level}">${BOTS[l].name} · ${BOTS[l].level}<span>${BOTS[l].style}</span></button>`,
      ).join(""),
    "Hazır",
  );
  for (let b of modal.querySelectorAll(".pick"))
    b.onclick = () => {
      level = b.dataset.level;
      localStorage.setItem("cayxana.level", level);
      for (let o of modal.querySelectorAll(".pick"))
        o.ariaPressed = String(o === b);
      ui();
    };
}
$("#lvl").onclick = opponent;
const animatePeople = furnish({
  scene,
  group,
  mesh,
  mat,
  texture,
  box,
  plane,
  wood,
  brass,
  shadow,
  vec,
  star,
  light,
});
let lean = 0,
  leanGoal = 0;
let heldTile = false;
let impact = 0,
  force = 0,
  frameMove = null,
  breathAt = 0;
let tall = 0, // 0 in landscape, up to 1 in a tall portrait screen
  short = 0; // up to 1 on a short landscape phone screen: zoom in on the table
const sat = (x) => Math.max(0, Math.min(1, x)),
  smooth = (x) => sat(x) ** 2 * (3 - 2 * sat(x));
// frame-rate independent smoothing: the same feel at 60 and 120 Hz
const ease = (rate, dt) => 1 - Math.pow(1 - rate, dt / 16.67);
function cameraPose(time, dt = 16.67) {
  let t = time * 0.001,
    breath = Math.sin(t * 1.33),
    j = Math.max(0, time - impact);
  let kick = force * Math.exp(-j / 83) * Math.sin(j * 0.084);
  cam.position.x +=
    (focus + 0.036 * Math.sin(t * 0.76) - cam.position.x) * ease(0.06, dt);
  lean += (leanGoal - lean) * ease(0.105, dt);
  cam.position.y = 9.65 + breath * 0.079 - lean * 0.98 + kick * 0.106;
  cam.position.z = 11.16 - lean * 1.49 + 0.056 * Math.sin(t * 1.33 + 0.48);
  cam.fov = 74 + Math.max(0, 1 - aspect) * 18 - short * 13 - lean * 24;
  cam.updateProjectionMatrix();
  cam.position.y += tall * 0.25;
  cam.rotation.set(
    -0.607 - tall * 0.04 + short * 0.075 + sipCam * 0.07 - lean * 0.116 - 0.0037 * breath + kick * 0.004,
    -cam.position.x * 0.05,
    0.0018 * Math.sin(t * 0.94) + kick * 0.003,
    "YXZ",
  );
  cam.updateMatrixWorld();
}
function size() {
  aspect = innerWidth / innerHeight;
  tall = sat((1 - aspect) / 0.55);
  short = aspect > 1.2 ? sat((560 - innerHeight) / 180) : 0;
  ratio = Math.min(1, aspect / 0.95);
  cam.aspect = aspect;
  cam.fov = 74 + Math.max(0, 1 - aspect) * 18 - short * 13;
  cameraPose(performance.now());
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(pixel);
  renderer.setSize(innerWidth, innerHeight);
  table.scale.set(0.83, 1, 1.02);
  table.position.z = -0.816;
  cup.position.set(Math.min(6.49, aspect * 9.45), 0, 1.91);
  other.position.set(Math.max(-6.39, -aspect * 12.4), 0, -2.04);
  cup.scale.setScalar(Math.min(0.84, aspect * 1.36));
  other.scale.setScalar(Math.min(0.84, aspect * 1.36));
  if (hands) layout(true);
}
function noise(d, amp, cut, delay = 0, out = bus?.fx) {
  if (!ctx || (out === bus.fx && quiet())) return;
  let b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * d), ctx.sampleRate),
    arr = b.getChannelData(0);
  for (let i = 0; i < arr.length; i++)
    arr[i] =
      (Math.random() - 0.5) * Math.sin((Math.PI * i) / arr.length) ** 2 * amp;
  let f = ctx.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.value = cut;
  f.Q.value = 0.89;
  let n = ctx.createBufferSource();
  n.buffer = b;
  n.connect(f);
  f.connect(out);
  n.start(ctx.currentTime + delay);
}
function slam(a, time) {
  force = a.draw ? 0.22 : a.bot ? 1.4 : 0.94;
  impact = time;
  clack(force * 1.38);
  if (quiet()) return;
  let b = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.23), ctx.sampleRate),
    arr = b.getChannelData(0);
  for (let i = 0; i < arr.length; i++) {
    let t = i / ctx.sampleRate;
    arr[i] =
      force *
      (0.54 *
        Math.exp(-t * 28) *
        Math.sin(611 * t + 2.5 * (1 - Math.exp(-120 * t))) +
        0.24 * Math.exp(-t * 57) * Math.sin(1440 * t) +
        0.21 * Math.exp(-t * 100) * (Math.random() - 0.5));
  }
  let src = ctx.createBufferSource();
  src.buffer = b;
  src.connect(bus.fx);
  src.start();
  noise(0.07, 0.08, 3200, 0.046);
}
function carry(g, u, a, f, time) {
  if (f < 0) return;
  let pickup = a.held ? 0 : 0.3,
    travel = sat((f - pickup) / (0.704 - pickup)),
    v = smooth(travel),
    down = sat((f - 0.603) / 0.101);
  let raise = smooth((f - pickup - 0.044) / (0.559 - pickup));
  let height = (a.draw ? 1.04 : a.bot ? 2.19 : 1.68) * raise * (1 - down ** 2);
  let slide = Math.sin(Math.PI * sat(travel * 2.1)) * 0.45;
  g.position.lerpVectors(a.from, u.to, v);
  g.position.z += (a.bot ? -1 : 1) * slide;
  g.position.y += height;
  g.quaternion.slerpQuaternions(a.q, u.q, smooth(travel * 1.42));
  g.rotateX((a.bot ? 1 : -1) * 0.18 * Math.sin(Math.PI * travel));
  g.scale.setScalar(a.s + (u.s - a.s) * v);
  if (f >= 0.704 && !a.hit) {
    a.hit = true;
    slam(a, time);
  }
  if (f > 0.704) {
    let dt = (f - 0.704) * a.d * 0.001;
    g.position.y += Math.max(0, dt * (a.draw ? 1 : 2.02) - 27 * dt * dt);
    // the tile rocks on its edge after the slam, then settles
    if (!a.draw)
      g.rotateZ((a.bot ? 0.07 : 0.05) * Math.exp(-dt * 9) * Math.sin(dt * 40));
  }
  if (f > pickup && !a.scraped) {
    a.scraped = true;
    noise(0.137, 0.129, 1110);
  }
  let reach =
    (a.held ? 1 : smooth(f / 0.265)) * (1 - smooth((f - 0.77) / 0.23));
  frameMove = {
    bot: a.bot,
    side: a.side,
    reach,
    grip:
      (a.held ? 1 : smooth((f - 0.2) / 0.103)) *
      (1 - smooth((f - 0.706) / 0.098)),
    target: g.position.clone().add(vec(0, 0.42, 0)),
    lift:
      (a.held ? 0 : 0.84 * Math.sin(Math.PI * sat(f / 0.27))) +
      0.87 * Math.sin(Math.PI * sat((f - 0.72) / 0.28)),
  };
}
function screen(x, y, z) {
  let p = vec(x, y, z).project(cam);
  return [((1 + p.x) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2];
}
function pin(el, x, y, z) {
  let [a, b] = screen(x, y, z);
  el.style.left = a + "px";
  el.style.top = b + "px";
}
function place(t, x, y, z, rx, ry, s, instant, fly = false) {
  let g = pieces.get(t),
    u = g.userData;
  let to = vec(x, y, z),
    q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, 0, "YXZ"));
  if (instant || !u.to) {
    g.position.copy(to);
    g.quaternion.copy(q);
    g.scale.setScalar(s);
    u.anim = null;
  } else if (fly || !u.to.equals(to) || !u.q.equals(q) || u.s !== s) {
    u.anim = {
      start: performance.now(),
      from: g.position.clone(),
      q: g.quaternion.clone(),
      s: g.scale.x,
      fly,
      d: fly
        ? board.some((o) => o.t === t)
          ? turn
            ? 1340
            : 1060
          : 1040
        : 220,
      draw: !board.some((o) => o.t === t),
      bot: !!turn,
      side: heldTile
        ? u.to.x < 0
          ? -1
          : 1
        : (board.some((o) => o.t === t)
              ? to.x + g.position.x * 0.52
              : g.position.x) < 0
          ? -1
          : 1,
      held: !!heldTile,
    };
  }
  Object.assign(u, { to, q, s });
}
function path(n) {
  let rows = Math.ceil((n + 1) / 8),
    single = rows === 1;
  let sc = Math.min(
    0.555,
    ((single ? 10.6 : 8.35) * ratio) / (Math.min(n, 7) * 2.04),
    4.65 / (rows * 3.06 - 1.95),
  );
  let p = [];
  for (let j = 0; j < n; j++) {
    let row = Math.floor(j / 8),
      k = j % 8,
      dir = row % 2 ? -1 : 1;
    let x =
        dir *
        ((Math.min(k, 6) - (single ? (n - 1) / 2 : 3)) * 2.04 +
          (k === 7 ? 0.51 : 0)),
      z = (row - (rows - 1) / 2) * 3.06 + (k === 7 ? 1.53 : 0);
    p.push({
      x: x * sc,
      z: z * sc + 0.2,
      r: k === 7 ? 0 : (dir * pi) / 2,
      s: sc,
    });
  }
  return p;
}
const drawBtn = $("#draw"),
  yaw = new T.Euler(),
  coarse = matchMedia("(pointer: coarse)").matches;
let last = 0,
  frame = 0,
  slow = 0,
  fast = 0,
  pixelCap = coarse ? 1.5 : 1.7,
  pixel = Math.min(devicePixelRatio, pixelCap),
  shadowsDirty = true;
if (coarse) light.shadow.mapSize.set(1024, 1024);
let inHand = new Set();
function layout(instant = false, flying) {
  renderer.shadowMap.needsUpdate = true;
  shadowsDirty = true;
  inHand = new Set([...hands[0], ...hands[1]]);
  for (let side of [0, 1]) {
    let h = hands[side],
      s = Math.min(
        side ? 0.55 : 0.59,
        (side ? ratio * 5.25 : Math.min(5.55, 8.6 * ratio)) / (h.length * 1.1),
      );
    h.forEach((t, i) => {
      let up = !side && (t === hover || t === selected);
      place(
        t,
        (i - (h.length - 1) / 2) * 1.12 * s,
        (side ? 1.026 : 0.889) * s + (up ? 0.16 : 0),
        side ? -3.69 : 4.32 - (up ? 0.12 : 0),
        side ? -1.54 : 0.82,
        0,
        s,
        instant,
        t === flying,
      );
    });
  }
  stock.forEach((t, i) => {
    let s = 0.53 * ratio;
    place(
      t,
      (-6.24 + (i % 4) * 0.575) * ratio,
      (0.24 + Math.floor(i / 4) * 0.46) * s,
      1.18,
      pi,
      0.02 * Math.sin(i),
      s,
      instant,
    );
  });
  let p = path(board.length);
  board.forEach(({ t, v }, j) => {
    let { x, z, r, s } = p[j];
    if (board.length === 1) r = 0;
    place(
      t,
      x,
      0.231 * s,
      z,
      0,
      r + (v[0] === t[0] ? 0 : pi),
      s,
      instant,
      t === flying,
    );
  });
  pin($("#draw"), -5.39 * ratio + tall * 0.6, 0, 2.68 - tall * 0.95);
  $("#choices").replaceChildren();
  targets = [];
  if (selected) {
    let pp = path(board.length || 1);
    for (let i of options(selected, board)) {
      let a = pp[i ? pp.length - 1 : 0],
        label = document.createElement("button");
      label.textContent =
        (i ? "Son" : "Baş") + " · " + (ends(board)[i] ?? "Açıq");
      $("#choices").append(label);
      pin(label, a.x, 0.36, a.z);
      if (board.length < 2) label.style.left = (i ? 68 : 32) + "%";
      label.onclick = () => move(selected, i);
      targets.push([i, ...screen(a.x, 0.36, a.z)]);
    }
  }
}
function can() {
  return turn != null && hands[turn].some((t) => options(t, board).length);
}
function ui() {
  $("#round").textContent = "RAUND " + round + "  ·  50 XALA QƏDƏR";
  $("#lvl").textContent = BOTS[level].level;
  $("#lvl").hidden = online;
  $("#oppname").textContent = oppName;
  ["#you", "#bot"].forEach((k, i) => {
    $(k + " b").textContent = scores[i];
    $(k).classList.toggle("active", i === turn);
  });
  let able = can(),
    away = online && players && !players[1 - me]?.online,
    draw = $("#draw");
  draw.textContent = stock.length ? "Götür · " + stock.length : "Keç";
  draw.disabled = over || busy || pending || !!turn || able;
  let title = over
    ? "Raund bitdi"
    : busy
      ? notice
      : turn
        ? away
          ? oppName + " oflayndır"
          : oppName + " düşünür…"
        : pending
          ? "Göndərilir…"
          : selected
            ? "Tərəfi seç"
            : "Sənin növbən";
  $("#status").innerHTML = '<i class="dot"></i>' + title;
  $("#hint").textContent = over
    ? ""
    : link === "down"
      ? "Bağlantı kəsildi. Yenidən qoşulur…"
      : busy || turn
        ? away
          ? "Rəqibin qayıtmasını gözləyirik"
          : oppName + ": " + hands[1].length + " daş"
        : selected
          ? "Tərəfə toxun və ya ləğv üçün daşa yenə toxun"
          : able
            ? board.length > 1
              ? "Açıq uclar  ·  " + ends(board).join("  və  ")
              : board.length
                ? "Uyğun daşı qoy"
                : "Açmaq üçün istənilən daşı qoy"
            : stock.length
              ? "Uyğun daş yoxdur. Bazardan götür."
              : "Uyğun daş yoxdur. Növbəni ötür.";
  flat?.render();
}
// ---- Turn flow. The scene animates confirmed events only. Offline, the
// engine runs here and Rəşad is a local bot. Online, the room server owns the
// match and sends this seat's view after every accepted action. Either way
// the scene sees one view at a time and never the hidden tiles.
let pub, // the view on screen
  seen, // scene tile ids from reconcile()
  queue = [],
  online = false,
  me = 0,
  players = null,
  oppName = "Rəşad",
  pending = false,
  held = null,
  link = "up",
  room = null,
  net = null;
const sideOf = (seat) => (seat === me ? 0 : 1);
function swapMesh(a, b) {
  let g = pieces.get(set[a]),
    h = pieces.get(set[b]),
    u = g.userData,
    w = h.userData;
  for (let k of ["position", "quaternion", "scale"]) {
    let x = g[k].clone();
    g[k].copy(h[k]);
    h[k].copy(x);
  }
  for (let k of ["to", "q", "s", "anim"]) [u[k], w[k]] = [w[k], u[k]];
}
function deliver(v, sync) {
  queue.push({ v, sync });
  pump();
}
function pump() {
  if (busy || !queue.length) return;
  let { v, sync } = queue.shift();
  show(
    v,
    sync ||
      !pub ||
      v.round !== pub.round ||
      v.rev < pub.rev ||
      ["deal", "open"].includes(v.last?.type),
  );
}
function show(v, full) {
  let ev = v.last || {};
  seen = reconcile(full ? null : seen, v);
  for (let [a, b] of seen.swaps) swapMesh(a, b);
  pub = v;
  hands = [seen.mine.map(tile), seen.theirs.map(tile)];
  stock = seen.stock.map(tile);
  board = v.board.map((o) => ({ t: tile(o.id), v: o.v }));
  scores = [v.scores[me], v.scores[1 - me]];
  round = v.round;
  selected = hover = drag = null;
  if (
    modal.open &&
    (modal.dataset.kind === "result" || (full && modal.dataset.kind === "online"))
  )
    modal.close();
  over = false;
  if (full) return startView(v, ev);
  busy = true;
  turn = sideOf(ev.seat);
  let wait = 860;
  if (ev.type === "play") {
    notice = (turn ? oppName + " oynayır " : "Sən oynayırsan ") + set[ev.id].join(" · ");
    heldTile = held === ev.id;
    layout(false, tile(ev.id));
    heldTile = false;
    wait = turn ? 1360 : 1080;
  } else if (ev.type === "draw") {
    notice = turn ? oppName + " daş götürür" : "Daş götürürsən";
    layout(false, turn ? hands[1].at(-1) : tile(ev.id));
    wait = 1060;
  } else {
    notice = turn ? oppName + " keçir" : "Keçirsən";
    layout();
  }
  held = null;
  ui();
  if (flatOn) sound2d(ev, !!turn);
  setTimeout(
    () => settle(ev.type === "draw" ? 510 : 630 + rand() * 310),
    wait,
  );
}
/** A new round, a match start or a resync: lay out and deal. */
function startView(v, ev) {
  turn = sideOf(v.turn);
  busy = false;
  layout(true);
  let fresh = ev.type === "deal" || ev.type === "open";
  if (fresh)
    for (let side of [0, 1])
      hands[side].forEach((t, i) => {
        let g = pieces.get(t),
          u = g.userData;
        u.anim = {
          from: vec(u.to.x, 0.55, side ? -4.6 : 5.75),
          q: new T.Quaternion().setFromEuler(
            new T.Euler(side ? -2.6 : 0, 0, 0),
          ),
          s: u.s,
          fly: false,
          deal: true,
          start: performance.now() + 45 * i,
          d: 520,
        };
      });
  if (ev.type === "open") {
    let g = pieces.get(set[27]),
      u = g.userData,
      side = sideOf(ev.seat);
    g.position.set(-2.16, 0.566, side ? -3.69 : 4.32);
    g.rotation.set(side ? -1.54 : 0.82, 0, 0);
    g.scale.setScalar(0.55);
    u.anim = {
      from: g.position.clone(),
      q: g.quaternion.clone(),
      s: 0.55,
      fly: true,
      draw: false,
      bot: !!side,
      held: false,
      side: -1,
      d: 1340,
      start: performance.now() + 285,
    };
    busy = true;
    notice = side ? oppName + " dubl altı ilə açır" : "Dubl altı ilə açırsan";
    setTimeout(() => settle(0), 1660);
  }
  ui();
  if (!busy) {
    if (v.phase !== "play") return finish();
    botTurn(fresh ? 910 : 300);
  }
}
function settle(delay) {
  busy = false;
  turn = sideOf(pub.turn);
  ui();
  if (queue.length) return pump();
  if (pub.phase !== "play") return finish();
  botTurn(delay);
}
function finish() {
  over = true;
  busy = false;
  let r = pub.result,
    a = r.left[me],
    b = r.left[1 - me],
    win = r.winner < 0 ? -1 : sideOf(r.winner),
    points = r.points,
    done = pub.phase === "over";
  ui();
  let title =
    win < 0
      ? "Raund heç-heçə"
      : win
        ? oppName + (done ? " oyunu" : " raundu") + " qazandı"
        : (done ? "Oyunu" : "Raundu") + " qazandın!";
  popup(
    title,
    "Qalan xallar<br>Sən &nbsp; " +
      a +
      " &nbsp; · &nbsp; " +
      oppName +
      " &nbsp; " +
      b +
      "<br><br>" +
      (win < 0
        ? "Xal verilmədi."
        : (win ? oppName + " " + points + " xal qazanır." : "Sən " + points + " xal qazanırsan.")) +
      "<br>Hesab &nbsp; " +
      scores.join(" – "),
    done ? "Yeni oyun" : "Növbəti raund",
    () => send({ type: "next" }),
  );
  modal.dataset.kind = "result";
}
/** My action, or the local bot's. Online it goes to the server. */
function send(a) {
  if (online) return net?.act(a);
  let r = apply(game, { seat: me, ...a, rev: game.rev });
  if (!r.ok) return false;
  game = r.state;
  deliver(view(game, me));
  return true;
}
function move(t, i) {
  if (over || busy || pending || turn || !options(t, board).includes(i))
    return;
  held = heldTile ? set.indexOf(t) : null;
  send({ type: "play", id: set.indexOf(t), end: i });
}
function drawTile() {
  if (busy || over || pending || turn || can()) return;
  send({ type: stock.length ? "draw" : "pass" });
}
$("#draw").onclick = () => {
  if (!turn) drawTile();
};
// Hard search runs in a worker so it never stalls the animation. Without one
// (or if it is slow) the same search runs here with a short time budget.
let worker, asked;
try {
  if (typeof BOT_WORKER === "string") {
    worker = new Worker(
      URL.createObjectURL(new Blob([BOT_WORKER], { type: "text/javascript" })),
    );
    worker.onmessage = (e) => {
      if (asked && e.data.rev === asked.rev) asked.done(e.data.action);
    };
    worker.onerror = () => (worker = null);
  }
} catch {
  worker = null;
}
function botAction(fn) {
  let v = view(game, 1);
  if (level !== "hard" || !worker)
    return fn(decide(v, level, { seed, budget: 60 }));
  let timer = setTimeout(() => {
    asked = null;
    fn(decide(v, "medium"));
  }, 1600);
  asked = {
    rev: v.rev,
    done(a) {
      clearTimeout(timer);
      asked = null;
      fn(a);
    },
  };
  worker.postMessage({ view: v, level, seed });
}
function botTurn(delay) {
  if (!online && game.phase === "play" && game.turn !== me)
    setTimeout(bot, delay);
}
function bot() {
  if (online || !turn || busy || over) return;
  if (modal.open || drinks.bot) return setTimeout(bot, 300);
  let rev = game.rev;
  botAction((a) => {
    if (game.rev !== rev || online || busy || over) return;
    send(a);
  });
}
// ---- Online client. A room lives at <server>/api/room/CODE, on the local
// server or the Cloudflare Worker. The seat token is saved per room, so a
// reload or an app restart rejoins the same seat.
const ERRORS = {
  "No room with that code": "Bu kodla otaq tapılmadı",
  "That room is full": "Bu otaq doludur",
  "out of turn": "növbə sənin deyil",
  "illegal end": "bu daş o uca uyğun deyil",
  "tile not in hand": "bu daş səndə yoxdur",
  stale: "gediş köhnəlib, masa yeniləndi",
  "has a playable tile": "qoya biləcəyin daş var",
  "stock empty": "bazar boşdur",
  "must draw": "əvvəlcə bazardan götür",
  "round over": "raund bitib",
  "no match": "oyun hələ başlamayıb",
};
const say = (e) => ERRORS[e] ?? e;
const defaultServer = () =>
  localStorage.getItem("cayxana.server") ||
  (location.protocol.startsWith("http")
    ? location.origin
    : "http://localhost:8787");
const forget = () => localStorage.removeItem("cayxana.seat");
function connect(base, code, quiet) {
  let saved = JSON.parse(localStorage.getItem("cayxana.seat") || "null"),
    token = saved?.base === base && saved?.code === code ? saved.token : null,
    ws,
    n = 0,
    tries = 0,
    self = {
      base,
      code,
      name: null,
      act(a) {
        if (ws?.readyState !== 1) return false;
        pending = true;
        self.waitRev = pub?.rev ?? -1;
        ui();
        ws.send(
          JSON.stringify({
            t: "act",
            aid: Date.now().toString(36) + "-" + ++n,
            rev: pub?.rev,
            action: a,
          }),
        );
        return true;
      },
      say(m) {
        if (ws?.readyState === 1) ws.send(JSON.stringify(m));
      },
      close() {
        if (net === self) net = null;
        ws?.close();
      },
    };
  net?.close();
  net = self;
  (function open() {
    ws = new WebSocket(base.replace(/^http/, "ws") + "/api/room/" + code);
    ws.onopen = () => ws.send(JSON.stringify({ t: "hello", token }));
    ws.onmessage = (e) => {
      let m = JSON.parse(e.data);
      if (m.t === "welcome") {
        token = m.token;
        tries = 0;
        localStorage.setItem("cayxana.seat", JSON.stringify({ base, code, token }));
        link = "up";
        self.name = m.name;
        ui();
      } else if (m.t === "state") onState(m);
      else if (m.t === "ack") {
        // after an accepted move, stay pending until the new board arrives
        if (!m.ok || (pub && pub.rev > self.waitRev)) pending = false;
        if (!m.ok) {
          // the server said no: put the tile back and show why
          held = null;
          layout();
          ui();
          $("#hint").textContent = "Qəbul olunmadı: " + say(m.error);
        } else ui();
      } else if (m.t === "error") {
        // no such room, or it is full: stop trying
        self.close();
        forget();
        if (!quiet) onlineMenu(say(m.error));
      }
    };
    ws.onclose = () => {
      if (net !== self) return;
      if (!self.name) {
        net = null;
        if (!quiet) onlineMenu("Serverə qoşulmaq olmadı: " + base);
        return;
      }
      link = "down";
      pending = false;
      ui();
      setTimeout(open, Math.min(8000, 1000 * 2 ** tries++));
    };
  })();
}
function onState(m) {
  online = true;
  me = m.seat;
  players = m.players;
  room = m.code;
  oppName = players[1 - me]?.name ?? "Gözlənilir…";
  if (!m.view) {
    pub = null;
    queue = [];
    return onlineMenu();
  }
  if (m.sync) {
    queue = [];
    busy = false; // a resync replaces any half-played animation
  }
  if (m.sync || m.view.rev > (net?.waitRev ?? -1)) pending = false;
  deliver(m.view, m.sync);
  ui();
}
function onlineMenu(error) {
  let base = net?.base || defaultServer(),
    waiting = online && room && !pub,
    field =
      "display:block;width:100%;padding:8px;border-radius:10px;border:1px solid #eed29255;background:#0004;color:inherit;margin-top:3px";
  popup(
    waiting ? "Dəvət kodu" : "Dostla oyna",
    (error ? `<b style="font:inherit;color:#ffb38a">${error}</b><br>` : "") +
      (waiting
        ? `Bu kodu dostuna göndər. O qoşulan kimi oyun başlayır.<br><span id="code" style="font:bold 34px Georgia;letter-spacing:6px">${room}</span>`
        : online
          ? `Sən <b style="font:inherit">${room}</b> otağındasan (${net?.name ?? "qonaq"}). Rəqib: ${oppName}.`
          : `Onlayn duel oyna. Dəvət yarat və ya dostunun kodunu yaz.
<label style="display:block;margin-top:10px;font-size:12px">Server<input id="server" value="${base}" style="${field};font:inherit"></label>
<label style="display:block;margin-top:10px;font-size:12px">Dəvət kodu<input id="join" maxlength="5" autocomplete="off" style="${field};font:bold 20px Georgia;letter-spacing:4px;text-transform:uppercase"></label>`),
    online ? "Bağla" : "Dəvət yarat",
    online ? null : () => create(server()),
    online
      ? '<button id="leave">Otaqdan çıx</button>'
      : '<button id="joinbtn">Qoşul</button><button onclick="this.parentNode.close()">Ləğv et</button>',
  );
  modal.dataset.kind = "online";
  if ($("#leave"))
    $("#leave").onclick = () => {
      net?.say({ t: "leave" });
      net?.close();
      forget();
      location.reload();
    };
  if ($("#joinbtn"))
    $("#joinbtn").onclick = () => {
      let code = $("#join").value.trim().toUpperCase();
      if (!code) return $("#join").focus();
      let s = server();
      modal.close();
      connect(s, code);
    };
  function server() {
    let s = ($("#server")?.value.trim() || base).replace(/\/+$/, "");
    if (!/^https?:\/\//.test(s)) s = "https://" + s;
    localStorage.setItem("cayxana.server", s);
    return s;
  }
}
async function create(base) {
  try {
    let r = await fetch(base + "/api/room", { method: "POST" }),
      { code } = await r.json();
    if (!code) throw Error();
    connect(base, code);
  } catch {
    onlineMenu("Serverə qoşulmaq olmadı: " + base);
  }
}
$("#online").onclick = () => onlineMenu();
// ---- Tea. Tap your glass (or the tea button, or press T) to take a sip:
// reach, grip the waist, lift toward the face, tilt, sip, lower, set it on the
// saucer, release. Rəşad sips from his own glass now and then while you think.
// A tile move by the same hand cancels a sip cleanly: the glass goes home.
const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
// Phase timing from a motion study of drinking from a glass (Murphy et al.
// 2006, healthy adults: reach 1.21 s, to mouth 1.15, drink 1.71, back 1.77,
// return 1.00), played about 25% faster for a game.
const SIP = { reach: 950, lift: 1850, sip: 3150, lower: 4500, end: 5300 };
// minimum-jerk easing: the bell-shaped hand speed measured in real reaches
const mj = (x) => ((x = Math.max(0, Math.min(1, x))), x * x * x * (10 + x * (6 * x - 15)));
let drinks = { me: null, bot: null },
  botTeaAt = performance.now() + 20000 + rand() * 20000,
  sipCam = 0;
const teaCup = (who) => (who === "me" ? cup : other);
function teaSound(kind, vol = 1) {
  if (quiet()) return;
  // levels set well above the room bed so each contact is clearly heard
  if (kind === "lift") {
    ring([2900, 5100, 7300], 0.07 * vol, 0, 0.28, bus.fx);
    clack(0.12 * vol); // the glass leaves the saucer
  } else if (kind === "sip") {
    // a short slurp: two breaths of air over hot tea, then a swallow
    noise(0.22, 0.22 * vol, 1500, 0, bus.fx);
    noise(0.18, 0.16 * vol, 1100, 0.26, bus.fx);
    noise(0.12, 0.12 * vol, 380, 0.6, bus.fx);
  } else if (kind === "set") {
    ring([1700, 3300, 5400], 0.09 * vol, 0, 0.22, bus.fx);
    clack(0.5 * vol);
  } else if (kind === "pour") {
    noise(1.1, 0.14 * vol, 820, 0, bus.fx);
    ring([2500, 4400], 0.04 * vol, 1.05, 0.3, bus.fx);
  }
}
function drink(who) {
  let u = teaCup(who).userData,
    vol = who === "bot" ? 0.5 : 1;
  if (drinks[who]) return;
  if (u.level <= 0.02) {
    // empty: pour a fresh glass
    drinks[who] = { refill: true, t0: performance.now() };
    teaSound("pour", vol);
    if (flatOn) {
      drinks[who] = null;
      u.setLevel(1);
    }
    teaChanged();
    return;
  }
  if (flatOn) {
    // the 3D hand is asleep in 2D: the same sip as sound only
    teaSound("lift", vol);
    setTimeout(() => teaSound("sip", vol), 450);
    setTimeout(() => teaSound("set", vol), 1100);
    u.setLevel(u.level - 0.34);
    teaChanged();
    return;
  }
  drinks[who] = { t0: performance.now(), from: u.level, fired: {} };
}
/** Put the glass home at once (cancelled sip, view switch). */
function endDrink(who) {
  let d = drinks[who],
    u = teaCup(who).userData;
  if (!d) return;
  if (d.refill) u.setLevel(1);
  else {
    let e = performance.now() - d.t0;
    if (e > SIP.lift + 150) u.setLevel(d.from - 0.34); // the sip happened
    if (e > SIP.reach && e < SIP.lower) teaSound("set", who === "bot" ? 0.5 : 1);
  }
  u.held.position.set(0, WAIST, 0);
  u.held.rotation.set(0, 0, 0);
  u.top.rotation.x = 0;
  drinks[who] = null;
  if (who === "me") sipCam = 0;
  teaChanged();
}
function teaChanged() {
  $("#tea").ariaLabel = cup.userData.level <= 0.02 ? "Çay təzələ" : "Çay iç";
  $("#tea").classList.toggle("empty", cup.userData.level <= 0.02);
  flat?.render();
}
function teaMove(who, time) {
  let d = drinks[who];
  if (!d) return null;
  let c = teaCup(who),
    u = c.userData,
    e = time - d.t0,
    bot = who === "bot";
  if (d.refill) {
    u.setLevel(Math.min(1, e / 1200));
    if (e >= 1200) (drinks[who] = null), teaChanged();
    return null;
  }
  if (e >= SIP.end) {
    endDrink(who);
    return null;
  }
  let fire = (k, at) => {
    if (e >= at && !d.fired[k]) {
      d.fired[k] = true;
      teaSound(k, bot ? 0.5 : 1);
    }
  };
  fire("lift", SIP.reach);
  fire("sip", SIP.lift + 120);
  fire("set", SIP.lower);
  // reach and return are fast; transporting a full glass is about half speed
  let reach = mj(e / SIP.reach) * (1 - mj((e - SIP.lower) / (SIP.end - SIP.lower))),
    grip = mj((e - SIP.reach + 250) / 250) * (1 - mj((e - SIP.lower + 150) / 250)),
    up = mj((e - SIP.reach) / (SIP.lift - SIP.reach)) * (1 - mj((e - SIP.sip) / (SIP.lower - SIP.sip - 150))),
    tilt = mj((e - SIP.lift + 100) / 450) * (1 - mj((e - SIP.sip + 350) / 450));
  // the tea goes down while the glass is tipped
  u.setLevel(d.from - 0.34 * mj((e - SIP.lift) / (SIP.sip - SIP.lift - 350)));
  let home = c.localToWorld(vec(0, WAIST, 0)),
    mouth = bot
      ? animatePeople.head.getWorldPosition(vec()).add(vec(0.1, -0.8, 1.85)) // rim to the lips as he dips his head, hand clear of the face
      : cam.localToWorld(vec(0.45, -2.05, -1.9)), // to the lips: it leaves the frame bottom, as in life
    w = home.lerp(mouth, up);
  u.held.position.copy(c.worldToLocal(w.clone()));
  let a = tilt * (0.5 + (1 - u.level) * 0.75) * (bot ? -1 : 1);
  u.held.rotation.set(a, 0, 0);
  u.top.rotation.x = -a; // the surface stays level as the rim tips
  if (!bot) sipCam = reduceMotion ? 0 : tilt;
  let k = c.scale.x;
  return {
    bot,
    side: bot ? -1 : 1,
    reach,
    grip,
    // fingers close round the waist from the holder's side
    target: w.clone(),
    hold: w.clone(), // the hand wraps the glass waist
    k,
    lift: 0,
    sip: tilt, // bends the head to the glass
    wrap: 1,
    roll: (bot ? 1 : 1) * pi * 0.5, // palm on its side, facing the glass
  };
}
function teaFrame(time) {
  // a tile move needs the same hand: the sip ends cleanly first
  if (frameMove && drinks.me && !frameMove.bot && frameMove.side === 1) endDrink("me");
  if (frameMove && drinks.bot && frameMove.bot && frameMove.side === -1) endDrink("bot");
  // Rəşad sips while you think, refills when he runs out
  if (!online && !drinks.bot && time > botTeaAt && turn === 0 && !busy && !over && !frameMove) {
    drink("bot");
    botTeaAt = time + 35000 + rand() * 40000;
  }
  return [teaMove("me", time), teaMove("bot", time)].filter(Boolean);
}
$("#tea").onclick = () => drink("me");
/** In 2D the 3D frame loop sleeps, so the view plays the same cues itself,
 * timed to the CSS flight and landing (0.46 s, impact at about 0.33 s). */
function sound2d(ev, bot) {
  if (ev.type === "play") {
    noise(0.12, 0.11, 1110);
    setTimeout(() => slam({ bot, draw: false }, performance.now()), 330);
  } else if (ev.type === "draw") {
    noise(0.137, 0.129, 1110);
    setTimeout(() => clack(0.35), 380);
  }
}
// ---- 2D / 3D: one match, two views. The choice is remembered per device.
let flatOn = false;
const flat = createFlat($("#flat"), {
  state() {
    if (!hands) return null; // before the first deal
    let lastIndex = -1;
    if (pub?.last?.type === "play") lastIndex = pub.last.end ? board.length - 1 : 0;
    return {
      hand: hands[0],
      board,
      oppCount: hands[1].length,
      stock: stock.length,
      turn,
      myTurn: !turn && !busy && !over && !pending && pub?.phase === "play",
      canPlay: can(),
      scores,
      oppName,
      openEnds: board.length ? ends(board) : ["–", "–"],
      lastIndex,
      rev: pub?.rev ?? -1,
      teaLevel: cup.userData.level,
      round,
      ev: pub?.last ? { type: pub.last.type, side: pub.last.seat === undefined ? -1 : sideOf(pub.last.seat) } : null,
    };
  },
  ends: (t) => options(t, board),
  tea: () => drink("me"),
  // the same felt and walnut as the 3D table, made once when 2D first opens
  art: () => ({
    felt: felt.image.toDataURL("image/jpeg", 0.85),
    wood: walnut.image.toDataURL("image/jpeg", 0.8),
  }),
  play: (t, end) => move(t, end),
  draw: () => drawTile(),
});
function setView(v) {
  endDrink("me");
  endDrink("bot");
  flatOn = v === "2d";
  localStorage.setItem("cayxana.view", v);
  // an unfinished drag or choice is cancelled, never played
  drag = selected = hover = null;
  canvas.style.cursor = "default";
  document.body.classList.toggle("flat", flatOn);
  $("#view").textContent = flatOn ? "3D" : "2D";
  $("#view").ariaLabel = flatOn ? "3D görünüşə keç" : "2D görünüşə keç";
  if (!flatOn && hands) layout(true);
  flat.show(flatOn);
  if (hands) ui();
}
$("#view").onclick = () => setView(flatOn ? "3d" : "2d");
setView(localStorage.getItem("cayxana.view") === "2d" ? "2d" : "3d");
// After a reload or an app restart, rejoin the saved room. If the server is
// unreachable the offline game carries on; if the room is gone it is forgotten.
{
  let saved = JSON.parse(localStorage.getItem("cayxana.seat") || "null");
  if (saved?.base && saved?.code)
    addEventListener("load", () => connect(saved.base, saved.code, true));
}
let ray = new T.Raycaster(),
  pointer = new T.Vector2(),
  focus = 0;
function hit(e) {
  pointer.set(
    (e.clientX / innerWidth) * 2 - 1,
    1 - (2 * e.clientY) / innerHeight,
  );
  ray.setFromCamera(pointer, cam);
  let o = ray.intersectObjects(
    [...hands[0], ...stock].map((t) => pieces.get(t).userData.body),
    false,
  )[0];
  if (o) return o.object.parent.userData.t;
  if (e.pointerType !== "touch" || turn || busy || over) return;
  let best, dist = 36;
  for (let t of hands[0]) {
    let [x, y] = screen(...pieces.get(t).position.toArray()),
      d = Math.hypot(x - e.clientX, y - e.clientY);
    if (d < dist) [best, dist] = [t, d];
  }
  return best;
}
function hitTea(e) {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (2 * e.clientY) / innerHeight);
  ray.setFromCamera(pointer, cam);
  return ray.intersectObject(cup.userData.held, true).length > 0;
}
function highlight(t) {
  if (hover !== t) {
    hover = t;
    layout();
  }
}
canvas.onpointermove = (e) => {
  focus = (e.clientX / innerWidth - 0.5) * 0.32;
  if (!drag && hitTea(e)) return void (canvas.style.cursor = "pointer");
  if (busy || turn || over) return;
  let t = hit(e);
  if (drag && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 9) {
    drag.moved = true;
    selected = drag.t;
    layout();
    ui();
    let g = pieces.get(selected);
    g.userData.anim = null;
    ray.ray.intersectPlane(new T.Plane(vec(0, 1, 0), -0.85), g.position);
    g.position.z = T.MathUtils.clamp(g.position.z, -2.65, 4.3);
    g.position.x = T.MathUtils.clamp(g.position.x, -5.2, 5.2);
    g.rotation.set(0, pi / 2, 0);
    canvas.style.cursor = "grabbing";
    return;
  }
  let ok = hands[0].includes(t) && options(t, board).length;
  canvas.style.cursor =
    ok || (stock.includes(t) && !can()) ? "pointer" : "default";
  highlight(ok ? t : null);
};
canvas.onpointerdown = (e) => {
  if (!drag && hitTea(e)) return drink("me");
  if (turn || busy || over) return;
  let t = hit(e);
  if (stock.includes(t)) return drawTile();
  if (hands[0].includes(t) && options(t, board).length) {
    drag = { t, x: e.clientX, y: e.clientY };
    canvas.setPointerCapture(e.pointerId);
  } else {
    selected = null;
    layout();
    ui();
  }
};
canvas.onpointerup = (e) => {
  if (!drag) return;
  let { t, moved } = drag;
  drag = null;
  let opts = options(t, board);
  if (moved) {
    let dist = ([i, x, y]) => Math.hypot(x - e.clientX, y - e.clientY);
    if (e.clientY < screen(0, 0, 3.7)[1]) {
      heldTile = true;
      move(t, targets.sort((a, b) => dist(a) - dist(b))[0][0]);
      heldTile = false;
      return;
    }
    selected = hover = null;
    pieces.get(t).userData.to.set(99, 0, 99);
  } else if (opts.length === 1 || ends(board)[0] === ends(board)[1])
    return move(t, opts.at(-1));
  else selected = selected === t ? null : t;
  layout();
  ui();
};
canvas.onpointercancel = () => {
  drag = selected = hover = null;
  layout(true);
  ui();
};
canvas.onpointerleave = () => {
  if (!drag && !busy) highlight(null);
};
window.addEventListener("keydown", (e) => {
  if (e.code === "KeyT" && !modal.open && !e.repeat && e.target.tagName !== "INPUT") drink("me");
  if (e.code === "Space" && !flatOn && !modal.open && e.target.tagName !== "BUTTON") {
    e.preventDefault();
    if (!e.repeat) leanGoal = 1 - leanGoal;
  }
});
canvas.onwheel = (e) => {
  e.preventDefault();
  leanGoal = sat(leanGoal - e.deltaY * 0.007);
};
window.onresize = size;
size();
game = createMatch({ seed, scriptedOpen: false, fairOpen: true });
deliver(view(game, me), true);
// ---- Frame loop. Motion is time-based so it looks the same at 60 and 120 Hz.
// Shadows and tile shadow planes update only when something moves, and the
// render resolution adapts if frames run slow.
function tick(time) {
  if (flatOn) {
    last = 0; // the 3D scene sleeps while the 2D board is shown
    return requestAnimationFrame(tick);
  }
  let dt = Math.min(50, time - (last || time));
  last = time;
  // adaptive resolution: step down after ~1.5 s of slow frames, back up when smooth
  if (dt > 24) (slow++, (fast = 0));
  else if (dt < 15) (fast++, (slow = 0));
  if (slow > 90 && pixel > 1) {
    pixel = Math.max(1, pixel - 0.25);
    renderer.setPixelRatio(pixel);
    slow = 0;
  } else if (fast > 600 && pixel < Math.min(devicePixelRatio, pixelCap)) {
    pixel = Math.min(devicePixelRatio, pixelCap, pixel + 0.25);
    renderer.setPixelRatio(pixel);
    fast = 0;
  }
  cameraPose(time, dt);
  frameMove = null;
  roomEvent(time);
  motes.position.set(
    0.22 * Math.sin(time * 0.0004),
    0.16 * Math.sin(time * 0.00057),
    0,
  );
  motes.rotation.y = 0.08 * Math.sin(time * 0.00023);
  for (let [a, off] of steam) {
    let u = (time * 0.00032 + off) % 1;
    a.position.set(Math.sin(u * 6 + time * 0.001) * 0.14, 1.85 + u * 1.46, 0);
    a.scale.set(0.25 + 0.45 * u, 0.54, 1);
    a.material.opacity = 0.085 * Math.sin(u * pi) * Math.min(1, a.userData.cup.userData.level * 3);
  }
  let moving = false;
  for (let [t, g] of pieces) {
    let u = g.userData,
      a = u.anim;
    if (a) {
      moving = true;
      let f = Math.min(1, (time - a.start) / a.d),
        k = Math.min(1, Math.max(0, f) / (a.fly ? 0.79 : 1)),
        v = k * k * (3 - 2 * k);
      g.position.lerpVectors(a.from, u.to, v);
      g.quaternion.slerpQuaternions(a.q, u.q, v);
      g.scale.setScalar(a.s + (u.s - a.s) * v);
      if (a.deal) g.position.y += Math.sin(pi * v) * 0.55; // dealt tiles arc in
      if (a.fly) carry(g, u, a, f, time);
      if (f === 1) u.anim = null;
    } else if (!shadowsDirty && drag?.t !== t) continue;
    let sh = u.shadow,
      s = g.scale.x,
      held = inHand.has(t);
    sh.position.set(g.position.x, 0.012, g.position.z);
    sh.scale.set(1.9 * s, (held ? 1.65 : 3) * s, 1);
    sh.rotation.z = held ? 0 : yaw.setFromQuaternion(u.q, "YXZ").y;
    sh.material.opacity = Math.min(0.87, 0.64 / (g.position.y + 0.32));
  }
  shadowsDirty = false;
  if (drag?.moved) {
    moving = true;
    let g = pieces.get(drag.t);
    frameMove = {
      bot: false,
      side: g.userData.to.x < 0 ? -1 : 1,
      reach: 1,
      grip: 1,
      target: g.position.clone().add(vec(0, 0.42, 0)),
      lift: 0,
    };
  }
  // the shadow map is the most expensive pass: every frame while tiles or
  // arms move, otherwise every third frame for the breathing hands
  renderer.shadowMap.needsUpdate =
    moving || frameMove || drinks.me || drinks.bot || ++frame % 3 === 0;
  pin(drawBtn, -5.39 * ratio + tall * 0.6, 0, 2.68 - tall * 0.95);
  if (selected && board.length > 1) {
    let pp = path(board.length);
    for (let [j, label] of [...$("#choices").children].entries()) {
      let end = targets[j][0],
        a = pp[end ? pp.length - 1 : 0];
      pin(label, a.x, 0.36, a.z);
      targets[j] = [end, ...screen(a.x, 0.36, a.z)];
    }
  }
  let teaMoves = teaFrame(time);
  pin($("#tea"), cup.position.x, 2.75 * cup.scale.x, cup.position.z + 0.2);
  animatePeople(time, [frameMove, ...teaMoves], !!turn);
  renderer.render(scene, cam);
requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
