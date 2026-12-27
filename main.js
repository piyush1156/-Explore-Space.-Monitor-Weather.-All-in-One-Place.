/**
 * Earth scene — Explore Space. Monitor Weather. All in One Place.
 *
 * Rebuilt on modern Three.js (ES modules via CDN import map).
 * The old version loaded three.min.js, OrbitControls and all Earth
 * textures from a CodePen S3 bucket (s.cdpn.io/123879) that now
 * returns 403 Forbidden, so the page stayed blank.
 */

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const EARTH_RADIUS = 80;

// Latitude and longitude of India (approximate center).
const INDIA_LAT = 20.5937;
const INDIA_LON = 78.9629;

// Earth textures from the three-globe package on unpkg (CORS-enabled).
const TEXTURE_BASE = 'https://unpkg.com/three-globe@2.31.0/example/img/';
const EARTH_TEXTURE = TEXTURE_BASE + 'earth-day.jpg';
const EARTH_BUMP = TEXTURE_BASE + 'earth-topology.png';

const container = document.getElementById('container');
const loadingEl = document.getElementById('loading');
const loadingText = document.getElementById('loading-text');

function hideLoading() {
  if (loadingEl) loadingEl.classList.add('done');
}

function showLoadingError(message) {
  if (loadingText) loadingText.textContent = message;
}

// --- Renderer -------------------------------------------------------------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (err) {
  showLoadingError('WebGL is not available in this browser, so the 3D Earth cannot load.');
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
container.appendChild(renderer.domElement);

// --- Scene & camera -------------------------------------------------------
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(
  45,
  window.innerWidth / window.innerHeight,
  1,
  10000
);
camera.position.set(0, 40, EARTH_RADIUS * 3.2);

// --- Controls -------------------------------------------------------------
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.minDistance = EARTH_RADIUS * 1.6;
controls.maxDistance = EARTH_RADIUS * 8;
controls.autoRotate = true;
controls.autoRotateSpeed = 0.5;

// Pause auto-rotation while the user is dragging, resume shortly after.
let resumeTimer = null;
controls.addEventListener('start', () => {
  controls.autoRotate = false;
  if (resumeTimer) clearTimeout(resumeTimer);
});
controls.addEventListener('end', () => {
  resumeTimer = setTimeout(() => { controls.autoRotate = true; }, 3000);
});

// --- Lights ---------------------------------------------------------------
scene.add(new THREE.AmbientLight(0x8899bb, 0.9));
const sun = new THREE.DirectionalLight(0xffeecc, 2.2);
sun.position.set(-400, 120, 250);
scene.add(sun);

// --- Earth ----------------------------------------------------------------
const earthGroup = new THREE.Group();
scene.add(earthGroup);

const earthMaterial = new THREE.MeshPhongMaterial({
  color: 0x2a5f9e, // fallback colour shown until/if the texture loads
  shininess: 18,
  specular: new THREE.Color(0x333333),
});
const earth = new THREE.Mesh(
  new THREE.SphereGeometry(EARTH_RADIUS, 64, 64),
  earthMaterial
);
earthGroup.add(earth);

const textureLoader = new THREE.TextureLoader();
textureLoader.setCrossOrigin('anonymous');

let textureSettled = false;
function settleTexture() {
  if (textureSettled) return;
  textureSettled = true;
  hideLoading();
}
// Never leave the spinner up forever, even on a slow connection.
setTimeout(settleTexture, 8000);

textureLoader.load(
  EARTH_TEXTURE,
  (texture) => {
    texture.colorSpace = THREE.SRGBColorSpace;
    earthMaterial.map = texture;
    earthMaterial.color.set(0xffffff);
    earthMaterial.needsUpdate = true;
    settleTexture();
  },
  undefined,
  () => {
    // Texture failed: keep the coloured globe so the page still works.
    console.warn('Earth texture failed to load; showing fallback globe.');
    settleTexture();
  }
);

