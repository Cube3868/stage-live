const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(32, 1, 0.1, 600),
  stage = $("stage"),
  renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
stage.append(renderer.domElement);
const V = (...a) => new T.Vector3(...a),
  baseV = V(0, 0, 0);
let body = new T.Group();
scene.add(new T.HemisphereLight(0xfffaff, 0xaaaacc, 1.66));
function light(c, i, x, y, z) {
  let l = new T.DirectionalLight(c, i);
  l.position.set(x, y, z);
  scene.add(l);
  if (x == -35) {
    l.castShadow = true;
    Object.assign(l.shadow.camera, {
      left: -60,
      right: 60,
      top: 56,
      bottom: -56,
      near: 0.5,
      far: 160,
    });
    l.shadow.camera.updateProjectionMatrix();
    l.shadow.mapSize.set(1024, 1024);
    l.shadow.normalBias = 0.055;
    l.shadow.bias = -0.00015;
  }
}
light(0xffecd6, 2.15, -35, 60, 40);
light(0xc9deff, 1.95, 50, 5, -16);
light(0xffffff, 1, 0, -55, 35);
let mat = (color, metalness = 0, roughness = 0.48) =>
    new T.MeshStandardMaterial({ color, metalness, roughness }),
  white = mat(0xede7d3),
  metal = mat(0xeae6da, 0.62, 0.25),
  black = mat(0x101013, 0.15),
  dark = mat(0x282529),
  wood = mat(0x392821),
  brass = mat(0xd69a4c, 0.4),
  dot = mat(0x141414),
  acc = colors.map((color) => new T.MeshBasicMaterial({ color })),
  sphere = new T.SphereGeometry(1, 20, 14),
  cyl = new T.CylinderGeometry(1, 1, 1, 14);
function mesh(g, m, x = 0, y = 0, z = 0, parent = body) {
  let a = new T.Mesh(g, m);
  a.position.set(x, y, z);
  parent.add(a);
  return a;
}
function box(m, x, y, z, w, h, d, r = 0, parent) {
  return mesh(
    r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d),
    m,
    x,
    y,
    z,
    parent,
  );
}
function oval(m, x, y, z, w, h = w, d = w, parent) {
  let a = mesh(sphere, m, x, y, z, parent);
  a.scale.set(w, h, d);
  return a;
}
function disc(m, x, y, z, r, h) {
  let a = mesh(cyl, m, x, y, z);
  a.scale.set(r, h, r);
  a.rotation.x = Math.PI / 2;
  return a;
}
const up = V(0, 1, 0);
function rod(m, a, b, r) {
  let v = b.clone().sub(a),
    o = mesh(cyl, m);
  o.scale.set(r, v.length(), r);
  o.position.lerpVectors(a, b, 0.5);
  o.quaternion.setFromUnitVectors(up, v.normalize());
  return o;
}
function carve(path, z, d, m, r = 0.36) {
  let s = new T.Shape();
  s.moveTo(...path[0]);
  for (let p of path.slice(1))
    if (p.length == 2) s.lineTo(...p);
    else s.bezierCurveTo(...p);
  s.closePath();
  mesh(
    new T.ExtrudeGeometry(s, {
      depth: d,
      bevelThickness: r,
      bevelSize: r,
      bevelSegments: 4,
      curveSegments: 20,
    }),
    m,
    0,
    0,
    z,
  );
  return s.getPoints(32);
}
let extended = false,
  micro = false,
  cy = (k) => (micro ? (k ? -7.1 : 7.1) : 0),
  bridge = (k) => (k ? -41 : -38),
  scale = (k) => (k ? 84 : 64.8),
  fx = (k, f) => bridge(k) + scale(k) * 2 ** (-f / 12),
  sy = (k, s, x) =>
    cy(k) +
    ((k ? 1.5 : 2.5) + (extended ? 0.5 : 0) - s) *
      (extended ? (k ? 0.78 : 0.835) : 1) *
      mix(k ? 1.88 : 1.05, k ? 1.21 : 0.704, (x - bridge(k)) / scale(k));
