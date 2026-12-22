function stageGroup() {
  body = new T.Group();
  scene.add(body);
  return body;
}
const kit = stageGroup(),
  pads = [],
  hot = colors.map((color) => new T.MeshBasicMaterial({ color })),
  ink = mat(0x252628, 0.36),
  red = mat(0x893629, 0.4),
  skin = mat(0xe2d7bd, 0.04),
  bronze = mat(0xc28a3a, 0.48, 0.34);
const beaters = [],
  dyes = palette.map((color) => new T.MeshBasicMaterial({ color }));
function ring(m, x, y, z, r, w) {
  return mesh(new T.TorusGeometry(r, w, 8, 48), m, x, y, z);
}
function drum(m, x, y, z, r, h) {
  let o = mesh(new T.CylinderGeometry(r, r, h, 48), m, x, y, z);
  o.rotation.x = Math.PI / 2;
  return o;
}
function stand(x, y, z) {
  rod(metal, V(x, y, -12), V(x, y, z), 0.24);
  for (let i = 0; i < 3; i++) {
    let angle = i * 2.094;
    rod(
      metal,
      V(x, y, -7),
      V(x + 4 * Math.cos(angle), y + 4 * Math.sin(angle), -12),
      0.17,
    );
  }
}
for (let [id, x, y, r, z] of [
  [0, 6, 4, 11, -1],
  [1, -7, -9, 7, 4],
  [2, -23, -8, 7.7, 8],
  [3, -23, -8, 7.7, 8],
  [4, -21, 16, 9, 13],
  [5, 21, 9, 10, 11],
  [6, -9, 7, 6.1, 10],
  [7, 5, 7, 6.5, 10],
  [8, 11, -8, 8, 3],
  [9, -6, 20, 4.6, 11],
  [10, 28, -10, 8.4, 2],
  [11, 20, 26, 7.2, 14],
  [12, 38, 8, 6.7, 14],
  [13, 6, 22, 5, 14],
  [14, -36, 5, 7.5, 11],
  [15, 21, 9, 3, 12],
  [16, -10, 4, 10, -1],
]) {
  let cym = [2, 3, 4, 5, 11, 12, 13, 14].includes(id);
  if (id === 3) {
    pads.push(pads[2]);
    continue;
  }
  if (id === 15) {
    pads.push({ flash: ring(hot[2], x, y, z + 0.4, 2.3, 0.31), x, y, z });
    continue;
  }
  if (id === 0 || id === 16) {
    let bass = drum(red, x, 7, -6, 7.7, 17);
    bass.rotation.x = 0;
    for (let u of [-1.7, 15.7]) {
      drum(ink, x, u, -6, 7.6, 0.4).rotation.x = 0;
      ring(metal, x, u, -6, 7.5, 0.45).rotation.x = Math.PI / 2;
    }
    let foot = id === 0 ? 2 : -14;
    box(metal, foot, -15, -10.6, 3.5, 12, 1, 0.3);
    let arm = new T.Group();
    body.add(arm);
    arm.position.set(x, -4, -11);
    let old = body;
    body = arm;
    rod(metal, V(0, 0, 0), V(0, 1.4, 8), 0.24);
    oval(white, 0, 1.4, 8, 1);
    body = old;
    beaters.push({ arm, p: id });
    let flash = ring(hot[0], foot, -19, -0.5, 2.2, 0.53);
    pads.push({ flash, x: foot, y: -19, z: 0 });
    continue;
  }
  let discGroup;

  stand(x, y, z);
  if (cym) {
    discGroup = new T.Group();
    body.add(discGroup);
    discGroup.position.set(x, y, z);
    let old = body;
    body = discGroup;
    let center = [x, y, z];
    x = y = z = 0;
    drum(bronze, x, y, z, r, 0.34);
    oval(brass, x, y, z, r * 0.23, r * 0.23, 0.83);
    disc(ink, x, y, z + 0.83, 0.46, 0.8);
    for (let j = 1; j < 7; j++)
      ring(brass, x, y, z + 0.17, r * (0.36 + j * 0.093), 0.038);
    if (id === 2) drum(bronze, x, y, z - 1, r, 0.26);
    if (id === 12) ring(bronze, x, y, z + 0.1, r, 0.45);
    body = old;
    [x, y, z] = center;
  } else {
    let height = id === 1 ? 4.3 : 8.4;
    drum(id === 1 ? metal : red, x, y, z - height / 2, r, height);
    drum(skin, x, y, z, r - 0.25, 0.27);
    for (let zz of [z, z - height]) ring(metal, x, y, zz, r, 0.33);
    for (let i = 0; i < 8; i++) {
      let a = (i * Math.PI) / 4,
        u = x + (r + 0.2) * Math.cos(a),
        v = y + (r + 0.2) * Math.sin(a);
      disc(metal, u, v, z - height / 2, 0.22, height + 0.6);
    }
  }
  pads.push({
    discGroup,
    flash: ring(hot[2], x, y, z + 0.52, r - 0.69, 0.44),
    x,
    y,
    z: z + 0.5,
  });
}
let sticks = [-1, 1].map((sign) => {
  let o = mesh(new T.CylinderGeometry(0.19, 0.43, 25, 14), white);
  let tip = oval(white, 0, 0, 0, 0.38);
  return { o, tip, sign };
});
const keyboard = stageGroup(),
  keys = [],
  isBlack = (p) => [1, 3, 6, 8, 10].includes(p % 12);
