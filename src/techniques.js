const names = {
  PH: "Pinch harmonic",
  B: "Bend",
  BR: "Bend & release",
  PB: "Pre-bend",
  V: "Vibrato",
  W: "Whammy bar",
  T: "Tap",
  S: "Slide",
  H: "Hammer-on",
  P: "Pull-off",
  NH: "Natural harmonic",
  AH: "Artificial harmonic",
  SH: "Semi-harmonic",
  SL: "Slap",
  PO: "Pop",
  TR: "Tremolo pick",
  PM: "Palm mute",
  X: "Dead note",
  G: "Grace note",
  Q: "Quarter tone",
  LR: "Let ring",
  GN: "Ghost note",
  SW: "Volume swell",
};
function tags(e) {
  let f = e[5] || {},
    b = f.b;
  return [
    f.h,
    b && (b[1] ? "PB" : b.at(-1) === 0 ? "BR" : "B"),
    f.w && "W",
    f.a && { tapping: "T", popping: "PO", slapping: "SL" }[f.a],
    f.s && "S",
    f.j && f.j !== "L" && f.j,
    f.r && "TR",
    f.v && "V",
    f.g != null && "G",
    e[3] < 0 && "X",
    e[4] < 0 && "PM",
    e[3] % 1 && "Q",
    f.q && "GN",
    f.i && "SW",
    f.o && "LR",
  ].filter(Boolean);
}
let jam = null,
  techList = {},
  bypass = false;
