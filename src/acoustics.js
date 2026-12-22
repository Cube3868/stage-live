let detailed = true;
const vibrating = new Map(),
  ambience = new Map();
function muteOld(j, str, when) {
  let key = j + "/" + str,
    prev = vibrating.get(key);
  let gate = gain(1);
  if (prev && prev.at < when - 0.001) {
    prev.gate.gain.setTargetAtTime(0, when, 0.006);
  }
  vibrating.set(key, { gate, at: when });
  return gate;
}
function roomChannel(j, kind) {
  if (ambience.has(j)) return ambience.get(j).input;
  let input = gain(1),
    bus = outputFor(j);
  input.connect(bus);
  let send = filter("highpass", kind === 1 ? 190 : 250);
  input.connect(send);
  let colour = filter("lowpass", kind === 2 ? 8200 : 5900);
  send.connect(colour);
  let tail = gain(kind === 1 ? 0.057 : kind === 2 ? 0.133 : 0.115);
  for (let [sec, pan, level] of [
    [0.011, -0.73, 0.58],
    [0.017, 0.58, 0.49],
    [0.027, -0.25, 0.4],
    [0.039, 0.86, 0.33],
    [0.054, -0.81, 0.29],
    [0.081, 0.28, 0.21],
    [0.122, -0.52, 0.13],
    [0.164, 0.79, 0.11],
  ]) {
    let d = ac.createDelay(0.2);
    d.delayTime.value = sec;
    let p = ac.createStereoPanner();
    p.pan.value = pan;
    colour.connect(d).connect(p).connect(gain(level)).connect(tail);
  }
  tail.connect(bus);
  ambience.set(j, { input, tail });
  return input;
}
function speaker(line, lead, deep) {
  let bass = filter("peaking", deep ? 92 : 116),
    box = filter("peaking", 350),
    bite = filter("peaking", lead ? 2460 : 1910),
    air = filter("highshelf", 4050);
  bass.gain.value = deep ? 2.1 : 1.4;
  bass.Q.value = 0.92;
  box.gain.value = -2.6;
  box.Q.value = 0.82;
  bite.gain.value = lead ? 1.85 : 2.35;
  bite.Q.value = 1.12;
  air.gain.value = -3.2;
  return line.connect(bass).connect(box).connect(bite).connect(air);
}
function pickTexture(when, env, kind, muted, soft, up, t) {
  let a = gain(0),
    s = ac.createBufferSource(),
    bp = filter(
      "bandpass",
      kind === 1 ? 1480 : muted ? 2250 : up ? 4320 : 3500,
    );
  s.buffer = noise;
  bp.Q.value = 0.78;
  let strength =
    (muted ? 0.075 : kind === 1 ? 0.037 : 0.029) * (soft ? 0.37 : 1);
  a.gain.setValueAtTime(0, when);
  a.gain.linearRampToValueAtTime(strength, when + 0.0018);
  a.gain.exponentialRampToValueAtTime(0.0001, when + (muted ? 0.049 : 0.026));
  s.connect(bp).connect(a).connect(env);
  voices.add(s);
  s.onended = () => voices.delete(s);
  s.start(when, (t % 1500) / 1000);
  s.stop(when + 0.055);
}
$("feel").onclick = () => {
  detailed = !detailed;
  $("feel").textContent = detailed ? "Live tone" : "Classic tone";
  $("feel").classList.toggle("on", detailed);
  $("feel").setAttribute("aria-pressed", String(detailed));
  dirty = true;
  seek(pos, !playing);
};
$("fingerGuide").onclick = () => {
  $("fingerGuide").classList.toggle("on");
  dirty = true;
};
