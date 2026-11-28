import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);

// The canvas's own antialias flag has no effect once post-processing renders to offscreen
// targets, so MSAA is requested on the composer's render target instead.
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
const pixelRatio = Math.min(devicePixelRatio, 2);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x030507);
scene.fog = new THREE.FogExp2(0x040608, 0.05);
scene.add(new THREE.AmbientLight(0x1a2a33, 0.9));

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 80);

const sound = new Sound();
const world = buildWorld(scene, sound);
scene.updateMatrixWorld(true);
const player = new Player(scene, camera, world);

// Post-processing: bloom, cold grade, vignette, chromatic fringe, film grain
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    res: { value: new THREE.Vector2(innerWidth, innerHeight) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float d = dot(c, c);
      vec2 off = c * d * 0.014;
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, 0.8) * vec3(0.92, 1.0, 1.0);
      col *= 1.0 - smoothstep(0.12, 0.62, d * 1.9) * 0.75;
      col += (h(vUv * res) - 0.5) * 0.06;
      gl_FragColor = vec4(col, 1.0);
    }`,
});
const target = new THREE.WebGLRenderTarget(innerWidth * pixelRatio, innerHeight * pixelRatio, {
  type: THREE.HalfFloatType,
  samples: 4,
});
const composer = new EffectComposer(renderer, target);
composer.setPixelRatio(pixelRatio);
composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.8, 0.85));
composer.addPass(grade);
composer.addPass(new OutputPass());

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
  grade.uniforms.res.value.set(innerWidth, innerHeight);
});

// Input
const input = { keys: new Set(), mx: 0, my: 0 };
let locked = false;
addEventListener('keydown', (e) => {
  if (!locked || e.repeat) return;
  input.keys.add(e.code);
  if (e.code === 'KeyF') player.toggleLight();
  if (e.code === 'KeyE') interact();
});
addEventListener('keyup', (e) => input.keys.delete(e.code));
addEventListener('mousemove', (e) => {
  if (!locked) return;
  input.mx += e.movementX;
  input.my += e.movementY;
});

// Browsers refuse a new pointer lock for about a second after Esc, so retry once if it fails.
let lockRetried = false;
function lockPointer() {
  const p = renderer.domElement.requestPointerLock();
  if (p && p.catch) p.catch(() => {});
}
$('go').addEventListener('click', () => {
  lockRetried = false;
  sound.start();
  lockPointer();
});
document.addEventListener('pointerlockerror', () => {
  if (lockRetried) return;
  lockRetried = true;
  setTimeout(lockPointer, 1100);
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  $('start').style.display = locked ? 'none' : 'flex';
  $('go').textContent = 'Resume';
  if (locked) sound.resume();
  else { input.keys.clear(); sound.pause(); }
});

// HUD helpers
let toastTimer;
function toast(text, ms = 4500) {
  const el = $('toast');
  el.textContent = text;
  el.style.opacity = 1;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (el.style.opacity = 0), ms);
}
const inventory = new Set();
const ctx = {
  toast,
  has: (k) => inventory.has(k),
  give: (k) => { inventory.add(k); $('inv').textContent = [...inventory].map((i) => `[${i}]`).join(' '); },
};

let nearest = null;
function interact() { if (nearest) nearest.use(ctx, nearest); }

// Main loop
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (locked) {
    player.update(dt, input, sound);
    input.mx = input.my = 0;
  }
  world.update(t, dt);

  nearest = null;
  let best = 1.9;
  for (const it of world.interactables) {
    if (it.done) continue;
    const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z);
    if (d < best) { best = d; nearest = it; }
  }
  const prompt = $('prompt');
  prompt.textContent = nearest ? `E  ${nearest.label}` : '';
  prompt.style.opacity = nearest ? 1 : 0;

  const bar = $('stamina').firstElementChild;
  bar.style.width = `${player.stamina * 100}%`;
  bar.style.opacity = player.stamina > 0.98 ? 0.25 : 0.9;

  grade.uniforms.time.value = t % 100;
  composer.render();
  requestAnimationFrame(frame);
}
frame();
toast('You wake on a cold floor. The lights are barely working. Find a way out.', 6000);
