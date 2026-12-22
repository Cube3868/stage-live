const $ = (s) => document.getElementById(s),
  clamp = (x, l, h) => Math.min(h, Math.max(l, x)),
  mix = (a, b, t) => a + (b - a) * t,
  fmt = (ms) =>
    Math.floor(ms / 60000) +
    ":" +
    String(Math.floor(ms / 1000) % 60).padStart(2, "0"),
  freq = (m) => 440 * 2 ** ((m - 69) / 12),
  pitch = (m) =>
    ["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"][
      Math.floor(m) % 12
    ] +
    (Math.floor(m / 12) - 1) +
    (m % 1 ? " +50¢" : ""),
  fret = (f) => (f < 0 ? "×" : Math.floor(f) + (f % 1 ? "½" : ""));
const colors = ["#ff784a", "#76e6ce", "#f6c362", "#b7acff", "#8ad1ff"];
function ix(a, t) {
  let l = 0,
    h = a.length;
  while (l < h) {
    let m = (l + h) >> 1;
    if (a[m][0] <= t) l = m + 1;
    else h = m;
  }
  return l - 1;
}
const tracksBySong = window.songsData;
let followAuto = true,
  song,
  si,
  channels,
  fi = 0,
  part,
  k,
  bar = 0,
  pos = 0,
  started = 0,
  anchor = 0,
  speed = 1,
  lo = 0,
  hi,
  queue = [],
  head = 0,
  playing = false,
  repeat = false,
  solo = false,
  muted = [],
  view = 0,
  dirty = true,
  ac,
  master,
  amp,
  pre,
  post,
  voices = new Set(),
  noise,
  local = new Audio(),
  url = "",
  mode = 0;

