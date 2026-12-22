const bowed = () => k === 3 && part[0] === "Cello",
  bells = () => k === 3 && part[0] === "Glockenspiel";
const cello = stageGroup();
const maple = mat(0xb9521d, 0.13, 0.28),
  edgeWood = mat(0x532818, 0.1),
  resin = mat(0xffd489, 0.22),
  ebony = mat(0x20191b, 0.1, 0.28);
let shape = [
  [0, 15],
  [-6, 15, -11, 13, -10.2, 6],
  [-10, 4, -8.4, 2, -9.4, 1.2],
  [-5.3, 1, -5.5, -6, -10, -6.7],
  [-9, -7, -12.5, -10, -12.5, -14],
  [-12.5, -22, -7, -25, 0, -25],
  [7, -25, 12.5, -22, 12.5, -14],
  [12.5, -10, 9, -7, 10, -6.7],
  [5.5, -6, 5.3, 1, 9.4, 1.2],
  [8.4, 2, 10, 4, 10.2, 6],
  [11, 13, 6, 15, 0, 15],
];
carve(shape, -3.1, 4.9, edgeWood, 0.58);
carve(shape, 1.9, 0.39, maple, 0.44);
for (let sign of [-1, 1]) {
  let pts = [
    [-0.9, -13],
    [0.15, -12],
    [0.3, -10],
    [0, -8],
    [-0.3, -5.4],
    [0.18, -4.5],
    [1, -4.1],
  ].map(([x, y]) => V(sign * (5.7 - x), y, 2.83));
  mesh(
    new T.TubeGeometry(new T.CatmullRomCurve3(pts), 26, 0.205, 9, false),
    ebony,
  );
  for (let p of [pts[0], pts.at(-1)])
    oval(ebony, p.x, p.y, p.z, 0.48, 0.52, 0.09);
  box(black, sign * 5.7, -8.1, 2.85, 1.45, 0.17, 0.14);
}
box(edgeWood, 0, 23, 0.8, 2.4, 25, 2.6, 0.78);
carve(
  [
    [-1.18, 33],
    [1.18, 33],
    [2.06, -3.1],
    [-2.06, -3.1],
  ],
  2.85,
  0.34,
  ebony,
  0.12,
);
carve(
  [
    [-1.08, -24],
    [1.08, -24],
    [2, -14],
    [-2, -14],
  ],
  2.8,
  0.55,
  ebony,
  0.18,
);
box(resin, 0, -8.2, 3.56, 5.5, 0.52, 1.95, 0.14);
box(resin, 0, 32.8, 3.55, 2.76, 0.51, 0.34, 0.11);
rod(metal, V(0, -24, 0), V(0, -34, 0), 0.17);
oval(black, 0, -34, 0, 0.4);
oval(maple, 0, 38, 1, 1.66, 2.21, 1.45);
oval(edgeWood, 0, 38, 2.3, 1.14, 1.44, 0.44);
for (let i = 0; i < 4; i++) {
  let side = i % 2 ? -1 : 1,
    y = 34 + i * 0.88,
    x = i - 1.5;
  rod(ebony, V(0, y, 1.4), V(2.4 * side, y, 1.4), 0.16);
  oval(black, 2.5 * side, y, 1.4, 0.65, 0.51, 0.38);
  rod(
    metal,
    V(x * 0.6, 32.8, 3.86),
    V(x * 1.16, -8.2, 4.58),
    0.065 - i * 0.009,
  );
  rod(
    metal,
    V(x * 1.16, -8.2, 4.58),
    V(x * 0.89, -15, 3.76),
    0.058 - i * 0.007,
  );
}
const bow = new T.Group();
cello.add(bow);
body = bow;
rod(edgeWood, V(-20, 0, 1.2), V(20, 0, 1.2), 0.19);
box(white, 0, 0, 0.06, 39, 0.51, 0.11);
box(ebony, 18, 0, 0.64, 4, 1.05, 1.4, 0.23);
box(maple, -19.5, 0, 0.6, 0.74, 0.69, 1.3, 0.19);
body = cello;
const stopDot = oval(hot[3], 0, 0, 0, 0.65, 0.74, 0.53);
const opened = [36, 43, 50, 57];
function celloPose() {
  let a = part[3],
    i = Math.max(0, ix(a, pos)),
    e = a[i],
    u = clamp((pos - e[0]) / e[1], 0, 1);
  let string = Math.max(
      0,
      opened.findLastIndex((m) => m <= e[2]),
    ),
    step = e[2] - opened[string],
    p = 1 - 2 ** (-step / 12),
    x = string - 1.5;
  let on = pos >= e[0] && u < 1;
  bow.position.set(
    x + 12 * (i % 2 ? -1 : 1) * (u - 0.5),
    -5.9,
    4.58 + (on ? 0 : 1.3),
  );
  bow.rotation.y = x * 0.126;
  bow.rotation.z = -0.061;
  stopDot.visible = on && step > 0;
  stopDot.position.set(
    x * (0.6 + 0.56 * p),
    32.8 - 41 * p + 0.125 * Math.sin(pos * 0.032),
    4.1 + 0.69 * p,
  );
  return 32.8 - 41 * p;
}
const glock = stageGroup(),
  barsMetal = [];
