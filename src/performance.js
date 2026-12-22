let lever = stageGroup();
rod(metal, V(0, 0, 0), V(2, 0, 2.9), 0.18);
rod(metal, V(2, 0, 2.9), V(9, 1.6, 3.55), 0.16);
rod(white, V(9, 1.6, 3.55), V(11.5, 2.2, 3.76), 0.31);
function contact(e, neck) {
  let [b, w, d] = motion(e, clamp((pos - e[0]) / e[1], 0, 1));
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
function anchorFor(frame) {
  let centers = [];
  for (let i = 0; i < 4; i++) {
    let g = frame.slots[i];
    if (g) centers.push(position(g.a[0]).x - (1.5 - i) * 1.52);
  }
  if (!centers.length) return fx(k, frame.home + 1.4);
  return centers.reduce((a, b) => a + b) / centers.length;
}
function slotPoint(frame, i, mid) {
  let g = frame.slots[i];
  if (!g)
    return V(
      mid + (1.5 - i) * 1.54,
      cy(k) - 0.86 + 0.26 * Math.sin(i),
      3.35 + 0.24 * Math.sin(i),
    );
  let tip = position(g.a[0]);
  tip.z = 1.57;
  return tip;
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
  let e = frame.hit,
    F = bypass && !jam ? {} : e[5] || {},
    p = frame.strokes,
    dir = frame.stroke;
  let tap = F.a === "tapping",
    pluck = (fingerBass() || F.a === "popping") && !tap && !F.h,
    slap = F.a === "slapping";
  let px = tap
    ? position(e).x
    : F.h === "PH"
      ? bridge(k) + (scale(k) * 2 ** (-e[3] / 12)) / ratio(e)
      : bridge(k) +
        (e[4] < 0 ? 3.5 : /acoustic/i.test(part[0]) ? 15 : pluck ? 11.4 : 6.7);
  let attack = p[0] || e,
    finish = p.at(-1) || e;
  let stroke = p.length ? dir * smooth(age / 45) : 0;
  if (F.r) stroke = Math.sin((age / Math.max(32, e[1] * F.r * 0.01)) * Math.PI);
  let from = sy(k, attack[2], px),
    to = sy(k, finish[2], px);
  let y =
    mix(from, to, clamp(age / Math.max(1, frame.spread), 0, 1)) - stroke * 0.69;
  if (tap) y = position(e).y;
  let z =
    1.3 +
    (!p.length && !tap ? 1.48 : 0) +
    smooth((age - frame.spread) / 90) * 0.55;
  if (F.h === "PH") z -= 0.13;
  return { px, y, z, stroke, tap, pluck, slap, F };
}
function pickHand(frame, next, delta, rem, span) {
  let p = pickPose(frame, delta),
    n = pickPose(next, 0);
  // Leave the pick over the last plucked string during left-hand legato.
  if (!frame.strokes.length && !p.tap && frame.lastPicked) {
    let held = pickPose(frame.lastPicked, 80);
    p.px = held.px;
    p.y = held.y;
    p.z = held.z + 0.35;
  }
  if (!next.strokes.length && !n.tap) {
    n.px = p.px;
    n.y = p.y;
    n.z = p.z + 0.16;
  }
  let prepare =
    next === frame ? 0 : smooth(1 - rem / Math.min(155, span * 0.57));
  let sweep = Math.sin(prepare * Math.PI);
  let x = mix(p.px, n.px, prepare),
    y = mix(p.y, n.y, prepare),
    z = mix(p.z, n.z, prepare) + sweep * (p.F.j ? 0.29 : 0.8);
  let rotary = -p.stroke * 0.112 * (1 - prepare);
  let hand = p.pluck || p.tap || p.slap;
  pick.visible = !hand;
  pick.material = p.F.h ? hot[2] : acc[k];
  right.rotation.z = rotary;
  // Keep the transformed pick point on the string at the attack.
  right.position.set(
    x - 1.93 * Math.cos(rotary),
    y - 1.93 * Math.sin(rotary),
    z + 0.09,
  );
  let which = p.tap ? 0 : frame.pickNo % 2 ? 0 : 1;
  let curl = smooth(delta / 78) * (1 - prepare);
  for (let i = 0; i < 4; i++) {
    let x = 0.64 - i * 1.26;
    let q = i === 0 ? V(1.3, 0.62, 0.45) : V(x + 0.4, -0.33 - i * 0.1, 1.12);
    if (hand) {
      q = V(x + 0.54, -0.72, 1.07);
      if (i === which && !p.slap)
        q = V(1.93, p.tap ? 0 : 1.12 * curl, 0.11 + 0.58 * curl);
      else if (i === 0 || i === 1) q.z += 0.51;
    }
    rightDigits[i](
      V(x - 0.77, 2.94 - 0.25 * i, 3.98),
      V(x + 0.68, 1.6 - 0.3 * i, 3.52),
      V(q.x + 0.19, q.y - 0.7, q.z + 1.37),
      q,
    );
  }
  let tip = p.slap
    ? V(1.93, 0, 0.14)
    : p.F.h === "PH"
      ? V(1.67, 0.08, 0.12)
      : V(1.96, 0.64, 0.7);
  rightThumb(V(1.15, 4.83, 3.85), V(2.96, 3.16, 3.13), V(2.71, 1.83, 1.8), tip);
}
function playStrings(model) {
  let frames = part.frames,
    idx = ix(frames, pos),
    A = frames[Math.max(idx, 0)][1],
    B = frames[idx + 1]?.[1] || A,
    e = A.hit;
  if (jam) {
    e = jam.e;
    idx = 0;
    A = B = {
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
  let rem = B.hit[0] - pos,
    delta = pos - e[0],
    span = rem + delta,
    t = B === A || idx < 0 ? 0 : smooth(1 - rem / Math.min(152, span * 0.55));
  let aMid = anchorFor(A),
    bMid = anchorFor(B),
    mid = mix(aMid, bMid, t),
    y = cy(k);
  let prev = idx < 0 ? [] : A.notes.filter((a) => pos - a[0] < ringFor(a));
  hands.visible =
    $("hands").classList.contains("on") &&
    idx >= 0 &&
    (prev.length || delta < e[1] + 480 || (B !== A && rem < 150));
  left.position.set(mid + 0.14, y - 6.08, -0.9);
  left.rotation.z =
    -0.05 + clamp((aMid - bMid) * 0.013, -0.12, 0.12) * Math.sin(t * Math.PI);
  thumb(
    V(mid + 2.6, y - 4.2, -0.51),
    V(mid + 3.1, y - 2.42, -2.75),
    V(mid + 2.05, y + 0.03, -2.47),
    V(mid + 0.92, y + 1.48, -1.93),
  );
  fingers.forEach((finger, i) => {
    let g = A.slots[i],
      h = B.slots[i],
      same = g && h && g.a.some((n) => h.a.includes(n));
    if (!same && g && h && g.f === h.f && g.a[0][2] === h.a[0][2] && span < 550)
      same = true;
    let u = same ? 0 : t;
    let pull =
      h &&
      !g &&
      h.a.some(
        (a) =>
          a[5]?.j === "P" && A.notes.some((b) => a[2] === b[2] && b[3] > a[3]),
      );
    if (pull) u = smooth(1 - rem / Math.min(240, span) + 0.48);
    if (!g && h && h.a.some((a) => a[5]?.j === "H"))
      u = smooth(1 - rem / Math.min(57, span * 0.61));
    let slide = g && h && g.a[0][5]?.s > 0 && g.a[0][5]?.d != null;
    if (slide) u = 0;
    if (g && !same && !slide) {
      let release = Math.max(...g.a.map((a) => a[0] + ringFor(a)));
      let window = h && Math.abs(g.f - h.f) > 2 ? 84 : 44;
      u =
        B === A
          ? 0
          : smooth(
              1 -
                rem /
                  Math.min(
                    span * 0.55,
                    Math.max(window, B.hit[0] - release + 40),
                  ),
            );
    }
    let q = slotPoint(A, i, aMid).lerp(slotPoint(B, i, bMid), u);
    let down = g && g.a.some((n) => prev.includes(n));
    let lift = Math.sin(u * Math.PI) * 0.82;
    if (!down && g && u < 0.98)
      lift += (same && B !== A ? 0.23 : 0.84) * (1 - u);
    q.z += lift;
    let x = mid + (1.5 - i) * 1.47,
      root = V(x, y - 3.94, -0.02);
    // Finger joints curl toward the palm. A barre flattens the final joint.
    let barre = g && g.a.length > 1 && down;
    let end = barre ? position(g.a.at(-1)) : q;
    let joint = barre
      ? V(end.x, end.y - 0.42, 1.74)
      : V(q.x - 0.1 * (1.5 - i), q.y - 0.42, Math.max(q.z + 1.6, 3.25));
    let v = joint.clone().sub(root),
      length = v.length();
    let normal = V(-0.14 * (1.5 - i), -v.z, v.y).normalize();
    let arc = Math.sqrt(
      Math.max(0.4, (i === 3 ? 3.83 : 4.11) ** 2 - (length * 0.5) ** 2),
    );
    let bend = root.clone().lerp(joint, 0.54).addScaledVector(normal, arc);
    bend.z = Math.max(2.6, bend.z);
    finger(root, bend, joint, q);
    let pin = fingerPins[i];
    pin.visible =
      view === 1 &&
      !!down &&
      u < 0.55 &&
      $("fingerGuide").classList.contains("on");
    if (pin.visible) pin.position.copy(joint).add(V(0, -0.15, 0.37));
    tips[i].position.copy(q);
    tips[i].visible = !!down && u < 0.55;
    tips[i].material = acc[k];
  });
  let F = bypass && !jam ? {} : e[5] || {},
    arm = contact(e, k)[2];
  lever.visible = k === 0 && !!(F.w || (jam && arm < 0)) && delta < e[1] + 350;
  lever.position.set(bridge(k), y - 2, 1.3);
  lever.rotation.y = -arm * 0.021;
  pickHand(A, B, delta, rem, span);
  let hint = mix(aMid, bMid, t);
  if (view === 2) hint = pickPose(A, delta).px;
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
  micro = !!song?.micro;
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
      aim = V(x, cy(k) + (view === 1 ? -1 : 1), 1);
      width = 34;
      height = 24;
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
