let lever = stageGroup();
rod(metal, V(0, 0, 0), V(2, 0, 2.9), 0.18);
rod(metal, V(2, 0, 2.9), V(9, 1.6, 3.55), 0.16);
rod(white, V(9, 1.6, 3.55), V(11.5, 2.2, 3.76), 0.31);
function contact(e, neck, time = pos) {
  let [b, w, d] = motion(e, clamp((time - e[0]) / Math.max(1, e[1]), 0, 1));
  let fretPos = clamp(e[3] + d, 0, 24);
  let x =
    fx(neck, fretPos) +
    (e[3] > 0
      ? Math.min(
          0.47,
          (fx(neck, Math.max(0, fretPos - (micro ? 0.5 : 1))) -
            fx(neck, fretPos)) *
            0.35,
        )
      : 0);
  let pull = clamp(b, -4, 4) * (e[2] >= 2 ? 0.49 : -0.49);
  return [x, pull, w];
}
function position(e) {
  let [x, b] = contact(e, k);
  return V(x, sy(k, e[2], x) + b, 1.46);
}
const fingerPins = Array.from({ length: 4 }, (_, i) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext("2d");
  ctx.beginPath();
  ctx.arc(48, 48, 43, 0, 2 * Math.PI);
  ctx.fillStyle = "#122024";
  ctx.fill();
  ctx.strokeStyle = "#7ae4ce";
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.font = "bold 63px Arial";
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  ctx.fillText(i + 1, 48, 70);
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  const pin = new T.Sprite(
    new T.SpriteMaterial({
      map,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      toneMapped: false,
    }),
  );
  pin.renderOrder = 30;
  pin.scale.setScalar(1.48);
  hands.add(pin);
  return pin;
});
function smooth(u) {
  u = clamp(u, 0, 1);
  return u * u * (3 - 2 * u);
}
// Evaluate motion in score time, including when scrubbing or looping.
// Open notes leave the wrist in place until the next fretted shape.
// An open or distant grace note rings while the hand prepares the main
// fret. Keep its pitch sweep on the string, away from the wrist trajectory.
function graceLead(e) {
  const grace = e[5]?.g;
  if (bypass || grace == null || (grace > 0 && Math.abs(grace - e[3]) <= 4))
    return 0;
  return Math.min(48, e[1]);
}
function anchorFor(frame, time) {
  let sum = 0,
    count = 0;
  for (let i = 0; i < 4; i++) {
    const g = frame.slots[i];
    if (!g) continue;
    const e = g.a[0];
    sum +=
      contact(e, k, Math.max(time, e[0] + graceLead(e)))[0] - (1.5 - i) * 1.52;
    count++;
  }
  return count ? sum / count : fx(k, frame.home + 1.4);
}
function wristAt(time) {
  const path = part.grips;
  if (!path.length) return fx(k, 5.4);
  const j = ix(path, time);
  if (j < 0) return anchorFor(path[0][1], time);
  const [start, a] = path[j],
    x = anchorFor(a, time);
  if (!path[j + 1]) return x;
  const [end, b] = path[j + 1],
    target = anchorFor(b, time);
  const lead = Math.min(
    (end - start) * 0.88,
    Math.min(175, 95 + Math.abs(target - x) * 5),
  );
  return mix(x, target, smooth(1 - (end - time) / lead));
}
// A centered window eases the wrist into shifts without adding playback lag.
function trackCenter(at, t, r) {
  return (
    (at(t - r) +
      2 * at(t - r / 2) +
      3 * at(t) +
      2 * at(t + r / 2) +
      at(t + r)) /
    9
  );
}
function digitPose(i, mid, manual) {
  const path = part.digits[i],
    j = ix(path, pos);
  const [start, g] = manual ? [pos, manual.slots[i]] : path[j] || [];
  const [end, h] = manual ? [] : path[j + 1] || [];
  const rest = V(
    mid + (1.5 - i) * 1.54,
    cy(k) - 0.58 + 0.32 * Math.sin(i),
    3.03 + 0.21 * Math.sin(i),
  );
  let q = rest.clone(),
    bar = 0;
  if (g || h) {
    const first = g?.a[0],
      next = h?.a[0],
      same = g && h && g.f === h.f && first[2] === next[2];
    const slide =
      g &&
      h &&
      first[2] === next[2] &&
      first[5]?.s > 0 &&
      first[3] + first[5].d === next[3] &&
      !bypass;
    const leg = next?.[5]?.j;
    const span = g && h ? end - start : Infinity;
    const gap = g && h ? end - g.until : Infinity;
    const reach = g && h ? Math.abs(g.f - h.f) : 0;
    const travel = leg === "H" ? 62 : Math.min(190, 102 + reach * 10);
    // Plant the lower note early for a pull-off. Keep a slide on the string.
    const early = leg === "P" ? Math.min(78, span * 0.32) : 0;
    const lead = Math.min(
      span * 0.86 - early,
      slide ? 30 : Math.min(travel, Math.max(45 + reach * 9, gap + 32)),
    );
    const u = h ? smooth(1 - (end - pos - early) / lead) : 0;
    const lift = g && !manual ? smooth((pos - g.until) / 104) : 0;
    const hover = g && h ? smooth((gap - 55) / 145) * lift : lift;

    const airborne = g && h ? hover * (1 - u) : g ? lift : 0;
    // For long rests, return to a relaxed curl near the moving wrist.
    const point = (group) => {
      if (!group) return rest.clone();
      const e = group.a[0],
        lead = graceLead(e);
      const [x, pull] = contact(e, k, Math.max(pos, e[0] + lead));
      const lift = lead ? 1 - smooth((pos - e[0]) / lead) : 0;
      return V(x, sy(k, e[2], x) + pull, 1.57 + lift);
    };
    q = point(g).lerp(rest, hover).lerp(point(h), u);
    bar = mix(g?.a.length > 1 ? 1 - hover : 0, h?.a.length > 1 ? 1 : 0, u);

    if (g && h && !same && !slide)
      q.z += Math.sin(u * Math.PI) * 0.77 * (1 - airborne);
    if (g && h && gap > 0) q.z += 0.44 * lift * (1 - hover) * (1 - u);
  }
  // A large position shift can take the wrist away before a note ends.
  // Let the departing finger curl with it rather than stretch across the neck.
  const reach = Math.abs(q.x - rest.x);
  if (reach > 4.6 && !manual) {
    const free = smooth(
      Math.min(g ? pos - start : Infinity, h ? end - pos : Infinity) / 42,
    );
    const releasing = g ? smooth(1 - (g.until - pos) / 155) : 1;
    const curl = free * releasing * smooth((reach - 4.6) / 4.5);
    q.lerp(rest, curl);
    bar *= 1 - curl;
  }
  return { q, bar };
}