box(edgeWood, 0, 0, -1.4, 65, 22, 2, 1);
let padsX = -29;
for (let m = 72; m <= 88; m++) {
  let blackKey = isBlack(m),
    x = blackKey ? padsX - 2.7 : padsX,
    y = blackKey ? 5.2 : -4;
  let o = box(
    blackKey ? brass : metal,
    x,
    y,
    blackKey ? 1.26 : 0.2,
    4.55,
    11.6 - 0.21 * (m - 72),
    0.95,
    0.22,
  );
  barsMetal.push({ o, m, x, y, blackKey });
  if (!blackKey) padsX += 5.8;
}
let hammers = [0, 1].map(() => {
  let g = new T.Group();
  glock.add(g);
  body = g;
  rod(maple, V(0, 0, 0), V(0, -15, 6), 0.26);
  oval(white, 0, 0, 0, 1.23);
  return g;
});
function bellsPose() {
  let activeKeys = new Set(active(part).map((e) => e[2]));
  for (let { o, m, blackKey } of barsMetal)
    o.material = activeKeys.has(m) ? hot[3] : blackKey ? brass : metal;
  let a = part[3],
    i = ix(a, pos);
  hammers.forEach((h, j) => {
    let e = a[Math.max(0, i - (i % 2 === j ? 0 : 1))],
      b = barsMetal.find((b) => b.m === e[2]) || barsMetal[0];
    h.position.set(b.x, b.y, 2.66 + clamp((pos - e[0]) / 42, 0, 4));
    h.rotation.z = j ? 0.38 : -0.38;
  });
}
function keysVoice(label, m, when, dur, env) {
  let type = /Cello|Strings/.test(label)
    ? 4
    : /Piano/.test(label)
      ? 3
      : /Glockenspiel/.test(label)
        ? 5
        : 0;
  if (type) {
    let row = bank
      .filter((b) => b[0] === type)
      .reduce((a, b) => (Math.abs(a[1] - m) < Math.abs(b[1] - m) ? a : b));
    let s = ac.createBufferSource();
    s.buffer = unpack(row);
    s.playbackRate.value = 2 ** ((m - row[1]) / 12);
    s.loop = type !== 5;
    s.loopStart = row.start;
    s.loopEnd = row.end;
    s.connect(env);
    return [s, type === 4 ? 0.94 : 0.73];
  }
  let o = ac.createOscillator(),
    voice = label.includes("guide");
  o.frequency.value = freq(m);
  if (voice) o.type = "sine";
  else {
    let harmonics =
      label === "Organ"
        ? [0, 1, 0.45, 0.22, 0.42, 0.1, 0.07]
        : [0, 1, 0.32, 0.25, 0.14, 0.1, 0.08, 0.05, 0.05, 0.032];
    o.setPeriodicWave(
      ac.createPeriodicWave(
        new Float32Array(harmonics.length),
        Float32Array.from(harmonics),
      ),
    );
  }
  o.connect(env);
  return [o, voice ? 0.042 : 0.116];
}
