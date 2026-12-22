const picker = $("scoreFile");
const openButton = $("openScore");
let importing = false;
let dismiss;
function notifyImport(message, keep = false) {
  clearTimeout(dismiss);
  $("notice").textContent = message;
  $("notice").hidden = false;
  if (!keep) dismiss = setTimeout(() => ($("notice").hidden = true), 5500);
}
async function readFile(file) {
  if (!file || importing) return;
  if (!/\.gp[345x]?$/i.test(file.name))
    return notifyImport(
      "Choose a Guitar Pro tab (.gp3, .gp4, .gp5, .gpx or .gp).",
    );
  if (!file.size || file.size > 8388608)
    return notifyImport("Choose a non-empty tab up to 8 MiB.");
  importing = true;
  openButton.disabled = true;
  notifyImport("Reading " + file.name + "…", true);
  pause();
  let worker, scriptURL, timer;
  try {
    const data = await file.arrayBuffer();
    const id = crypto.subtle
      ? Array.from(
          new Uint8Array(await crypto.subtle.digest("SHA-256", data)),
          (n) => n.toString(16).padStart(2, "0"),
        ).join("")
      : file.name + "-" + file.size + "-" + file.lastModified;
    let index = tracksBySong.findIndex((s) => s.id === id);
    if (index < 0) {
      const source = await window.decodeImporter();
      scriptURL = URL.createObjectURL(
        new Blob([source], { type: "text/javascript" }),
      );
      const score = await new Promise((resolve, reject) => {
        worker = new Worker(scriptURL);
        timer = setTimeout(
          () =>
            reject(
              Error(
                "This tab took too long to read. Try a smaller arrangement.",
              ),
            ),
          20000,
        );
        worker.onerror = () =>
          reject(Error("The tab reader stopped. Try a different file."));
        worker.onmessage = ({ data }) =>
          data.error ? reject(Error(data.error)) : resolve(data.score);
        worker.postMessage({ bytes: new Uint8Array(data), name: file.name }, [
          data,
        ]);
      });
      score.id = id;
      index = tracksBySong.push(score) - 1;
      addEntry(score, index);
      optionsList.push($("list").lastElementChild);
    }
    $("filterSongs").value = "";
    $("filterSongs").dispatchEvent(new Event("input"));
    setBand(false);
    load(index);
    optionsList[index].scrollIntoView({ block: "nearest" });
    notifyImport(
      song.name +
        " · " +
        song.tracks.length +
        (song.tracks.length === 1 ? " part. " : " parts. ") +
        (song.warnings.join(" · ") || "Press Play to start."),
    );
  } catch (err) {
    notifyImport("Import failed. " + err.message);
  } finally {
    clearTimeout(timer);
    worker?.terminate();
    if (scriptURL) URL.revokeObjectURL(scriptURL);
    picker.value = "";
    openButton.disabled = false;
    importing = false;
  }
}
openButton.onclick = () => picker.click();
picker.onchange = () => readFile(picker.files[0]);
window.addEventListener("dragover", (event) => {
  if (event.dataTransfer.types.includes("Files")) event.preventDefault();
});
window.addEventListener("drop", (event) => {
  event.preventDefault();
  readFile(event.dataTransfer.files[0]);
});

$("agent").onclick = () => {
  pause();
  $("copyPrompt").textContent = "Copy prompt";
  $("handoff").showModal();
};
$("copyPrompt").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("prompt").value);
    $("copyPrompt").textContent = "Copied";
  } catch {
    $("prompt").select();
    $("copyPrompt").textContent = "Selected · copy text";
  }
};
