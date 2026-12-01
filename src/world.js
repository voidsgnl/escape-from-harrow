import * as THREE from 'three';

const WALL_H = 3.7; // Raise the ceiling and extend the walls to meet it.

// Phase 4: the waiting room's lamp burns fuel (seconds of light). Tune these while playtesting.
const LAMP = {
  start: 150,    // fuel at the start of the game (a night costs about 130 s: dusk + night + dawn)
  max: 240,      // the tank can't hold more than this
  canFuel: 60,   // seconds of light added by one fuel can
  warn: 20,      // below this the lamp flickers and the HUD turns red
};

function grime(base, tiles) {
  const s = 256, cv = document.createElement('canvas');
  cv.width = cv.height = s;
  const g = cv.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`;
    g.fillRect(Math.random() * s, Math.random() * s, 1 + Math.random() * 3, 1 + Math.random() * 3);
  }
  for (let i = 0; i < 14; i++) {
    const x = Math.random() * s, y = Math.random() * s, r = 20 + Math.random() * 60;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(20,18,10,0.28)');
    gr.addColorStop(1, 'rgba(20,18,10,0)');
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  if (tiles) {
    g.strokeStyle = 'rgba(0,0,0,0.5)';
    g.lineWidth = 2;
    for (let i = 0; i <= s; i += s / 2) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, s); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(s, i); g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// Scale a BoxGeometry's UVs to world size so a texture tiles at a fixed size (in metres)
// instead of stretching across the whole box. BoxGeometry face order: +x, -x, +y, -y, +z, -z.
function tileUVs(geo, w, h, d, tile) {
  const uv = geo.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [a, b] = dims[f];
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * a) / tile, (uv.getY(k) * b) / tile);
    }
  }
  uv.needsUpdate = true;
}

export function buildWorld(scene, sound) {
  const colliders = [], solids = [], interactables = [], flickers = [];
  const wallMat = new THREE.MeshStandardMaterial({ map: grime('#6b7772', false), roughness: 0.95 });
  // A visible, aged ceiling: repeating plaster/acoustic panels with dark seams and subtle grime.
  // Keep the material light enough to read under both daylight and the room lamps.
  const ceilMat = new THREE.MeshStandardMaterial({
    map: grime('#85877f', true),
    color: 0xd0d0c5,
    roughness: 0.92,
    metalness: 0,
  });
  const floorTex = grime('#4a514f', true);

  function box(w, h, d, mat, x, y, z, { solid = true, collide = false } = {}) {
    const geo = new THREE.BoxGeometry(w, h, d);
    if (mat === wallMat) tileUVs(geo, w, h, d, WALL_H);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    if (solid) solids.push(m);
    let c = null;
    if (collide) {
      // `top` lets the creature's sight see over low props (a collider shorter than eye height
      // blocks movement but not line of sight).
      c = { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top: y + h / 2 };
      colliders.push(c);
    }
    return { mesh: m, collider: c };
  }
  const H = (x0, x1, z) => box(x1 - x0 + 0.3, WALL_H, 0.3, wallMat, (x0 + x1) / 2, WALL_H / 2, z, { collide: true });
  const V = (z0, z1, x) => box(0.3, WALL_H, z1 - z0 + 0.3, wallMat, x, WALL_H / 2, (z0 + z1) / 2, { collide: true });
  function room(x0, x1, z0, z1) {
    const w = x1 - x0, d = z1 - z0;
    const ft = floorTex.clone();
    ft.needsUpdate = true;
    ft.repeat.set(w / 2, d / 2);
    box(w, 0.2, d, new THREE.MeshStandardMaterial({ map: ft, roughness: 0.55 }), (x0 + x1) / 2, -0.1, (z0 + z1) / 2);
    const ct = ceilMat.map.clone();
    ct.needsUpdate = true;
    ct.repeat.set(w / 2, d / 2);
    box(w, 0.2, d, new THREE.MeshStandardMaterial({
      map: ct, color: ceilMat.color, roughness: ceilMat.roughness, metalness: 0,
    }), (x0 + x1) / 2, WALL_H + 0.1, (z0 + z1) / 2);
  }
  const prop = (x, z, w, h, d, color) =>
    box(w, h, d, new THREE.MeshStandardMaterial({ color, roughness: 0.8 }), x, h / 2, z, { collide: true });

  function lamp(x, z, color, intensity, flicker) {
    const panel = new THREE.Mesh(
      new THREE.BoxGeometry(1.6, 0.06, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x111111, emissive: color, emissiveIntensity: 2 })
    );
    panel.position.set(x, WALL_H - 0.03, z);
    scene.add(panel);
    const l = new THREE.PointLight(color, intensity, 14, 2);
    l.position.set(x, WALL_H - 0.4, z);
    scene.add(l);
    const entry = { l, panel, base: intensity, speed: flicker, scale: 1 };
    flickers.push(entry);
    return entry;
  }

  // Layout: waiting room (A) -> corridor -> supply room (B) -> sealed door -> exit alcove
  room(-6, 6, -5, 5); room(6, 18, -1.5, 1.5); room(18, 28, -5, 5); room(28, 31, -1.5, 1.5);
  H(-6, 6, -5); H(-6, 6, 5); V(-5, 5, -6); V(-5, -1.5, 6); V(1.5, 5, 6);
  H(6, 18, -1.5); H(6, 18, 1.5);
  H(18, 28, -5); H(18, 28, 5); V(-5, -1.5, 18); V(1.5, 5, 18); V(-5, -1.5, 28); V(1.5, 5, 28);
  H(28, 31, -1.5); H(28, 31, 1.5); V(-1.5, -0.95, 31); V(0.95, 1.5, 31);

  // ---- Lamp fuel -----------------------------------------------------------------------
  // The waiting room is only safe while its lamp has fuel. main.js burns fuel at dusk, night
  // and dawn, and the creature treats a dark room as an ordinary room.
  const lampState = {
    fuel: LAMP.start,
    max: LAMP.max,
    warn: LAMP.warn,
    burn(seconds, on = true) { if (on) this.fuel = Math.max(0, this.fuel - seconds); },
    get lit() { return this.fuel > 0; },
  };

  // Safe zones: lit rooms the creature cannot enter, see into, or hear noises from.
  // The creature treats each rectangle as a solid block (see creature.js) while `active`.
  const safeZones = [
    { name: 'waiting room', minX: -6, maxX: 6, minZ: -5, maxZ: 5, active: true },
  ];
  const inSafe = (x, z) =>
    safeZones.some((s) => s.active !== false && !s.breached && x >= s.minX && x <= s.maxX && z >= s.minZ && z <= s.maxZ);

  // Waiting room
  prop(-3, -3.6, 3.2, 1.0, 0.8, 0x3a3f3c);
  prop(3, 3.7, 2.4, 0.5, 0.6, 0x2c3a46);
  prop(3, -3.7, 2.4, 0.5, 0.6, 0x2c3a46);
  prop(-5.2, -4.2, 1, 1, 1, 0x4d4338);
  prop(-5.3, 4.2, 0.9, 0.9, 0.9, 0x4d4338);
  // Steady light (flicker speed 0) = safe. Intensity is higher to make up for the fixed 0.82 factor.
  const safeLamp = lamp(0, 0, 0xbfd8c8, 17, 0);

  // Fuel tank under the lamp: press E here to pour in a can
  prop(0, 1.4, 0.5, 0.6, 0.5, 0x5a2f26);
  interactables.push({
    pos: new THREE.Vector3(0, 0, 1.4), label: 'Refuel the lamp',
    use: (ctx) => {
      if (lampState.fuel >= LAMP.max - 1) { ctx.toast('The lamp is full.'); return; }
      if (!ctx.useCan()) { ctx.toast('You have no fuel cans. Look in the supply room.'); return; }
      lampState.fuel = Math.min(LAMP.max, lampState.fuel + LAMP.canFuel);
      sound.blip(220, 0.3, 'triangle', 0.1, 330);
      ctx.toast('You refill the lamp.');
    },
  });

  // Corridor
  lamp(12, 0, 0xa8c4b8, 9, 2.0);

  // Supply room
  prop(23, 0, 1.8, 0.9, 1, 0x4a4036);
  prop(23, -4.5, 6, 1.8, 0.7, 0x2f3438);
  prop(20, 4, 1, 1, 1, 0x4d4338);
  prop(26.5, 3.8, 1.4, 1.2, 1.4, 0x4d4338);
  lamp(23, 2.5, 0xb8c8bc, 7, 1.0);

  const canMat = new THREE.MeshStandardMaterial({ color: 0x8c3a22, emissive: 0x4a1a0c, emissiveIntensity: 1.2, roughness: 0.6 });

  // Exit alcove: dim red emergency light
  lamp(29.6, 0, 0xff3322, 3, 0.4);

  // Supply cabinet: an open-front carcass makes the drawer cavity visible.
  // The drawer is a shallow open-top tray that slides toward the player.
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x34312b, roughness: 0.88 });
  const drawerMat = new THREE.MeshStandardMaterial({ color: 0x51483b, roughness: 0.82 });
  const cavityMat = new THREE.MeshStandardMaterial({ color: 0x171512, roughness: 1 });
  const cabinetX = 25.2, cabinetZ = 4.15;
  const cabinetPart = (w, h, d, x, y, z, mat = cabinetMat) =>
    box(w, h, d, mat, x, y, z, { collide: true });
  // Cabinet sides, top, bottom and back. There is deliberately no solid front panel.
  cabinetPart(0.16, 1.25, 0.8, cabinetX - 0.82, 0.625, cabinetZ);
  cabinetPart(0.16, 1.25, 0.8, cabinetX + 0.82, 0.625, cabinetZ);
  cabinetPart(1.8, 0.14, 0.8, cabinetX, 1.18, cabinetZ);
  cabinetPart(1.8, 0.14, 0.8, cabinetX, 0.07, cabinetZ);
  cabinetPart(1.8, 1.25, 0.12, cabinetX, 0.625, cabinetZ + 0.34);
  // Dark inner back makes the empty drawer cavity readable when the tray is pulled out.
  box(1.45, 0.78, 0.015, cavityMat, cabinetX, 0.68, cabinetZ + 0.265, { solid: false });

  const drawer = new THREE.Group();
  drawer.position.set(cabinetX, 0.92, cabinetZ - 0.12);
  const trayParts = [
    new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 0.62), drawerMat), // base
    new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.62), drawerMat), // left side
    new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.32, 0.62), drawerMat), // right side
    new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.32, 0.08), drawerMat), // rear
    new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.32, 0.08), drawerMat), // front
  ];
  trayParts[0].position.set(0, -0.12, 0);
  trayParts[1].position.set(-0.635, 0, 0);
  trayParts[2].position.set(0.635, 0, 0);
  trayParts[3].position.set(0, 0, 0.27);
  trayParts[4].position.set(0, 0, -0.27);
  for (const part of trayParts) {
    part.castShadow = part.receiveShadow = true;
    drawer.add(part);
    solids.push(part);
  }
  scene.add(drawer);

  const drawerCollider = {
    minX: cabinetX - 0.675, maxX: cabinetX + 0.675,
    minZ: cabinetZ - 0.43, maxZ: cabinetZ + 0.19, top: 1.08, active: true,
  };
  colliders.push(drawerCollider);
  const knob = new THREE.Mesh(
    new THREE.SphereGeometry(0.055, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0x9b8965, metalness: 0.65, roughness: 0.35 })
  );
  knob.position.set(cabinetX, 0.92, cabinetZ - 0.45);
  scene.add(knob);

  const drawerCanMesh = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.22, 0.18), canMat);
  drawerCanMesh.position.set(cabinetX, 0.98, cabinetZ - 0.3);
  drawerCanMesh.castShadow = drawerCanMesh.receiveShadow = true;
  drawerCanMesh.visible = false;
  scene.add(drawerCanMesh);
  let drawerOpen = false;
  let drawerOffset = 0;
  let drawerTarget = 0;
  let drawerAnimating = false;
  let drawerLootCollected = false;
  const drawerItem = {
    pos: new THREE.Vector3(cabinetX, 0, cabinetZ - 1.15),
    label: 'Open the supply drawer',
    use: (ctx) => {
      drawerOpen = !drawerOpen;
      drawerTarget = drawerOpen ? 0.48 : 0;
      drawerAnimating = true;
      sound.blip(180, 0.22, 'triangle', 0.08, 120);
      ctx.noise?.({ x: cabinetX, z: cabinetZ }, 3.5);
      ctx.toast(drawerOpen ? 'You pull the drawer open.' : 'You slide the drawer shut.');
      drawerItem.label = drawerOpen ? 'Close the supply drawer' : 'Open the supply drawer';
    },
  };
  const drawerLoot = {
    pos: new THREE.Vector3(cabinetX, 0, cabinetZ - 1.45),
    label: 'Take the fuel can',
    done: true,
    use: (ctx, self) => {
      if (!drawerOpen || drawerAnimating || self.done) return;
      self.done = true;
      drawerLootCollected = true;
      drawerCanMesh.visible = false;
      ctx.addCan();
      sound.blip(520, 0.12, 'square', 0.06, 380);
      ctx.toast('You find a fuel can in the drawer.');
    },
  };
  interactables.push(drawerItem, drawerLoot);

  // Fuel cans: they turn up again at the start of every day (see respawnCans). No new lights,
  // just a faint glow on the material, so the light count never changes.
  const fuelCans = [
    { x: -4.5, z: 0.5 },   // one in the waiting room, for the first evening
    { x: 24.7, z: -3.6 },  // supply room
    { x: 36.2, z: 8.3 },   // town sidewalk, north side
    { x: 53.8, z: -8.8 },  // town sidewalk, south side
  ].map((p) => {
    const m = box(0.26, 0.32, 0.18, canMat, p.x, 0.16, p.z, { solid: false });
    const it = {
      pos: new THREE.Vector3(p.x, 0, p.z), label: 'Take the fuel can', mesh: m.mesh,
      use: (ctx, self) => {
        self.done = true;
        self.mesh.visible = false;
        ctx.addCan();
        sound.blip(520, 0.12, 'square', 0.06, 380);
        ctx.toast('You pick up a fuel can.');
      },
    };
    interactables.push(it);
    return it;
  });
  function respawnCans() {
    for (const c of fuelCans) { c.done = false; c.mesh.visible = true; }
    drawerOpen = false;
    drawerAnimating = false;
    drawerOffset = 0;
    drawerTarget = 0;
    drawer.position.z = cabinetZ - 0.12;
    knob.position.z = cabinetZ - 0.45;
    drawerCanMesh.visible = false;
    drawerLootCollected = false;
    drawerLoot.done = true;
    drawerItem.label = 'Open the supply drawer';
    drawerCollider.minZ = cabinetZ - 0.43;
    drawerCollider.maxZ = cabinetZ + 0.19;
  }


  // ---- Phase 5: Harrow town street ------------------------------------------------------
  // The opening in the east wall leads to an outdoor street. The asphalt forms a loop around
  // the abandoned central building; perimeter fences and buildings keep the player in Harrow.
  const asphaltMat = new THREE.MeshStandardMaterial({ color: 0x242827, roughness: 0.98 });
  const pavementMat = new THREE.MeshStandardMaterial({ color: 0x77766e, roughness: 0.95 });
  const lineMat = new THREE.MeshStandardMaterial({ color: 0xb5aa83, roughness: 0.9 });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x55514a, roughness: 0.96 });
  const darkWindowMat = new THREE.MeshStandardMaterial({ color: 0x101719, roughness: 0.7, metalness: 0.15 });
  // Ground is deliberately open to the sky: no outdoor ceiling or room light is added.
  box(28, 0.12, 28, asphaltMat, 45, -0.08, 0, { solid: false });
  box(28, 0.08, 2.2, pavementMat, 45, 0.015, -10.4, { solid: false });
  box(28, 0.08, 2.2, pavementMat, 45, 0.015, 10.4, { solid: false });
  // Faded centre markings, broken into short sections.
  for (let x = 33; x < 57; x += 5) {
    box(2.2, 0.012, 0.09, lineMat, x, -0.012, 0, { solid: false });
  }

  // A boarded-up shop at the centre creates the island around which the street loops.
  box(7.2, 5.2, 7.2, brickMat, 46, 2.6, 0, { collide: true });
  // Front-facing boarded windows and a faded sign.
  for (const z of [-2.25, 2.25]) {
    box(0.06, 1.15, 1.45, darkWindowMat, 42.36, 3.1, z, { solid: false });
    box(0.08, 0.12, 1.6, pavementMat, 42.3, 3.72, z, { solid: false });
  }
  box(0.08, 0.42, 3.2, lineMat, 42.3, 4.45, 0, { solid: false });
  // A second low building on the north side and a derelict house to the south.
  box(5.4, 4.2, 4.4, brickMat, 38.3, 2.1, -11.1, { collide: true });
  box(5.8, 4.8, 4.8, new THREE.MeshStandardMaterial({ color: 0x494d49, roughness: 0.96 }), 53.2, 2.4, 11.1, { collide: true });
  // Dark windows on the side buildings.
  for (const p of [{ x: 35.55, z: -11.1 }, { x: 50.25, z: 11.1 }]) {
    box(0.05, 1.05, 1.25, darkWindowMat, p.x, 2.6, p.z, { solid: false });
  }

  // Low perimeter fences mark the edge of the playable town without looking like invisible walls.
  box(28, 1.2, 0.18, brickMat, 45, 0.6, -13.9, { collide: true });
  box(28, 1.2, 0.18, brickMat, 45, 0.6, 13.9, { collide: true });
  box(0.18, 1.2, 28, brickMat, 59, 0.6, 0, { collide: true });
  // The west boundary is the hospital wall; its doorway is the only way into the street.
  // A few debris props give the otherwise empty road scale and useful line-of-sight breaks.
  prop(34.2, -5.6, 1.0, 0.65, 0.75, 0x45433b);
  prop(54.8, -5.8, 1.3, 0.8, 0.8, 0x393c39);
  prop(54.1, -10.1, 0.8, 0.55, 0.7, 0x51483b);

  // Waypoints on both sides of the central block form a continuous loop back to the hospital.
  const townWaypoints = [
    { x: 32.5, z: 0 }, { x: 35.5, z: 0 },
    { x: 38.5, z: 4.8 }, { x: 41, z: 7.0 }, { x: 46, z: 7.0 },
    { x: 51, z: 7.0 }, { x: 55.5, z: 4.8 }, { x: 56, z: 0 },
    { x: 55.5, z: -4.8 }, { x: 51, z: -7.0 }, { x: 46, z: -7.0 },
    { x: 41, z: -7.0 }, { x: 38.5, z: -4.8 }, { x: 35.5, z: 0 },
  ];
  // Creature patrol waypoints (x, z). The creature links any two that have a clear straight
  // line between them, so keep each point at least 0.5 m away from walls and props.
  // Points inside a safe zone are dropped by the creature automatically.
  const waypoints = [
    // Waiting room (safe zone, unused by the creature)
    { x: -4, z: 2 }, { x: 0, z: 3 }, { x: 0, z: 0 }, { x: -4, z: -1.5 }, { x: 0, z: -2.5 }, { x: 4.5, z: 0 },
    // Corridor (includes both doorways); first point is just beyond the safe-room threshold.
    { x: 6, z: 0 }, { x: 7.2, z: 0 }, { x: 9, z: 0 }, { x: 12, z: 0 }, { x: 15, z: 0 }, { x: 18, z: 0 },
    // Supply room
    { x: 20.5, z: 0 }, { x: 21.5, z: 3 }, { x: 23, z: 2.3 }, { x: 23, z: -2.3 }, { x: 26, z: 0 }, { x: 26, z: -2.5 },
  ];
  waypoints.push(...townWaypoints);

  // Phase 7: three clues piece together what Harrow is and how to leave it.
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xd8d2b4, emissive: 0x28251b, roughness: 0.95 });
  box(0.4, 0.02, 0.3, paperMat, -3, 1.01, -3.6, { solid: false });
  interactables.push({
    pos: new THREE.Vector3(-3, 0, -3.1), label: 'Read the note',
    done: false,
    use: (ctx, self) => {
      self.done = true;
      ctx.addClue('reception');
      ctx.toast('"The supply room door in the east is sealed. The keycard is still on the table in there. Keep your steps quiet. It hears everything. It only comes out after dark, and it will not cross the steady light. The lamp burns fuel. Do not let it go out."', 14000);
    },
  });

  // Clue 2: a maintenance report left in the supply room.
  box(0.9, 0.85, 0.7, new THREE.MeshStandardMaterial({ color: 0x49443a, roughness: 0.9 }), 20.5, 0.425, -3.65, { solid: false });
  box(0.42, 0.025, 0.3, paperMat, 20.5, 0.86, -3.65, { solid: false });
  interactables.push({
    pos: new THREE.Vector3(20.5, 0, -3.2), label: 'Read the maintenance report',
    done: false,
    use: (ctx, self) => {
      self.done = true;
      ctx.addClue('maintenance');
      ctx.toast('"Maintenance log, October 14. We drove east until sunrise and passed the same water tower three times. The road is not a road any more. It brings us back. The hospital lights are the only thing that changes where the night can go."', 14000);
    },
  });

  // Clue 3: a handwritten message left on a crate outside the boarded shop.
  box(0.65, 0.6, 0.55, new THREE.MeshStandardMaterial({ color: 0x51483b, roughness: 0.95 }), 55.2, 0.3, 7.0, { solid: false });
  box(0.42, 0.025, 0.3, paperMat, 55.2, 0.62, 7.0, { solid: false });
  interactables.push({
    pos: new THREE.Vector3(55.2, 0, 7.35), label: 'Read the message',
    done: false,
    use: (ctx, self) => {
      self.done = true;
      ctx.addClue('road');
      ctx.toast('"If anyone finds this: the signal tower answers on 103.7. The emergency set is at the eastern road barrier. Give it the three locations from the logs. Do not follow the voice that answers from the dark."', 14000);
    },
  });

  // The emergency radio is the first real route out. It only responds after all three clues.
  const radioMat = new THREE.MeshStandardMaterial({ color: 0x303a39, metalness: 0.55, roughness: 0.55, emissive: 0x13201b });
  box(0.5, 0.72, 0.42, radioMat, 57.1, 0.38, 0, { solid: false });
  box(0.34, 0.04, 0.04, new THREE.MeshStandardMaterial({ color: 0x6b9b78, emissive: 0x234a30 }), 57.1, 0.78, 0, { solid: false });
  interactables.push({
    pos: new THREE.Vector3(57.1, 0, 0.55), label: 'Use the emergency radio',
    use: (ctx) => {
      if (ctx.clueCount < 3) {
        ctx.toast(`The radio is missing information. Clues found: ${ctx.clueCount}/3.`, 5000);
        return;
      }
      ctx.toast('You enter the three locations and tune to 103.7...', 3500);
      setTimeout(() => ctx.endGame(), 1800);
    },
  });

  // Keycard
  const cardMat = new THREE.MeshStandardMaterial({ color: 0x113322, emissive: 0x33ff88, emissiveIntensity: 1.6 });
  const card = box(0.3, 0.02, 0.2, cardMat, 23, 0.92, 0, { solid: false });
  const cardLight = new THREE.PointLight(0x55ff99, 2, 4, 2);
  cardLight.position.set(23, 1.2, 0);
  scene.add(cardLight);
  interactables.push({
    pos: new THREE.Vector3(23, 0, 1), label: 'Take the keycard',
    use: (ctx, self) => {
      self.done = true;
      // Hide the mesh and dim the light instead of removing the light: removing it would change
      // the scene's light count and force every lit material to recompile.
      card.mesh.visible = false;
      cardLight.intensity = 0;
      ctx.give('keycard');
      sound.blip(880, 0.25, 'sine', 0.1, 1320);
      ctx.toast('You take the keycard.');
    },
  });

  // Sealed door: hinged at the south jamb and swings into the exit alcove.
  const doorPivot = new THREE.Group();
  doorPivot.position.set(28, 0, -1.375);
  scene.add(doorPivot);
  const doorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.25, 2.8, 2.75),
    new THREE.MeshStandardMaterial({ color: 0x3b4146, metalness: 0.6, roughness: 0.5 })
  );
  doorMesh.position.set(0, 1.4, 1.375);
  doorMesh.castShadow = doorMesh.receiveShadow = true;
  doorPivot.add(doorMesh);
  solids.push(doorMesh);
  const doorCollider = {
    minX: 27.875, maxX: 28.125, minZ: -1.375, maxZ: 1.375, top: 2.8, active: true,
  };
  colliders.push(doorCollider);
  const reader = box(0.12, 0.2, 0.12, new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff2200, emissiveIntensity: 2 }), 27.8, 1.3, 1.7, { solid: false });
  let opening = false;
  let doorAngle = 0;
  const doorTargetAngle = Math.PI / 2;
  function updateDoorCollider() {
    const s = Math.abs(Math.sin(doorAngle)), c = Math.abs(Math.cos(doorAngle));
    const halfX = c * 0.125 + s * 1.375;
    const halfZ = s * 0.125 + c * 1.375;
    const centerX = 28 + Math.sin(doorAngle) * 1.375;
    const centerZ = -1.375 + Math.cos(doorAngle) * 1.375;
    doorCollider.minX = centerX - halfX;
    doorCollider.maxX = centerX + halfX;
    doorCollider.minZ = centerZ - halfZ;
    doorCollider.maxZ = centerZ + halfZ;
  }
  interactables.push({
    pos: new THREE.Vector3(27.2, 0, 1.2), label: 'Use the card reader',
    use: (ctx, self) => {
      if (!ctx.has('keycard')) {
        sound.blip(110, 0.3, 'square', 0.08);
        ctx.noise?.({ x: 27.2, z: 1.2 }, 4);
        ctx.toast('Access denied. The reader wants a keycard.');
        return;
      }
      opening = true;
      self.done = true;
      reader.mesh.material.emissive.set(0x22ff66);
      sound.blip(70, 1.2, 'sawtooth', 0.12, 40);
      ctx.noise?.({ x: 28, z: 0 }, 14);
      ctx.toast('The door unlocks and swings open.', 5000);
    },
  });


  // Waiting-room entrance door. It normally stands open so the player can move freely.
  // A night-time knock closes it; opening it deliberately breaks the room's protection.
  const safeDoorPivot = new THREE.Group();
  safeDoorPivot.position.set(6, 0, 1.375);
  scene.add(safeDoorPivot);
  const safeDoorMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 2.8, 2.75),
    new THREE.MeshStandardMaterial({ color: 0x343a3c, roughness: 0.72, metalness: 0.25 })
  );
  safeDoorMesh.position.set(0, 1.4, -1.375);
  safeDoorMesh.castShadow = safeDoorMesh.receiveShadow = true;
  safeDoorPivot.add(safeDoorMesh);
  let safeDoorAngle = -Math.PI / 2;
  let safeDoorTarget = -Math.PI / 2;
  let safeDoorAnimating = false;
  safeDoorPivot.rotation.y = safeDoorAngle;
  const safeDoorCollider = {
    minX: 6, maxX: 6.22, minZ: -1.5, maxZ: 1.5, top: 2.8, active: false,
  };
  colliders.push(safeDoorCollider);
  function updateSafeDoorCollider() {
    const sn = Math.abs(Math.sin(safeDoorAngle)), cs = Math.abs(Math.cos(safeDoorAngle));
    const hx = cs * 0.11 + sn * 1.375;
    const hz = sn * 0.11 + cs * 1.375;
    const cx = 6 - Math.sin(safeDoorAngle) * 1.375;
    const cz = 1.375 - Math.cos(safeDoorAngle) * 1.375;
    safeDoorCollider.minX = cx - hx;
    safeDoorCollider.maxX = cx + hx;
    safeDoorCollider.minZ = cz - hz;
    safeDoorCollider.maxZ = cz + hz;
  }
  const safeDoor = {
    pos: new THREE.Vector3(5.55, 0, 0),
    label: 'Open the door',
    done: true,
    use: (ctx, self) => {
      if (safeDoorAnimating || Math.abs(safeDoorAngle) > 0.01) return;
      self.done = true;
      safeZones[0].breached = true;
      safeZones[0].active = false;
      safeDoorTarget = -Math.PI / 2;
      safeDoorAnimating = true;
      safeDoorCollider.active = true;
      if (!solids.includes(safeDoorMesh)) solids.push(safeDoorMesh);
      ctx.noise?.({ x: 6, z: 0 }, 18);
      sound.blip(85, 0.8, 'sawtooth', 0.14, 42);
      ctx.toast('The door swings open. Something is standing right outside.', 6500);
    },
  };
  interactables.push(safeDoor);
  function knockAtSafeDoor() {
    if (safeZones[0].breached || !lampState.lit || safeDoorAnimating || Math.abs(safeDoorAngle) < 0.01) return false;
    safeDoorTarget = 0;
    safeDoorAnimating = true;
    safeDoorCollider.active = true;
    if (!solids.includes(safeDoorMesh)) solids.push(safeDoorMesh);
    return true;
  }
  function resetSafeDoor() {
    safeZones[0].breached = false;
    safeZones[0].active = lampState.lit;
    safeDoorAngle = safeDoorTarget = -Math.PI / 2;
    safeDoorAnimating = false;
    safeDoorPivot.rotation.y = safeDoorAngle;
    safeDoorCollider.active = false;
    const i = solids.indexOf(safeDoorMesh);
    if (i >= 0) solids.splice(i, 1);
    safeDoor.done = true;
  }
  updateSafeDoorCollider();

  scene.updateMatrixWorld(true);
  return {
    colliders, solids, interactables, waypoints, safeZones, inSafe,
    lamp: lampState, respawnCans, safeDoor, knockAtSafeDoor, resetSafeDoor,
    update(t, dt) {
      // Safe-room lamp: steady while fuelled, erratic when nearly empty, dark when empty
      safeZones[0].active = lampState.lit && !safeZones[0].breached;
      if (!lampState.lit) { safeLamp.scale = 0; safeLamp.speed = 0; }
      else if (lampState.fuel < LAMP.warn) { safeLamp.scale = 1; safeLamp.speed = 3; }
      else { safeLamp.scale = 1; safeLamp.speed = 0; }

      for (const f of flickers) {
        const n = Math.sin(t * 37 * f.speed) * Math.sin(t * 11.3 * f.speed);
        const out = Math.sin(t * 2.1 * f.speed) * Math.sin(t * 7.7 * f.speed) > 0.93;
        const k = (out ? 0.08 : 0.82 + 0.18 * n) * f.scale;
        f.l.intensity = f.base * k;
        f.panel.material.emissiveIntensity = 2 * k;
      }
      if (drawerAnimating) {
        const step = dt * 0.9;
        if (drawerOffset < drawerTarget) drawerOffset = Math.min(drawerTarget, drawerOffset + step);
        else drawerOffset = Math.max(drawerTarget, drawerOffset - step);
        drawer.position.z = cabinetZ - 0.12 - drawerOffset;
        knob.position.z = cabinetZ - 0.45 - drawerOffset;
        drawerCollider.minZ = cabinetZ - 0.43 - drawerOffset;
        drawerCollider.maxZ = cabinetZ + 0.19 - drawerOffset;
        drawerCanMesh.position.set(cabinetX, 0.98, cabinetZ - 0.3 - drawerOffset);
        if (Math.abs(drawerOffset - drawerTarget) < 0.0001) {
          drawerAnimating = false;
          drawerLoot.done = !drawerOpen || drawerLootCollected;
          drawerCanMesh.visible = drawerOpen && !drawerLootCollected;
        }
      }

      if (safeDoorAnimating) {
        const dir = Math.sign(safeDoorTarget - safeDoorAngle);
        safeDoorAngle += dir * dt * 1.8;
        if ((dir > 0 && safeDoorAngle >= safeDoorTarget) || (dir < 0 && safeDoorAngle <= safeDoorTarget)) {
          safeDoorAngle = safeDoorTarget;
          safeDoorAnimating = false;
          if (Math.abs(safeDoorAngle) < 0.01) safeDoor.done = false;
          else {
            safeDoorCollider.active = false;
            const i = solids.indexOf(safeDoorMesh);
            if (i >= 0) solids.splice(i, 1);
          }
        }
        safeDoorPivot.rotation.y = safeDoorAngle;
        updateSafeDoorCollider();
      }

      if (opening) {
        doorAngle = Math.min(doorTargetAngle, doorAngle + dt * 1.8);
        doorPivot.rotation.y = doorAngle;
        updateDoorCollider();
        if (doorAngle >= doorTargetAngle) {
          opening = false;
          doorCollider.active = false;
          const i = solids.indexOf(doorMesh);
          if (i >= 0) solids.splice(i, 1);
        }
      }
    },
  };
}