box(ink, 0, 0, -1.9, 89, 20, 3, 0.65);
box(red, 0, 6, -0.1, 88, 6, 1, 0.3);
let w = -38;
for (let m = 23; m <= 96; m++) {
  let darkKey = isBlack(m);
  let x = darkKey ? w - 1 : w;
  if (!darkKey) w += 2;
  keys.push({
    m,
    o: box(
      darkKey ? black : white,
      x - 6,
      darkKey ? 0.8 : -2.5,
      darkKey ? 1 : 0.1,
      darkKey ? 1.25 : 1.92,
      darkKey ? 7.1 : 13.6,
      1.2,
      0.16,
    ),
    darkKey,
  });
}
box(ink, 0, 7, 1, 13, 2.5, 0.62, 0.18);
for (let i = 0; i < 7; i++) {
  disc(metal, -33 + i * 2.7, 7, 1, 0.72, 0.83);
  box(i < 4 ? hot[3] : black, 19 + i * 2.3, 7, 1, 1.5, 1.06, 0.3, 0.08);
}
const fxboard = stageGroup(),
  sliders = [];
box(ink, 0, 0, -2, 65, 26, 4, 0.9);
for (let i = 0; i < 6; i++) {
  let x = -25 + i * 10;
  box(black, x - 1.5, 0, 0.25, 4, 21, 0.55, 0.2);
  box(black, x + 2.1, 0, 0.34, 0.45, 18, 0.82);
  let meter = Array.from({ length: 15 }, (_, j) =>
    box(
      hot[j > 12 ? 0 : j > 9 ? 2 : 4],
      x - 1.5,
      -9 + j * 1.3,
      0.64,
      3.15,
      0.89,
      0.15,
    ),
  );
  let slide = box(white, x + 2.1, 0, 1, 3.2, 1.5, 0.87, 0.17);
  sliders.push({ meter, slide });
}

function active(tr, t = pos, extra = 0) {
  let a = tr[3],
    j = ix(a, t),
    r = [];
  for (let i = j; i >= 0 && i > j - 80; i--) {
    let e = a[i];
    if (t - e[0] < (tr[1] === 2 ? 115 : Math.max(85, e[1])) + extra) r.push(e);
  }
  return r;
}
function drawOther() {
  if (k === 2) moveSticks(part[3]);
  if (k === 3) {
    let playing = new Set(active(part).map((e) => e[2]));
    for (let { o, darkKey, m } of keys) {
      let on = playing.has(m);
      o.material = on ? hot[3] : darkKey ? black : white;
      o.rotation.x = on ? 0.068 : 0;
    }
  }
  if (k === 4) {
    let values = Array(6).fill(0);
    for (let tr of channels.filter((t) => t[1] === 4))
      for (let e of active(tr)) values[e[2]] = e[4];
    sliders.forEach(({ meter, slide }, i) => {
      slide.position.y = values[i] * 1.15 - 8;
      meter.forEach((o, j) => (o.visible = j < values[i]));
    });
  }
}