function instrument(which, extra = false, acoustic = false) {
  extended = extra;
  micro = which === 2;
  let group = new T.Group();
  body = new T.Group();
  group.add(body);
  scene.add(group);
  if (micro) {
    let outline = carve(
      [
        [-49, 0],
        [-52, 9, -50, 19, -41, 19],
        [-35, 19, -34, 15, -29, 16],
        [-22, 17, -18, 21, -13, 18],
        [-10, 15, -22, 16, -21, 11],
        [-21, 5, -15, 6, -15, 3],
        [-15, 1, -20, 2, -20, 0],
        [-20, -5, -14, -3, -15, -7],
        [-16, -11, -24, -11, -23, -14],
        [-22, -18, -16, -15, -16, -18],
        [-17, -21, -24, -19, -30, -17],
        [-35, -15, -37, -20, -43, -19],
        [-52, -18, -51, -7, -49, 0],
      ],
      -4.2,
      3.72,
      white,
      0.46,
    );
    function inside(x, y) {
      let ok = false;
      for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
        let a = outline[i],
          b = outline[j];
        if (
          a.y > y != b.y > y &&
          x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x
        )
          ok = !ok;
      }
      return ok;
    }
    for (let j = -7; j <= 7; j++)
      for (let i = 0; i < 12; i++) {
        let x = -48 + i * 3.25 + (j % 2) * 1.62,
          y = j * 2.82;
        if (
          [0, 1, 2, 3, 4, 5, 6, 7].every((a) =>
            inside(
              x + Math.sin(a * 0.785) * 1.02,
              y + Math.cos(a * 0.785) * 1.02,
            ),
          )
        )
          disc(dot, x, y, 0.005, 1, 0.04);
      }
    let guard = mat(0x42444b, 0.37, 0.33);
    carve(
      [
        [-41, 10],
        [-39, 14, -26, 11, -17, 17],
        [-21, 14, -24, 12, -22, 5],
        [-25, 2, -24, -4, -21, -9],
        [-27, -12, -36, -11, -43, -14],
        [-45, -10, -40, -3, -41, 10],
      ],
      0.05,
      0.1,
      guard,
      0.058,
    );
    for (let [x, y] of [
      [-39, 11],
      [-25, 13],
      [-24, 3],
      [-24, -9],
      [-42, -11],
      [-40, -2],
      [-40, 4],
    ])
      disc(metal, x, y, 0.23, 0.18, 0.1);
  } else if (acoustic) {
    let front = mat(0xe5ad62, 0.02, 0.45),
      rosewood = mat(0x572e1a, 0.11);
    let outline = [
      [-50, 0],
      [-50, 11, -44, 17, -34, 17],
      [-26, 17, -24, 11, -19, 11],
      [-14, 11, -8, 17, -2, 10],
      [3, 6, 3, -6, -2, -10],
      [-8, -17, -14, -11, -19, -11],
      [-24, -11, -26, -17, -34, -17],
      [-44, -17, -50, -11, -50, 0],
    ];
    carve(outline, -9, 8.44, rosewood, 0.44);
    carve(outline, -0.59, 0.33, white, 0.22);
    carve(outline, -0.21, 0.16, front, 0.1);
    disc(black, -22.9, 0, 0.085, 5.29, 0.1);
    for (let j = 0; j < 6; j++) {
      let r = 5.45 + j * 0.21;
      mesh(
        new T.TorusGeometry(r, j === 3 ? 0.17 : 0.067, 8, 90),
        j === 0 || j === 4 ? white : rosewood,
        -22.9,
        0,
        0.13,
      );
    }
    carve(
      [
        [-31, -4],
        [-27, -10, -19, -11, -15, -6],
        [-14, -4, -17, -4, -21, -7],
        [-25, -8, -29, -5, -31, -4],
      ],
      0.06,
      0.07,
      rosewood,
      0.04,
    );
    box(rosewood, -39, 0, 0.27, 3.22, 13.5, 0.42, 0.82);
    box(white, -38, 0, 0.69, 0.28, 7, 0.66, 0.05);
  } else {
    let lacquer = mat(
      extra ? (which ? 0x4d3166 : 0x183042) : which ? 0x16585a : 0x643d31,
      0.32,
      0.28,
    );
    let outline = [
      [-48, 0],
      [-51, 14, -43, 18, -34, 15],
      [-26, 12, -23, 17, -12, 14],
      [-8, 12, -21, 11, -19, 4],
      [-19, -1, -19, -8, -14, -9],
      [-11, -12, -19, -15, -26, -12],
      [-30, -11, -35, -16, -43, -14],
      [-50, -12, -49, -4, -48, 0],
    ];
    carve(outline, -4.7, 4.12, white, 0.48);
    carve(outline, -0.34, 0.19, lacquer, 0.21);
    for (let i = 0; i < 3; i++) disc(black, -45 + i * 3, 8.6, 1, 0.53, 0.61);
  }
  let strings = [[], []],
    markers = [];
  for (let k of micro ? [0, 1] : [which]) {
    let y = cy(k),
      x = fx(k, 0),
      n = (k ? 4 : 6) + Number(extra),
      end = fx(k, micro ? (k ? 20 : 21) : 24) - 0.75;
    let board = [
      [end, y + 2.95],
      [x, y + 2.11],
      [x, y - 2.11],
      [end, y - 2.95],
    ];
    carve(board, -1.36, 1.78, mat(0xb97e44), 0.14);
    carve(board, 0.51, 0.33, wood, 0.05);
    carve(
      [
        [x, y - 2],
        [x + 5, y - 1.7, x + 8, y + 0.2, x + 11, y - 0.8],
        [x + 15, y - 2, x + 16, y + 4, x + 13, y + 4.1],
        [x + 9, y + 4, x + 4, y + 2, x, y + 2],
      ],
      -1,
      1.46,
      mat(0xce9259),
      0.19,
    );
    for (
      let f = 0;
      f <= (micro ? (k ? 20 : 21) : 24);
      f += micro && f < (k ? 12 : 15) ? 0.5 : 1
    ) {
      let u = fx(k, f),
        h = 4.2 + (1.66 * (x - u)) / (x - end);
      box(
        f == 0 ? white : f % 1 ? brass : metal,
        u,
        y,
        f ? 0.95 : 1,
        0.0 + (f == 0 ? 0.36 : f % 1 ? 0.088 : 0.135),
        h,
        f ? 0.15 : 0.38,
        0.034,
      );
      if (f % 1) box(acc[k], u, y + h / 2 - 0.23, 1.04, 0.09, 0.44, 0.023);
      if ([3, 5, 7, 9, 12, 15, 17, 19, 21].includes(f))
        for (let dy of f == 12 ? [-1.34, 1.34] : [0])
          disc(
            white,
            (u + fx(k, f - (micro && f <= (k ? 12 : 15) ? 0.5 : 1))) / 2,
            y + dy,
            0.91,
            0.19,
            0.025,
          );
    }
    let b = bridge(k);
    if (!acoustic) box(metal, b - 0.5, y, 0.35, 3.3, 7, 0.65, 0.18);
    for (let i = 0; i < (acoustic ? 0 : k ? 2 : 3); i++) {
      let u = b + (k ? 9 + i * 1.55 : 4 + i * 5.45),
        v = y + (k ? 1.64 - i * 3.28 : 0);
      box(black, u, v, 0.32, 2.26, k ? 4.34 : 8.15, 0.63, 0.39);
      box(k ? dark : white, u, v, 0.69, 1.67, k ? 4.05 : 6.77, 0.3, 0.31);
      for (let j of [-1, 1])
        disc(metal, u, v + j * (k ? 1.77 : 3.71), 0.85, 0.115, 0.1);
      for (let s = 0; s < n; s++)
        if (!k || Math.floor(s / 2) == i)
          for (let dx of k ? [-0.32, 0.32] : [0])
            disc(metal, u + dx, sy(k, s, u), 0.89, 0.18, 0.12);
    }
    for (let s = 0; s < n; s++) {
      let v = sy(k, s, b),
        u =
          x +
          1.38 +
          (n - 1 - s) * (extra ? (k ? 2.62 : 1.85) : k ? 3.48 : 2.16),
        w = y + 1.06 + (u - x) * 0.134,
        r = k ? 0.087 - s * 0.012 : 0.049 - s * 0.0057;
      if (acoustic) disc(white, b - 1.5, v, 0.67, 0.24, 0.34);
      else {
        box(dark, b - 0.5, v, 0.76, 2.7, 0.83, 0.24, 0.085);
        box(metal, b, v, 1, 1.12, 0.72, 0.4, 0.075);
      }
      disc(black, u, w, 0.51, 0.57, 0.18);
      disc(metal, u, w, 0.94, 0.36, 0.82);
      disc(dark, u, w, 1.37, 0.19, 0.06);
      rod(metal, V(u, w, -0.43), V(u, w + 2.17, -0.43), 0.17);
      box(metal, u, w + 2.18, -0.43, k ? 1.8 : 1.4, 0.85, 0.65, 0.25);
      let m = mat(s % 2 ? 0xd4d2c6 : 0xfff6e0, 0.38);
      rod(m, V(x, sy(k, s, x), 1.23), V(u, w, 1.09), r);
      rod(m, V(b - 1.44, v, 1.21), V(b, v, 1.29), r);
      let geo = new T.BufferGeometry(),
        a = new Float32Array(3 * 101);
      geo.setAttribute("position", new T.BufferAttribute(a, 3));
      for (let j = 0; j <= 100; j++) {
        let t = j / 100;
        a[j * 3] = mix(b, x, t);
        a[j * 3 + 1] = sy(k, s, a[j * 3]);
        a[j * 3 + 2] = mix(1.29, 1.23, t);
      }
      let line = new T.Line(geo, new T.LineBasicMaterial({ color: colors[k] }));
      group.add(line);
      strings[k].push({
        base: rod(m, V(b, v, 1.29), V(x, sy(k, s, x), 1.23), r),
        line,
        a,
      });
    }
    if (!acoustic)
      for (let i = 0; i < 3; i++) {
        let u = -43 + i * 3.4,
          v = y - 6 + 0.55 * i;
        disc(metal, u, v, 0.25, 1.2, 0.47);
        disc(black, u, v, 0.84, 1.05, 0.93);
        disc(dark, u, v, 1.35, 0.83, 0.1);
        box(white, u + 0.26, v + 0.35, 1.42, 0.12, 0.69, 0.06).rotation.z =
          -0.63;
      }
  }
  // Batch static parts by finish
  let batches = new Map();
  for (let o of [...body.children]) {
    if (strings.flat().some((s) => s.base == o)) continue;
    o.updateMatrix();
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrix);
    if (!batches.has(o.material)) batches.set(o.material, []);
    batches.get(o.material).push(g);
    body.remove(o);
  }
  for (let [m, list] of batches) mesh(mergeGeometries(list), m);
  batches.clear();
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  body.children.forEach((o) => (o.receiveShadow = true));
  return { group, strings };
}

