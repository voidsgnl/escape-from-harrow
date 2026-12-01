import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { buildWorld } from './world.js';
import { Player } from './player.js';
import { Creature } from './creature.js';
import { DayNight } from './daynight.js';
import { Sound } from './sound.js';
import { levelFor, applyCreatureLevel } from './levels.js';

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

// Lights that make up the look of day and night. All three always exist (adding or removing a
// light at runtime makes three.js recompile every lit material), and only their intensity and
// colour change. The sun and the sky light are switched off (intensity 0) at night.
const ambient = new THREE.AmbientLight(0x1a2a33, 0.9);
const hemi = new THREE.HemisphereLight(0xe6f0f6, 0x8a8478, 0);          // sky above, warm ground bounce below
const sun = new THREE.DirectionalLight(0xfff0d4, 0);                     // no shadows: it acts as strong daylight
sun.position.set(8, 20, 6);
scene.add(ambient, hemi, sun, sun.target);

const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 80);

const sound = new Sound();
const world = buildWorld(scene, sound);
scene.updateMatrixWorld(true);
const player = new Player(scene, camera, world);
const creature = new Creature(scene, world, sound);   // dormant until night
const dn = new DayNight();
const currentLevel = () => levelFor(dn.dayCount);
dn.setLengths(currentLevel());
applyCreatureLevel(currentLevel());

// The creature hears every footstep: crouching is quiet, walking is moderate, sprinting is loud.
sound.onNoise = (v, crouch) => creature.hear(player.pos, crouch ? 2 : 1.5 + 9.5 * v);

