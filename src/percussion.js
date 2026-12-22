const hitNames = [
  "Kick",
  "Snare",
  "Hi-hat",
  "Open hat",
  "L crash",
  "Ride",
  "Tom 1",
  "Tom 2",
  "Tom 3",
  "Aux",
  "Floor tom",
  "R crash",
  "China",
  "Splash",
  "L ride",
  "Bell",
  "L kick",
];
const midiDrum = {
  35: 16,
  36: 0,
  37: 1,
  38: 1,
  40: 1,
  42: 2,
  44: 2,
  46: 3,
  49: 4,
  51: 5,
  50: 6,
  48: 6,
  47: 7,
  45: 7,
  43: 8,
  41: 10,
  57: 11,
  52: 12,
  55: 13,
  59: 14,
  53: 15,
};
function piece(m) {
  return midiDrum[m] ?? 9;
}
function drumName(m) {
  return (
    {
      44: "Hat pedal",
      37: "Rim",
      60: "Bongo",
      61: "Low bongo",
      63: "Conga",
      64: "Low conga",
      69: "Cabasa",
      70: "Maracas",
      73: "Güiro",
      75: "Claves",
    }[m] || hitNames[piece(m)]
  );
}
function isolated(m) {
  if (iso < 0) return true;
  let g = family[piece(m)],
    foot = g === 0 || m === 44;
  return iso === 6 ? !foot : iso === 7 ? foot : iso === g;
}
const family = [0, 1, 3, 3, 4, 4, 2, 2, 2, 5, 2, 4, 4, 4, 4, 4, 0],
  groups = ["Kick", "Snare", "Toms", "Hats", "Cymbals", "Aux", "Hands", "Feet"],
  palette = ["#ff8663", "#ffcd60", "#73e2cc", "#ade6ff", "#c2a1ff", "#faa5bd"];
let iso = -1,
  openHat = null,
  drumIndex = -1;