function lineAt(p, u) {
  if (!p) return 0;
  let t = clamp(u, 0, 1) * 1000;
  for (let i = 2; i < p.length; i += 2)
    if (t <= p[i])
      return (
        0.5 *
        mix(
          p[i - 1],
          p[i + 1],
          clamp((t - p[i - 2]) / Math.max(1, p[i] - p[i - 2]), 0, 1),
        )
      );
  return 0.5 * p.at(-1);
}
function slide(f, u) {
  let smooth = (x) => {
    x = clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  };
  if (f.s < 0) return (f.s === -1 ? -3 : 3) * (1 - smooth(u * 3));
  if (f.s > 0)
    return (
      (f.d ?? (f.s === 3 ? -5 : f.s === 4 ? 5 : 0)) * smooth((u - 0.36) / 0.62)
    );
  return 0;
}
function motion(e, u) {
  let f = e[5] || {},
    time = e[1] * 0.001 * u,
    manual = f.live;
  if (!manual && bypass) return [0, 0, 0];
  let v = f.v
    ? ((f.width ?? 0.22) + 0.057 * Math.sin(time * 9)) *
      Math.sin(2 * Math.PI * (5.7 * time + 0.17 * Math.sin(time * 3))) *
      clamp(time * 9, 0, 1)
    : 0;
  if (f.h === "PH" && !manual)
    v +=
      0.043 * Math.sin(time * 27.2) +
      0.057 * Math.sin(time * 13) * Math.min(time * 7, 1);
  let bend = lineAt(f.b, u) + v,
    arm = lineAt(f.w, u);
  if (manual) {
    bend += Math.max(0, f.pull);
    arm += Math.min(0, f.pull);
  }
  let shift = slide(f, u);
  if (f.g != null) shift += (f.g - e[3]) * clamp(1 - time / 0.048, 0, 1);
  return [bend, arm, shift];
}
function ratio(e) {
  let h = e[5]?.h;
  if (!h) return 1;
  if (h === "NH")
    return (
      ({ 12: 2, 7: 3, 19: 3, 5: 4, 24: 4, 4: 5, 9: 5, 16: 5, 3: 6 }[e[3]] ||
        3) /
      2 ** (e[3] / 12)
    );
  if (h === "PH") return e[5]?.partial || (e[3] >= 11 ? 3 : e[2] < 2 ? 5 : 4);
  return h === "SH" ? 3 : 2;
}
function express(e, s, when, dur, m, env, tail) {
  let f = e[5] || {},
    manual = f.live,
    ph = f.h === "PH",
    sz = Math.min(1400, Math.max(23, Math.ceil(dur * 170)));
  let curve = null;
  if (manual) {
    jam.nodes.push(s);
    jam.env = env;
  } else if (f.b || f.w || f.v || f.s || f.g != null || ph) {
    let cents = (i) => 100 * motion(e, i / (sz - 1)).reduce((a, b) => a + b);
    curve = Float32Array.from({ length: sz }, (_, i) => cents(i));
    s.detune.setValueCurveAtTime(curve, when, dur);
  }
  if (!f.h) return;
  let r = ratio(e),
    hz = freq(m) * r;
  function register(o) {
    if (manual) jam.nodes.push(o);
    else if (curve) o.detune.setValueCurveAtTime(curve, when, dur);
    voices.add(o);
    o.onended = () => voices.delete(o);
    o.stop(when + dur + tail + 0.02);
  }
  if (ph) {
    // Keep a real picked string under the harmonic and let its upper register bloom.
    let target = m + 12 * Math.log2(r);
    let row = bank
      .filter((b) => b[0] === 0)
      .reduce((a, b) =>
        Math.abs(target - a[1]) < Math.abs(target - b[1]) ? a : b,
      );
    let upper = ac.createBufferSource(),
      blend = gain(0);
    upper.buffer = unpack(row);
    upper.loop = true;
    upper.loopStart = row.start;
    upper.loopEnd = row.end;
    upper.playbackRate.value = 2 ** ((target - row[1] - row[4] / 100) / 12);
    blend.gain.setValueAtTime(0, when);
    blend.gain.linearRampToValueAtTime(
      0.82,
      when + Math.min(0.033, dur * 0.24),
    );
    blend.gain.exponentialRampToValueAtTime(0.46, when + dur);
    upper
      .connect(filter("lowpass", Math.min(6900, hz * 4.2)))
      .connect(blend)
      .connect(env);
    upper.start(when, 0.012);
    register(upper);
  }
  let data = ph
    ? [
        [1, 0.109],
        [2, 0.058],
        [3, 0.059],
        [4, 0.027],
      ]
    : [
        [1, 0.153],
        [2, 0.047],
        [3, 0.021],
      ];
  if (f.alt) data.push([f.alt / r, 0.073]);
  for (let [h, amplitude] of data) {
    if (hz * h > 9800) continue;
    let o = ac.createOscillator(),
      a = gain(0);
    o.frequency.value = hz * h;
    let v = amplitude * (f.h === "SH" ? 0.53 : 1);
    a.gain.setValueAtTime(0, when);
    a.gain.linearRampToValueAtTime(
      v,
      when + Math.min(dur * 0.26, ph ? 0.066 : 0.023),
    );
    a.gain.exponentialRampToValueAtTime(
      v * (ph ? (h === 1 ? 0.94 : 0.65) : 0.48),
      when + dur,
    );
    o.connect(a).connect(env);
    o.start(when);
    register(o);
  }
}

