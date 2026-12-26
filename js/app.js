import { EXERCISES, RepCounter, pickSide } from './pose-math.js';

const name = new URLSearchParams(location.search).get('type');
const exercise = EXERCISES[name] ?? EXERCISES.pushup;
const counter = new RepCounter(exercise);

const $ = (id) => document.getElementById(id);
const video = $('video');
const canvas = $('canvas');
const ctx = canvas.getContext('2d');

document.title = `${exercise.title} | WebSport`;
$('title').textContent = exercise.title;
$('hint').textContent = exercise.hint;

let messageUntil = 0;

function showMessage(text, state, holdMs = 0) {
  if (!holdMs && performance.now() < messageUntil) return;
  messageUntil = performance.now() + holdMs;
  $('message').textContent = text;
  $('message').dataset.state = state;
}

function drawSkeleton(joints, color) {
  const points = Object.values(joints);
  const size = Math.max(3, canvas.width / 160);
  const line = (a, b) => {
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  ctx.strokeStyle = ctx.fillStyle = color;
  ctx.lineWidth = size;
  const { shoulder, elbow, wrist, hip, knee, ankle } = joints;
  if (elbow) { line(shoulder, elbow); line(elbow, wrist); }
  line(shoulder, hip);
  if (knee) { line(hip, knee); line(knee, ankle); } else line(hip, ankle);
  for (const p of points) {
    ctx.beginPath();
    ctx.arc(p.x, p.y, size * 1.6, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function onResults({ image, poseLandmarks }) {
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);

  const joints = pickSide(poseLandmarks, exercise.joints, canvas.width, canvas.height);
  if (!joints) {
    $('angle').textContent = '–';
    showMessage('Step back so your whole body is visible', 'idle');
    return;
  }
  const angle = exercise.angle(joints);
  $('angle').textContent = `${Math.round(angle)}°`;

  if (!exercise.inPosition(joints)) {
    drawSkeleton(joints, '#94a3b8');
    showMessage(exercise.positionHint, 'idle');
    return;
  }

  const error = exercise.formError(joints);
  drawSkeleton(joints, error ? '#f59e0b' : '#22c55e');

  const event = counter.update(angle);
  $('reps').textContent = counter.reps;
  if (event === 'rep') showMessage('Good rep!', 'good', 900);
  else if (event === 'shallow') showMessage('Go lower', 'warn', 1500);
  else if (error) showMessage(error, 'warn');
  else showMessage(counter.phase === 'down' ? 'Now come back up' : 'Go down', 'idle');
}

const pose = new window.Pose({ locateFile: (file) => `vendor/mediapipe-pose/${file}` });
pose.setOptions({ modelComplexity: 1, smoothLandmarks: true });
pose.onResults(onResults);

let running = false;
async function loop() {
  if (!running) return;
  if (video.readyState >= 2 && !video.paused) {
    try {
      await pose.send({ image: video });
    } catch (err) {
      running = false;
      console.error(err);
      showMessage('Pose detection failed. Reload the page to try again.', 'warn', 1e9);
      return;
    }
  }
  requestAnimationFrame(loop);
}

async function start(mirror) {
  await video.play();
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.classList.toggle('mirror', mirror);
  counter.reset();
  $('reps').textContent = 0;
  pose.reset();
  showMessage('Loading the pose model…', 'idle');
  if (!running) {
    running = true;
    loop();
  }
}

function stopCamera() {
  video.srcObject?.getTracks().forEach((track) => track.stop());
  video.srcObject = null;
}

$('camera').addEventListener('click', async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480 },
    });
    stopCamera();
    video.removeAttribute('src');
    video.srcObject = stream;
    await start(true);
  } catch (err) {
    console.error(err);
    showMessage('No camera access. Allow it in the browser, or use a video file.', 'warn', 4000);
  }
});

$('file').addEventListener('change', async ({ target }) => {
  const [file] = target.files;
  if (!file) return;
  stopCamera();
  URL.revokeObjectURL(video.src);
  video.src = URL.createObjectURL(file);
  try {
    await start(false);
  } catch (err) {
    console.error(err);
    showMessage('This video format could not be played.', 'warn', 4000);
  }
});

$('reset').addEventListener('click', () => {
  counter.reset();
  $('reps').textContent = 0;
});