// Post-processing: bloom, grade, vignette, chromatic fringe, film grain.
// `dark` (0 day, 1 night) fades the cold, desaturated, grainy night look out for daylight.
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.8, 0.85);
const grade = new ShaderPass({
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    dark: { value: 0 },
    res: { value: new THREE.Vector2(innerWidth, innerHeight) },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float time; uniform float dark; uniform vec2 res; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
    void main(){
      vec2 c = vUv - 0.5; float d = dot(c, c);
      vec2 off = c * d * mix(0.004, 0.014, dark);
      vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
      float l = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(l), col, mix(1.05, 0.8, dark)) * mix(vec3(1.0, 0.98, 0.94), vec3(0.92, 1.0, 1.0), dark);
      col *= 1.0 - smoothstep(0.12, 0.62, d * 1.9) * mix(0.18, 0.75, dark);
      col += (h(vUv * res) - 0.5) * mix(0.02, 0.06, dark);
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
composer.addPass(bloom);
composer.addPass(grade);
composer.addPass(new OutputPass());

// ---- Day / night look -------------------------------------------------------------------
// darkness: 0 = daylight, 1 = full night.
// Daylight needs big numbers: three.js divides light by pi and multiplies it by the surface
// colour, and the walls and floors here are dark grey, so small values look like night.
const DAY_AMBIENT = new THREE.Color(0xc8d4d0), NIGHT_AMBIENT = new THREE.Color(0x1a2a33);
const DAY_FOG = new THREE.Color(0xa9b8ba), NIGHT_FOG = new THREE.Color(0x040608);
function applyDarkness(d) {
  const day = 1 - d;
  ambient.color.copy(DAY_AMBIENT).lerp(NIGHT_AMBIENT, d);
  ambient.intensity = 6.0 * day + 0.9 * d;
  hemi.intensity = 4.0 * day;
  sun.intensity = 6.0 * day;
  renderer.toneMappingExposure = 1.15 + 0.55 * day;
  bloom.strength = 0.12 + 0.23 * d;       // less glow by day, so lit walls don't haze
  bloom.threshold = 1.4 - 0.55 * d;
  scene.fog.color.copy(DAY_FOG).lerp(NIGHT_FOG, d);
  scene.fog.density = 0.012 + 0.038 * d;
  scene.background.copy(scene.fog.color);
  grade.uniforms.dark.value = d;
}
applyDarkness(0);

let doorEventElapsed = 0;
let doorEventDelay = 24;
let doorEventPlayed = false;

// Three slow tones: the dusk warning
function siren() {
  [0, 1.6, 3.2].forEach((s) => setTimeout(() => sound.blip(300, 1.4, 'triangle', 0.12, 440), s * 1000));
}

dn.onPhase = (phase, day) => {
  if (phase === 'day') {
    world.resetSafeDoor();
    doorEventElapsed = 0;
    doorEventPlayed = false;
    dn.setLengths(currentLevel());
    applyCreatureLevel(currentLevel());
  }
  if (phase === 'dusk') {
    toast('The light is fading. Get back to the waiting room.', 7000);
    siren();
  } else if (phase === 'night') {
    doorEventElapsed = 0;
    doorEventDelay = 20 + Math.random() * 14;
    doorEventPlayed = false;
    creature.activate(player.pos);
    sound.growl(0.35);
    toast('Night. Stay in the light.', 6000);
  } else if (phase === 'dawn') {
    world.resetSafeDoor();
    doorEventElapsed = 0;
    doorEventPlayed = false;
    creature.deactivate();
    toast('Dawn. It has gone back into the dark, for now.', 6000);
  } else if (phase === 'day') {
    world.respawnCans();
    toast(`Day ${day}. There is more fuel in the supply room. Bring it back before dark.`, 6500);
  }
};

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
let dead = false;
addEventListener('keydown', (e) => {
  if (!locked || dead || ended || e.repeat) return;
  input.keys.add(e.code);
  if (e.code === 'KeyF') player.toggleLight();
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyZ') waitForDawn();
});
addEventListener('keyup', (e) => input.keys.delete(e.code));
addEventListener('mousemove', (e) => {
  if (!locked) return;
  input.mx += e.movementX;
  input.my += e.movementY;
});

// Sit out the night, but only inside the safe room, and only if the lamp has enough fuel to
// last until dawn (the rest of the night's fuel is used up while you wait).
function waitForDawn() {
  if (dn.phase !== 'night' || !world.inSafe(player.pos.x, player.pos.z)) return;
  // Consume the remaining night instantly; dawn still advances and burns fuel normally.
  const nightFuel = dn.remaining;
  const totalFuel = nightFuel + dn.lengths.dawn;
  if (world.lamp.fuel < totalFuel) {
    toast("The lamp won't last until dawn. Refuel it first.", 5000);
    return;
  }
  world.lamp.burn(nightFuel);
  dn.skipToDawn();
}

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
  if (lockRetried) {
    // Second failure: show the menu again so the player is never left on a blank screen
    $('start').style.display = dead ? 'none' : 'flex';
    if (dead) $('dead').style.display = 'flex';
    return;
  }
  lockRetried = true;
  setTimeout(lockPointer, 1100);
});
document.addEventListener('pointerlockchange', () => {
  locked = document.pointerLockElement === renderer.domElement;
  $('start').style.display = locked || dead ? 'none' : 'flex';
  $('go').textContent = 'Resume';
  if (locked) sound.resume();
  else { input.keys.clear(); sound.pause(); }
});

