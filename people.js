import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "three";
import scan from "./LeePerrySmith.glb";
import albedo from "./Map-COL.jpg";
import normal from "./Infinite-Level_02_Tangent_SmoothUV.jpg";
import carpet from "./carpet.jpg";

export function furnish({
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
}) {
  const pi = Math.PI,
    sin = Math.sin,
    cos = Math.cos,
    clamp = (x) => Math.max(0, Math.min(1, x)),
    smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
    loader = new T.TextureLoader();
  function load(url, color = true) {
    let t = loader.load(url);
    if (color) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function ball(p, m, x, y, z, w, h, d) {
    let a = mesh(p, new T.SphereGeometry(1, 28, 18), m, x, y, z);
    a.scale.set(w, h, d);
    a.castShadow = true;
    return a;
  }
  // Horizontal cross sections with offset centers, useful for tailoring sleeves and hands.
  function form(p, m, rings, n = 32) {
    let pos = [],
      uv = [],
      idx = [];
    for (let j = 0; j < rings.length; j++) {
      let [y, w, d, x = 0, z = 0] = rings[j];
      for (let i = 0; i <= n; i++) {
        let a = (i * 2 * pi) / n;
        pos.push(x + w * sin(a), y, z + d * cos(a));
        uv.push(i / n, j / (rings.length - 1));
        if (i < n && j) {
          let k = j * (n + 1) + i;
          idx.push(k - n - 1, k - n, k, k, k - n, k + 1);
        }
      }
    }
    let geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    let o = mesh(p, geo, m);
    o.castShadow = true;
    return o;
  }
  function tube(p, m, points, r) {
    let o = mesh(
      p,
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((a) => vec(...a))),
        24,
        r,
        9,
        false,
      ),
      m,
    );
    o.castShadow = true;
    return o;
  }
  function textile(color, repeat = 3, skin = false) {
    let map = texture(256, 256, (g, w, h) => {
      let img = g.createImageData(w, h);
      for (let y = 0, k = 0; y < h; y++)
        for (let x = 0; x < w; x++, k += 4) {
          let a = skin
            ? 225 + Math.random() * 28
            : 194 +
              Math.random() * 41 +
              14 * sin(((x + (y % 8 > 4 ? y : -y)) * pi) / 2);
          img.data.set([a, a, a, 255], k);
        }
      g.putImageData(img, 0, 0);
    });
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(repeat, repeat);
    return mat(color, {
      map,
      bumpMap: map,
      bumpScale: skin ? 0.008 : 0.04,
      roughness: skin ? 0.63 : 0.91,
    });
  }
  let coat = textile(0x304848),
    rib = textile(0x1e3334),
    shirt = textile(0xf3e2c5),
    skin = textile(0xc17d5d, 1, true),
    nail = mat(0xc18a72),
    cap = textile(0x50362b),
    pants = textile(0x263448),
    denim = textile(0x364860),
    seam = mat(0x171713),
    gold = mat(0xdda256, { metalness: 0.48, roughness: 0.34 });
  let torso = group(),
    head = group(torso);
  let body = form(torso, coat, [
    [-4, 3, 1.7],
    [-1, 3.2, 1.85],
    [0.45, 3.3, 1.93],
    [0.6, 3.25, 1.92],
    [0.67, 3.34, 1.99],
    [0.83, 3.34, 1.95],
    [1.1, 3.26, 1.83],
    [2.4, 3.32, 1.74],
    [3.7, 3.47, 1.76],
    [4.65, 3.46, 1.63],
    [5.13, 3.15, 1.49],
    [5.38, 2.7, 1.39],
    [5.73, 1.46, 1.22],
    [5.8, 1.14, 1.01],
    [5.82, 0, 0],
  ]);
  // Scan supplied under CC BY 3.0 by Lee Perry-Smith / Infinite Realities.
  let data = new DataView(scan.buffer, scan.byteOffset, scan.byteLength),
    jsonLen = data.getUint32(12, true),
    info = JSON.parse(new TextDecoder().decode(scan.slice(20, 20 + jsonLen)));
  let geo = new T.BufferGeometry();
  for (let [i, key] of ["index", "position", "normal", "uv"].entries()) {
    let view = info.bufferViews[i],
      off = 28 + jsonLen + view.byteOffset,
      C = i ? Float32Array : Uint16Array;
    let attr = new T.BufferAttribute(
      new C(scan.slice(off, off + view.byteLength).buffer),
      [1, 3, 3, 2][i],
    );
    if (i) geo.setAttribute(key, attr);
    else geo.setIndex(attr);
  }
  // Taper the scanned neck into the sweater and tint the jaw with short stubble.
  let pos = geo.attributes.position,
    colors = [];
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i),
      w = Math.abs(x + 0.06);
    let taper = 1 - 0.81 * smooth((-y - 1.15) / 0.98);
    pos.setX(i, x * taper);
    pos.setZ(i, z * taper);
    if (y > 2.71) pos.setY(i, 2.71 + (y - 2.71) * 0.68);
    let beard =
      smooth((0.12 + w * 0.71 - y + 0.07 * sin(x * 67) * sin(y * 32)) / 0.27) *
      smooth((y + 1.29) * 4);
    let lip =
      smooth((0.29 - Math.abs(y - 0.398)) / 0.16) * smooth((0.76 - w) / 0.24);
    let moustache =
      smooth((0.186 - Math.abs(y - 0.655 + 0.27 * w * w)) / 0.1) *
      smooth((0.8 - w) / 0.25);
    let pigment =
      Math.max(moustache, beard * (1 - lip)) * smooth((z - 0.29) * 2.6);
    let k = 1 - pigment * (0.87 + 0.101 * sin(i * 31.4));
    colors.push(k, k, k);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  let map = load(albedo),
    nm = load(normal, false);
  map.flipY = nm.flipY = true;
  let face = mesh(
    head,
    geo,
    mat(0xffe5d1, {
      vertexColors: true,
      map,
      normalMap: nm,
      normalScale: new T.Vector2(0.65, 0.65),
      roughness: 0.71,
    }),
  );
  face.castShadow = true;
  face.scale.setScalar(0.8);
  face.position.set(0.065, 0, 0);
  let eyes = [];
  for (let s of [-1, 1]) {
    let socket = group(head);
    socket.position.set(s * 0.494 + 0.002, 1.34, 1.506);
    socket.rotation.y = s * 0.14;
    let white = ball(socket, mat(0x9d8878), 0, 0, 0, 0.236, 0.083, 0.091);
    let iris = group(socket);
    ball(iris, mat(0x311c12), 0, 0, 0.083, 0.082, 0.079, 0.028);
    ball(iris, mat(0x100a08), 0, 0, 0.104, 0.047, 0.047, 0.014);
    ball(
      iris,
      new T.MeshBasicMaterial({ color: 0xfff1c6 }),
      -0.021,
      0.029,
      0.118,
      0.013,
      0.012,
      0.007,
    );
    tube(
      socket,
      mat(0x523129),
      [
        [-0.22, -0.01, 0.018],
        [-0.105, 0.078, 0.072],
        [0.04, 0.087, 0.09],
        [0.155, 0.056, 0.053],
        [0.22, 0.002, 0.016],
      ],
      0.021,
    );
    eyes.push([socket, iris]);
  }
  let hat = group(head);
  hat.position.set(0, 2.18, 0.04);
  hat.rotation.z = -0.076;
  hat.scale.set(1.105, 0.76, 1.065);
  ball(hat, cap, 0, 0.49, -0.08, 1.58, 0.89, 1.84).rotation.x = 0.17;
  ball(hat, rib, 0, 0.2, 0, 1.48, 0.39, 1.64);
  ball(hat, cap, 0, 0.08, 1.19, 1.31, 0.124, 1.14).rotation.x = 0.08;
  ball(hat, cap, 0, 1.35, -0.26, 0.12, 0.08, 0.12);
  for (let j = -1; j <= 1; j++)
    tube(
      hat,
      seam,
      [
        [j * 1.03, 0.15, 1.24],
        [j * 0.86, 0.84, 0.91],
        [j * 0.48, 1.24, 0.16],
        [0, 1.36, -0.28],
      ],
      0.016,
    );
  let collar = form(torso, shirt, [
    [4.05, 0.01, 0.01, 0, 1.73],
    [4.5, 0.58, 0.09, 0, 1.65],
    [5.42, 1.43, 0.5, 0, 1.06],
    [5.93, 1.1, 1.09, 0, 0.09],
  ]);
  for (let s of [-1, 1]) {
    tube(
      torso,
      rib,
      [
        [0, 4.04, 1.78],
        [s * 0.73, 4.72, 1.63],
        [s * 1.25, 5.48, 1.1],
        [s * 1.2, 5.76, 0.08],
      ],
      0.106,
    );
    let fold = box(torso, 0.61, 0.91, 0.18, 0.055, shirt, s * 0.81, 5.23, 1.48);
    fold.rotation.z = s * 0.4;
    fold.rotation.x = -0.35;
  }
  for (let y of [4.36, 4.8])
    ball(torso, shirt, 0, y, 1.76, 0.063, 0.063, 0.035);
  let toolHands = [];
  const smoothstep = (x) => {
    x = Math.max(0, Math.min(1, x));
    return x * x * (3 - 2 * x);
  };
  function makeHand(s, bot) {
    let p = group(),
      base = group(p),
      digits = [];
    base.scale.x = bot ? s : -s;
    let palm = form(base, skin, [
      [-0.35, 0.32, 0.28],
      [-0.12, 0.49, 0.31],
      [0.22, 0.54, 0.31],
      [0.58, 0.65, 0.34],
      [0.92, 0.67, 0.31],
      [1.21, 0.66, 0.258],
      [1.38, 0.56, 0.21],
      [1.48, 0.01, 0.01],
    ]);
    palm.rotation.x = pi / 2;
    ball(base, skin, -0.38, -0.075, 0.67, 0.37, 0.275, 0.61).rotation.y = -0.25;
    for (let i = 0; i < 5; i++) {
      let thumb = i === 4,
        first = group(base),
        last = group(first),
        r = [0.17, 0.176, 0.16, 0.139, 0.205][i],
        len = [0.69, 0.745, 0.68, 0.522, 0.54][i];
      first.position.set(
        thumb ? -0.52 : (i - 1.5) * 0.318,
        thumb ? -0.06 : 0.014,
        thumb ? 0.81 : 1.24 - Math.abs(i - 1) * 0.065,
      );
      let a = form(
        first,
        skin,
        [
          [-0.21, 0.04, 0.04],
          [-0.12, r * 0.85, r],
          [0, r * 1.05, r * 1.08],
          [len * 0.33, r * 0.96, r * 0.94],
          [len * 0.72, r * 0.9, r * 0.89],
          [len * 0.97, r, r],
          [len + 0.09, r * 0.74, r * 0.75],
          [len + 0.13, 0.01, 0.01],
        ],
        16,
      );
      a.rotation.x = pi / 2;
      last.position.z = len;
      let b = form(
        last,
        skin,
        [
          [-0.084, r * 0.74, r * 0.7],
          [0, r * 0.97, r * 0.97],
          [len * 0.24, r * 0.875, r * 0.87],
          [len * 0.43, r * 0.89, r * 0.91],
          [len * 0.48, r * 0.845, r * 0.86],
          [len * 0.56, r * 0.89, r * 0.91],
          [len * 0.8, r * 0.84, r * 0.83],
          [len * 0.94, r * 0.61, r * 0.57],
          [len, 0.02, 0.015],
        ],
        16,
      );
      b.rotation.x = pi / 2;
      ball(
        last,
        nail,
        0,
        r * 0.785,
        len * 0.708,
        r * 0.58,
        0.019,
        len * 0.172,
      ).rotation.x = 0.08;
      digits.push({ first, last, thumb });
    }
    let upper = form(scene, coat, [
      [-0.07, 0.04, 0.04],
      [0, 0.73, 0.74],
      [0.06, 0.91, 0.92],
      [0.145, 0.99, 1.05],
      [0.26, 1.01, 1.04],
      [0.55, 0.86, 0.93],
      [0.67, 0.88, 0.92],
      [0.71, 0.85, 0.85],
      [0.73, 0.91, 0.93],
      [0.78, 0.84, 0.88],
      [0.87, 0.85, 0.88],
      [0.94, 0.68, 0.71],
      [1, 0.31, 0.38],
      [1.02, 0.01, 0.01],
    ]);
    let lower = form(scene, bot ? coat : denim, [
      [-0.185, 0.02, 0.02],
      [-0.08, 0.65, 0.65],
      [0, 0.83, 0.83],
      [0.17, 0.89, 0.86],
      [0.27, 0.83, 0.82],
      [0.31, 0.86, 0.85],
      [0.34, 0.79, 0.8],
      [0.64, 0.68, 0.69],
      [0.71, 0.7, 0.7],
      [0.75, 0.66, 0.67],
      [0.81, 0.64, 0.65],
      [0.83, 0.01, 0.01],
    ]);
    let cuff = form(scene, bot ? rib : pants, [
      [0.75, 0.66, 0.66],
      [0.77, 0.7, 0.7],
      [0.91, 0.59, 0.6],
      [0.93, 0.56, 0.58],
      [0.94, 0.01, 0.01],
    ]);
    let wrist = form(scene, skin, [
      [0.8, 0.49, 0.49],
      [0.93, 0.455, 0.41],
      [1, 0.43, 0.39],
      [1.035, 0.31, 0.27],
    ]);
    let watch;
    if (!bot && s < 0) {
      watch = group();
      ball(watch, seam, 0, 0, 0, 0.59, 0.48, 0.27);
      for (let [m, r, y] of [
        [gold, 0.36, 0.433],
        [rib, 0.324, 0.497],
      ]) {
        let dial = mesh(
          watch,
          new T.CylinderGeometry(r, r, 0.085, 40),
          m,
          0,
          y,
          0,
        );
      }
      for (let i = 0; i < 12; i++)
        ball(
          watch,
          gold,
          0.264 * sin((i * pi) / 6),
          0.544,
          0.264 * cos((i * pi) / 6),
          0.019,
          0.01,
          0.019,
        );
      tube(
        watch,
        shirt,
        [
          [0.18, 0.552, -0.14],
          [0, 0.552, 0],
          [-0.134, 0.552, -0.051],
        ],
        0.013,
      );
    }
    let contact = shadow(scene, 2.38, 3.38, 0, 0);
    function span(obj, a, b) {
      let axis = b.clone().sub(a);
      obj.position.copy(a);
      obj.scale.y = axis.length();
      obj.quaternion.setFromUnitVectors(vec(0, 1, 0), axis.normalize());
    }
    // two-bone arm: the elbow drops down and out to the side, as in a real
    // reach-to-mouth (shoulder abduction rises to ~40 degrees when drinking)
    function elbowFor(shoulder, wristPos) {
      let dir = wristPos.clone().sub(shoulder),
        dist = dir.length();
      dir.normalize();
      let bend = vec(s * 0.83, -1, bot ? -0.07 : 0.27);
      bend.addScaledVector(dir, -dir.dot(bend)).normalize();
      let elbow = shoulder
        .clone()
        .lerp(wristPos, 0.508)
        .addScaledVector(
          bend,
          Math.sqrt(Math.max(0.45, 4.23 ** 2 - (dist * 0.5) ** 2)),
        );
      elbow.y = Math.max(0.84, elbow.y);
      if (!bot) elbow.z = Math.max(7.8, elbow.z);
      return elbow;
    }
    function update(t, moves, breath) {
      // each hand follows its own move (a tile, a tea glass), if any
      let m = moves.find((x) => x.bot === bot && x.side === s),
        active = !!m,
        reach = active ? m.reach : 0,
        curl = active ? m.grip : 0;
      let yaw = (bot ? 0 : pi) - s * (s < 0 ? 0.68 : 0.32) * (bot ? 1 : -1);
      let tip = bot
        ? vec(s * 3.16, 0.177, s < 0 ? -3.32 : -2.95)
        : vec(s * 3.4, 0.18, s < 0 ? 4.48 : 3.94);
      let drift = 0.055 * sin(t * 1.62 + s);
      tip.x += drift;
      tip.z += breath * 0.04;
      if (active) {
        tip.lerp(m.target, reach);
        yaw += ((bot ? 0 : pi) - yaw - s * (bot ? 1 : -1) * 0.17) * reach;
        tip.y += m.lift;
      }
      // roll turns the palm on its side to close round a glass
      p.rotation.set(
        0.04 + 0.07 * reach,
        yaw,
        s * 0.055 * (bot ? 1 : -1) + (active && m.roll ? m.roll * reach : 0),
        "YXZ",
      );
      let off = vec(
        -0.29 * (bot ? s : -s),
        -0.086 - 0.52 * curl,
        2.19 + 0.1 * curl,
      ).applyQuaternion(p.quaternion);
      p.position.copy(tip).sub(off);
      let shoulder = bot
        ? vec(s * 2.74, 4.67, -0.025).applyMatrix4(torso.matrixWorld)
        : vec(s * 3.34, 4.9, 11.05);
      if (active && m.hold) {
        // Holding a glass (Murphy et al. 2006, drinking from a glass): all
        // fingers round the waist, none under it, and the hand follows the
        // forearm instead of keeping its table pose, so the wrist never kinks.
        // the armudu glass is narrowest 0.23 above its pivot: hold it there
        let glass = m.hold.clone().add(vec(0, 0.23 * (m.k || 1), 0)),
          wrist = glass.clone(),
          q = new T.Quaternion(),
          palm = vec(),
          toGlass = vec();
        for (let k = 0; k < 3; k++) {
          // the wrist bends so the fingers wrap the glass level, whatever
          // angle the forearm comes up at
          let f = wrist.clone().sub(elbowFor(shoulder, wrist));
          f.y *= 0.3;
          f.normalize();
          q.setFromUnitVectors(vec(0, 0, 1), f);
          // roll about the forearm so the palm (local -y) faces the glass
          palm.set(0, -1, 0).applyQuaternion(q);
          // grip from the hand's own side and a little from behind the
          // glass, never across the body or in front of the face
          toGlass.set(-s * (bot ? 0.95 : 0.75), 0, bot ? 0.3 : -0.6);
          toGlass.addScaledVector(f, -toGlass.dot(f)).normalize();
          let roll = Math.atan2(palm.clone().cross(toGlass).dot(f), palm.dot(toGlass));
          q.premultiply(new T.Quaternion().setFromAxisAngle(f, roll));
          // palm centre a glass radius off the axis, fingers past it
          wrist
            .copy(glass)
            .addScaledVector(toGlass, -0.88) // glass radius + palm: no clipping
            .sub(vec(0, -0.2, 0.92).applyQuaternion(q));
        }
        let w = smoothstep(reach);
        p.position.lerp(wrist, w);
        p.quaternion.slerp(q, w);
      }
      digits.forEach(({ first, last, thumb }, i) => {
        first.rotation.y = thumb
          ? -0.55 + 0.57 * curl
          : (i - 1.5) * (0.078 - 0.049 * reach);
        first.position.z = thumb
          ? 0.81 + 0.236 * curl
          : 1.24 - Math.abs(i - 1) * 0.065;
        first.rotation.x = thumb
          ? 0.12 + 0.26 * curl
          : 0.086 + 0.25 * curl + (i > 1 && !thumb ? 0.04 * reach : 0);
        last.rotation.x = thumb
          ? 0.14 + 0.285 * curl
          : 0.15 + 0.61 * curl + (i > 1 ? 0.54 * reach : 0);
        if (thumb) last.rotation.y = 0.61 + 0.22 * curl;
        // a glass needs a full wrap: fingers close round its waist
        let wrap = active && m.wrap ? m.wrap * curl : 0;
        if (thumb) {
          first.rotation.y += 0.35 * wrap;
          last.rotation.x += 0.3 * wrap;
        } else {
          // fingertips rest on the glass surface rather than through it
          first.rotation.x += (0.34 + i * 0.05) * wrap;
          last.rotation.x += 0.4 * wrap;
        }
        if (bot && i === 0 && !active) {
          let tap = Math.pow(Math.max(0, Math.sin(4.7 * t + s)), 8) * 0.16;
          first.rotation.x -= tap;
          last.rotation.x -= tap * 0.6;
        }
      });
      let wristPos = p.position,
        elbow = elbowFor(shoulder, wristPos);
      span(upper, shoulder, elbow);
      for (let obj of [lower, cuff, wrist]) span(obj, elbow, wristPos);
      if (watch) {
        watch.position.copy(elbow).lerp(wristPos, 0.939);
        watch.rotation.set(0, yaw, 0.09, "YXZ");
      }
      contact.position.set(
        (wristPos.x + tip.x) / 2,
        0.014,
        (wristPos.z + tip.z) / 2,
      );
      contact.rotation.z = yaw;
      contact.material.opacity = 0.63 / (1 + Math.max(0, tip.y - 0.4));
    }
    toolHands.push(update);
  }
  for (let s of [-1, 1]) {
    makeHand(s, true);
    makeHand(s, false);
    let leg = group();
    leg.position.set(s * 1.9, -3.34, 7.8);
    leg.rotation.y = -s * 0.17;
    let thigh = form(leg, pants, [
      [-4, 0.1, 0.1],
      [-3.7, 1.04, 1.05],
      [-3, 1.25, 1.23],
      [-2, 1.31, 1.22],
      [-1.58, 1.35, 1.23],
      [-1.46, 1.3, 1.22],
      [0.1, 1.44, 1.31],
      [1.74, 1.51, 1.36],
      [3.5, 1.52, 1.35],
      [4.5, 0.05, 0.05],
    ]);
    thigh.rotation.x = pi / 2;
    tube(
      leg,
      denim,
      [
        [s * 1.22, 0.1, -2.8],
        [s * 1.38, 0.18, -0.5],
        [s * 1.48, 0.25, 2.8],
      ],
      0.026,
    );
  }
  // A paneled tea room, with woven rugs, banquettes, fretwork and warm lanterns.
  let room = group(),
    rug = mat(0xa68a77, { map: load(carpet) }),
    darkwood = mat(0x402419),
    bronze = mat(0x6a381d, { metalness: 0.24 }),
    wall = mat(0x48301f),
    cushion = textile(0x681e15);
  scene.background = new T.Color(0x26150d);
  scene.fog = new T.FogExp2(0x1e110a, 0.017);
  function block(m, x, y, z, w, h, d, r = 0.04) {
    return r
      ? box(room, w, h, d, r, m, x, y, z)
      : mesh(room, new T.BoxGeometry(w, h, d), m, x, y, z);
  }
  block(wall, 0, 1, -19, 68, 32, 0.4, 0);
  block(darkwood, 0, -10.6, 0, 70, 0.4, 70, 0);
  plane(room, 32, 19, rug, 0, -10.25, 0.6);
  let hanging = plane(room, 16, 8, rug, 0, 4.87, -18.64);
  hanging.rotation.x = 0;
  for (let x = -30; x <= 30; x += 3)
    block(wood, x, -4.3, -18.45, 2.96, 9, 0.37, 0);
  for (let y of [-0.2, 0.23]) block(darkwood, 0, y, -18.1, 66, 0.29, 0.59);
  for (let s of [-1, 1]) {
    block(wood, 8.46 * s, 2, -17.95, 0.72, 26, 0.82);
    for (let y of [0, 0.4, 8.5, 8.9])
      block(bronze, 8.46 * s, y, -17.95, 0.96, 0.15, 0.95);
    block(darkwood, s * 15, -6.99, -15, 19, 6, 5);
    block(cushion, s * 15, -3.9, -15, 19, 0.99, 5.2, 0.34);
    block(cushion, s * 15, -1.4, -17.21, 19, 4.53, 1, 0.35);
    for (let x = 7; x < 25; x += 4.2) {
      let pillow = block(rug, s * x, -1.67, -16.08, 3.85, 2.98, 1.24, 0.48);
      pillow.rotation.x = -0.19;
      pillow.rotation.z = 0.13 * sin(x);
    }
    for (let x of [13.5]) {
      let table = mesh(
        room,
        new T.CylinderGeometry(4.28, 4.15, 0.56, 56),
        wood,
        s * x,
        -1.6,
        -10.1,
      );
      mesh(
        room,
        new T.CylinderGeometry(0.67, 0.99, 8, 28),
        darkwood,
        s * x,
        -5.86,
        -10.1,
      );
      let rugShadow = shadow(room, 11, 10, s * x, -10.1);
      rugShadow.position.y = -10.2;
      for (let offset of [-1.7, 1.7]) {
        mesh(
          room,
          new T.CylinderGeometry(0.81, 0.65, 0.13, 28),
          shirt,
          s * x + offset,
          -1.25,
          -10.22,
        );
        let cay = form(room, mat(0x60190a), [
          [0, 0.27, 0.27],
          [0.26, 0.36, 0.36],
          [0.73, 0.258, 0.258],
          [1, 0.329, 0.329],
          [1, 0.01, 0.01],
        ]);
        cay.position.set(s * x + offset, -1.21, -10.22);
        let handle = mesh(
          room,
          new T.TorusGeometry(0.334, 0.018, 8, 28),
          gold,
          s * x + offset,
          -0.21,
          -10.22,
        );
        handle.rotation.x = pi / 2;
        let saucerShadow = shadow(room, 2.62, 2.65, s * x + offset, -10.2);
        saucerShadow.position.y = -1.31;
      }
    }
    for (let x of [6.6, 16.5]) {
      let lamp = group(room);
      lamp.position.set(s * x, x > 9 ? 4.3 : 6.05, -13.9);
      mesh(lamp, new T.CylinderGeometry(0.04, 0.04, 12), darkwood, 0, 6, 0);
      let flame = new T.MeshBasicMaterial({ color: 0xffd483 });
      ball(lamp, flame, 0, 0, 0, 0.71, 1.06, 0.71);
      for (let y of [-1, 1]) {
        ball(lamp, bronze, 0, y * 0.96, 0, 0.66, 0.34, 0.66);
        ball(lamp, gold, 0, y * 1.33, 0, 0.16, 0.21, 0.16);
      }
      for (let j = 0; j < 10; j++) {
        let angle = j * pi * 0.2;
        tube(
          lamp,
          bronze,
          [-1, -0.6, 0, 0.6, 1].map((y) => [
            0.734 * sin(angle) * Math.sqrt(1 - 0.79 * y * y),
            y,
            0.734 * cos(angle) * Math.sqrt(1 - 0.79 * y * y),
          ]),
          0.039,
        );
      }
      let glow = new T.PointLight(0xff953c, 38, 9);
      glow.position.set(0, -0.21, 1.04);
      lamp.add(glow);
      let bloom = new T.Sprite(
        new T.SpriteMaterial({
          map: texture(128, 128, (g) => {
            let a = g.createRadialGradient(64, 64, 1, 64, 64, 64);
            a.addColorStop(0, "#ffad48aa");
            a.addColorStop(0.36, "#ff8b3030");
            a.addColorStop(1, "#ff870000");
            g.fillStyle = a;
            g.fillRect(0, 0, 128, 128);
          }),
          blending: T.AdditiveBlending,
          depthWrite: false,
        }),
      );
      lamp.add(bloom);
      bloom.scale.set(6, 6, 1);
      bloom.position.z = 0.92;
    }
  }
  let windowMap = texture(512, 1024, (g, w, h) => {
    g.fillStyle = "#ffd79a";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 128)
      for (let x = 0; x < w; x += 128) {
        g.strokeStyle = "#572e19";
        g.lineWidth = 6;
        star(g, x + 64, y + 64, 63);
        g.fillStyle = (x + y) % 256 ? "#962f17" : "#26665f";
        g.fillRect(x + 47, y + 47, 34, 34);
      }
  });
  for (let j = 0; j < 5; j++) {
    let pane = plane(
      room,
      4.05,
      10,
      new T.MeshBasicMaterial({ map: windowMap, color: 0xf4b36f }),
      -11.15 - 4.4 * j,
      4.69,
      -18.29,
    );
    pane.rotation.x = 0;
  }
  for (let y of [1.3, 4.6, 7.9]) {
    block(wood, 18, y, -17.22, 18, 0.27, 2.62);
    for (let x = 10; x < 26; x += 2.1) {
      if (sin(x * 2.4 + y * 3) > 0.29) continue;
      let pot = form(room, bronze, [
        [0, 0.59, 0.59],
        [0.15, 0.78, 0.78],
        [0.77, 0.86, 0.86],
        [1.42, 0.45, 0.45],
        [1.7, 0.66, 0.66],
        [1.81, 0, 0],
      ]);
      pot.position.set(x, y + 0.15, -17.18);
      let h = 0.64 + 0.2 * cos(y + x);
      pot.scale.set(0.86, h, 0.86);
      ball(room, darkwood, x, y + 0.15 + h * 1.82, -17.18, 0.15, 0.12, 0.15);
      tube(
        room,
        bronze,
        [
          [x + 0.55, y + 0.38, -17.18],
          [x + 1.07, y + 0.66, -17.18],
          [x + 0.5, y + 0.15 + h * 1.34, -17.18],
        ],
        0.08,
      );
      tube(
        room,
        bronze,
        [
          [x - 0.33, y + 0.39, -17.18],
          [x - 0.74, y + 0.57, -17.18],
          [x - 1.11, y + 0.98, -17.18],
        ],
        0.104,
      );
    }
  }
  for (let s of [-1, 1]) block(wood, 3.6 * s, -3.2, -8.91, 0.48, 16, 0.6);
  block(rug, 0, 1.56, -9.01, 7.2, 5.72, 0.75, 0.27);
  for (let sign of [-1, 1]) {
    let potShadow = shadow(room, 6, 7, sign * 16, -1);
    potShadow.position.y = -10.18;
    block(wall, sign * 25, 1, 0, 1, 30, 40, 0);
    block(wood, sign * 23.9, -4, 0, 0.9, 10, 40, 0);
    block(wood, sign * 24, 1, 0, 1.8, 0.4, 40, 0);
    for (let x = 5; x < 25; x += 3.6)
      block(darkwood, sign * x, -10.37, -1, 3.57, 0.14, 44, 0);
    for (let z of [-14, -6, 2, 10])
      block(wood, sign * 22, -1, z, 1.04, 25, 1.04);
    for (let j of [-1, 1]) {
      let chair = group(room);
      chair.position.set(sign * 13.7 + j * 5, -6, -8.77);
      chair.rotation.y = -j * 1.24;
      box(chair, 4.7, 0.59, 4.65, 0.13, wood, 0, 0, 0);
      box(chair, 4.45, 0.62, 4.26, 0.29, cushion, 0, 0.49, 0);
      for (let a of [-1, 1]) {
        box(chair, 0.44, 11, 0.44, 0.08, wood, a * 2, 0.74, -2);
        box(chair, 0.42, 4.34, 0.42, 0.07, wood, a * 2, -2.37, 2);
      }
      for (let a = -1.5; a <= 1.5; a += 0.75)
        box(chair, 0.35, 5, 0.34, 0.12, wood, a, 3.33, -2);
      box(chair, 4.6, 1.01, 0.48, 0.18, wood, 0, 5.94, -2);
    }
    let plant = group(room);
    plant.position.set(sign * 16, -5, -1);
    form(plant, bronze, [
      [0, 1, 1],
      [0.4, 1.25, 1.25],
      [3.35, 1.74, 1.74],
      [3.41, 1.92, 1.92],
      [3.74, 1.91, 1.91],
      [3.75, 0, 0],
    ]);
    for (let i = 0; i < 34; i++) {
      let a = i * 2.4,
        r = 2.6 + 0.96 * sin(i * 0.71),
        y = 5.2 + 1.47 * cos(i * 1.27);
      let leaf = mat(i % 2 ? 0x385732 : 0x1c391c, { side: T.DoubleSide });
      tube(
        plant,
        leaf,
        [
          [0, 3.4, 0],
          [r * 0.26 * sin(a), y + 0.74, r * 0.26 * cos(a)],
          [r * 0.77 * sin(a), y + 0.24, r * 0.77 * cos(a)],
        ],
        0.044,
      );
      let blade = ball(
        plant,
        leaf,
        r * 0.75 * sin(a),
        y + 0.29,
        r * 0.75 * cos(a),
        0.51,
        0.073,
        1.65,
      );
      blade.rotation.set(0.59, a, 0.21 * cos(i), "YXZ");
    }
  }
  // Batch static furniture by surface to keep the joint updates inexpensive.
  room.updateMatrixWorld(true);
  let batches = new Map();
  room.traverse((o) => {
    if (!o.isMesh || o.material.transparent || o.material.isShaderMaterial)
      return;
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material).push(o);
  });
  for (let [material, items] of batches) {
    if (items.length < 3) continue;
    let geos = items.map((o) => {
      let geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
      if (!geo.index)
        geo.setIndex(
          Array.from({ length: geo.attributes.position.count }, (_, i) => i),
        );
      return geo;
    });
    let merged = mergeGeometries(geos);
    if (merged) {
      items.forEach((o) => o.removeFromParent());
      mesh(room, merged, material);
    }
    geos.forEach((g) => g.dispose());
  }
  let fill = new T.DirectionalLight(0xffdcc4, 0.82);
  fill.position.set(3, 6, 10);
  scene.add(fill);
  let rim = new T.DirectionalLight(0xffb650, 1.84);
  rim.position.set(-6, 3, -9);
  scene.add(rim);
  // moves: one entry per busy hand, {bot, side, reach, grip, target, lift}
  function update(time, moves, thinking) {
    moves = (Array.isArray(moves) ? moves : [moves]).filter(Boolean);
    let m = moves.find((x) => x.bot),
      look = m || moves[0]; // he watches whatever moves on the table
    let t = time * 0.001,
      b = sin(t * 1.56),
      lean = m?.bot ? m.reach : 0;
    torso.position.set(
      0.103 * sin(t * 0.92),
      b * 0.079,
      -7.6 + 0.093 * b + lean * 0.5,
    );
    torso.rotation.set(
      0.09 + 0.018 * b + 0.128 * lean,
      0.035 * sin(t * 0.8) + lean * (m?.side || 1) * 0.147,
      -0.024 * sin(t * 0.94),
    );
    head.position.set(0, 6.17, 0.22);
    head.rotation.set(
      0.11 +
        0.042 * sin(t * 1.56 + 0.28) +
        (thinking ? 0.112 : 0) +
        lean * 0.057 -
        (m?.sip || 0) * -0.06,
      0.074 * sin(t * 0.96) + (look ? look.target.x * 0.042 : 0),
      0.028 * sin(t * 0.78),
    );
    for (let [eye, iris] of eyes) {
      let blink = Math.min(1, Math.abs(((t + 1.3) % 4.81) - 2.4) * 11);
      eye.scale.y = 0.049 + 0.641 * blink;
      iris.position.x = 0.025 * sin(t * 1.7) + (look ? look.target.x * 0.006 : 0);
      iris.position.y = thinking || look ? -0.018 : -0.015;
    }
    torso.updateMatrixWorld(true);
    for (let update of toolHands) update(t, moves, b);
  }
  update.head = head; // for aiming a tea glass at Rəşad's mouth
  return update;
}