textureLoader.load(EARTH_BUMP, (bump) => {
  earthMaterial.bumpMap = bump;
  earthMaterial.bumpScale = 0.6;
  earthMaterial.needsUpdate = true;
});

// --- Atmosphere glow ------------------------------------------------------
function makeGlowTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(
    size / 2, size / 2, size * 0.32,
    size / 2, size / 2, size * 0.5
  );
  gradient.addColorStop(0, 'rgba(80, 160, 255, 0.55)');
  gradient.addColorStop(0.7, 'rgba(60, 130, 255, 0.18)');
  gradient.addColorStop(1, 'rgba(60, 130, 255, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}
const glow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: makeGlowTexture(),
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthWrite: false,
}));
glow.scale.set(EARTH_RADIUS * 2.9, EARTH_RADIUS * 2.9, 1);
scene.add(glow);

// --- Stars ----------------------------------------------------------------
function addStars(count = 2500) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const r = 1500 + Math.random() * 2000;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const stars = new THREE.Points(geometry, new THREE.PointsMaterial({
    color: 0xffffff,
    size: 2.2,
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.85,
  }));
  scene.add(stars);
}
addStars();

// --- Markers --------------------------------------------------------------
function latLonToVector3(lat, lon, radius) {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lon + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta)
  );
}

function createMarker(color, lat, lon, name) {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(2.2, 16, 16),
    new THREE.MeshBasicMaterial({ color })
  );
  marker.position.copy(latLonToVector3(lat, lon, EARTH_RADIUS + 1.2));
  marker.name = name;
  earth.add(marker);
  return marker;
}

const indiaMarker = createMarker(0xff9933, INDIA_LAT, INDIA_LON, 'India');

// Start facing India so the marker is visible right away.
earthGroup.rotation.y = -Math.atan2(indiaMarker.position.x, indiaMarker.position.z);

// Pulsing ring around the India marker so it is easy to spot.
const indiaRing = new THREE.Mesh(
  new THREE.RingGeometry(3.2, 3.9, 32),
  new THREE.MeshBasicMaterial({
    color: 0xff9933,
    transparent: true,
    opacity: 0.8,
    side: THREE.DoubleSide,
  })
);
indiaRing.position.copy(indiaMarker.position);
indiaRing.lookAt(indiaMarker.position.clone().multiplyScalar(2));
earth.add(indiaRing);

// User's live location marker (only if they allow geolocation).
if (navigator.geolocation) {
  navigator.geolocation.getCurrentPosition(
    (position) => {
      createMarker(
        0x3399ff,
        position.coords.latitude,
        position.coords.longitude,
        'UserLocation'
      );
    },
    () => console.warn('Live location not allowed. Only the India marker is shown.')
  );
}

// --- India marker click -> weather dashboard ------------------------------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downX = 0;
let downY = 0;

renderer.domElement.addEventListener('pointerdown', (event) => {
  downX = event.clientX;
  downY = event.clientY;
});

renderer.domElement.addEventListener('pointerup', (event) => {
  // Ignore drags; only treat a near-stationary tap/click as a marker click.
  if (Math.hypot(event.clientX - downX, event.clientY - downY) > 6) return;

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);

  // Slightly generous hit area around the small marker.
  raycaster.params.Points = { threshold: 4 };
  const hits = raycaster.intersectObjects([indiaMarker, indiaRing], false);
  if (hits.length > 0) {
    window.location.href = 'weather.html';
  }
});

// --- Resize & render loop -------------------------------------------------
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();

  // Slow self-rotation of the globe (controls auto-rotate the camera too).
  earth.rotation.y += 0.0002;

  // Pulse the India ring.
  const pulse = 1 + Math.sin(t * 3) * 0.25;
  indiaRing.scale.set(pulse, pulse, 1);
  indiaRing.material.opacity = 0.55 + Math.sin(t * 3) * 0.3;

  controls.update();
  renderer.render(scene, camera);
}
animate();