const models = [
  instrument(0),
  instrument(1),
  instrument(2),
  instrument(0, true),
  instrument(1, true),
  instrument(0, false, true),
];
extended = micro = false;
const markers = Array.from({ length: 7 }, () =>
  mesh(new T.TorusGeometry(0.61, 0.085, 10, 32), acc[0], 0, 0, 0, scene),
);
let shell = mat(0xebe8dc, 0.18),
  joint = mat(0x343539, 0.45),
  rubber = mat(0x141618),
  hands = new T.Group(),
  right = new T.Group();
scene.add(hands);
hands.add(right);
function segment(parent, m, r, length) {
  let o = mesh(new T.CylinderGeometry(0.86, 1, 2, 12), m, 0, 0, 0, parent);
  o.scale.set(r, length / 2 + 0.07, r * 0.92);
  return (a, b) => {
    let v = b.clone().sub(a);
    o.position.lerpVectors(a, b, 0.5);

    o.quaternion.setFromUnitVectors(up, v.normalize());
  };
}
function digit(parent, w, lengths) {
  let bones = [
      segment(parent, shell, w, lengths[0]),
      segment(parent, shell, w * 0.92, lengths[1]),
      segment(parent, shell, w * 0.8, lengths[2]),
    ],
    joints = [1, 0.91, 0.86].map((r) =>
      oval(joint, 0, 0, 0, w * r * 1.02, w * r * 1.02, w * r * 1.02, parent),
    );
  let end = oval(shell, 0, 0, 0, w * 0.79, w * 0.79, w * 0.74, parent);
  return (pts) => {
    end.position.copy(pts[3]);
    for (let i = 0; i < 3; i++) {
      joints[i].position.copy(pts[i]);
      bones[i](pts[i], pts[i + 1]);
    }
  };
}
function palm(parent, x, y, z, sign) {
  let p = new T.Group();
  parent.add(p);
  p.position.set(x, y, z);
  p.rotation.z = sign * 0.1;
  box(joint, 0, 0, 0, 6.7, 6.25, 2.42, 1.2, p);
  box(shell, 0, 0, 1.05, 6.58, 5.98, 1.22, 0.61, p);
  for (let i = -1; i <= 1; i++)
    box(black, i * 1.02, 0, 1.68, 0.5, 2.15, 0.08, 0.04, p).rotation.z = -0.46;
  oval(rubber, 0, sign * 3.63, 0, 2.55, 1.56, 1.31, p);
  box(shell, 0, sign * 4.53, 0, 5.65, 1.59, 3.24, 0.65, p);
  box(joint, 0, sign * 5.36, 0, 5.04, 0.42, 2.81, 0.18, p);
  return p;
}
const left = palm(hands, 0, 0, 0, -1),
  fingers = [0, 1, 2, 3].map((i) =>
    digit(hands, 0.595 - i * 0.023, fretBones[i]),
  ),
  thumb = digit(hands, 0.83, fretThumbBones),
  tips = [0, 1, 2, 3].map(() => oval(acc[0], 0, 0, 0, 0.45, 0.48, 0.42, hands));
