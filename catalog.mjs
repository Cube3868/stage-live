import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, basename } from "node:path";
import { readScore } from "./src/score.mjs";

export const examples = [
  "Glass Circuit",
  "Low Orbit",
  "Copper Rain",
  "Fault Lines",
].map((title) => "examples/" + title + ".gp5");

export function collect(inputs) {
  const paths = [];
  for (const input of inputs) {
    if (statSync(input).isDirectory()) {
      for (const item of readdirSync(input, { withFileTypes: true }).sort(
        (a, b) => a.name.localeCompare(b.name),
      )) {
        if (item.isFile() && /\.gp[345x]?$/i.test(item.name))
          paths.push(join(input, item.name));
      }
    } else if (/\.gp[345x]?$/i.test(input)) paths.push(input);
    else throw Error("Expected a Guitar Pro file or folder.");
  }
  if (!paths.length)
    throw Error("No Guitar Pro files found. Subfolders are not scanned.");
  return paths;
}

export function catalog(paths) {
  const songs = new Map();
  for (const path of paths) {
    if (statSync(path).size > 8388608)
      throw Error("File over 8 MiB: " + basename(path));
    const data = readFileSync(path);
    const id = createHash("sha256").update(data).digest("hex");
    if (songs.has(id)) continue;
    try {
      const score = readScore(data, basename(path));
      score.id = id;
      score.format = examples.includes(path) ? "Original demo" : "Guitar Pro";
      songs.set(id, score);
    } catch (e) {
      throw Error("Cannot read " + basename(path) + ": " + e.message);
    }
  }
  return Array.from(songs.values());
}
export function summary(s) {
  return {
    name: s.name,
    artist: s.artist,
    durationMs: s.dur,
    bars: s.bars.length,
    sections: s.bars
      .filter((b) => b[4])
      .map((b) => ({ startMs: b[0], name: b[4] })),
    parts: s.tracks.map(([name, kind, tune, events]) => ({
      name,
      type: ["guitar", "bass", "drums", "keys"][kind],
      tuning: tune,
      notes: events.length,
    })),
    warnings: s.warnings,
  };
}
