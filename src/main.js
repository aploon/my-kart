import * as THREE from 'three';
import './style.css';

const mount = document.querySelector('#game-canvas');
const ui = {
  startScreen: document.querySelector('#start-screen'),
  finishScreen: document.querySelector('#finish-screen'),
  startButton: document.querySelector('#start-button'),
  restartButton: document.querySelector('#restart-button'),
  countdown: document.querySelector('#countdown'),
  lap: document.querySelector('#lap-number'),
  progress: document.querySelector('#lap-progress'),
  position: document.querySelector('#position-number'),
  status: document.querySelector('#race-status'),
  speed: document.querySelector('#speed-number'),
  speedArc: document.querySelector('#speed-arc'),
  boost: document.querySelector('#boost-meter'),
  boostLabel: document.querySelector('#boost-label'),
  finishTitle: document.querySelector('#finish-title'),
  finishMessage: document.querySelector('#finish-message'),
};

const scene = new THREE.Scene();
scene.background = new THREE.Color('#a9d8e6');
scene.fog = new THREE.Fog('#a9d8e6', 95, 250);
const camera = new THREE.PerspectiveCamera(58, 1, 0.1, 500);
camera.position.set(0, 11, 23);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
mount.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#e7f8ff', '#66804c', 2.1));
const sun = new THREE.DirectionalLight('#fff0ce', 3.2);
sun.position.set(-42, 75, 35);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -110;
sun.shadow.camera.right = 110;
sun.shadow.camera.top = 110;
sun.shadow.camera.bottom = -110;
sun.shadow.bias = -0.00015;
scene.add(sun);

const mat = (color, roughness = 0.8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const materials = {
  grass: mat('#80a95d'),
  grassLight: mat('#91b86b'),
  road: mat('#35454a', 0.94),
  roadMark: mat('#f4e9c9'),
  curbCoral: mat('#ed765d'),
  curbCream: mat('#fff0d4'),
  water: mat('#69bdc7', 0.28, 0.08),
  sand: mat('#e9c998'),
  wood: mat('#986841'),
  leaf: mat('#397c58'),
  leafLight: mat('#68a85e'),
  trunk: mat('#79553b'),
  white: mat('#f8f2e6', 0.45),
  dark: mat('#26363b'),
};

const track = { rx: 43, rz: 28, width: 13, samples: 240 };
const trackPoint = (angle, offset = 0) => {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = track.rx * c;
  const z = track.rz * s;
  const nx = c / track.rx;
  const nz = s / track.rz;
  const n = Math.hypot(nx, nz);
  return new THREE.Vector3(x + (nx / n) * offset, 0, z + (nz / n) * offset);
};
const tangentAt = (angle) => new THREE.Vector3(-track.rx * Math.sin(angle), 0, track.rz * Math.cos(angle)).normalize();
const angleAt = (position) => Math.atan2(position.z / track.rz, position.x / track.rx);
const START_ANGLE = -Math.PI / 2;
const TWO_PI = Math.PI * 2;
const angleProgress = (angle) => {
  const progress = ((angle - START_ANGLE) % TWO_PI + TWO_PI) % TWO_PI;
  return progress > TWO_PI - 1e-8 ? 0 : progress;
};

const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), materials.grass);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.14;
ground.receiveShadow = true;
scene.add(ground);

const sea = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), materials.water);
sea.rotation.x = -Math.PI / 2;
sea.position.set(150, -0.32, -130);
sea.receiveShadow = true;
scene.add(sea);

function ribbon(innerOffset, outerOffset, material, y = 0, segments = track.samples) {
  const vertices = [];
  const indices = [];
  for (let i = 0; i <= segments; i += 1) {
    const a = (i / segments) * Math.PI * 2;
    const inner = trackPoint(a, innerOffset);
    const outer = trackPoint(a, outerOffset);
    vertices.push(inner.x, y, inner.z, outer.x, y, outer.z);
    if (i < segments) {
      const base = i * 2;
      indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  scene.add(mesh);
  return mesh;
}

ribbon(-track.width / 2, track.width / 2, materials.road, 0.015);
ribbon(-track.width / 2 - 0.7, -track.width / 2, materials.curbCoral, 0.055);
ribbon( track.width / 2, track.width / 2 + 0.7, materials.curbCoral, 0.055);

const stripeGeometry = new THREE.BoxGeometry(0.13, 0.025, 2.15);
for (let i = 0; i < 80; i += 1) {
  const a = (i / 80) * Math.PI * 2;
  const point = trackPoint(a);
  const stripe = new THREE.Mesh(stripeGeometry, materials.roadMark);
  stripe.position.set(point.x, 0.045, point.z);
  stripe.rotation.y = -Math.atan2(tangentAt(a).x, tangentAt(a).z);
  scene.add(stripe);
}

function makeTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.34, 2.3, 7), materials.trunk);
  trunk.position.y = 1.15;
  trunk.castShadow = true;
  tree.add(trunk);
  const crownMat = Math.random() > 0.45 ? materials.leaf : materials.leafLight;
  [[0, 3.2, 0, 1.3], [-0.62, 2.7, 0.2, 0.85], [0.58, 2.75, -0.18, 0.9]].forEach(([cx, cy, cz, r]) => {
    const crown = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), crownMat);
    crown.position.set(cx, cy, cz);
    crown.castShadow = true;
    tree.add(crown);
  });
  scene.add(tree);
}

