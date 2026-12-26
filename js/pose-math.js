// Pure functions: no camera, no DOM. This is the part covered by tests.

// MediaPipe Pose landmark indexes for each side of the body.
const SIDES = {
  left: { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
  right: { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
};

const MIN_VISIBILITY = 0.5;

// Angle ABC in degrees, from the dot product of vectors BA and BC.
export function angleAt(a, b, c) {
  const ba = [a.x - b.x, a.y - b.y];
  const bc = [c.x - b.x, c.y - b.y];
  const lengths = Math.hypot(...ba) * Math.hypot(...bc);
  if (lengths === 0) return NaN;
  const cos = (ba[0] * bc[0] + ba[1] * bc[1]) / lengths;
  // Rounding can push cos slightly outside [-1, 1], where acos returns NaN.
  return (Math.acos(Math.max(-1, Math.min(1, cos))) * 180) / Math.PI;
}

// Returns the joints of the side the camera sees best, in pixels, or null when
// a needed joint is not visible. MediaPipe scales x and y to 0..1 separately,
// so without converting to pixels the angles are wrong on a non-square video.
export function pickSide(landmarks, needed, width, height) {
  if (!landmarks) return null;
  let best = null;
  for (const indexes of Object.values(SIDES)) {
    const score = Math.min(...needed.map((n) => landmarks[indexes[n]].visibility ?? 0));
    if (score >= MIN_VISIBILITY && (!best || score > best.score)) best = { score, indexes };
  }
  if (!best) return null;
  return Object.fromEntries(
    needed.map((n) => {
      const p = landmarks[best.indexes[n]];
      return [n, { x: p.x * width, y: p.y * height }];
    }),
  );
}

// How far the shoulder-hip line leans from vertical, in degrees.
function torsoLean({ shoulder, hip }) {
  return (Math.atan2(Math.abs(shoulder.x - hip.x), Math.abs(shoulder.y - hip.y)) * 180) / Math.PI;
}

export const EXERCISES = {
  pushup: {
    title: 'Push-ups',
    hint: 'Place the camera to your side, with your whole body in frame.',
    joints: ['shoulder', 'elbow', 'wrist', 'hip', 'ankle'],
    angle: (j) => angleAt(j.shoulder, j.elbow, j.wrist),
    down: 100,
    up: 150,
    // Bending an arm while standing is not a push-up.
    inPosition: (j) => Math.abs(j.shoulder.x - j.ankle.x) > Math.abs(j.shoulder.y - j.ankle.y),
    positionHint: 'Get into a push-up position',
    formError: (j) =>
      angleAt(j.shoulder, j.hip, j.ankle) < 150 ? 'Keep your body in a straight line' : null,
  },
  squat: {
    title: 'Squats',
    hint: 'Place the camera to your side, with your whole body in frame.',
    joints: ['shoulder', 'hip', 'knee', 'ankle'],
    angle: (j) => angleAt(j.hip, j.knee, j.ankle),
    down: 100,
    up: 155,
    inPosition: (j) => j.shoulder.y < j.ankle.y,
    positionHint: 'Stand up straight to start',
    formError: (j) => (torsoLean(j) > 55 ? 'Lift your chest' : null),
  },
};

// Counts a rep on each full up -> down -> up movement. The gap between the two
// thresholds stops a shaky angle near one limit from counting twice.
export class RepCounter {
  constructor({ down, up }) {
    this.down = down;
    this.up = up;
    this.reset();
  }

  reset() {
    this.reps = 0;
    this.phase = null; // null until the first full "up" position
    this.lowest = Infinity;
  }

  // Returns 'rep', 'shallow' (came back up too early) or null.
  update(angle) {
    if (!Number.isFinite(angle)) return null;
    if (this.phase) this.lowest = Math.min(this.lowest, angle);

    if (this.phase === 'up' && angle <= this.down) {
      this.phase = 'down';
      return null;
    }
    if (angle < this.up) return null;

    const event = this.phase === 'down' ? 'rep' : this.lowest < this.up - 20 ? 'shallow' : null;
    if (event === 'rep') this.reps += 1;
    this.phase = 'up';
    this.lowest = Infinity;
    return event;
  }
}
