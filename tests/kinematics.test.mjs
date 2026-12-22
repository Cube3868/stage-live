import test from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import {
  fretBones,
  pickBones,
  fretThumbBones,
  pickThumbBones,
  solveDigit,
  playableGrip,
  wristShift,
} from "../src/kinematics.mjs";

test("All ten digits keep their three bone lengths, including unreachable targets", () => {
  const root = new Vector3(1, -3, 0.1);
  for (const lens of [
    ...fretBones,
    ...pickBones,
    fretThumbBones,
    pickThumbBones,
  ]) {
    for (const barre of [0, 0.5, 1]) {
      for (const dir of [
        new Vector3(1, 0, 0),
        new Vector3(0, 1, 0),
        new Vector3(2, -3, 7).normalize(),
      ]) {
        for (let i = 0; i <= 120; i++) {
          const d = i / 10;
          const point = root.clone().addScaledVector(dir, d);
          const chain = solveDigit(
            root,
            point,
            new Vector3(1, 0, 0),
            lens,
            barre,
          );
          for (let j = 0; j < 3; j++)
            assert(
              Math.abs(chain[j].distanceTo(chain[j + 1]) - lens[j]) < 1e-7,
            );
          const length = lens.reduce((a, b) => a + b);
          if (d >= length * 0.34 && d <= length - 0.005)
            assert(point.distanceTo(chain[3]) < 1e-7);
        }
      }
    }
  }
});
test("Wrist closes a wide reach without moving a centered shape", () => {
  const roots = fretBones.map((_, i) => new Vector3(1.5 - i, -4, 0));
  const goals = roots.map((v) => v.clone().add(new Vector3(0, 4, 1.6)));
  assert.equal(wristShift(roots, goals), 0);
  goals[0].x += 8;
  const dx = wristShift(roots, goals);
  assert(dx > 0 && dx < 2.6);
  for (const [i, root] of roots.entries()) {
    root.x += dx;
    assert(root.distanceTo(goals[i]) <= fretBones[i].reduce((a, b) => a + b));
  }
});
test("Unreachable grips retain new attacks and prefer the nearby cluster", () => {
  const x = (e) => 65 * 2 ** (-e[3] / 12);
  const a = [0, 200, 0, 3],
    b = [0, 200, 1, 19],
    c = [0, 200, 2, 20],
    d = [80, 100, 3, 4];
  const notes = [a, b, c];
  assert.deepEqual(playableGrip(notes, 0, x, x(a)), [b, c]);
  assert.deepEqual(playableGrip([a, d, b, c], 80, x, x(b)), [a, d]);
  assert.equal(notes.length, 3);
});