function gain(v) {
  let g = ac.createGain();
  g.gain.value = v;
  return g;
}
function filter(type, f) {
  let a = ac.createBiquadFilter();
  a.type = type;
  a.frequency.value = f;
  return a;
}
const amps = new Map();
function settings(d, lead) {
  return [1 + d * d * (lead ? 53 : 39), (lead ? 0.48 : 0.42) / (1 + 2.7 * d)];
}
function drive() {
  if (!ac) return;
  for (let { boost, out, lead } of amps.values())
    if (boost) {
      let [a, b] = settings($("drive").value / 100, lead);
      boost.gain.setTargetAtTime(a, ac.currentTime, 0.013);
      out.gain.setTargetAtTime(b, ac.currentTime, 0.013);
    }
}
function clearAmps() {
  for (let item of amps.values()) {
    item.bus.disconnect();
    for (let o of item.mod) o.stop();
  }
  amps.clear();
}
function route(j, clean = false, lead = false) {
  let key = j + "/" + clean + "/" + lead;
  if (amps.has(key)) return amps.get(key).input;
  let mod = [],
    bus = gain(1);
  bus.connect(detailed ? roomChannel(j, 0) : outputFor(j));
  let input = filter("highpass", clean ? 77 : lead ? 106 : 77),
    boost = null,
    out = gain(1);
  if (clean) {
    let tilt = filter("peaking", 1450);
    tilt.gain.value = -5;
    tilt.Q.value = 0.75;
    let shimmer = filter("highshelf", 2900);
    shimmer.gain.value = 5;
    input
      .connect(tilt)
      .connect(shimmer)
      .connect(filter("lowpass", 7100))
      .connect(out);
    out.gain.value = 0.93;
    // Slow stereo modulation on the clean voices.
    for (let sign of [-1, 1]) {
      let delay = ac.createDelay(0.05),
        lfo = ac.createOscillator(),
        pan = ac.createStereoPanner();
      pan.pan.value = 0.72 * sign;
      delay.delayTime.value = 0.018 + 0.004 * sign;
      lfo.frequency.value = 0.53 + sign * 0.09;
      lfo.connect(gain(0.00104)).connect(delay.delayTime);
      lfo.start();
      mod.push(lfo);
      out.connect(delay).connect(gain(0.19)).connect(pan).connect(bus);
    }
  } else {
    let [a, b] = settings($("drive").value / 100, lead);
    boost = gain(a);
    out.gain.value = b;
    let sh = ac.createWaveShaper();
    sh.curve = Float32Array.from({ length: 2049 }, (_, i) => {
      let x = i / 1024 - 1;
      return Math.tanh(x * 1.8);
    });
    sh.oversample = "2x";
    let tone = filter("peaking", lead ? 1450 : 700);
    tone.Q.value = 0.85;
    tone.gain.value = lead ? 2.2 : 0;
    let line = input;
    if (detailed) {
      let tighten = filter("lowshelf", 149);
      tighten.gain.value = lead ? -2 : -3.6;
      line = line.connect(tighten);
    }
    line = line.connect(boost).connect(sh).connect(tone);
    if (detailed) line = speaker(line, lead, channels[j][2][0] <= 36);
    if (lead) {
      tone.frequency.value = 1430;
      tone.gain.value = -2;
      line = line.connect(filter("lowpass", 4800));
    }
    line.connect(filter("lowpass", lead ? 5600 : 4900)).connect(out);
  }
  out.connect(bus);
  if (detailed && (lead || clean)) {
    let room = ac.createConvolver(),
      size = ac.sampleRate * (clean ? 1.35 : 0.98);
    let ir = ac.createBuffer(2, size, ac.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      let samples = ir.getChannelData(ch);
      for (let i = 0; i < samples.length; i++) {
        let t = i / ac.sampleRate;
        samples[i] =
          (Math.random() * 2 - 1) *
          Math.min(1, t * 44) *
          Math.exp(-t * (clean ? 4.2 : 5.7));
      }
    }
    room.buffer = ir;
    out
      .connect(filter("highpass", 190))
      .connect(filter("lowpass", 5100))
      .connect(room)
      .connect(gain(clean ? 0.28 : 0.235))
      .connect(bus);
  }
  let taps = lead
    ? [
        [0.071, 0.115, -0.47],
        [0.282, 0.175, 0.52],
        [0.434, 0.097, -0.62],
        [0.571, 0.057, 0.4],
      ]
    : clean
      ? [
          [0.081, 0.1, 0.57],
          [0.328, 0.135, -0.63],
          [0.47, 0.076, 0.6],
        ]
      : [[0.123, 0.066, 0]];
  for (let [time, v, p] of taps) {
    let delay = ac.createDelay(1),
      pan = ac.createStereoPanner();
    pan.pan.value = p;
    delay.delayTime.value = time;
    out
      .connect(delay)
      .connect(filter("lowpass", 3700))
      .connect(gain(v))
      .connect(pan)
      .connect(bus);
  }
  amps.set(key, { input, boost, out, lead, bus, mod });
  return input;
}