// Getting caught: show the overlay, then respawn on "Try again". World progress is kept.
function die() {
  dead = true;
  document.exitPointerLock();
  $('dead').style.display = 'flex';
}
function resetRun() {
  player.pos.set(-4, 0, 3);
  player.vel.set(0, 0, 0);
  player.yaw = -0.5;
  player.pitch = 0.18;
  player.stamina = 1;
  player.tired = false;
  player.crouch = 0;
  if (!player.lightOn) player.toggleLight();
  world.resetSafeDoor();
  doorEventElapsed = 0;
  doorEventPlayed = false;
  creature.reset();   // keeps its active/dormant state and restores its night patrol position
  dreadLevel = 0;
}
$('retry').addEventListener('click', () => {
  resetRun();
  dead = false;
  $('dead').style.display = 'none';
  lockRetried = false;
  sound.start();
  lockPointer();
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

// Inventory: named items (the keycard) plus a count of fuel cans
const inventory = new Set();
let cans = 0;
function renderInv() {
  const parts = [...inventory].map((i) => `[${i}]`);
  if (cans > 0) parts.push(`[fuel x${cans}]`);
  $('inv').textContent = parts.join(' ');
}
const clues = new Set();
let ended = false;
const endingOverlay = document.createElement('div');
endingOverlay.style.cssText = 'position:fixed;inset:0;z-index:20;display:none;align-items:center;justify-content:center;padding:32px;background:rgba(3,6,8,.96);color:#d8dfd8;text-align:center;font:16px/1.8 Georgia,serif;';
endingOverlay.innerHTML = '<div style="max-width:620px"><div style="letter-spacing:.35em;color:#a8b8ae;font:12px sans-serif">HARROW COUNTY · LAST TRANSMISSION</div><h1 style="font:normal 42px Georgia,serif;margin:24px 0">The road ends here.</h1><p>You tune the emergency set to the frequency written in the final note. For a moment, only static answers. Then a voice gives you a road number — one that does not appear on any map.</p><p>The eastern gate unlocks. Behind you, the hospital lights go out one by one. You do not look back.</p><p style="margin:32px 0;color:#a8b8ae">END OF THIS CHAPTER</p><button id="endingRestart" style="padding:12px 24px;background:#26342e;color:#e8eee8;border:1px solid #82958a;cursor:pointer">Return to the beginning</button></div>';
document.body.appendChild(endingOverlay);
endingOverlay.querySelector('#endingRestart').addEventListener('click', () => location.reload());

const ctx = {
  toast,
  has: (k) => inventory.has(k),
  give: (k) => { inventory.add(k); renderInv(); },
  addCan: () => { cans++; renderInv(); },
  useCan: () => { if (cans <= 0) return false; cans--; renderInv(); return true; },
  addClue: (id) => {
    if (clues.has(id)) return false;
    clues.add(id);
    return true;
  },
  get clueCount() { return clues.size; },
  endGame: () => {
    if (clues.size < 3) {
      toast(`The radio is missing information. Clues found: ${clues.size}/3.`, 5000);
      return;
    }
    ended = true;
    document.exitPointerLock();
    endingOverlay.style.display = 'flex';
  },
  noise: (pos, radius) => creature.hear(pos, radius),
};

let nearest = null;
const interactionRay = new THREE.Raycaster();
const interactionOrigin = new THREE.Vector3();
const interactionTarget = new THREE.Vector3();
function hasInteractionSight(it) {
  interactionOrigin.set(player.pos.x, 1.35 - player.crouch * 0.3, player.pos.z);
  interactionTarget.set(it.pos.x, 1.2, it.pos.z);
  const offset = interactionTarget.sub(interactionOrigin);
  const distance = offset.length();
  if (distance < 0.001) return true;
  interactionRay.set(interactionOrigin, offset.normalize());
  interactionRay.far = Math.max(0, distance - 0.25);
  return interactionRay.intersectObjects(world.solids, false).length === 0;
}
function interact() {
  if (nearest && hasInteractionSight(nearest)) nearest.use(ctx, nearest);
}

// Open the page with ?debug to see what the creature is doing
const dbg = location.search.includes('debug') ? $('dbg') : null;
if (dbg) dbg.style.display = 'block';
let dreadLevel = 0;

const PHASE_LABEL = { day: 'Daylight', dusk: 'Dusk', night: 'Night', dawn: 'Dawn' };
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let lastClock = '';
let lampWasLit = true, lampWarned = false;

// Main loop
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;
  if (locked && !dead) {
    dn.update(dt);                       // time only passes while you are playing
    if (dn.phase === 'night' && !doorEventPlayed && world.lamp.lit &&
        world.inSafe(player.pos.x, player.pos.z)) {
      doorEventElapsed += dt;
      if (doorEventElapsed >= doorEventDelay && world.knockAtSafeDoor()) {
        doorEventPlayed = true;
        sound.knock();
        setTimeout(() => sound.voice(), 850);
        toast('A voice outside: "I know you are in there. Please, open up."', 7500);
      }
    }
    world.lamp.burn(dt * currentLevel().burn, dn.phase !== 'day');   // the lamp burns fuel from dusk until dawn
    player.update(dt, input, sound);
    input.mx = input.my = 0;
    creature.update(dt, player);
    if (creature.caught) die();
  }
  world.update(t, dt);
  applyDarkness(dn.darkness);

  nearest = null;
  let best = 1.9;
  for (const it of world.interactables) {
    if (it.done) continue;
    const d = Math.hypot(it.pos.x - player.pos.x, it.pos.z - player.pos.z);
    if (d < best && hasInteractionSight(it)) { best = d; nearest = it; }
  }
  let promptText = nearest ? `E  ${nearest.label}` : '';
  if (!promptText && dn.phase === 'night' && world.inSafe(player.pos.x, player.pos.z)) promptText = 'Z  Wait for dawn';
  const prompt = $('prompt');
  prompt.textContent = promptText;
  prompt.style.opacity = promptText ? 1 : 0;

  const clockText = `Day ${dn.dayCount}  ·  ${PHASE_LABEL[dn.phase]}  ${fmt(dn.remaining)}`;
  if (clockText !== lastClock) {
    lastClock = clockText;
    const el = $('clock');
    el.textContent = clockText;
    el.classList.toggle('warn', dn.phase === 'dusk' || dn.phase === 'night');
  }

  // Lamp gauge and warnings
  const lamp = world.lamp;
  $('lampText').textContent = `Lamp ${fmt(lamp.fuel)}`;
  $('lampBar').firstElementChild.style.width = `${(lamp.fuel / lamp.max) * 100}%`;
  $('lamp').classList.toggle('low', lamp.fuel < lamp.warn);
  if (lamp.fuel <= 0 && lampWasLit) {
    toast('The lamp has gone out. The waiting room is not safe any more.', 7000);
    sound.growl(0.5);
  } else if (lamp.fuel > 0 && lamp.fuel < lamp.warn && !lampWarned) {
    toast('The lamp is failing. Refuel it.', 5000);
  }
  lampWasLit = lamp.fuel > 0;
  lampWarned = lamp.fuel < lamp.warn;

  const bar = $('stamina').firstElementChild;
  bar.style.width = `${player.stamina * 100}%`;
  bar.style.opacity = player.stamina > 0.98 ? 0.25 : 0.9;

  // Red screen edges while it is hunting you, stronger the closer it is
  const threat = creature.state === 'chase' ? Math.max(0, 1 - creature.dist / 14) : 0;
  dreadLevel += (threat - dreadLevel) * Math.min(1, dt * 4);
  $('dread').style.opacity = dreadLevel.toFixed(2);

  if (dbg) {
    dbg.textContent =
      `phase: ${dn.phase} (${fmt(dn.remaining)})  safe: ${world.inSafe(player.pos.x, player.pos.z)}  lamp: ${lamp.fuel.toFixed(0)} s  cans: ${cans}\n` +
      `creature: ${creature.active ? creature.state : 'dormant'}\ndistance: ${creature.dist.toFixed(1)} m\nsees you: ${creature.sees}\n` +
      `pos: ${creature.pos.x.toFixed(1)}, ${creature.pos.z.toFixed(1)}`;
  }

  grade.uniforms.time.value = t % 100;
  composer.render();
  requestAnimationFrame(frame);
}
frame();
toast('You wake on a cold floor. The lights are barely working. Find a way out before dark.', 6500);
