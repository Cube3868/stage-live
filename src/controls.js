let group;
function addEntry(d, i) {
  if (!i || tracksBySong[i - 1].artist !== d.artist) {
    let title = d.artist.toUpperCase();
    let h = document.createElement("b");
    h.textContent = title;
    $("list").append(h);
    group = document.createElement("optgroup");
    group.label = title;
    $("songs").append(group);
  }
  let b = document.createElement("button");
  b.innerHTML =
    "<small>" +
    String(group.children.length + 1).padStart(2, "0") +
    "</small><span></span><small>" +
    fmt(d.dur) +
    "</small>";
  b.querySelector("span").textContent = d.name;
  b.onclick = () => load(i);
  $("list").append(b);
  group.append(new Option(d.artist + " · " + d.name, i));
}
tracksBySong.forEach(addEntry);
$("songs").onchange = (e) => load(+e.target.value);
$("follow").onchange = (e) => {
  followAuto = +e.target.value < 0;
  focus(followAuto ? choose() : +e.target.value);
};
$("play").disabled = false;
$("play").textContent = "▶ Play";
$("play").onclick = toggle;
$("restart").onclick = () => seek(0);
$("prev").onclick = () => step(-1);
$("next").onclick = () => step(1);
$("drive").oninput = drive;
$("loop").onclick = () => {
  repeat = !repeat;
  seek(pos);
};
$("solo").onclick = () => {
  solo = !solo;
  if (!solo && iso >= 0) {
    iso = -1;
    drumMenu();
  }
  seek(pos);
};
$("hands").onclick = () => {
  $("hands").classList.toggle("on");
  dirty = true;
};
$("speed").onchange = (e) => {
  speed = +e.target.value;
  seek(pos);
};
$("seek").oninput = (e) => seek(+e.target.value);
$("jump").onchange = (e) => seek(+e.target.value);
$("reset").onclick = reset;
const buttons = [$("wide"), $("closeup"), $("pick")];
buttons.forEach(
  (b, i) =>
    (b.onclick = () => {
      setBand(false);
      view = i;
      reset();
    }),
);
$("help").onclick = () => $("about").showModal();
$("sound").onchange = (e) => {
  mode = e.target.selectedIndex;
  solo = false;
  iso = -1;
  drumMenu();
  $("local").hidden = mode !== 2;
  if (mode === 2 && !url) {
    pause();
    $("file").click();
  }
  seek(pos);
};
$("file").onchange = (e) => {
  let file = e.target.files[0];
  if (!file) return;
  if (url) URL.revokeObjectURL(url);
  url = URL.createObjectURL(file);
  local.src = url;
  local.onloadedmetadata = () => {
    $("offset").value =
      local.duration > song.dur / 1000 + song.offset - 1 ? song.offset : 0;
    $("msg").textContent = " Ready";
    seek(pos);
  };
  local.onerror = () => {
    $("msg").textContent = " Choose a playable audio file";
    pause();
    url = "";
  };
};
local.onended = pause;
$("offset").onchange = () => seek(pos);
for (let i = 0; i < 8; i++) {
  let b = document.createElement("button");
  b.onclick = () => seek(song.bars[+b.dataset.index][0], true);
  $("bars").append(b);
}
document.onkeydown = (e) => {
  if ($("about").open || ["INPUT", "SELECT"].includes(e.target.tagName)) return;
  if ($("handoff").open) return;
  if (["Space", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    e.preventDefault();
    if (e.code === "Space") toggle();
    else step(e.code === "ArrowLeft" ? -1 : 1);
  }
};
function display(e) {
  if (k < 2)
    return e[3] < 0
      ? "Mute"
      : pitch(part[2][e[2]]).slice(0, -1) +
          " " +
          fret(e[3]) +
          " → " +
          pitch(part[2][e[2]] + e[3]) +
          (tags(e).length ? " · " + tags(e).slice(0, 2).join(" ") : "");
  return k === 2
    ? drumName(e[2])
    : k === 3
      ? pitch(e[2])
      : ["Sub", "Low", "Body", "Mid", "High", "Air"][e[2]] + " " + e[4];
}
let tab = $("tab"),
  ctx = tab.getContext("2d"),
  ui = "";
function tabs() {
  let [start, a, b, bpm] = song.bars[bar],
    end = song.bars[bar + 1]?.[0] || song.dur,
    d = end - start;
  tab.classList.toggle("dr", k === 2);
  if (k === 2) allocate(part[3]);
  let w = tab.clientWidth,
    h = tab.clientHeight,
    px = Math.min(devicePixelRatio, 2),
    c = colors[k],
    data = part[3],
    offset = k < 2 ? 35 : 57;
  if (tab.width !== Math.round(w * px) || tab.height !== Math.round(h * px)) {
    tab.width = Math.round(w * px);
    tab.height = Math.round(h * px);
    ctx.scale(px, px);
  }
  ctx.clearRect(0, 0, w, h);
  const x = (t) => offset + ((t - start) / d) * (w - offset - 15);
  function rect(col, x, y, l, r) {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, l, r);
  }
  function text(s, x, y, color, size = 12) {
    ctx.font = "bold " + size + "px Consolas,monospace";
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.fillText(s, x, y + 4);
  }
  let n = k < 2 ? part[2].length : k === 2 ? 10 : k === 3 ? 7 : 6;
  let y = (i) => h - 13 - (i * (h - 43)) / (n - 1);
  for (let i = 0; i < n; i++) {
    let label =
      k < 2
        ? pitch(part[2][i])
        : k === 2
          ? [
              "Kick",
              "Snare",
              "Floor",
              "Tom 3",
              "Tom 2",
              "Tom 1",
              "Hat",
              "Ride",
              "Crash",
              "Aux",
            ][i]
          : k === 3
            ? pitch(24 + i * 12)
            : ["Sub", "Low", "Body", "Mid", "High", "Air"][i];
    text(label, offset / 2 - 4, y(i), "#bbbfbd", 11);
    rect("#393b3d", offset - 8, y(i), w - offset + 4, 1);
  }
  for (let i = 0; i < a; i++) {
    let u = x(start + (i * d) / a);
    rect("#2e3033", u, 20, 1, h - 23);
    if (w > 610 || a < 10 || i % 2 === 0)
      text(
        i + 1,
        u,
        9,
        Math.floor(((pos - start) / d) * a) === i ? c : "#888c90",
      );
  }
  let from = ix(data, start - 1) + 1,
    to = ix(data, end - 1);
  rect(c, x(pos), 20, 1.5, h - 24);
  for (let i = from; i <= to; i++) {
    let e = data[i],
      u = x(e[0]),
      v = y(
        k < 2
          ? e[2]
          : k === 2
            ? [0, 1, 6, 6, 8, 7, 5, 4, 3, 9, 2, 8, 8, 8, 7, 7, 0][piece(e[2])]
            : k === 3
              ? clamp((e[2] - 24) / 12, 0, 6)
              : e[2],
      ),
      hot = e[0] <= pos && pos - e[0] < Math.max(100, e[1]);
    if (k < 2) {
      let tag = tags(e).filter((t) => t !== "Q" && t !== "X" && t !== "PM")[0];
      if (tag && w > 520) text(tag, u, v - 12, "#ffd082", 9);
      let width = Math.min(25, (w - offset) / Math.max(8, a * 3));
      rect(hot ? c : "#16181a", u - width / 2, v - 7, width, 14);
      text(
        fret(e[3]),
        u,
        v,
        hot ? "#131416" : e[3] % 1 ? c : "#eee",
        Math.max(9, Math.min(13, width * 0.61)),
      );
    } else if (k === 2) {
      let g = family[piece(e[2])],
        accent = clamp(e[4] / 16, 0.12, 1),
        lit = e[0] <= pos && pos - e[0] < 99;
      ctx.globalAlpha =
        (!isolated(e[2]) ? 0.22 : 1) * (lit ? 1 : 0.45 + 0.55 * accent);
      let size =
        w < 510
          ? Math.min((w - offset - 15) / 92, 1.7 + 2.4 * accent)
          : 3 + 3.6 * accent;
      rect(lit ? "#fff" : palette[g], u - size, v - size, 2 * size, 2 * size);
      if (w > 510 && size > 4)
        text(
          e.hand == null
            ? g === 0
              ? "K"
              : e[2] === 44
                ? "H"
                : "·"
            : e.hand
              ? "R"
              : "L",
          u,
          v - 1,
          "#131416",
          9,
        );
      ctx.globalAlpha = 1;
    } else {
      ctx.globalAlpha = hot ? 1 : k === 4 ? 0.16 + e[4] / 19 : 0.64;
      rect(
        hot ? "#ffffff" : c,
        u - 2,
        v - 3,
        k === 2 ? 6 : Math.max(3, x(Math.min(e[0] + e[1], end)) - u - 1),
        7,
      );
      ctx.globalAlpha = 1;
    }
  }
  if (to < from) text("Rest", w / 2, h / 2, "#d5d6d2");
}
tab.onclick = (e) => {
  let st = song.bars[bar][0],
    end = song.bars[bar + 1]?.[0] || song.dur,
    x = k < 2 ? 35 : 57,
    t = st + ((end - st) * (e.offsetX - x)) / (tab.clientWidth - x - 15);
  let event = part[3]
    .filter((e) => e[0] >= st && e[0] < end)
    .sort((a, b) => Math.abs(a[0] - t) - Math.abs(b[0] - t))[0];
  seek(event ? event[0] : clamp(t, st, end - 1), $("notePanel").hidden);
  if (!$("notePanel").hidden && event && noteRefs.length) {
    let h = tab.clientHeight,
      string = clamp(
        Math.round(((h - 13 - e.offsetY) * (part[2].length - 1)) / (h - 43)),
        0,
        part[2].length - 1,
      );
    let i = noteRefs.findIndex((r) => r.e[2] === string);
    if (i >= 0) {
      $("chosenNote").value = i;
      noteRef = noteRefs[i];
      updateNote();
    }
    audition();
  }
};
function render() {
  tapFrame();
  jamFrame();
  tick();
  if (followAuto && !solo && mode !== 1) {
    let j = choose();
    if (j !== fi) focus(j);
  }
  bar = Math.max(0, ix(song.bars, pos));
  let key = [pos, bar, si, fi, view, mode, tab.clientWidth, playing].join();
  updateMixer();
  if (dirty || key !== ui) {
    ui = key;
    $("feel").hidden = mode === 2;
    $("fingerGuide").hidden = k > 1;
    $("noteEdit").hidden = mode === 2 || k > 1;
    if ((playing || mode === 2 || k > 1) && !$("notePanel").hidden)
      notePanelState(false);
    $("techrow").hidden = k === 2 || !channels.some((tr) => tr[1] < 2);
    $("mix").hidden = k === 2 && (solo || mode !== 0);
    $("drive").parentElement.hidden = k === 2;
    if (k === 2) {
      $("pads").hidden = true;
      $("jam").classList.remove("on");
    }
    let [start, a, b, bpm] = song.bars[bar],
      end = song.bars[bar + 1]?.[0] || song.dur;
    $("time").textContent = fmt(pos) + " / " + fmt(song.dur);
    $("seek").value = pos;
    $("meter").textContent =
      k === 4 ? "4 SEC" : a + "/" + b + " · " + bpm + " BPM";
    $("jump").selectedIndex = [...$("jump").options].findLastIndex(
      (o) => +o.value <= pos,
    );
    let current = jam
      ? [jam.e]
      : k < 2
        ? handGroup(pos)
            .notes.filter((a) => pos >= a[0] && pos - a[0] < ringFor(a))
            .sort((a, b) => b[0] - a[0])
        : active(part);
    if (k === 2)
      current = current.filter(
        (hit, i) => current.findIndex((o) => o[2] === hit[2]) === i,
      );
    let badge = $("badge"),
      e = k < 2 && current.find((q) => tags(q).length);
    badge.hidden = bandView || (!e && k !== 2);
    if (e) {
      let [bend, arm, shift] = motion(e, clamp((pos - e[0]) / e[1], 0, 1)),
        amount = bend + arm + shift;
      badge.textContent = tags(e)
        .slice(0, 3)
        .map((t) => names[t])
        .join(" · ");
      if (e[5]?.partial && !bypass) badge.textContent += "  ×" + e[5].partial;
      if (e[5]?.b || e[5]?.w || e[5]?.s || e[5]?.v || jam) {
        let small = document.createElement("small");
        small.textContent =
          (amount >= 0 ? "+" : "") + amount.toFixed(2) + " semitones";
        badge.append(small);
      }
    } else if (k === 2) {
      let data = part[3],
        n = ix(data, end - 1) - ix(data, start - 1);
      badge.textContent = "Bar " + (bar + 1) + "  ·  " + n + " hits";
      let small = document.createElement("small");
      small.textContent = iso < 0 ? "Full kit" : groups[iso] + " only";
      badge.append(small);
      if (stage.clientWidth > 660) {
        for (let [idx, label] of ["L", "R", "Feet"].entries()) {
          let el = document.createElement("small");
          let hit = active(part).find((o) =>
            idx === 2
              ? family[piece(o[2])] === 0 || o[2] === 44
              : o.hand === idx,
          );
          el.textContent = label + "  " + (hit ? drumName(hit[2]) : "—");
          if (hit) el.style.color = palette[family[piece(hit[2])]];
          badge.append(el);
        }
      }
    }
    $("note").textContent =
      part[0] +
      "  /  " +
      (current.length
        ? current.slice(0, 3).map(display).join(" · ")
        : pos < part[3][0][0]
          ? "Enters " + fmt(part[3][0][0])
          : "Rest");
    $("note").style.color = colors[k];
    $("loop").classList.toggle("on", repeat);
    $("solo").classList.toggle("on", solo || mode === 1);
    $("solo").disabled = mode !== 0;
    $("drive").disabled = mode !== 0 || !channels.some((t) => t[1] === 0);
    buttons.forEach((b, i) =>
      b.classList.toggle("on", !bandView && view === i),
    );
    let base = clamp(
      Math.floor(bar / 8) * 8,
      0,
      Math.max(0, song.bars.length - 8),
    );
    for (let [i, b] of [...$("bars").children].entries()) {
      let j = base + i;
      b.textContent = j + 1;
      b.dataset.index = j;
      b.classList.toggle("here", bar === j);
      b.style.setProperty(
        "--p",
        j === bar
          ? ((pos - start) / (end - start)) * 100 + "%"
          : j < bar
            ? "100%"
            : "0%",
      );
    }
    for (let [i, b] of [...$("mix").children].entries()) {
      let on = solo || mode === 1 ? i === fi : !muted[i];
      b.disabled = mode !== 0 || solo;
      b.classList.toggle("active", on);
      b.classList.toggle("focus", fi === i);
    }
    tabs();
  }
  draw();
  dirty = false;
  requestAnimationFrame(render);
}
const editsKey = "stage.live.edits.1";
let savedNotes = {},
  noteRef = null,
  noteRefs = [],
  originals = new WeakMap();
