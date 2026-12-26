# WebSport

A browser app that counts push-ups and squats through your webcam and tells you when your form is off. Pose detection runs on your device, so the video is never uploaded.

I built the first version for the Infomatrix competition. It measured the angle of one elbow. The current version was updated in December 2026 with rep counting, form feedback and tests.

## What it does

- Counts full reps for push-ups and squats
- Tells you to go lower when a rep is too shallow
- Warns about a bent body line in push-ups and leaning too far forward in squats
- Works with a webcam or a video file

## Run it

You need Python 3 for the local server, and an internet browser with camera access.

```bash
git clone https://github.com/DivanAmir/WebSport.git
cd WebSport
python3 -m http.server 8000
```

Open http://localhost:8000. Place the camera to your side, with your whole body in frame.

Run the tests with `npm test` (Node 22 or newer, nothing to install).

## How it works

1. MediaPipe Pose finds 33 body points in each frame.
2. The app picks the side of the body the camera sees better.
3. It calculates the elbow or knee angle from the dot product of two vectors.
4. A rep counts when the angle goes from straight, to bent, and back to straight. Two separate thresholds stop a shaky angle from counting twice.

| File | What is in it |
|---|---|
| `js/pose-math.js` | Angles, form checks, rep counter |
| `js/app.js` | Camera, drawing, messages |
| `tests/` | Unit tests for the math and the counter |

## Limits

- It needs a side view with the whole body visible.
- It tracks one person at a time.
- The thresholds were set by hand and checked on two short videos, one per exercise (3 of 3 reps counted in each). It has not been tested on many people.
- It is not medical or professional training advice.

## Credits

Pose detection by [MediaPipe Pose](https://www.npmjs.com/package/@mediapipe/pose) (Apache 2.0), included in `vendor/`.