function articulation(frame) {
  let e = frame.hit,
    f = e[5] || {};
  if (f.a === "tapping") return "Tap";
  if (f.j)
    return f.j === "P" ? "Pull-off" : f.j === "H" ? "Hammer-on" : "Legato";
  if (f.a === "slapping") return "Slap";
  if (f.a === "popping") return "Pop";
  if (f.h === "PH") return "Pinch";
  if (f.r) return "Tremolo";
  if (k === 1 && fingerBass())
    return frame.pickNo % 2 ? "Index pluck" : "Middle pluck";
  return (
    (frame.stroke > 0 ? "↓ Down" : "↑ Up") +
    (frame.strokes.length > 1 ? "strum" : "pick")
  );
}
function fingerBass() {
  return k === 1 && /finger/i.test(part[0]);
}
function pickPose(frame, age) {
  const e = frame.hit,
    F = bypass && !jam ? {} : e[5] || {},
    p = frame.strokes;
  const tap = F.a === "tapping",
    slap = F.a === "slapping";
  const pluck = (fingerBass() || F.a === "popping") && !tap && !slap && !F.h;
  const bare = tap || slap || pluck;
  const px = tap
    ? position(e).x
    : F.h === "PH"
      ? bridge(k) + (scale(k) * 2 ** (-e[3] / 12)) / ratio(e)
      : bridge(k) +
        (e[4] < 0
          ? 3.5
          : /acoustic/i.test(part[0])
            ? 15
            : pluck || slap
              ? 11.4
              : 6.7);
  // Visit every string at its scheduled attack, including skipped strings.
  const step =
    p.length > 1 && frame.spread
      ? clamp(age / frame.spread, 0, 1) * (p.length - 1)
      : 0;
  const index = Math.floor(step),
    a = p[index] || e,
    b = p[index + 1] || a;
  const after = Math.max(0, age - frame.spread);
  const release = tap
    ? Math.max(0, age - e[1] + Math.min(45, e[1] * 0.25))
    : after;
  let stroke =
    tap || slap ? 0 : (pluck ? -1 : frame.stroke) * smooth(after / 49);
  if (F.r)
    stroke = Math.sin((after / Math.max(32, e[1] * F.r * 0.01)) * Math.PI);
  const y = tap
    ? position(e).y
    : sy(k, mix(a[2], b[2], step - index), px) - stroke * (pluck ? 0.29 : 0.69);
  const z =
    1.3 +
    (slap ? 1.3 : tap ? 0.98 : F.r ? 0.16 : 0.62) * smooth(release / 92) -
    (F.h === "PH" ? 0.13 : 0);
  const which = tap || frame.pickNo % 2 ? 0 : 1;
  return {
    px,
    y,
    z,
    stroke,
    tap,
    pluck,
    slap,
    bare,
    which,
    curl: smooth(after / 78),
    F,
  };
}
function pickingAt(time, manual) {
  const path = part.picks,
    j = ix(path, time);
  const [start, frame] = manual
    ? [manual.hit[0], manual]
    : path[j] || path[0] || part.frames[0];
  const age = Math.max(0, time - start);
  const p = pickPose(frame, age);
  if (time < start) p.z += 1.2 * smooth((start - time) / 120);
  if (manual || j < 0 || !path[j + 1]) return { p, n: p, u: 0, x: p.px };
  const [end, next] = path[j + 1],
    n = pickPose(next, 0);
  const span = end - start - frame.spread;
  const lead = Math.min(
    span * 0.78,
    105 + Math.abs(n.px - p.px) * 7 + Math.abs(n.y - p.y) * 9,
  );
  const u = smooth(1 - (end - time) / lead);
  return { p, n, u, x: mix(p.px, n.px, u) };
}
function pickingFinger(p, i, x) {
  if (!p.bare)
    return i === 0 ? V(1.3, 0.62, 0.45) : V(x + 0.4, -0.33 - i * 0.1, 1.12);
  if (i === p.which && !p.slap)
    return V(
      1.93,
      p.tap ? 0 : 1.02 * p.curl,
      0.11 + (p.tap ? 0 : 0.62 * p.curl),
    );
  return V(x + 0.54, -0.72, i < 2 ? 1.58 : 1.07);
}
function pickingThumb(p) {
  return p.slap
    ? V(1.93, 0, 0.14)
    : p.F.h === "PH"
      ? V(1.67, 0.08, 0.12)
      : V(1.96, 0.64, 0.7);
}
function pickHand(manual) {
  const { p, n, u, x } = pickingAt(pos, manual);
  const sweep = Math.sin(u * Math.PI);
  const y = mix(p.y, n.y, u),
    z =
      mix(p.z, n.z, u) +
      sweep * (0.65 + Math.min(1.35, Math.abs(p.px - n.px) * 0.06));
  const rotary = -mix(p.stroke, n.stroke, u) * 0.112;
  const grip = mix(+!p.bare, +!n.bare, u);
  pick.visible = grip > 0;
  pick.scale.setScalar(grip);
  pick.material = (u < 0.5 ? p : n).F.h ? hot[2] : acc[k];
  right.rotation.z = rotary;
  right.position.set(
    x - 1.93 * Math.cos(rotary),
    y - 1.93 * Math.sin(rotary),
    z + 0.09,
  );
  for (let i = 0; i < 4; i++) {
    const base = 0.64 - i * 1.26;
    const q = pickingFinger(p, i, base).lerp(pickingFinger(n, i, base), u);
    const root = V(base - 0.77, 2.94 - 0.25 * i, 3.98);
    const pole = V(0, q.z - root.z, root.y - q.y);
    rightDigits[i](solveDigit(root, q, pole, pickBones[i]));
  }
  rightThumb(
    solveDigit(
      V(1.15, 4.83, 3.85),
      pickingThumb(p).lerp(pickingThumb(n), u),
      V(1, 0, 0),
      pickThumbBones,
    ),
  );
  return x;
}

