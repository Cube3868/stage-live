// Lengths in instrument model units, from the palm to the fingertip.
export const fretBones = [
  [3.56, 2.72, 1.94],
  [3.76, 2.92, 2.04],
  [3.64, 2.81, 1.96],
  [3.26, 2.48, 1.81],
];
export const pickBones = [
  [2.66, 2.02, 1.51],
  [2.85, 2.13, 1.58],
  [2.55, 1.94, 1.44],
  [2.26, 1.69, 1.3],
];
export const fretThumbBones = [2.9, 2.69, 1.92];
export const pickThumbBones = [2.63, 2.14, 1.78];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lengthOf = ([a, b, c]) => a + b + c;

// Find the interval of wrist positions from which all four targets are
// reachable. If the grip is too wide, split the error between the extremes.
export function wristShift(roots, targets) {
  let low = -Infinity,
    high = Infinity;
  for (let i = 0; i < 4; i++) {
    const r = roots[i],
      q = targets[i];
    const length = lengthOf(fretBones[i]) - 0.22;
    const dx = Math.sqrt(
      Math.max(0, length ** 2 - (q.y - r.y) ** 2 - (q.z - r.z) ** 2),
    );
    low = Math.max(low, q.x - r.x - dx);
    high = Math.min(high, q.x - r.x + dx);
  }
  return clamp(low > high ? (low + high) / 2 : clamp(0, low, high), -2.6, 2.6);
}

// Solve in the plane of the root, fingertip and bend direction. Fold the
// outer joint first, then use the cosine rule twice. No state from prior frames.
export function solveDigit(root, goal, pole, lengths, barre = 0) {
  const [a, b, c] = lengths,
    total = a + b + c;
  const axis = goal.clone().sub(root);
  const distance = axis.length();
  if (distance < 1e-8) axis.set(0, 1, 0);
  else axis.multiplyScalar(1 / distance);
  const normal = pole.clone().addScaledVector(axis, -pole.dot(axis));
  if (normal.lengthSq() < 1e-10) {
    if (Math.abs(axis.x) < 0.9) normal.set(1, 0, 0);
    else normal.set(0, 0, 1);
    normal.addScaledVector(axis, -normal.dot(axis));
  }
  normal.normalize();
  // Limit overextension and folding into the palm. A barre straightens the pad.
  const d = clamp(distance, total * 0.34, total - 0.005);
  const tip = root.clone().addScaledVector(axis, d);
  const flex =
    1.42 * Math.sqrt((total - d) / (total * 0.66)) * (1 - 0.93 * barre);
  const span = Math.sqrt(b * b + c * c + 2 * b * c * Math.cos(flex));
  const along = (a * a + d * d - span * span) / (2 * d);
  const height = Math.sqrt(Math.max(0, a * a - along * along));
  const first = root
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(normal, height);
  const u = (b * b + span * span - c * c) / (2 * span);
  const v = Math.sqrt(Math.max(0, b * b - u * u));
  const second = first
    .clone()
    .addScaledVector(axis, ((d - along) * u + height * v) / span)
    .addScaledVector(normal, ((d - along) * v - height * u) / span);
  return [root, first, second, tip];
}

// Some scores combine several parts on one staff. Keep the most playable
// cluster of contacts. All notes remain in the score and on the strings.
export function playableGrip(frets, time, x, previous) {
  if (frets.length < 2 || x(frets[0]) - x(frets.at(-1)) <= 13.5) return frets;
  let best = [],
    score = -Infinity;
  for (const start of frets) {
    const group = frets.filter(
      (e) => x(start) >= x(e) && x(start) - x(e) <= 13.5,
    );
    const weight = group.reduce(
      (v, e) => v + (e[0] === time ? 10 : 1) * (e[5]?.q ? 0.65 : 1),
      0,
    );
    const center = (x(group[0]) + x(group.at(-1))) / 2;
    const value = weight - Math.min(0.45, Math.abs(center - previous) * 0.012);
    if (value > score) {
      score = value;
      best = group;
    }
  }
  return best;
}