function makeRock(x, z, scale = 1) {
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(scale, 0), mat('#969a7a'));
  rock.position.set(x, scale * 0.44, z);
  rock.rotation.set(Math.random(), Math.random(), Math.random());
  rock.scale.y = 0.68;
  rock.castShadow = true;
  rock.receiveShadow = true;
  scene.add(rock);
}

for (let i = 0; i < 88; i += 1) {
  const angle = (i / 88) * Math.PI * 2;
  const side = i % 2 === 0 ? 1 : -1;
  const point = trackPoint(angle, side * (11 + Math.random() * 6));
  makeTree(point.x, point.z, 0.72 + Math.random() * 0.62);
}
for (let i = 0; i < 26; i += 1) {
  const angle = Math.random() * Math.PI * 2;
  const point = trackPoint(angle, (Math.random() > 0.5 ? 1 : -1) * (22 + Math.random() * 29));
  makeRock(point.x, point.z, 0.45 + Math.random() * 0.95);
}

function makeStartLine() {
  const group = new THREE.Group();
  const a = START_ANGLE;
  const center = trackPoint(a);
  const tangent = tangentAt(a);
  const across = new THREE.Vector3(tangent.z, 0, -tangent.x).normalize();
  const squares = 12;
  for (let i = 0; i < squares; i += 1) {
    for (let row = 0; row < 2; row += 1) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(track.width / squares, 0.04, 0.72), (i + row) % 2 ? materials.dark : materials.white);
      const offset = (i + 0.5 - squares / 2) * track.width / squares;
      tile.position.copy(center).addScaledVector(across, offset);
      tile.position.y = 0.055;
      tile.position.z += (row - 0.5) * 0.72 * tangent.z;
      tile.position.x += (row - 0.5) * 0.72 * tangent.x;
      tile.rotation.y = -Math.atan2(tangent.x, tangent.z);
      group.add(tile);
    }
  }
  const archMat = mat('#f8f2e6', 0.45);
  const postGeometry = new THREE.BoxGeometry(0.36, 5.2, 0.36);
  [-1, 1].forEach((side) => {
    const post = new THREE.Mesh(postGeometry, archMat);
    post.position.copy(center).addScaledVector(across, side * (track.width / 2 + 1.2));
    post.position.y = 2.6;
    post.castShadow = true;
    group.add(post);
  });
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(track.width + 3, 0.42, 0.48), mat('#ed765d'));
  crossbar.position.set(center.x, 5.05, center.z);
  crossbar.rotation.y = -Math.atan2(tangent.x, tangent.z);
  crossbar.castShadow = true;
  group.add(crossbar);
  const sign = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.82, 0.16), mat('#fff0d4'));
  sign.position.set(center.x, 4.42, center.z);
  sign.rotation.y = -Math.atan2(tangent.x, tangent.z);
  group.add(sign);
  scene.add(group);
}
makeStartLine();