function playStrings(model) {
  let frames = part.frames,
    idx = ix(frames, pos),
    A = frames[Math.max(idx, 0)][1],
    e = A.hit;
  if (jam) {
    e = jam.e;
    idx = 0;
    A = {
      slots: [null, null, { a: [e], f: e[3] }, null],
      home: e[3] - 2,
      notes: [e],
      hit: e,
      strokes: [e],
      incoming: [e],
      spread: 0,
      stroke: 1,
      pickNo: 1,
    };
  }
  const manual = jam ? A : null;
  const delta = pos - e[0],
    y = cy(k);
  const anchorX = manual ? anchorFor(A, pos) : wristAt(pos);
  const mid = manual
    ? anchorX
    : clamp(trackCenter(wristAt, pos, 55), anchorX - 2.35, anchorX + 2.35);
  const prev = idx < 0 ? [] : A.notes.filter((a) => pos - a[0] < ringFor(a));
  hands.visible = $("hands").classList.contains("on");
  const poses = fingers.map((_, i) => digitPose(i, mid, manual));
  // Rotate the row of knuckles with the palm. Reach around the neck a
  // little farther for bass strings and draw back for the treble strings.
  const tilt =
    -0.05 +
    (manual
      ? 0
      : clamp((wristAt(pos - 44) - wristAt(pos + 44)) * 0.012, -0.12, 0.12));
  let weight = 0.6,
    offset = 0;
  for (const { q } of poses) {
    const pressure = smooth((3.1 - q.z) / 1.5);
    weight += pressure;
    offset += pressure * (q.y - y);
  }
  const baseY = y - 4.7 + clamp((0.61 * offset) / weight, -1, 1);
  const roots = poses.map((_, i) => {
    const across = (1.5 - i) * 1.47;
    return V(
      mid + across * Math.cos(tilt),
      baseY + across * Math.sin(tilt),
      0.13,
    );
  });
  const shift = wristShift(
    roots,
    poses.map((p) => p.q),
  );
  const center = mid + shift;
  left.position.set(
    center + 2.14 * Math.sin(tilt),
    baseY - 2.14 * Math.cos(tilt),
    -0.9,
  );
  left.rotation.z = tilt;
  thumb(
    solveDigit(
      V(center + 2.6, baseY - 0.32, -0.51),
      V(center + 0.92, y + 1.48, -1.93),
      V(0.65, 0, -1),
      fretThumbBones,
    ),
  );
  fingers.forEach((finger, i) => {
    const g = A.slots[i],
      { q: goal, bar } = poses[i],
      root = roots[i];
    root.x += shift;
    const pole = V(0, root.z - goal.z, goal.y - root.y);
    const chain = solveDigit(root, goal, pole, fretBones[i], bar);
    finger(chain);
    const [, , joint, q] = chain;
    const down =
      g &&
      g.a.some((n) => prev.includes(n)) &&
      q.z < 2 &&
      q.distanceTo(goal) < 0.35;
    let pin = fingerPins[i];
    pin.visible =
      view === 1 && !!down && $("fingerGuide").classList.contains("on");
    if (pin.visible) pin.position.copy(joint).add(V(0, -0.15, 0.37));
    tips[i].position.copy(q);
    tips[i].visible = !!down;
    tips[i].material = acc[k];
  });
  let F = bypass && !jam ? {} : e[5] || {},
    arm = contact(e, k)[2];
  lever.visible = k === 0 && !!(F.w || (jam && arm < 0)) && delta < e[1] + 350;
  lever.position.set(bridge(k), y - 2, 1.3);
  lever.rotation.y = -arm * 0.021;
  const pickX = pickHand(manual);
  // Use a longer window for the lens. Keep the contact inside a zoomed view.
  let hint = view === 2 ? pickX : mid;
  if (view && !manual) {
    const center = trackCenter(
      view === 2 ? (t) => pickingAt(t).x : wristAt,
      pos,
      145,
    );
    const margin = (view === 2 ? 6 : 4) / zoom;
    hint = clamp(center, hint - margin, hint + margin);
  }
  if (
    $("fingerGuide").classList.contains("on") &&
    hands.visible &&
    prev.length
  ) {
    let parts = A.slots
      .map((g, i) =>
        g && g.a.some((a) => prev.includes(a))
          ? i + 1 + " → " + fret(g.f) + (g.a.length > 1 ? " barre" : "")
          : null,
      )
      .filter(Boolean);
    $("techHand").hidden = false;
    $("techHand").textContent =
      (parts.length
        ? parts.join(" · ")
        : F.a === "tapping"
          ? "Right hand"
          : e[3] < 0
            ? "Mute"
            : "Open") +
      "   |   " +
      articulation(A);
  }

  for (let neck of micro ? [0, 1] : [k]) {
    let other =
      neck === k
        ? prev
        : channels.filter((tr) => tr[1] === neck).flatMap((tr) => active(tr));
    model.strings[neck].forEach(({ base, line, a }, s) => {
      let n = other.find((n) => n[2] === s);
      base.visible = !n;
      line.visible = !!n;
      if (!n) return;
      let [x0, bend] = contact(n, neck),
        age = Math.max(0, pos - n[0] - (n.touch?.delay || 0)) * 0.001;
      if (neck === k) {
        markers[s].visible = true;
        markers[s].position.set(x0, sy(k, s, x0) + bend, 1.52);
        markers[s].material = !bypass && n[5]?.h ? hot[2] : acc[k];
      }
      for (let i = 0; i <= 100; i++) {
        let x = a[i * 3],
          u = (x - bridge(neck)) / (x0 - bridge(neck));
        let flex =
          u < 1
            ? u
            : clamp((fx(neck, 0) - x) / Math.max(0.05, fx(neck, 0) - x0), 0, 1);
        let r = bypass && !jam ? 1 : ratio(n);
        a[3 * i + 1] =
          sy(neck, s, x) +
          bend * flex +
          (u < 1 && (playing || jam) && age > 0
            ? 0.21 *
              Math.sin(u * Math.PI * Math.round(r)) *
              Math.sin(age * 120) *
              Math.exp(-age * 6)
            : 0);
      }
      line.geometry.attributes.position.needsUpdate = true;
    });
  }
  return hint;
}
let lastFrame = "";
function draw() {
  if (bandView) {
    $("techHand").hidden = true;
    bandScore();
    return;
  }
  let frame = [
    si,
    fi,
    view,
    az,
    el,
    panX,
    panY,
    zoom,
    pos,
    stage.clientWidth,
    stage.clientHeight,
    $("hands").className,
  ].join();
  if (!dirty && frame === lastFrame) return;
  lastFrame = frame;
  $("techHand").hidden = true;
  if (ww !== stage.clientWidth || hh !== stage.clientHeight) {
    ww = stage.clientWidth;
    hh = stage.clientHeight;
    renderer.setSize(ww, hh);
    cam.aspect = ww / hh;
    cam.updateProjectionMatrix();
  }
  micro = microSong();
  extended = k < 2 && part[2].length === (k ? 5 : 7);
  let mod = micro
    ? 2
    : extended
      ? 3 + k
      : k === 0 && /acoustic/i.test(part[0])
        ? 5
        : k;
  models.forEach((m, i) => (m.group.visible = k < 2 && mod === i));
  cello.visible = bowed();
  glock.visible = bells();
  kit.visible = k === 2;
  keyboard.visible = k === 3 && !bowed() && !bells();
  fxboard.visible = k === 4;
  lever.visible = hands.visible = false;
  markers.forEach((o) => (o.visible = false));
  let aim = V(0, 0, 0),
    yaw = 0.05,
    tilt = 0.12,
    width = 115,
    height = 43;
  if (k < 2) {
    let x = playStrings(models[mod]);
    aim.x = k || micro ? 3 : -5;
    width = k || micro ? 118 : 101;
    height = micro ? 54 : 44;
    if (view) {
      aim = V(x, cy(k) + (view === 1 ? -2.6 : 2.8), 1);
      width = 30;
      height = 21;
      tilt = view === 1 ? 0.35 : -0.4;
      yaw = view === 1 ? 0.13 : 0.55;
    }
  } else {
    drawOther();
    if (k === 2) {
      width = 100;
      height = 73;
      tilt = view ? 0 : -0.69;
      aim.y = 4;
      aim.z = 2;
    }
    if (k === 3) {
      width = view ? 44 : 106;
      height = 37;
      tilt = -0.56;
      if (view)
        aim.x = clamp(
          (part[3][Math.max(ix(part[3], pos), 0)][2] - 60) * 1.15,
          -25,
          25,
        );
    }
    if (bowed()) {
      let sy = celloPose();
      width = 58;
      height = 92;
      aim.y = 2;
      yaw = 0.18;
      tilt = 0.025;
      if (view) {
        aim.y = sy;
        tilt = 0.09;
        height = 36;
      }
    }
    if (bells()) {
      bellsPose();
      width = view ? 42 : 78;
      height = 38;
    }
    if (k === 4) {
      width = 77;
      height = 39;
      tilt = view ? 0 : -0.49;
    }
  }
  yaw += az;
  tilt = clamp(tilt + el, -1.5, 1.5);
  aim.x += panX;
  aim.y += panY;
  distance = (Math.max(height, width / cam.aspect) * 1.83) / zoom;
  cam.position
    .copy(aim)
    .add(
      V(
        Math.sin(yaw) * Math.cos(tilt),
        Math.sin(tilt),
        Math.cos(yaw) * Math.cos(tilt),
      ).multiplyScalar(distance),
    );
  cam.lookAt(aim);
  renderer.render(scene, cam);
}
