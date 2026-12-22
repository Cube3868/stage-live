const channelBuses = [],
  savedMix = new Map();
let levels = [],
  levelUI = [],
  mixKey;
function outputFor(j) {
  if (!channelBuses[j]) {
    let bus = gain(levels[j] / 100);
    bus.connect(master);
    channelBuses[j] = bus;
  }
  return channelBuses[j];
}
function setLevel(j, value) {
  levels[j] = clamp(Math.round(value), 0, 200);
  let bus = channelBuses[j];
  if (bus) bus.gain.setTargetAtTime(levels[j] / 100, ac.currentTime, 0.012);
  showLevel(j);
  savedMix.set(mixKey, levels);
  try {
    localStorage.setItem(mixKey, JSON.stringify(levels));
  } catch {}
}
function showLevel(j) {
  let { slider, amount } = levelUI[j];
  slider.value = levels[j];
  amount.textContent = levels[j] + "%";
  slider.setAttribute("aria-valuetext", amount.textContent);
  if (j === fi) {
    $("quick").value = levels[j];
    $("quick").setAttribute("aria-valuetext", amount.textContent);
    $("reading").textContent = amount.textContent;
  }
}
function buildMixer() {
  mixerState = "";
  mixKey = "stage.vol.1." + song.id;
  let stored = savedMix.get(mixKey);
  if (!stored)
    try {
      stored = JSON.parse(localStorage.getItem(mixKey));
    } catch {}
  levels = channels.map((tr, j) =>
    Number.isFinite(stored?.[j]) ? clamp(stored[j], 0, 200) : 100,
  );
  for (let [j, bus] of channelBuses.entries())
    if (bus)
      bus.gain.setTargetAtTime((levels[j] ?? 100) / 100, ac.currentTime, 0.012);
  $("faders").replaceChildren();
  levelUI = channels.map(([label, type], j) => {
    let row = document.createElement("div");
    row.className = "strip";
    row.style.setProperty("--color", colors[type]);
    let text = document.createElement("label"),
      slider = document.createElement("input"),
      amount = document.createElement("button");
    text.htmlFor = slider.id = "level" + j;
    text.textContent = label;
    slider.type = "range";
    slider.min = 0;
    slider.max = 200;
    slider.step = 1;
    slider.oninput = () => setLevel(j, +slider.value);
    amount.title = "Reset " + label + " to 100%";
    amount.setAttribute("aria-label", amount.title);
    amount.onclick = () => setLevel(j, 100);
    row.append(text, slider, amount);
    $("faders").append(row);
    return { row, slider, amount };
  });
  levels.forEach((v, j) => showLevel(j));
}
let mixerState = "";
function updateMixer() {
  let key = [
    si,
    fi,
    mode,
    solo,
    followAuto,
    muted.join(),
    $("panel").hidden,
  ].join("/");
  if (key === mixerState) return;
  mixerState = key;
  $("quickWrap").hidden =
    mode === 2 || (followAuto && !solo && mode !== 1) || !$("panel").hidden;
  $("quick").setAttribute("aria-label", part[0] + " volume");
  $("quickWrap").title = part[0] + " volume";
  $("quickWrap").style.setProperty("--color", colors[k]);
  $("faders").hidden = $("resetLevels").hidden = mode === 2;
  $("mixHint").textContent =
    mode === 2
      ? "Local recordings have a single mixed audio track. Select Simulation to change individual volumes."
      : solo || mode === 1
        ? "Only " +
          part[0] +
          " is playing. Other levels apply when the band returns."
        : "100% is the original level. Tap a percentage to reset it.";
  levelUI.forEach(({ row }, j) => {
    let audible = solo || mode === 1 ? fi === j : !muted[j];
    row.classList.toggle("quiet", !audible);
    row.classList.toggle("selected", fi === j);
  });
  showLevel(fi);
}
$("quick").oninput = () => setLevel(fi, +$("quick").value);
$("reading").onclick = () => setLevel(fi, 100);
$("resetLevels").onclick = () => levels.forEach((v, j) => setLevel(j, 100));
$("mixer").onclick = () => {
  let panel = $("panel");
  panel.hidden = !panel.hidden;
  $("mixer").classList.toggle("on", !panel.hidden);
  $("mixer").setAttribute("aria-expanded", String(!panel.hidden));
  updateMixer();
};
$("doneLevels").onclick = () => $("mixer").click();