function makeKart(color, accent, name) {
  const root = new THREE.Group();
  const bodyMat = mat(color, 0.32, 0.08);
  const accentMat = mat(accent, 0.36, 0.06);
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.58, 3.05), bodyMat);
  body.position.y = 0.82;
  body.castShadow = true;
  body.receiveShadow = true;
  root.add(body);
  const nose = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 0.92), accentMat);
  nose.position.set(0, 1.07, -1.32);
  nose.castShadow = true;
  root.add(nose);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.9, 0.9), mat('#35454a'));
  seat.position.set(0, 1.28, 0.32);
  seat.castShadow = true;
  root.add(seat);
  const driver = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 12), mat('#e8b28a'));
  driver.position.set(0, 1.9, 0.12);
  driver.castShadow = true;
  root.add(driver);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.62, 16, 12), accentMat);
  helmet.scale.set(1, 0.78, 1.04);
  helmet.position.set(0, 2.13, 0.12);
  helmet.castShadow = true;
  root.add(helmet);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.18, 0.12), mat('#284751', 0.22, 0.12));
  visor.position.set(0, 2.12, -0.43);
  root.add(visor);
  const wheelMat = mat('#20292b', 0.9);
  const rimMat = mat('#d4c8a9', 0.45, 0.24);
  const wheels = [];
  for (const x of [-1.12, 1.12]) {
    for (const z of [-0.92, 0.98]) {
      const wheel = new THREE.Group();
      wheel.position.set(x, 0.48, z);
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.36, 14), wheelMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheel.add(tire);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.39, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      wheel.add(rim);
      root.add(wheel);
      wheels.push(wheel);
    }
  }
  const rear = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.25, 0.28), accentMat);
  rear.position.set(0, 0.62, 1.62);
  root.add(rear);
  root.userData.wheels = wheels;
  root.userData.name = name;
  return root;
}

const racers = [
  { name: 'You', color: '#f07452', accent: '#ffd36e', player: true, angle: START_ANGLE - 0.15, offset: -3.2 },
  { name: 'Milo', color: '#457fce', accent: '#d9efff', angle: START_ANGLE - 0.27, offset: 1.7, pace: 0.0105 },
  { name: 'Juniper', color: '#9a69bd', accent: '#f7cbf1', angle: START_ANGLE - 0.39, offset: -1.7, pace: 0.0109 },
  { name: 'Sol', color: '#55a886', accent: '#f5dc82', angle: START_ANGLE - 0.51, offset: 3.2, pace: 0.0107 },
];
racers.forEach((racer) => {
  racer.kart = makeKart(racer.color, racer.accent, racer.name);
  scene.add(racer.kart);
  if (!racer.player) {
    const marker = new THREE.Mesh(new THREE.CircleGeometry(0.48, 16), mat(racer.color));
    marker.rotation.x = -Math.PI / 2;
    marker.position.y = 3.35;
    racer.marker = marker;
    racer.kart.add(marker);
  }
});

const state = {
  running: false,
  finished: false,
  countdown: 0,
  elapsed: 0,
  lap: 1,
  checkpoints: 0,
  boost: 0,
  boostTime: 0,
  driftTime: 0,
  drifting: false,
  speed: 0,
  heading: 0,
  velocity: new THREE.Vector3(),
  lastProgress: new Map(),
  raceProgress: new Map(),
};

const keys = new Set();
const touch = { left: false, right: false, accelerate: false, brake: false, drift: false };
window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  keys.add(key);
  if (key === ' ' && state.running) touch.drift = true;
});
window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
  if (event.key === ' ') touch.drift = false;
});
window.addEventListener('blur', () => {
  keys.clear();
  Object.keys(touch).forEach((key) => { touch[key] = false; });
});
document.querySelectorAll('[data-control]').forEach((button) => {
  const control = button.dataset.control;
  const set = (value) => { touch[control] = value; };
  button.addEventListener('pointerdown', (event) => { event.preventDefault(); button.setPointerCapture(event.pointerId); set(true); });
  button.addEventListener('pointerup', () => set(false));
  button.addEventListener('pointercancel', () => set(false));
  button.addEventListener('lostpointercapture', () => set(false));
});

function controlPressed(name) {
  const keyboard = {
    accelerate: keys.has('w') || keys.has('arrowup'),
    brake: keys.has('s') || keys.has('arrowdown'),
    left: keys.has('a') || keys.has('arrowleft'),
    right: keys.has('d') || keys.has('arrowright'),
    drift: keys.has(' '),
  };
  return touch[name] || keyboard[name];
}

function setKartOnTrack(racer, offset = racer.offset) {
  const position = trackPoint(racer.angle, offset);
  racer.kart.position.set(position.x, 0, position.z);
  const tangent = tangentAt(racer.angle);
  racer.kart.rotation.y = Math.atan2(-tangent.x, -tangent.z);
}

racers.forEach((racer) => setKartOnTrack(racer));