try {
  savedNotes = JSON.parse(localStorage.getItem(editsKey)) || {};
} catch {}
function saveEdits() {
  try {
    localStorage.setItem(editsKey, JSON.stringify(savedNotes));
  } catch {}
}
function stashNote(e, j, index) {
  if (channels[j][1] > 1) return;
  let id = song.id + "-" + j + "-" + index;
  originals.set(e, { id, fret: e[3], length: e[1] });
  let r = savedNotes[id];
  if (
    r &&
    r.length === 2 &&
    r[0] >= 0 &&
    r[0] <= 24 &&
    r[1] >= 26 &&
    r[1] <= 18000
  ) {
    e[3] = r[0];
    e[1] = r[1];
  }
}
function updateNote() {
  if (!noteRef) return;
  let { e, j } = noteRef,
    base = originals.get(e),
    tune = channels[j][2];
  $("noteValue").textContent =
    pitch(tune[e[2]] + e[3]) + " · fret " + fret(e[3]) + " · " + e[1] + " ms";
  $("noteUndo").disabled = !savedNotes[base.id];
  $("pitchDn").disabled = e[3] <= 0;
  $("pitchUp").disabled = e[3] >= 24;
  $("pitchDn").textContent = microSong() ? "−½" : "−1";
  $("pitchUp").textContent = microSong() ? "+½" : "+1";
}
function microSong() {
  return !!song?.micro;
}
function pickNote() {
  let a = part[3],
    i = Math.max(0, ix(a, pos)),
    t = a[i][0];
  noteRefs = [];
  for (let n = ix(a, t - 0.001) + 1; n < a.length && a[n][0] === t; n++)
    if (a[n][3] >= 0) noteRefs.push({ e: a[n], j: fi, index: n });
  let sel = $("chosenNote");
  sel.replaceChildren();
  for (let [i, { e }] of noteRefs.entries())
    sel.add(
      new Option(
        "String " + (part[2].length - e[2]) + " · " + pitch(part[2][e[2]]),
        i,
      ),
    );
  noteRef = noteRefs[0] || null;
  $("noteTools").hidden = !noteRef;
  $("deadText").hidden = !!noteRef;
  updateNote();
}
function audition() {
  if (!noteRef) return;
  let { j, e } = noteRef;
  silence();
  audio();
  let prev = solo;
  solo = true;
  sound([...e.slice(0, 5), e[5] || 0, j], ac.currentTime + 0.016);
  solo = prev;
}
function changeNote(df, scale, restore = false) {
  if (!noteRef) return;
  let { e, j, index } = noteRef,
    a = channels[j][3],
    orig = originals.get(e);
  if (restore) {
    e[3] = orig.fret;
    e[1] = orig.length;
    delete savedNotes[orig.id];
  } else {
    let limit = 18000;
    for (let p = index + 1; p < a.length; p++)
      if (a[p][2] === e[2]) {
        limit = Math.max(26, a[p][0] - e[0]);
        break;
      }
    e[3] = clamp(e[3] + df * (microSong() ? 0.5 : 1), 0, 24);
    if (scale !== 1)
      e[1] = clamp(Math.round(e[1] * scale), 26, Math.min(limit, 18000));
    savedNotes[orig.id] = [e[3], e[1]];
  }
  let q = e.cue;
  q[3] = e[3];
  q[1] = e[1];
  planTrack(channels[j]);
  saveEdits();
  updateNote();
  audition();
  dirty = true;
}
$("noteEdit").onclick = () => {
  let open = $("notePanel").hidden;
  if (open) {
    setTap(false);
    pause();
    followAuto = false;
    $("follow").value = fi;
    pickNote();
  }
  notePanelState(open);
};
function notePanelState(on) {
  $("notePanel").hidden = !on;
  $("noteEdit").classList.toggle("on", on);
  if (!on) noteRef = null;
}
$("chosenNote").onchange = (e) => {
  noteRef = noteRefs[+e.target.value];
  updateNote();
  audition();
};
$("pitchDn").onclick = () => changeNote(-1, 1);
$("pitchUp").onclick = () => changeNote(1, 1);
$("noteShort").onclick = () => changeNote(0, 0.8);
$("noteLong").onclick = () => changeNote(0, 1.25);
$("noteUndo").onclick = () => changeNote(0, 1, true);
$("hearNote").onclick = audition;
$("noteDone").onclick = () => notePanelState(false);

