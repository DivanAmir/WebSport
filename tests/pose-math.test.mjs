import test from 'node:test';
import assert from 'node:assert/strict';
import { angleAt, pickSide, RepCounter, EXERCISES } from '../js/pose-math.js';

const p = (x, y) => ({ x, y });
const run = (angles) => {
  const counter = new RepCounter({ down: 100, up: 150 });
  return { events: angles.map((a) => counter.update(a)).filter(Boolean), reps: counter.reps };
};

test('angleAt measures right, straight and undefined angles', () => {
  assert.equal(Math.round(angleAt(p(0, 1), p(0, 0), p(1, 0))), 90);
  assert.equal(Math.round(angleAt(p(-1, 0), p(0, 0), p(1, 0))), 180);
  assert.ok(Number.isNaN(angleAt(p(0, 0), p(0, 0), p(1, 0))));
});

test('counts one rep per full movement', () => {
  assert.deepEqual(run([160, 120, 90, 120, 160, 90, 160]), { events: ['rep', 'rep'], reps: 2 });
});

test('a shaky angle near the bottom does not count twice', () => {
  assert.equal(run([160, 99, 101, 99, 102, 98, 160]).reps, 1);
});

test('starting at the bottom does not give a free rep', () => {
  assert.equal(run([90, 160]).reps, 0);
});

test('a shallow movement is reported, not counted', () => {
  assert.deepEqual(run([160, 120, 160]), { events: ['shallow'], reps: 0 });
});

test('pickSide handles nobody in frame and hidden joints', () => {
  const needed = EXERCISES.squat.joints;
  const hidden = Array.from({ length: 33 }, () => ({ x: 0.5, y: 0.5, visibility: 0.1 }));
  assert.equal(pickSide(undefined, needed, 640, 480), null);
  assert.equal(pickSide(hidden, needed, 640, 480), null);
});

test('pickSide returns pixels from the more visible side', () => {
  const landmarks = Array.from({ length: 33 }, (_, i) => ({
    x: i % 2 ? 0.25 : 0.5, y: 0.5, visibility: i % 2 ? 0.9 : 0.6,
  }));
  assert.deepEqual(pickSide(landmarks, ['hip'], 640, 480), { hip: { x: 160, y: 240 } });
});