function resetRace() {
  state.running = false;
  state.finished = false;
  state.elapsed = 0;
  state.lap = 1;
  state.checkpoints = 0;
  state.boost = 0;
  state.boostTime = 0;
  state.driftTime = 0;
  state.drifting = false;
  state.speed = 0;
  state.velocity.set(0, 0, 0);
  state.heading = Math.atan2(-tangentAt(START_ANGLE).x, -tangentAt(START_ANGLE).z);
  state.lastProgress.clear();
  state.raceProgress.clear();
  racers.forEach((racer, index) => {
    racer.angle = START_ANGLE + index * 0.12;
    racer.offset = racer.player ? -3.2 : (index % 2 ? 1.7 : -1.7);
    if (!racer.player) racer.laps = 1;
    setKartOnTrack(racer);
    state.lastProgress.set(racer, angleProgress(racer.angle));
    state.raceProgress.set(racer, angleProgress(racer.angle));
  });
  ui.lap.textContent = '1';
  ui.progress.style.width = '0%';
  ui.position.textContent = '4';
  ui.status.textContent = 'GRID UP';
  ui.speed.textContent = '000';
  ui.speedArc.style.strokeDashoffset = '100';
  ui.boost.style.width = '0%';
  ui.boostLabel.textContent = 'READY';
  ui.finishScreen.hidden = true;
  ui.startScreen.hidden = false;
  ui.countdown.textContent = '';
}

function beginRace() {
  if (state.running) return;
  resetRace();
  ui.startScreen.hidden = true;
  ui.status.textContent = 'GET READY';
  state.countdown = 3.7;
  state.running = true;
  state.finished = false;
}

ui.startButton.addEventListener('click', beginRace);
ui.restartButton.addEventListener('click', beginRace);

function updatePlayer(delta) {
  const racer = racers[0];
  const throttle = controlPressed('accelerate');
  const brake = controlPressed('brake');
  const steering = Number(controlPressed('right')) - Number(controlPressed('left'));
  const drift = controlPressed('drift') && Math.abs(state.speed) > 5 && steering !== 0;
  const onRoad = Math.abs(Math.hypot(racer.kart.position.x / track.rx, racer.kart.position.z / track.rz) - 1) < 0.24;
  const maxSpeed = state.boostTime > 0 ? 34 : 26;
  if (throttle) {
    state.speed += 19 * delta;
  } else if (brake) {
    state.speed -= (state.speed > 0 ? 28 : 12) * delta;
  } else if (Math.abs(state.speed) < 3.8 * delta) {
    state.speed = 0;
  } else {
    state.speed -= Math.sign(state.speed) * 3.8 * delta;
  }
  state.speed = THREE.MathUtils.clamp(state.speed, -8, maxSpeed);
  if (!onRoad) state.speed *= Math.max(0, 1 - delta * 1.2);
  if (drift) {
    state.driftTime += delta;
    state.boost = Math.min(1, state.boost + delta * 0.115);
    state.drifting = true;
  } else {
    if (state.drifting && state.driftTime > 0.65) {
      state.boostTime = Math.min(1.6, state.boostTime + 0.45 + state.driftTime * 0.12);
      state.speed = Math.min(maxSpeed, state.speed + 3 + state.driftTime * 1.8);
    }
    state.drifting = false;
    state.driftTime = 0;
    state.boost = Math.max(0, state.boost - delta * 0.5);
  }
  if (state.boostTime > 0) state.boostTime -= delta;

  const grip = drift ? 0.63 : 1;
  state.heading -= steering * delta * (0.85 + Math.min(Math.abs(state.speed) / 18, 1.25)) * (state.speed < 0 ? -1 : 1) * grip;
  const forward = new THREE.Vector3(-Math.sin(state.heading), 0, -Math.cos(state.heading));
  const targetVelocity = forward.multiplyScalar(state.speed);
  state.velocity.lerp(targetVelocity, Math.min(1, delta * (drift ? 2.2 : 5.8)));
  racer.kart.position.addScaledVector(state.velocity, delta);
  const currentAngle = angleAt(racer.kart.position);
  const currentProgress = angleProgress(currentAngle);
  const previous = state.lastProgress.get(racer);
  const difference = currentProgress - previous;
  if (difference < -Math.PI) {
    if (state.checkpoints >= 5) state.lap += 1;
    state.checkpoints = 0;
  } else if (difference > 0 && difference < 0.12) {
    const checkpoint = Math.floor(currentProgress / (Math.PI * 2 / 6));
    if (checkpoint > state.checkpoints) state.checkpoints = checkpoint;
  }
  state.lastProgress.set(racer, currentProgress);
  state.raceProgress.set(racer, (state.lap - 1) * Math.PI * 2 + currentProgress);
  racer.kart.rotation.y = state.heading;
  racer.kart.rotation.z = THREE.MathUtils.lerp(racer.kart.rotation.z, -steering * (drift ? 0.12 : 0.045), delta * 4);
  racer.kart.userData.wheels.forEach((wheel, index) => {
    wheel.rotation.x += state.speed * delta * 0.65;
    if (index < 2) wheel.rotation.y = -steering * 0.28;
  });
  const radialDistance = Math.hypot(racer.kart.position.x / track.rx, racer.kart.position.z / track.rz);
  if (radialDistance < 0.58 || radialDistance > 1.42) {
    const corrected = trackPoint(currentAngle, Math.sign(radialDistance - 1) * track.width * 0.54);
    racer.kart.position.x += (corrected.x - racer.kart.position.x) * Math.min(1, delta * 5);
    racer.kart.position.z += (corrected.z - racer.kart.position.z) * Math.min(1, delta * 5);
    state.speed *= 0.96;
  }
  if (state.lap > 3) finishRace();
}