function findTech() {
  techList = {};
  for (let [j, tr] of channels.entries())
    if (tr[1] < 2)
      for (let e of tr[3])
        for (let code of tags(e)) {
          let a = (techList[code] ??= []);
          if (a.at(-1)?.[0] !== e[0] || a.at(-1)[1] !== j) a.push([e[0], j, e]);
        }
  let sel = $("tech");
  sel.replaceChildren(new Option("Find a technique…", ""));
  for (let [code, label] of Object.entries(names))
    if (techList[code]) {
      let a = techList[code];
      a.sort(
        (x, y) =>
          x[0] - y[0] ||
          Number(!channels[x[1]][0].includes("Lead")) -
            Number(!channels[y[1]][0].includes("Lead")),
      );
      techList[code] = a.filter((e, i) => !i || a[i - 1][0] !== e[0]);
      sel.add(new Option(label + " · " + techList[code].length, code));
    }
  $("techrow").hidden = !channels.some((tr) => tr[1] < 2);
  $("another").disabled = true;
}
function visit(next = false) {
  let code = $("tech").value,
    entries = techList[code];
  $("another").disabled = !entries;
  if (!entries) return;
  let [t, j, e] =
    (next ? entries.find((q) => q[0] > pos + 2) : null) || entries[0];
  followAuto = false;
  muted[j] = false;
  focus(j);
  view = code === "W" || code === "SL" || code === "PO" ? 2 : 1;
  reset();
  seek(t, true);
}
$("tech").onchange = () => visit();
$("another").onclick = () => visit(true);
$("plain").onclick = () => {
  bypass = !bypass;
  $("plain").classList.toggle("on", !bypass);
  $("plain").textContent = bypass ? "Expression off" : "Expression on";
  dirty = true;
  if (playing) seek(pos);
};
function endJam() {
  if (!jam) return;
  let a = jam.env?.gain,
    now = ac.currentTime;
  if (a) {
    a.cancelScheduledValues(now);
    a.setTargetAtTime(0, now, 0.01);
  }
  jam.nodes.forEach((n) => {
    try {
      n.stop(now + 0.05);
    } catch {}
  });
  jam = null;
  dirty = true;
}
function jamNote(i) {
  endJam();
  let j = k < 2 ? fi : channels.findIndex((t) => t[1] === 0);
  if (j < 0) return;
  audio();
  followAuto = false;
  if (fi !== j || $("follow").value === "-1") focus(j);
  let f = {
    live: true,
    pull: 0,
    v: $("vib").classList.contains("on"),
    h: $("pinch").classList.contains("on") ? "PH" : null,
  };
  let e = [pos, 8000, k === 1 ? 2 : 3, [4, 6, 7, 9, 11, 13, 14][i], 12, f, j];
  jam = { e, nodes: [], i, start: ac.currentTime };
  sound(e, ac.currentTime + 0.006);
}
function pull(value) {
  if (!jam) return;
  jam.e[5].pull = clamp(value, -12, 4);
}
function jamFrame() {
  if (!jam) return;
  let elapsed = (ac.currentTime - jam.start) * 1000;
  if (elapsed > 7780) {
    endJam();
    return;
  }
  let e = jam.e;
  e[0] = pos - elapsed;
  let cents = 100 * motion(e, elapsed / 8000).reduce((a, b) => a + b);
  for (let n of jam.nodes)
    n.detune.setTargetAtTime(cents, ac.currentTime, 0.01);
  dirty = true;
}
$("jam").onclick = () => {
  $("pads").hidden = !$("pads").hidden;
  $("jam").classList.toggle("on", !$("pads").hidden);
  endJam();
};
for (let id of ["vib", "pinch"])
  $(id).onclick = () => $(id).classList.toggle("on");
const hotkeys = "asdfghj";
for (let i = 0; i < 7; i++) {
  let b = document.createElement("button");
  b.textContent = hotkeys[i].toUpperCase();
  $("padkeys").append(b);
  let y;
  b.onpointerdown = (e) => {
    e.preventDefault();
    b.setPointerCapture(e.pointerId);
    y = e.clientY;
    jamNote(i);
  };
  b.onpointermove = (e) => {
    if (b.hasPointerCapture(e.pointerId)) {
      let d = y - e.clientY;
      pull(d / (d < 0 ? 11 : 26));
    }
  };
  b.onlostpointercapture = () => {
    if (jam?.i === i) endJam();
  };
}
addEventListener("blur", endJam);
addEventListener("keydown", (e) => {
  if (
    $("pads").hidden ||
    $("about").open ||
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    ["offset", "filterSongs"].includes(e.target.id)
  )
    return;
  let i = hotkeys.indexOf(e.key.toLowerCase());
  if (i >= 0 && !e.repeat) {
    e.preventDefault();
    jamNote(i);
  }
  if (jam && ["ArrowUp", "ArrowDown"].includes(e.key)) {
    e.preventDefault();
    pull(e.key === "ArrowUp" ? 2 : -7);
  }
});
addEventListener("keyup", (e) => {
  if (jam && hotkeys[jam.i] === e.key.toLowerCase()) endJam();
  if (["ArrowUp", "ArrowDown"].includes(e.key)) pull(0);
});