let palmR = palm(right, -2.85, 4.45, 3.83, 1);
palmR.rotation.z = 0.46;
const rightDigits = [0, 1, 2, 3].map((i) =>
    digit(right, 0.604 - i * 0.044, pickBones[i]),
  ),
  rightThumb = digit(right, 0.75, pickThumbBones);
let blade = new T.Shape();
blade.moveTo(0, 0);
blade.bezierCurveTo(-0.42, 0.37, -1.42, 1.02, -1.58, 1.94);
blade.bezierCurveTo(-1.54, 2.74, 0.85, 2.31, 0.78, 1.72);
blade.lineTo(0, 0);
let pick = mesh(
  new T.ExtrudeGeometry(blade, {
    depth: 0.11,
    bevelThickness: 0.045,
    bevelSize: 0.055,
    bevelSegments: 3,
  }),
  acc[0],
  1.93,
  0,
  -0.09,
  right,
);
pick.rotation.x = 0.68;
hands.traverse((o) => {
  if (o.isMesh) o.castShadow = o.receiveShadow = true;
});
let az = 0,
  el = 0,
  zoom = 1,
  panX = 0,
  panY = 0,
  drag,
  ww,
  hh,
  distance;
function reset() {
  az = el = panX = panY = 0;
  zoom = 1;
  dirty = true;
}
let canvas = renderer.domElement;
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId);
  drag = [e.clientX, e.clientY];
};
canvas.onpointermove = (e) => {
  if (!drag) return;
  let dx = e.clientX - drag[0],
    dy = e.clientY - drag[1];
  drag = [e.clientX, e.clientY];
  if (e.shiftKey) {
    panX -= (dx / ww) * distance * 0.57 * cam.aspect;
    panY += (dy / hh) * distance * 0.57;
  } else {
    az -= dx * 0.008;
    el = clamp(el + dy * 0.008, -1.2, 1.2);
  }
};
canvas.onlostpointercapture = canvas.onpointerup = () => (drag = null);
canvas.onwheel = (e) => {
  e.preventDefault();
  zoom = clamp(zoom * Math.exp(-e.deltaY * 0.001), 0.42, 6);
};
