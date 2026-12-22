import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { importer, exporter, Settings } from "@coderline/alphatab";
import { readScore } from "../src/score.mjs";
const bytes = fs.readFileSync("examples/Glass Circuit.gp5");
const demo = readScore(bytes);
test("GP5 maps all four parts and orders strings low to high", () => {
  assert.equal(demo.name, "Glass Circuit");
  assert.equal(demo.dur, 33103);
  assert.deepEqual(
    demo.tracks.map((t) => t[1]),
    [0, 0, 1, 2],
  );
  assert.deepEqual(demo.tracks[0][2], [38, 45, 50, 55, 59, 64]);
  assert.deepEqual(demo.tracks[0][3][0].slice(0, 4), [0, 259, 4, 10]);
  assert.deepEqual(
    demo.tracks[3][3].slice(0, 2).map((n) => n[2]),
    [36, 49],
  );
  for (const [name, type, tune, events] of demo.tracks) {
    assert(events.length > 0, name);
    let last = -1;
    for (const [start, length, string, fret] of events) {
      assert(start >= last && start < demo.dur && length > 0);
      if (type < 2) assert(Number.isFinite(tune[string] + fret));
      last = start;
    }
  }
});
test("preserves bends, slides, harmonics and muted beats", () => {
  const lead = demo.tracks[0][3];
  assert.equal(lead[1][5].j, "H");
  assert.deepEqual(lead[2][5].b, [0, 0, 333, 4, 750, 4, 1000, 0]);
  assert(lead.some((e) => e[5]?.h === "PH"));
  assert(lead.some((e) => e[5]?.d === 2));
  assert(demo.tracks[1][3].some((e) => e[4] < 0));
});
test("GP4 unfolds repeat before switching from 120 to 90 BPM", () => {
  const s = readScore(fs.readFileSync("tests/relay.gp4"));
  assert.deepEqual(
    s.bars.map((b) => b[0]),
    [0, 2000, 4000, 6000, 8000, 10667],
  );
  assert.deepEqual(
    s.bars.map((b) => b[3]),
    [120, 120, 120, 120, 90, 90],
  );
  assert.equal(s.dur, 13333);
});
test("GP7 round trip preserves all four parts", () => {
  const score = importer.ScoreLoader.loadScoreFromBytes(bytes, new Settings());
  const next = readScore(
    new exporter.Gp7Exporter().export(score, new Settings()),
  );
  const parts = (d) => d.tracks.map((t) => [t[0], t[1], t[3].length]);
  assert.deepEqual(parts(next), parts(demo));
});
test("rejects empty and oversized input", () => {
  assert.throws(() => readScore(new Uint8Array()), /non-empty/);
  assert.throws(() => readScore(new Uint8Array(8388609)), /8 MiB/);
});