let bandView = false,
  tapMode = false,
  points = 0,
  attempted = 0,
  combo = 0,
  tapLast = null,
  tapTime = -1;
const roll = $("roll"),
  pen = roll.getContext("2d");
let rollArea = null;
function setBand(on) {
  bandView = on;
  roll.hidden = !on;
  canvas.style.visibility = on ? "hidden" : "visible";
  $("band").classList.toggle("on", on);
  $("hands").style.display = on ? "none" : "";
  $("reset").style.display = on ? "none" : "";
  dirty = true;
}
$("band").onclick = () => setBand(!bandView);
function bandScore() {
  let w = roll.clientWidth,
    h = roll.clientHeight,
    dpr = Math.min(2, devicePixelRatio);
  if (!w || !h) return;
  if (
    roll.width !== Math.round(w * dpr) ||
    roll.height !== Math.round(h * dpr)
  ) {
    roll.width = Math.round(w * dpr);
    roll.height = Math.round(h * dpr);
    pen.scale(dpr, dpr);
  }
  let lead = w < 580 ? 87 : 140,
    limit = w - lead,
    span = w < 580 ? 4300 : 7450,
    start = pos - span * 0.21,
    rh = h / channels.length;
  let x = (t) => lead + ((t - start) * limit) / span,
    now = x(pos);
  rollArea = { rh, lead, start, span, limit };
  pen.fillStyle = "#111315";
  pen.fillRect(0, 0, w, h);
  pen.textBaseline = "middle";
  for (let [i, tr] of channels.entries()) {
    let [name, type, notes, data] = tr,
      y = rh * i,
      c = colors[type],
      lit = mode === 1 || solo ? i === fi : !muted[i],
      selected = i === fi;
    pen.fillStyle = selected ? "#292e31" : i % 2 ? "#191b1f" : "#151719";
    pen.fillRect(0, y, w, rh - 1);
    pen.fillStyle = lit ? c : "#797b80";
    pen.font = "bold " + (w < 580 ? 10 : 12) + "px Arial";
    pen.fillText(name, 9, y + rh / 2 - (rh > 38 ? 7 : 0), lead - 16);
    if (rh > 38) {
      let recent = active(tr);
      pen.font = "11px Consolas,monospace";
      pen.fillStyle = lit ? "#ede7da" : "#929599";
      pen.fillText(
        !lit
          ? "Muted"
          : recent.length
            ? type === 2
              ? drumName(recent[0][2])
              : type === 4
                ? "Pulse"
                : pitch(
                    type < 2
                      ? notes[recent[0][2]] + Math.max(0, recent[0][3])
                      : recent[0][2],
                  )
            : "—",
        9,
        y + rh / 2 + 9,
        lead - 14,
      );
    }
    if (selected) {
      pen.fillStyle = c;
      pen.fillRect(0, y, 3, rh - 1);
    }
    pen.save();
    pen.beginPath();
    pen.rect(lead, y, limit, rh - 1);
    pen.clip();
    for (let q = Math.max(0, ix(data, start) - 80); q < data.length; q++) {
      let e = data[q];
      if (e[0] > start + span) break;
      let length = type === 2 ? 58 : e[1];
      if (e[0] + length < start) continue;
      let note = type < 2 ? notes[e[2]] + Math.max(e[3], 0) : e[2];
      let py =
        type === 2
          ? [
              0.1, 0.32, 0.64, 0.65, 0.9, 0.82, 0.59, 0.52, 0.45, 0.77, 0.39,
              0.86, 0.9, 0.74, 0.85, 0.88, 0.17,
            ][piece(note)]
          : type === 4
            ? note / 5
            : clamp(
                (note - (type === 1 ? 19 : 33)) / (type === 1 ? 42 : 55),
                0,
                1,
              );
      let activeNow = e[0] <= pos && pos - e[0] < length;
      pen.globalAlpha =
        (lit ? 1 : 0.28) * (activeNow ? 1 : e[0] < pos ? 0.36 : 0.83);
      pen.fillStyle = activeNow
        ? "#fff4df"
        : type === 2
          ? palette[family[piece(note)]]
          : c;
      let height = clamp(rh * 0.135, 2, 9);
      pen.fillRect(
        x(e[0]),
        y + 3 + (1 - py) * (rh - height - 7),
        Math.max(2, (length * limit) / span - 1),
        height,
      );
    }
    pen.restore();
  }
  for (let j = Math.max(0, ix(song.bars, start)); j < song.bars.length; j++) {
    let t = song.bars[j][0];
    if (t > start + span) break;
    let p = x(t);
    if (p < lead) continue;
    pen.fillStyle = "#ffffff29";
    pen.fillRect(p, 0, 1, h);
  }
  pen.fillStyle = "#fff4dc";
  pen.fillRect(now - 1, 0, 2, h);
  pen.beginPath();
  pen.moveTo(now - 6, 0);
  pen.lineTo(now + 6, 0);
  pen.lineTo(now, 7);
  pen.fill();
}
roll.onclick = (e) => {
  if (!rollArea) return;
  let { rh, lead, start, span, limit } = rollArea,
    j = clamp(Math.floor(e.offsetY / rh), 0, channels.length - 1);
  followAuto = false;
  focus(j);
  if (e.offsetX >= lead) seek(start + ((e.offsetX - lead) * span) / limit);
};
function resetTap() {
  tapLast = null;
  tapTime = -1;
  points = attempted = combo = 0;
  $("tapStat").textContent = "Tap with the attacks • T or the pad";
}
function setTap(on) {
  tapMode = on;
  $("tapRow").hidden = !on;
  $("tapToggle").classList.toggle("on", on);
  if (on) {
    notePanelState(false);
    followAuto = false;
    $("follow").value = fi;
    resetTap();
    setBand(true);
  }
  dirty = true;
}
$("tapToggle").onclick = () => setTap(!tapMode);
$("tapClear").onclick = resetTap;
function hitTap() {
  if (!tapMode) return;
  if (!playing) {
    toggle();
    return;
  }
  let t = mode === 2 ? pos : anchor + (ac.currentTime - started) * 1000 * speed,
    a = part[3],
    j = ix(a, t),
    best = null,
    diff = Infinity;
  for (let i = Math.max(0, j - 28); i < Math.min(a.length, j + 30); i++) {
    let e = a[i];
    if (k === 2 && !isolated(e[2])) continue;
    let delta = (t - e[0]) / speed;
    if (Math.abs(delta) < Math.abs(diff)) {
      best = e;
      diff = delta;
    }
  }
  let ok = best && Math.abs(diff) < 142 && tapLast !== best[0];
  attempted++;
  if (ok) {
    tapLast = best[0];
    combo++;
    points += Math.abs(diff) <= 52 ? 100 : 60;
  } else combo = 0;
  let result = !ok
    ? "Miss"
    : Math.abs(diff) <= 52
      ? "Tight"
      : Math.abs(Math.round(diff)) + " ms " + (diff < 0 ? "early" : "late");
  $("tapStat").textContent =
    result + " · " + points + " pts · " + combo + " in a row";
  $("tapPad").style.background = ok ? "#76e6ce" : "#ff855b";
  tapTime = performance.now();
}
$("tapPad").onpointerdown = (e) => {
  e.preventDefault();
  hitTap();
};
$("tapPad").onclick = (e) => {
  if (!e.detail) hitTap();
};
addEventListener("keydown", (e) => {
  if (
    tapMode &&
    e.target.id !== "filterSongs" &&
    e.code === "KeyT" &&
    !e.repeat &&
    !e.altKey &&
    !e.ctrlKey &&
    !$("about").open
  ) {
    e.preventDefault();
    hitTap();
  }
});
function tapFrame() {
  if (tapTime >= 0 && performance.now() - tapTime > 135) {
    $("tapPad").style.background = "";
    tapTime = -1;
  }
}
const optionsList = [...$("list").querySelectorAll("button")];
$("filterSongs").oninput = (e) => {
  let q = e.target.value.trim().toLowerCase();
  let n = 0;
  for (let [i, b] of optionsList.entries()) {
    let d = tracksBySong[i],
      hit = (
        d.artist +
        " " +
        d.name +
        " " +
        (d.album || "") +
        " " +
        d.tracks.map((t) => t[0]).join(" ")
      )
        .toLowerCase()
        .includes(q);
    b.hidden = !hit;
    if (hit) n++;
  }
  for (let b of $("list").querySelectorAll("b")) {
    let el = b.nextElementSibling;
    b.hidden = true;
    while (el?.tagName === "BUTTON") {
      if (!el.hidden) {
        b.hidden = false;
        break;
      }
      el = el.nextElementSibling;
    }
  }
  $("noMatch").hidden = !!n;
};

load(0);
seek(0);
render();
document.querySelector("main").inert = false;