function audio() {
  if (!ac) {
    ac = new AudioContext();
    master = gain(1.04);
    let comp = ac.createDynamicsCompressor();
    comp.threshold.value = -13;
    comp.ratio.value = 7;
    comp.attack.value = 0.001;
    comp.release.value = 0.14;
    master.connect(comp).connect(gain(0.72)).connect(ac.destination);

    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    let a = noise.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
    drive();
  }
  ac.resume();
}
function unpack(row) {
  if (row.buf) return row.buf;
  let b = ac.createBuffer(1, row[6], 32000);
  b.copyToChannel(window.instrumentData.subarray(row[5], row[5] + row[6]), 0);
  row.buf = b;
  if (row[0] !== 2) {
    let a = b.getChannelData(0),
      hz = freq(row[1] + row[4] / 100),
      w = 1450,
      end = a.length - 1050,
      len = Math.round((Math.round(0.205 * hz) * 32000) / hz);
    let best = Infinity,
      q = end;
    for (let i = end; i > end - 2700; i -= 22) {
      let diff = 0,
        power = 0;
      for (let j = 1; j <= w; j += 5) {
        let l = a[i - j],
          r = a[i - j - len];
        diff += (l - r) ** 2;
        power += l * l + r * r;
      }
      if (diff / (power + 0.0001) < best) {
        best = diff / (power + 0.0001);
        q = i;
      }
    }
    for (let j = 1; j <= w; j++)
      a[q - j] = mix(
        a[q - j - len],
        a[q - j],
        0.5 - 0.5 * Math.cos((Math.PI * j) / w),
      );
    row.start = (q - len) / 32000;
    row.end = q / 32000;
  }
  return b;
}
function sound(event, when) {
  let [t, l, str, f, v, raw, j] = event,
    manual = raw?.live,
    F = manual || !bypass ? raw || {} : {};
  let touch = event.touch;
  if (!manual && (mode === 2 || (solo || mode === 1 ? j !== fi : muted[j])))
    return;
  let [label, kind, tune] = channels[j],
    dr = kind === 2;
  let offsetMs = touch?.delay || 0;
  when += (offsetMs * 0.001) / speed;
  let upstroke = touch?.stroke === -1,
    soft = F.q || Math.abs(v) < 9 || F.j;
  let take = !detailed
    ? 1
    : soft
      ? 0
      : ((touch?.pickNo ?? 0) + j) % 2 === 1
        ? 1
        : 2;
  let clean = kind === 0 && (!!raw?.clean || /clean|acoustic/i.test(label)),
    lead =
      kind === 0 &&
      !clean &&
      (manual ||
        !!F.h ||
        /solo|lead guitar|final lead/i.test(label) ||
        !!raw?.dbl);
  let detuning = 0;
  let tail =
    kind >= 3
      ? kind === 3
        ? 0.09
        : 0.017
      : dr
        ? 0.017
        : v < 0 || f < 0
          ? 0.027
          : F.h === "PH"
            ? 0.34
            : clean
              ? 0.17
              : lead
                ? 0.123
                : 0.061;
  if (dr && k === 2 && !isolated(str)) return;
  if (F.r > 0 && F.r < 100) {
    let period = Math.max(32, l * F.r * 0.01);
    for (let i = 0, step = 0; i < l - 4; i += period, step++) {
      let strike = [
        t + i,
        Math.min(period, l - i),
        str,
        f,
        v,
        { ...F, r: 0 },
        j,
      ];
      if (touch)
        strike.touch = {
          ...touch,
          delay: 0,
          stroke: touch.stroke * (step % 2 ? -1 : 1),
          pickNo: touch.pickNo + step,
        };
      sound(strike, when + i / 1000 / speed);
    }
    return;
  }
  let vol = Math.min(dr ? 1.32 : 1.13, Math.abs(v) / 12),
    dur = manual
      ? 8
      : Math.max(0.035, ((Math.max(l, F.o || 0) - offsetMs) * 0.001) / speed),
    pan = ac.createStereoPanner(),
    env = gain(0),
    s,
    offset = 0,
    amount = 0.5,
    fx = false;
  pan.pan.value =
    label.endsWith(" L") || label === "Low loop"
      ? -0.54
      : label.endsWith(" R") || label === "High loop"
        ? 0.54
        : j && kind === 0
          ? 0.15
          : 0;
  if (kind === 4) {
    s = ac.createBufferSource();
    s.buffer = noise;
    s.loop = true;
    offset = Math.random();
    let bp = filter("bandpass", [78, 150, 365, 880, 1480, 3590][str]);
    bp.Q.value = 1.35;
    s.connect(bp).connect(env);
    amount = [1.25, 0.94, 0.45, 0.27, 0.18, 0.1][str];
    pan.pan.value = Math.sin(t * 0.0015 + str) * 0.68;
  } else if (kind === 3) {
    [s, amount] = keysVoice(label, str, when, dur, env);
    if (label === "Glockenspiel") dur = Math.max(0.39, dur);
  } else {
    let m = dr ? 0 : tune[str] + Math.max(f, 0),
      pad = piece(str),
      [id, rr] = dr ? dSample(pad, str, vol, t) : [0, 0],
      row,
      best = Infinity;
    let sampleType = kind === 0 && /acoustic/i.test(label) ? 6 : kind;
    for (let b of bank) {
      if (b[0] !== sampleType || (dr && id !== b[1])) continue;
      let bassTake = detailed && /finger/i.test(label) ? 0 : 1;
      let cost = dr
        ? 0
        : Math.abs(m - b[1]) + (kind === 1 && b[3] !== bassTake ? 0.7 : 0);
      if (sampleType === 0) {
        if (!detailed && b[3] !== 1) continue;
        cost +=
          (take === b[3] ? 0 : b[3] === 1 ? 0.35 : 0.72) +
          Math.abs(str - b[2]) * 0.046;
      }
      if (cost < best) {
        best = cost;
        row = b;
      }
    }
    if (!row) return;
    s = ac.createBufferSource();
    s.buffer = unpack(row);
    let rate = dr ? rr : 2 ** ((m + detuning - row[1] - row[4] / 100) / 12);
    s.playbackRate.value = rate;
    if (dr) {
      amount = dShape(pad, str, s, when, pan, env, vol);
      dur = s.buffer.duration / rate;
    } else {
      amount = kind ? 0.88 : 0.59;
      fx = !kind && mode === 0;
      {
        if (/delay|overdub|boost/i.test(label)) amount *= 0.48;
        if (kind === 1) {
          amount *= 1.25;
        }
        if (kind === 0 && / L$| R$/.test(label)) {
          amount *= 0.87;
          if (label.endsWith(" R")) s.playbackRate.value *= 1.0018;
        }
        if (clean) amount *= 1.16;
      }
      if (detailed) {
        let accent = 1 + 0.025 * Math.sin(t * 0.041 + str * 1.7 + j * 0.96);
        amount *= accent * (touch?.weight || 1) * (upstroke ? 0.942 : 1);
        if (!F.j && !raw?.resume && !manual)
          pickTexture(when, env, kind, f < 0 || v < 0, soft, upstroke, t);
      }
      if (clean && touch && touch.count > 1)
        amount *= 1 / Math.sqrt(touch.count);
      if (F.h === "PH") amount *= 1.08;
      if (f < 0 || v < 0) {
        dur = Math.min(dur, f < 0 ? 0.058 : 0.122);
        amount *= 0.76;
      }
      if (F.q) amount *= 0.43;
      if (F.a) amount *= F.a === "tapping" ? 0.78 : 1.23;
      if (F.j) {
        amount *= F.j === "P" ? 0.74 : 0.84;
        offset = detailed ? (F.j === "L" ? 0.091 : 0.044) : 0.019;
      }
      if (raw?.resume) {
        offset = 0.128;
        amount *= 0.84;
      }
      if (!bypass || manual)
        express(event, s, when, dur, m + detuning, env, tail);
      s.loop = true;
      s.loopEnd = row.end;
      s.loopStart = row.start;
      let node = s;
      if (detailed) {
        let tone = filter("highshelf", kind === 1 ? 1350 : 2300);
        tone.gain.value = clamp(
          (vol - 0.91) * 8 + (upstroke ? 1.15 : 0) - (soft ? 2.6 : 0),
          -7,
          3.4,
        );
        if (!F.h && v > 0 && f >= 0) {
          const bright = tone.gain.value;
          tone.gain.setValueAtTime(bright, when);
          tone.gain.setTargetAtTime(
            bright - (clean ? 5.2 : lead ? 2.55 : 3.85),
            when + 0.029,
            clean ? 0.34 : 0.2,
          );
        }
        node = node.connect(tone);
        if (f < 0 || v < 0) {
          let muffled = filter("lowpass", f < 0 ? 1400 : 3100);
          muffled.frequency.setTargetAtTime(
            f < 0 ? 430 : 680,
            when + 0.003,
            0.019,
          );
          node = node.connect(muffled);
        }
      }
      if (F.h) {
        let body = gain(1);
        body.gain.setTargetAtTime(
          F.h === "SH" ? 0.49 : F.h === "PH" ? 0.48 : 0.105,
          when + 0.014,
          0.029,
        );
        node = node.connect(body);
      }
      if (f < 0 || v < 0 || F.j || F.q)
        node = node.connect(
          filter("lowpass", f < 0 ? 730 : v < 0 ? 1270 : F.j ? 2450 : 3050),
        );
      if (F.a && F.a !== "tapping") {
        let bright = filter("highshelf", 1400);
        bright.gain.value = 5;
        node = node.connect(bright);
      }
      node.connect(env);
    }
  }
  let peak = Math.max(0.0003, amount * vol);
  let dest = fx
    ? route(j, clean, lead)
    : detailed && mode !== 1
      ? roomChannel(j, kind)
      : outputFor(j);
  if (detailed && kind < 2 && !manual)
    env
      .connect(muteOld(j, str, when))
      .connect(pan)
      .connect(dest);
  else env.connect(pan).connect(dest);
  env.gain.setValueAtTime(0, when);
  env.gain.linearRampToValueAtTime(
    peak,
    when + (F.i ? dur * 0.61 : F.j ? 0.009 : kind >= 3 ? 0.009 : 0.001),
  );
  if (kind === 3 && !/Cello|Strings|Synth|Organ/.test(label))
    env.gain.exponentialRampToValueAtTime(peak * 0.22, when + dur * 0.9);
  else if (kind < 2)
    env.gain.exponentialRampToValueAtTime(
      peak *
        Math.max(
          0.135,
          Math.exp(
            -dur * (F.h === "PH" ? 0.098 : lead ? 0.24 : clean ? 0.46 : 0.54),
          ),
        ),
      when + dur * 0.96,
    );
  else env.gain.setValueAtTime(peak, when + dur * (dr ? 0.98 : 0.87));
  if (kind < 2 && tail > 0.08) {
    let decay = F.h === "PH" ? 0.44 : clean ? 0.24 : 0.17;
    env.gain.exponentialRampToValueAtTime(
      Math.max(0.0001, peak * decay * Math.exp(-dur * 0.41)),
      when + dur + tail * 0.38,
    );
  }
  env.gain.exponentialRampToValueAtTime(0.0001, when + dur + tail);
  s.onended = () => voices.delete(s);
  voices.add(s);
  s.start(when, offset);
  s.stop(when + dur + tail + 0.018);
}
let booked = 0;
function silence() {
  endJam();
  clearAmps();
  vibrating.clear();
  for (let { tail } of ambience.values()) tail.disconnect();
  ambience.clear();
  openHat = null;
  booked = 0;
  voices.forEach((s) => s.stop());
  voices.clear();
  local.pause();
}
function tick() {
  if (!playing) return;
  let now =
    mode === 2
      ? (local.currentTime - +$("offset").value) * 1000
      : anchor + Math.max(0, ac.currentTime - started) * 1000 * speed;
  if (now >= hi) {
    if (!repeat) {
      pause();
      pos = song.dur - 1;
      $("play").textContent = "↻ Replay";
      return;
    }
    if (mode === 2) {
      seek(lo + ((now - hi) % (hi - lo)));
      return;
    }
    tapLast = null;
    let n = Math.floor((now - lo) / (hi - lo));
    started += (hi - anchor + (n - 1) * (hi - lo)) / 1000 / speed;
    anchor = lo;
    now = lo + ((now - lo) % (hi - lo));
    head = ix(queue, (booked >= n ? hi : lo) - 0.001) + 1;
    booked = Math.max(0, booked - n);
  }
  pos = Math.max(0, now);
  if (mode === 2) return;
  let until = now + 185 * speed;
  while (head < queue.length && queue[head][0] < Math.min(hi, until)) {
    let e = queue[head++];
    if (e[0] >= now - 65 && !booked)
      sound(
        e,
        Math.max(ac.currentTime, started + (e[0] - anchor) / 1000 / speed),
      );
  }
  if (repeat && until >= hi) {
    while (booked === 0 || hi + (booked - 1) * (hi - lo) < until) {
      let cycle = hi + booked * (hi - lo);
      if (cycle >= until) break;
      for (
        let i = ix(queue, lo - 0.001) + 1;
        i < queue.length && queue[i][0] < hi;
        i++
      )
        sound(
          queue[i],
          started + (cycle - anchor + queue[i][0] - lo) / 1000 / speed,
        );
      booked++;
    }
    if (booked) head = ix(queue, hi - 0.001) + 1;
  }
}

