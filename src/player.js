import * as THREE from 'three';
import { loadCharacter } from './character.js';

const WALK = 2.3, SPRINT = 4.8, CROUCH = 1.2, RADIUS = 0.35, CAM_DIST = 3.4;
const STAMINA_DRAIN = 0.14;   // per second while sprinting: a full bar lasts about 7 s
const STAMINA_REGEN = 0.15;   // per second otherwise: about 6.5 s to refill
const LIGHT_INTENSITY = 70;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Scratch vectors reused every frame to avoid garbage-collection stutter
const _right = new THREE.Vector3();
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _fwd = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

// The simple box character. Used until a model loads, and as a fallback if loading fails.
function makeRig() {
  const std = (c, r = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
  const jacket = std(0x2b3a44), pants = std(0x1d2126), skin = std(0xb58a72, 0.7), shoe = std(0x0e0f10);
  const group = new THREE.Group();
  const part = (geo, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  part(new THREE.BoxGeometry(0.5, 0.62, 0.28), jacket, 0, 1.17, 0);
  part(new THREE.SphereGeometry(0.14, 20, 16), skin, 0, 1.64, 0);
  part(new THREE.SphereGeometry(0.145, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), std(0x16110d), 0, 1.66, -0.01);
  const limb = (x, y, w, len, mat, foot) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    part(new THREE.BoxGeometry(w, len, w), mat, 0, -len / 2, 0, pivot);
    if (foot) part(new THREE.BoxGeometry(w * 1.05, 0.08, w * 1.7), shoe, 0, -len + 0.04, -0.04, pivot);
    group.add(pivot);
    return pivot;
  };
  return {
    group,
    armL: limb(-0.33, 1.44, 0.12, 0.56, jacket),
    armR: limb(0.33, 1.44, 0.12, 0.56, jacket),
    legL: limb(-0.13, 0.86, 0.16, 0.86, pants, true),
    legR: limb(0.13, 0.86, 0.16, 0.86, pants, true),
  };
}

export class Player {
  constructor(scene, camera, world) {
    this.camera = camera;
    this.world = world;
    this.pos = new THREE.Vector3(-4, 0, 3);
    this.vel = new THREE.Vector3();
    this.yaw = -0.5;
    this.pitch = 0.18;
    this.face = 0;
    this.phase = 0;
    this.lastSin = 0;
    this.stamina = 1;
    this.tired = false;
    this.crouch = 0;
    this.lightOn = true;
    this.camDist = CAM_DIST;
    this.ray = new THREE.Raycaster();

    this.rig = makeRig();
    scene.add(this.rig.group);

    // Swap in a real model from public/models/ once it has loaded.
    //   ?char=b      use models/character-b.glb instead of character-a.glb (any letter whose file exists)
    //   ?char=none   keep the box character
    //   ?flip        turn the model around if it walks backwards
    this.model = null;
    const params = new URLSearchParams(location.search);
    const pick = params.get('char') ?? 'a';
    if (/^[a-z]$/.test(pick)) {
      loadCharacter(`models/character-${pick}.glb`, { flip: params.has('flip') })
        .then((m) => {
          this.model = m;
          m.group.position.copy(this.pos);
          scene.add(m.group);
          this.rig.group.visible = false;
        })
        .catch((e) => console.warn('[player] character model failed to load, keeping the box character:', e));
    }

    this.spot = new THREE.SpotLight(0xdfeee6, LIGHT_INTENSITY, 30, 0.4, 0.55, 1.6);
    this.spot.castShadow = true;
    this.spot.shadow.mapSize.set(1024, 1024);
    this.spot.shadow.bias = -0.0004;
    scene.add(this.spot, this.spot.target);
  }

  toggleLight() {
    this.lightOn = !this.lightOn;
    // Change intensity rather than visibility: toggling visible changes the scene's light
    // count, which makes three.js recompile every lit material and hitch.
    this.spot.intensity = this.lightOn ? LIGHT_INTENSITY : 0;
  }

  collide() {
    const p = this.pos;
    // Iterative circle-vs-rectangle resolution; when the centre is embedded,
    // choose the nearest face rather than always pushing along positive X.
    for (let pass = 0; pass < 3; pass++) {
      let changed = false;
      for (const c of this.world.colliders) {
        if (c.active === false) continue;
        const cx = clamp(p.x, c.minX, c.maxX), cz = clamp(p.z, c.minZ, c.maxZ);
        const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
        if (d2 >= RADIUS * RADIUS) continue;
        if (d2 > 1e-8) {
          const d = Math.sqrt(d2), push = RADIUS - d;
          p.x += dx / d * push; p.z += dz / d * push;
        } else {
          const faces = [
            { d: p.x - c.minX, x: c.minX - RADIUS, z: p.z },
            { d: c.maxX - p.x, x: c.maxX + RADIUS, z: p.z },
            { d: p.z - c.minZ, x: p.x, z: c.minZ - RADIUS },
            { d: c.maxZ - p.z, x: p.x, z: c.maxZ + RADIUS },
          ];
          faces.sort((a, b) => a.d - b.d);
          p.x = faces[0].x; p.z = faces[0].z;
        }
        changed = true;
      }
      if (!changed) break;
    }
  }
  update(dt, input, sound) {
    const k = input.keys;
    this.yaw -= input.mx * 0.0022;
    this.pitch = clamp(this.pitch + input.my * 0.0022, -0.4, 0.75);

    const fw = (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0);
    const st = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0);
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    let dx = -sy * fw + cy * st, dz = -cy * fw - sy * st;
    const len = Math.hypot(dx, dz);
    if (len > 0) { dx /= len; dz /= len; }

    // C only: Ctrl+W would close the browser tab
    const wantCrouch = k.has('KeyC');
    if (this.stamina <= 0.02) this.tired = true;
    if (this.stamina > 0.3) this.tired = false;
    const sprint = len > 0 && !wantCrouch && !this.tired && (k.has('ShiftLeft') || k.has('ShiftRight'));
    this.stamina = clamp(this.stamina + (sprint ? -STAMINA_DRAIN : STAMINA_REGEN) * dt, 0, 1);

    const speed = sprint ? SPRINT : wantCrouch ? CROUCH : WALK;
    const a = 1 - Math.exp(-10 * dt);
    this.vel.x += (dx * speed - this.vel.x) * a;
    this.vel.z += (dz * speed - this.vel.z) * a;
    this.pos.x += this.vel.x * dt; this.collide();
    this.pos.z += this.vel.z * dt; this.collide();

    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.crouch += ((wantCrouch ? 1 : 0) - this.crouch) * (1 - Math.exp(-9 * dt));

    // Character facing
    if (sp > 0.2) {
      const target = Math.atan2(-this.vel.x, -this.vel.z);
      let diff = target - this.face;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.face += diff * (1 - Math.exp(-12 * dt));
    }
    this.phase += sp * dt * 2.4;   // drives footstep timing for both characters

    if (this.model) {
      // Real model: animation clips are picked from the movement state
      this.model.update(dt, sp, sprint, wantCrouch, this.crouch);
      this.model.group.position.copy(this.pos);
      this.model.group.rotation.y = this.face;
    } else {
      // Box character: procedural walk cycle
      const amp = clamp(sp / SPRINT, 0, 1) * 0.9;
      const sw = Math.sin(this.phase) * amp;
      const r = this.rig;
      r.legL.rotation.x = sw;
      r.legR.rotation.x = -sw;
      r.armL.rotation.x = -sw;
      r.armR.rotation.x = this.lightOn ? -1.35 : sw;
      r.group.position.copy(this.pos);
      r.group.rotation.y = this.face;
      r.group.scale.y = 1 - this.crouch * 0.28;
    }

    const s = Math.sin(this.phase);
    if (sp > 0.4 && Math.sign(s) !== Math.sign(this.lastSin)) sound.step(sp / SPRINT, wantCrouch);
    this.lastSin = s;

    this.updateCamera(dt, sy, cy);
  }

  updateCamera(dt, sy, cy) {
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    _right.set(cy, 0, -sy);
    // Keep the ray origin at the player's centre, not at the shoulder offset.
    // The shoulder point can cross a wall when the player hugs it and rotates,
    // causing the ray to start outside the building and miss the wall entirely.
    _origin.set(this.pos.x, 1.5 - this.crouch * 0.4, this.pos.z);
    _dir.set(sy * cp, sp, cy * cp);

    _desired.copy(_right).multiplyScalar(0.65).addScaledVector(_dir, CAM_DIST);
    const rayLength = _desired.length();
    _rayDir.copy(_desired).normalize();
    this.ray.set(_origin, _rayDir);
    this.ray.far = rayLength;
    const hits = this.ray.intersectObjects(this.world.solids, false);
    const CAMERA_CLEARANCE = 0.2;
    const allowedFactor = hits.length
      ? clamp((hits[0].distance - CAMERA_CLEARANCE) / rayLength, 0.04, 1)
      : 1;

    // Pull in immediately when an obstruction appears; ease back out when clear.
    if (this.camFactor === undefined) this.camFactor = 1;
    if (allowedFactor < this.camFactor) this.camFactor = allowedFactor;
    else this.camFactor += (allowedFactor - this.camFactor) * Math.min(1, dt * 4);

    this.camera.position.copy(_origin).addScaledVector(_desired, this.camFactor);
    this.camera.lookAt(_origin);

    // Flashlight leaves the shoulder and aims where the crosshair points
    this.camera.getWorldDirection(_fwd);
    this.spot.position.set(this.pos.x + _right.x * 0.3, 1.35 - this.crouch * 0.3, this.pos.z + _right.z * 0.3);
    this.spot.target.position.copy(this.camera.position).addScaledVector(_fwd, 18);
  }
}