function dSample(p, m, v, t) {
  let id = [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 9, 13, 14, 4, 17, 12, 15][p];
  if (p === 1)
    id =
      v < 0.69
        ? 11
        : (m === 40) !== (Math.round(t / 62.5) % 4 === 2 || t % 17 < 3)
          ? 10
          : 1;
  if (p === 2 && (v < 0.86 || m === 44 || t % 3 === 0)) id = 16;
  if (p === 9) id = [69, 70, 73].includes(m) ? 16 : m === 75 ? 11 : 7;
  if (detailed) {
    if (id === 1 && v > 0.88 && t % 11 < 5) id = 21;
    if (id === 0 && v < 1 && t % 3 !== 0) id = 20;
    if (id === 2 && t % 4 === 1) id = 22;
  }
  let rate =
    {
      48: 0.925,
      45: 0.91,
      55: 1.42,
      60: 1.91,
      61: 1.63,
      63: 1.43,
      64: 1.27,
      69: 1.46,
      70: 1.33,
      73: 0.8,
      75: 2.1,
      44: 0.81,
    }[m] || 1;
  return [id, rate * (0.986 + 0.013 * v + 0.007 * Math.sin(t * 3.777))];
}
function dShape(p, m, s, when, pan, env, vol) {
  let g = family[p];
  pan.pan.value = [
    0.08, -0.13, -0.48, -0.48, -0.65, 0.54, -0.31, 0.02, 0.37, 0, 0.64, 0.69,
    0.8, 0.22, -0.7, 0.53, -0.1,
  ][p];
  if (g === 3) {
    if (openHat) {
      let a = openHat.gain;
      a.cancelScheduledValues(when);
      a.setTargetAtTime(0, when, 0.013);
      openHat = null;
    }
    if (p === 3) {
      openHat = gain(1);
      s.connect(openHat).connect(env);
    } else s.connect(env);
  } else if (g === 5) {
    let bp = filter(
      "bandpass",
      { 60: 435, 61: 362, 63: 285, 64: 230, 75: 2320 }[m] || 5600,
    );
    bp.Q.value = m === 75 ? 13 : 1.7;
    s.connect(bp).connect(gain(2.2)).connect(env);
  } else if (vol < 0.74 && g < 3)
    s.connect(filter("lowpass", 3300 + vol * 4200)).connect(env);
  else s.connect(env);
  return (
    [0.95, 0.67, 0.85, 0.33, 0.36, 0.51][g] *
    (m === 44 ? 0.63 : 1) *
    (0.79 + 0.23 * vol)
  );
}
function drillSetup() {
  drumIndex = channels.findIndex((t) => t[1] === 2);
  $("drums").hidden = drumIndex < 0;
  iso = -1;
  $("drums").textContent = "Drums";
}
function drumMenu() {
  $("drill").hidden = k !== 2;
  $("drums").classList.toggle("on", k === 2);
  if (k !== 2) return;
  const a = part[3],
    menu = $("fills");
  allocate(a);
  let counts = song.bars.map((b, i) => ({
    t: b[0],
    i,
    n: 0,
    toms: 0,
    feet: 0,
    sn: 0,
    p: new Set(),
  }));
  let avail = new Set();
  for (let e of a) {
    let b = counts[Math.max(0, ix(song.bars, e[0]))],
      p = piece(e[2]),
      g = family[p];
    avail.add(g);
    b.n++;
    b.p.add(p);
    if (g === 2) b.toms++;
    if (g === 0) b.feet++;
    if (g === 1) b.sn++;
  }
  $("stems").replaceChildren();
  for (let g of [
    -1,
    ...(avail.has(0) && avail.size > 1 ? [6, 7] : []),
    ...Array.from(avail).sort(),
  ]) {
    let b = document.createElement("button");
    b.textContent = groups[g] || "All kit";
    b.title =
      g === 6
        ? "Both sticks without pedals"
        : g === 7
          ? "Kick and hi-hat pedal"
          : "Hear " + b.textContent.toLowerCase();
    b.style.setProperty("--d", palette[g] || "#f1eee5");
    b.classList.toggle("lit", iso === g);
    b.onclick = () => {
      iso = iso === g ? -1 : g;
      if (iso >= 0 && mode === 0) solo = true;
      muted[fi] = false;
      followAuto = false;
      $("follow").value = fi;
      drumMenu();
      seek(pos, true);
    };
    b.disabled = mode === 2;
    $("stems").append(b);
  }
  let top = new Set();
  menu.replaceChildren(new Option("Find a drum passage…", ""));
  for (let [title, score] of [
    ["Tom runs", (b) => b.toms * 3 + b.p.size * (b.toms > 0)],
    ["Kick patterns", (b) => b.feet],
    ["Snare runs", (b) => b.sn],
    ["Busy bars", (b) => b.n + b.p.size * 1.7],
  ]) {
    let group = document.createElement("optgroup");
    group.label = title;
    for (let b of [...counts].sort((a, b) => score(b) - score(a))) {
      if (score(b) < 3 || top.has(b.i) || !b.n) continue;
      top.add(b.i);
      group.append(
        new Option(
          fmt(b.t) + "  •  Bar " + (b.i + 1) + "  /  " + b.n + " hits",
          b.t,
        ),
      );
      if (group.children.length === 4) break;
    }
    if (group.children.length) menu.append(group);
  }
}
$("fills").onchange = (e) => {
  if (e.target.value !== "") {
    followAuto = false;
    $("follow").value = fi;
    seek(+e.target.value, true);
  }
};
$("drums").onclick = () => {
  let j = drumIndex;
  if (j < 0) return;
  followAuto = false;
  muted[j] = false;
  iso = -1;
  focus(j);
  view = 1;
  reset();
  if (mode === 0) solo = true;
  seek(Math.max(pos, channels[j][3][0][0]));
};
function allocate(a) {
  if (a.assigned) return;
  const times = [-999, -999];
  a.strokes = [[], []];
  for (let i = 0; i < a.length; i++) {
    let e = a[i],
      m = e[2],
      p = piece(m);
    if (family[p] === 0 || m === 44) continue;
    let h = [1, 4, 6, 9, 14].includes(p) ? 0 : 1;
    if (times[h] === e[0] || (e[0] - times[h] < 139 && times[1 - h] < times[h]))
      h = 1 - h;
    if (times[h] === e[0]) continue;
    e.hand = h;
    times[h] = e[0];
    a.strokes[h].push(e);
  }
  a.assigned = true;
}
function moveSticks(a) {
  allocate(a);
  const last = ix(a, pos),
    hits = Array(17).fill(null);
  for (let i = Math.max(0, last - 100); i <= last; i++) {
    let e = a[i],
      p = piece(e[2]);
    hits[p] = e;
  }
  for (let pad of pads) pad.flash.visible = false;
  for (let [i, e] of hits.entries()) {
    if (!e) continue;
    let { flash, discGroup } = pads[i],
      dt = pos - e[0],
      s = e[4] / 12;
    if (dt < 120 && isolated(e[2])) {
      flash.visible = true;
      flash.material = dyes[family[i]];
      flash.scale.setScalar(0.86 + (0.14 * dt) / 120);
    }
    if (discGroup && (![2, 3].includes(i) || e[2] !== 44)) {
      let ang = 0.116 * s * Math.sin(dt * 0.038) * Math.exp(-dt / 325);
      if (i !== 3 || !hits[2] || e[0] > hits[2][0]) discGroup.rotation.x = ang;
    }
  }
  beaters.forEach(({ arm, p }, i) => {
    let dt = pos - (hits[p]?.[0] ?? -999);
    arm.rotation.x = 0.62 * clamp(dt / 87, 0, 1);
  });
  sticks.forEach(({ o, tip, sign }, i) => {
    o.visible = tip.visible = $("hands").classList.contains("on");
    // Follow this stick's own hits even through long kick rolls and rests.
    const path = a.strokes[i],
      j = ix(path, pos),
      e = path[j],
      n = path[j + 1];
    const t = e?.[0] ?? (n?.[0] ?? 0) - 480,
      u = n?.[0] ?? t + 480;
    const b = pads[e ? piece(e[2]) : 1 + i],
      c = n ? pads[piece(n[2])] : b;
    const f = smooth((pos - t) / (u - t));
    const since = e ? pos - t : Infinity,
      remaining = n ? u - pos : Infinity;
    const rise = Math.min(110, (u - t) * 0.49);
    const lift = Math.sin(
      Math.PI * 0.5 * clamp(Math.min(since, remaining) / rise, 0, 1),
    );
    const energy = mix(e?.[4] ?? 9, n?.[4] ?? 9, f);
    const idle = 2.5 * smooth((Math.min(since, remaining) - 150) / 140);
    const v = V(
      mix(b.x, c.x, f) - sign * 1.22,
      mix(b.y, c.y, f) - 1.9,
      mix(b.z, c.z, f) + 0.38 + lift * (2 + (5 * energy) / 12) + idle,
    );
    let dir = v
      .clone()
      .sub(V(sign * 9, -30, 16))
      .normalize();
    tip.position.copy(v);
    o.position.copy(v).addScaledVector(dir, -12.5);
    o.quaternion.setFromUnitVectors(up, dir);
  });
}
