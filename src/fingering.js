function ringFor(e) {
  return e[3] < 0
    ? Math.min(58, e[1])
    : e[4] < 0
      ? Math.min(122, e[1])
      : Math.max(e[1], e[5]?.o || 0);
}
// Every chord gets a short list of playable fretting shapes.
// Solve the whole line, preserving a held string's finger across attacks.
function planTrack(tr) {
  const [name, type, tune, events] = tr;
  if (type > 1) return;
  let frames = [],
    held = new Map(),
    lastPick = -999,
    stroke = 1,
    pickNo = 0,
    prevRows = [];
  let grid = microSong() ? 0.5 : 1;
  if (!events.length) return;
  const released = new Set();
  for (let p = 0; p < events.length;) {
    let time = events[p][0],
      start = p;
    while (p < events.length && events[p][0] === time) p++;
    let incoming = events.slice(start, p);
    for (let [s, e] of held) if (time >= e[0] + ringFor(e) - 1) held.delete(s);
    for (let e of incoming) held.set(e[2], e);
    let notes = Array.from(held.values()),
      frets = notes
        .filter((e) => e[3] > 0 && e[5]?.a !== "tapping")
        .sort((a, b) => a[3] - b[3] || a[2] - b[2]);
    // Ringing tails can overlap a jump to another position. Preserve the
    // sound, but release a distant old contact instead of spanning two grips.
    const attacks = frets.filter((e) => e[0] === time);
    frets = frets.filter((e) => {
      if (released.has(e)) return false;
      if (e[0] === time) return true;
      if (attacks.some((a) => Math.abs(fx(type, a[3]) - fx(type, e[3])) > 14)) {
        released.add(e);
        return false;
      }
      return true;
    });
    let shapes = [];
    for (let e of frets) {
      let u = shapes.at(-1);
      if (
        u &&
        u.f === e[3] &&
        !u.a[0][5]?.b &&
        !e[5]?.b &&
        (u.f === frets[0][3] || frets.length > 4 || u.a.length > 1) &&
        !notes.some(
          (o) => o[2] > u.a[0][2] && o[2] < e[2] && o[3] >= 0 && o[3] < u.f,
        )
      )
        u.a.push(e);
      else shapes.push({ f: e[3], a: [e] });
    }
    if (shapes.length > 4)
      shapes = shapes
        .sort((a, b) => +(b.a[0][0] === time) - +(a.a[0][0] === time))
        .slice(0, 4)
        .sort((a, b) => a.f - b.f);
    let strokes = incoming.filter((e) => !e[5]?.j && e[5]?.a !== "tapping");
    let explicit = strokes.find((e) => e[5]?.u)?.[5]?.u;
    if (strokes.length) {
      stroke = explicit
        ? explicit === 2
          ? 1
          : -1
        : time - lastPick <= (strokes.length > 1 ? 270 : 215)
          ? -stroke
          : 1;
      pickNo++;
      lastPick = time;
    }
    strokes.sort((a, b) => stroke * (a[2] - b[2]));
    let nextTime = events[p]?.[0] ?? time + 300,
      last = strokes.length - 1;
    let spread = Math.min(
      (nextTime - time) * 0.32,
      last > 0
        ? last *
            (/acoustic/i.test(name) ? 7.8 : explicit ? 6.1 : type ? 3 : 3.9)
        : 0,
    );
    for (let e of incoming) {
      let step = strokes.indexOf(e),
        delay = last > 0 && step >= 0 ? (spread * step) / last : 0;
      let touch = {
        count: strokes.length,
        delay,
        stroke,
        pickNo,
        order: step,
        weight: step > 0 ? 1 - 0.038 * step : 1,
      };
      e.touch = touch;
      if (e.cue) e.cue.touch = touch;
    }
    const rows = [];
    function add(assign) {
      let rest = !assign.length;
      let fretted = assign.map((i, j) => shapes[j].f - i);
      let home = rest
        ? (prevRows[0]?.home ?? 4)
        : Math.max(grid, fretted.reduce((a, b) => a + b, 0) / assign.length);
      let cost = 0;
      for (let j = 0; j < assign.length; j++) {
        let slot = assign[j],
          g = shapes[j];
        cost += Math.abs(home + slot - g.f) * (type ? 0.95 : 0.75);
        if (g.a.length > 1) cost += slot === 0 ? 0 : slot === 2 ? 1.7 : 4;
        if (g.a.some((e) => e[5]?.b || e[5]?.v))
          cost += slot === 2 ? -0.64 : slot === 0 ? 0.38 : 0.08;
        if (g.a.length === 1) cost += [0, 0.09, 0.06, 0.32][slot];
      }
      let slots = [null, null, null, null];
      assign.forEach((slot, j) => (slots[slot] = shapes[j]));
      let best = Infinity,
        parent = null;
      for (let old of prevRows) {
        let value = old.score;
        if (!rest)
          value += Math.abs(old.home - home) * (old.empty ? 0.3 : 0.73);
        for (let idx = 0; idx < 4; idx++) {
          let g = slots[idx];
          if (!g) continue;
          for (let e of g.a) {
            let oldSlot = old.str[e[2]];
            if (oldSlot == null) continue;
            let last = old.slots[oldSlot],
              held = last.a.includes(e);
            if (held && idx !== oldSlot) value += 80;
            else if (last.f === g.f && idx !== oldSlot) value += 3;
            else if (last.f !== g.f) {
              let d = g.f - last.f,
                leg = e[5]?.j;
              if (
                leg === "L" ||
                last.a.some((n) => n[5]?.s > 0 && n[5]?.d === d)
              )
                value += idx === oldSlot ? 0 : 18;
              else if (leg === "H" || leg === "P")
                value += Math.sign(idx - oldSlot) === Math.sign(d) ? 0 : 22;
              else if (
                Math.abs(d) <= 3 &&
                Math.sign(d) !== Math.sign(idx - oldSlot)
              )
                value += 2.6;
            }
          }
        }
        if (value < best) {
          best = value;
          parent = old;
        }
      }
      let str = [];
      for (let j = 0; j < 4; j++)
        if (slots[j]) for (let e of slots[j].a) str[e[2]] = j;
      rows.push({
        home: rest && parent ? parent.home : home,
        str,
        slots,
        empty: rest,
        score: cost + (parent ? best : 0),
        parent,
      });
    }
    function walk(arr, low) {
      if (arr.length === shapes.length) {
        add(arr);
        return;
      }
      for (let j = low; j <= 4 - shapes.length + arr.length; j++)
        walk([...arr, j], j + 1);
    }
    walk([], 0);
    let hit =
      incoming.find((e) => e[5]?.a === "tapping") || strokes[0] || incoming[0];
    frames.push([
      time,
      { notes, incoming, hit, strokes, spread, stroke, pickNo },
    ]);
    prevRows = rows;
  }
  let choice = prevRows.reduce((a, b) => (a.score <= b.score ? a : b));
  let goal = 4;
  for (let j = frames.length - 1; j >= 0; j--) {
    let frame = frames[j][1];
    if (!choice.empty) goal = choice.home;
    frame.home = choice.empty ? goal : choice.home;
    frame.slots = choice.slots;
    for (let i = 0; i < 4; i++)
      for (let e of frame.slots[i]?.a || []) e.finger = i + 1;
    choice = choice.parent;
  }
  // Compile independent paths. A hammer-on doesn't restart a pick stroke,
  // and a note on another string doesn't reset a resting finger's travel.
  tr.picks = frames.filter(
    ([, f]) => f.strokes.length || f.hit[5]?.a === "tapping",
  );
  tr.grips = frames.filter(([, f]) => f.slots.some(Boolean));
  tr.digits = [0, 1, 2, 3].map((i) => {
    let path = [];
    for (let j = 0; j < frames.length; j++) {
      const [time, frame] = frames[j],
        g = frame.slots[i];
      if (!g) continue;
      const old = path.at(-1)?.[1];
      const end = Math.min(
        frames[j + 1]?.[0] ?? Infinity,
        Math.max(...g.a.map((e) => e[0] + ringFor(e))),
      );
      if (
        old &&
        old.a.length === g.a.length &&
        old.a.every((e, n) => e === g.a[n])
      ) {
        old.until = end;
      } else {
        g.until = end;
        path.push([time, g]);
      }
    }
    return path;
  });
  tr.frames = frames;
}
function handGroup(t) {
  let frames = part.frames;
  return frames?.[Math.max(0, ix(frames, t))]?.[1];
}