function updateAI(delta) {
  racers.slice(1).forEach((racer, index) => {
    const targetAngle = racer.angle + racer.pace * delta * 60;
    const wobble = Math.sin(state.elapsed * 1.3 + index * 2.1) * 0.007;
    racer.angle = targetAngle + wobble * delta;
    setKartOnTrack(racer);
    const progress = angleProgress(racer.angle);
    const prior = state.lastProgress.get(racer) ?? progress;
    if (progress - prior < -Math.PI) racer.laps = (racer.laps ?? 1) + 1;
    state.lastProgress.set(racer, progress);
    state.raceProgress.set(racer, ((racer.laps ?? 1) - 1) * Math.PI * 2 + progress);
    racer.kart.userData.wheels.forEach((wheel) => { wheel.rotation.x += racer.pace * delta * 45; });
  });
}

function finishRace() {
  if (state.finished) return;
  state.running = false;
  state.finished = true;
  const place = Number(ui.position.textContent);
  ui.finishTitle.textContent = place === 1 ? 'ISLAND CHAMPION' : 'RACE COMPLETE';
  ui.finishMessage.textContent = place === 1 ? 'You owned every corner. The coast is yours.' : `You crossed the line in ${place}${place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'} place. Run it back?`;
  ui.finishScreen.hidden = false;
}

function updateHud() {
  const order = [...racers].sort((a, b) => (state.raceProgress.get(b) ?? 0) - (state.raceProgress.get(a) ?? 0));
  ui.position.textContent = String(order.indexOf(racers[0]) + 1);
  ui.lap.textContent = String(Math.min(state.lap, 3));
  ui.progress.style.width = `${Math.max(0, Math.min(100, angleProgress(angleAt(racers[0].kart.position)) / (Math.PI * 2) * 100))}%`;
  ui.speed.textContent = String(Math.round(Math.abs(state.speed) * 5.8)).padStart(3, '0');
  ui.speedArc.style.strokeDashoffset = String(100 - Math.min(100, Math.abs(state.speed) / 34 * 100));
  ui.boost.style.width = `${Math.max(state.boost, state.boostTime > 0 ? 0.75 : 0) * 100}%`;
  ui.boostLabel.textContent = state.boostTime > 0 ? 'BOOST!' : state.boost > 0.5 ? 'CHARGED' : 'READY';
  if (state.running && state.countdown > 0) {
    const second = Math.ceil(state.countdown);
    ui.countdown.textContent = second > 3 ? '' : second > 0 ? String(second) : 'GO!';
    ui.status.textContent = second > 0 ? 'GET READY' : 'RACE ON';
  } else if (state.running) {
    ui.countdown.textContent = '';
    ui.status.textContent = 'RACE ON';
  }
}

const cameraTarget = new THREE.Vector3();
function updateCamera(delta) {
  const player = racers[0];
  const forward = new THREE.Vector3(-Math.sin(state.heading), 0, -Math.cos(state.heading));
  const desired = player.kart.position.clone().addScaledVector(forward, -12).add(new THREE.Vector3(0, 7.5, 0));
  camera.position.lerp(desired, 1 - Math.exp(-delta * 3.5));
  cameraTarget.copy(player.kart.position).addScaledVector(forward, 4).add(new THREE.Vector3(0, 1.1, 0));
  camera.lookAt(cameraTarget);
}

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const delta = Math.min(clock.getDelta(), 0.04);
  if (state.running) {
    state.elapsed += delta;
    if (state.countdown > 0) {
      state.countdown -= delta;
      if (state.countdown <= 0) {
        state.countdown = 0;
        state.status = 'RACE ON';
      }
    } else {
      updatePlayer(delta);
      updateAI(delta);
    }
  }
  updateHud();
  updateCamera(delta);
  renderer.render(scene, camera);
}

function resize() {
  const width = mount.clientWidth;
  const height = mount.clientHeight;
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height);
}
window.addEventListener('resize', resize);
resize();
resetRace();
animate();