setInterval(tick, 22);
function pause() {
  playing = false;
  silence();
  $("play").textContent = "▶ Play";
  dirty = true;
}
function seek(t, preview = false) {
  tapLast = null;
  silence();
  pos = clamp(t, 0, song.dur - 1);
  bar = Math.max(0, ix(song.bars, pos));
  dirty = true;
  lo = repeat ? song.bars[bar][0] : 0;
  hi = repeat ? (song.bars[bar + 1]?.[0] ?? song.dur) : song.dur;
  head = ix(queue, pos - 0.001) + 1;
  if (!$("notePanel").hidden) pickNote();
  if (mode === 2 && url) {
    local.playbackRate = speed;
    local.currentTime = Math.max(0, pos / 1000 + +$("offset").value);
    if (playing)
      local.play().catch((e) => {
        if (e.name !== "AbortError") pause();
      });
    return;
  }
  if (playing) {
    // Resume held strings without re-triggering their pick transient.
    for (let i = head - 1; i >= 0 && queue[i][0] > pos - 8000; i--) {
      let [t, l, str, f, v, fx, j] = queue[i],
        left = t + l - pos;
      if (
        channels[j][1] > 1 ||
        left < 60 ||
        v < 0 ||
        f < 0 ||
        fx?.r ||
        pos - t < 15
      )
        continue;
      let u = (pos - t) / l,
        r = { ...fx, resume: u, o: 0 };
      for (let key of ["b", "w"])
        if (fx?.[key])
          r[key] = Array.from({ length: 21 }, (_, h) => [
            h * 50,
            2 * lineAt(fx[key], u + ((1 - u) * h) / 20),
          ]).flat();
      sound([pos, left, str, f, v, r, j], ac.currentTime + 0.015);
    }
    anchor = pos;
    started = ac.currentTime + 0.015;
    tick();
  } else if (preview && mode !== 2) {
    audio();
    for (let i = head; i < queue.length && queue[i][0] <= pos + 1; i++)
      sound(queue[i], ac.currentTime);
  }
}
function toggle() {
  notePanelState(false);
  if (playing) return pause();
  if (mode === 2 && !url) return $("file").click();
  audio();
  playing = true;
  $("play").textContent = "Ⅱ Pause";
  let t = pos >= song.dur - 2 ? 0 : pos;
  if (!repeat && mode !== 2 && (solo || mode === 1) && t < part[3][0][0])
    t = part[3][0][0];
  seek(t);
}
function step(dir) {
  let a = part[3],
    i = dir === 1 ? ix(a, pos + 1) + 1 : ix(a, pos - 2);
  if (i < 0) i = a.length - 1;
  if (i >= a.length) i = 0;
  seek(a[i][0], true);
}
function choose() {
  let candidate = -1,
    rank = -999;
  for (let i = 0; i < channels.length; i++) {
    let [name, type, , a] = channels[i],
      j = ix(a, pos),
      e = a[Math.max(j, 0)];
    if (muted[i] || j < 0 || pos - e[0] > e[1] + 1250) continue;
    let weight = [40, 27, 15, 19, 4][type];
    if (/solo|lead guitar|final lead|melody/i.test(name)) weight += 16;
    if (/overdub|guitar fx|ambience|delay|guide|strings/i.test(name))
      weight -= 10;
    if (weight > rank) {
      candidate = i;
      rank = weight;
    }
  }
  return candidate < 0 ? fi : candidate;
}
function focus(j) {
  if (j !== fi) notePanelState(false);
  endJam();
  if (fi !== j) iso = -1;
  let old = k;
  fi = j;
  part = channels[j];
  k = part[1];
  $("follow").value = followAuto ? -1 : j;
  if (old !== k || !followAuto) {
    view = 0;
    reset();
  }
  dirty = true;
  $("closeup").textContent = ["Frets", "Frets", "Overhead", "Keys", "Meters"][
    k
  ];
  $("pick").hidden = k > 1;
  $("hands").hidden = k >= 3;
  $("hands").textContent = k === 2 ? "Sticks" : "Hands";
  drumMenu();
  if (bowed()) $("closeup").textContent = "Fingerboard";
  if (bells()) $("closeup").textContent = "Bars";
  if (tapMode) resetTap();
  if (playing && (solo || mode === 1)) seek(pos);
}
function load(i) {
  notePanelState(false);
  if (tapMode) setTap(false);
  pause();
  si = i;
  if (master) master.gain.setTargetAtTime(1.04, ac.currentTime, 0.012);
  song = tracksBySong[i];
  channels = song.tracks;
  muted = channels.map(() => false);
  repeat = solo = false;
  followAuto = true;
  mode = 0;
  view = 0;
  reset();
  if (url) URL.revokeObjectURL(url);
  url = "";
  $("file").value = "";
  $("local").hidden = true;
  $("sound").selectedIndex = 0;
  $("offset").value = song.offset;
  $("msg").textContent = "";
  $("by").textContent = song.artist.toUpperCase() + "  /  " + song.format;
  $("name").textContent = song.name;
  $("songs").value = i;
  $("seek").max = song.dur - 1;
  $("status").textContent =
    song.tracks.length +
    (song.tracks.length === 1 ? " part · " : " parts · ") +
    song.bars.length +
    " bars";
  $("description").textContent =
    "The simulated audio, fingering and drum sticking are estimates. Use the part selector to follow an instrument, then click Solo to isolate it.";
  $("follow").replaceChildren(new Option("Auto • band", -1));
  $("mix").replaceChildren();
  queue = [];
  channels.forEach(([name, type, notes, events], j) => {
    $("follow").add(new Option(name, j));
    let b = document.createElement("button");
    b.textContent = name;
    b.title = "Mute or restore " + name;
    b.onclick = () => {
      muted[j] = !muted[j];
      dirty = true;
      if (playing) seek(pos);
    };
    $("mix").append(b);
    for (let [index, e] of events.entries()) {
      stashNote(e, j, index);
      e.cue = [e[0], e[1], e[2], e[3], e[4], e[5] || 0, j];
      queue.push(e.cue);
    }
    if (type < 2) planTrack(channels[j]);
  });
  buildMixer();
  drillSetup();
  findTech();
  $("pads").hidden = true;
  $("jam").classList.remove("on");
  $("drive").value = 35;
  drive();
  queue.sort((a, b) => a[0] - b[0]);
  $("jump").replaceChildren();
  song.bars.forEach(([t, a, b, bpm, label], j) => {
    if (j === 0 || label || j % 16 === 0)
      $("jump").add(new Option(fmt(t) + "  " + (label || "Bar " + (j + 1)), t));
  });
  for (let [j, b] of [...$("list").querySelectorAll("button")].entries())
    b.classList.toggle("sel", j === i);
  let lead = channels.findIndex((t) => t[3][0][0] < 3500);
  focus(lead < 0 ? queue[0][6] : lead);
  seek(0);
}
