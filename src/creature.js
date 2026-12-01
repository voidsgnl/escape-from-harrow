import * as THREE from 'three';

// ---- Tuning knobs: change these while playtesting ---------------------------------------
// Exported so levels.js can change the speed, sight, reaction and give-up numbers for each day.
// The values here are only the starting point; applyCreatureLevel() overwrites them.
export const CFG = {
  radius: 0.4,                                   // body radius for collision
  // Player speeds for reference: walk 2.3, crouch 1.2, sprint 4.8 (about 7 s of stamina).
  // The chase is slower than a sprint, so a head start plus the stamina lets you get away,
  // but it is much faster than walking, so you can't just stroll off.
  speed: { wander: 1.4, investigate: 2.2, chase: 4.0, chaseBlind: 3.0, search: 1.0 },
  reactTime: 0.7,                                // seconds it freezes and roars when it first spots you
  sightLit: 14,                                  // metres, player's flashlight on
  sightDark: 6,                                  // metres, flashlight off
  crouchSight: 0.6,                              // sight multiplier while crouched
  closeSense: 1.8,                               // always notices the player this close
  fov: 0.35,                                     // cos(half view angle), about 70 degrees
  catchDist: 0.85,
  loseTime: 5,                                   // seconds without sight before giving up the chase
  searchTime: 5,                                 // look-around time after a chase
  searchShort: 2.5,                              // look-around time after investigating a noise
  idleMin: 1, idleMax: 3,                        // pause at each wander waypoint
  hearThroughWalls: 0.65,                        // noise radius multiplier with no line of sight
  huntBias: 0.35,                                // chance a wander pick heads toward the player
  stuckTime: 1,                                  // seconds of no progress before repathing
  zoneMargin: 0.6,                               // waypoints this close to a safe zone are dropped
};
const EYE = 1.3;                                 // colliders shorter than this don't block sight
const PLAN_R = CFG.radius * 0.85;                // slightly under body radius so wall-hugging paths stay valid

// ---- Geometry helpers --------------------------------------------------------------------
// Does the segment (ax,az)->(bx,bz) cross the box? (slab test in the XZ plane)
function segHitsBox(ax, az, bx, bz, minX, maxX, minZ, maxZ) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  if (Math.abs(dx) < 1e-9) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let u = (minX - ax) / dx, v = (maxX - ax) / dx;
    if (u > v) { const s = u; u = v; v = s; }
    if (u > t0) t0 = u;
    if (v < t1) t1 = v;
    if (t0 > t1) return false;
  }
  if (Math.abs(dz) < 1e-9) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let u = (minZ - az) / dz, v = (maxZ - az) / dz;
    if (u > v) { const s = u; u = v; v = s; }
    if (u > t0) t0 = u;
    if (v < t1) t1 = v;
    if (t0 > t1) return false;
  }
  return true;
}

// True if nothing blocks the straight line. `r` fattens colliders (movement), `eye` ignores
// colliders shorter than that height (sight). Safe zones block movement but not sight: whether
// the creature can see into one is decided separately by the player's inSafe() state.
function segClear(ax, az, bx, bz, colliders, r, eye) {
  for (const c of colliders) {
    if (c.active === false) continue;
    if (eye !== undefined && (c.zone || c.top < eye)) continue;
    if (segHitsBox(ax, az, bx, bz, c.minX - r, c.maxX + r, c.minZ - r, c.maxZ + r)) return false;
  }
  return true;
}

// ---- Navigation: waypoint graph + Dijkstra ----------------------------------------------
class Nav {
  constructor(blockers, nodes) {
    this.colliders = blockers;
    this.nodes = nodes;
    const n = this.nodes.length;
    this.adj = this.nodes.map(() => []);
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = this.nodes[i], b = this.nodes[j];
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        if (d <= 14 && this.clear(a.x, a.z, b.x, b.z)) {
          this.adj[i].push({ to: j, d });
          this.adj[j].push({ to: i, d });
        }
      }
    }
  }

  clear(ax, az, bx, bz) { return segClear(ax, az, bx, bz, this.colliders, PLAN_R); }

  nearest(x, z) {
    let best = 0, bd = Infinity;
    this.nodes.forEach((n, i) => {
      const d = Math.hypot(n.x - x, n.z - z);
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  // Returns a list of {x, z} points to walk through to get from the start to the target.
  path(sx, sz, tx, tz) {
    if (this.clear(sx, sz, tx, tz)) return [{ x: tx, z: tz }];
    const N = this.nodes, n = N.length;
    const dist = new Array(n).fill(Infinity), prev = new Array(n).fill(-1), done = new Array(n).fill(false);
    for (let i = 0; i < n; i++) {
      if (this.clear(sx, sz, N[i].x, N[i].z)) dist[i] = Math.hypot(N[i].x - sx, N[i].z - sz);
    }
    for (;;) {
      let u = -1, best = Infinity;
      for (let i = 0; i < n; i++) if (!done[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0) break;
      done[u] = true;
      for (const e of this.adj[u]) {
        if (dist[u] + e.d < dist[e.to]) { dist[e.to] = dist[u] + e.d; prev[e.to] = u; }
      }
    }
    let end = -1, bestTotal = Infinity;
    for (let i = 0; i < n; i++) {
      if (dist[i] === Infinity || !this.clear(N[i].x, N[i].z, tx, tz)) continue;
      const total = dist[i] + Math.hypot(N[i].x - tx, N[i].z - tz);
      if (total < bestTotal) { bestTotal = total; end = i; }
    }
    // No valid graph route: fail closed rather than walking directly through a wall.
    if (end < 0) return [];
    const out = [{ x: tx, z: tz }];
    for (let i = end; i >= 0; i = prev[i]) out.push(N[i]);
    return out.reverse();
  }
}

// ---- Model: a tall, thin figure with long arms and glowing eyes --------------------------
function makeRig() {
  const body = new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.9 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
  const group = new THREE.Group();
  const upper = new THREE.Group();
  upper.position.set(0, 1.0, 0);
  group.add(upper);

  const mesh = (geo, mat, x, y, z, parent) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  };
  mesh(new THREE.BoxGeometry(0.34, 0.9, 0.2), body, 0, 0.45, 0, upper);          // torso
  const head = mesh(new THREE.SphereGeometry(0.13, 16, 12), body, 0, 1.05, -0.02, upper);
  head.scale.set(0.85, 1.35, 0.95);
  mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeMat, -0.05, 1.08, -0.13, upper);
  mesh(new THREE.SphereGeometry(0.022, 8, 6), eyeMat, 0.05, 1.08, -0.13, upper);

  const limb = (x, y, w, len, parent) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    mesh(new THREE.BoxGeometry(w, len, w), body, 0, -len / 2, 0, pivot);
    parent.add(pivot);
    return pivot;
  };
  return {
    group, upper, head,
    armL: limb(-0.26, 0.82, 0.07, 1.05, upper),   // arms hang almost to the knees
    armR: limb(0.26, 0.82, 0.07, 1.05, upper),
    legL: limb(-0.1, 1.0, 0.1, 1.0, group),
    legR: limb(0.1, 1.0, 0.1, 1.0, group),
  };
}

const rand = (a, b) => a + Math.random() * (b - a);

export class Creature {
  constructor(scene, world, sound) {
    this.world = world;
    this.sound = sound;

    // Safe zones act as invisible solid blocks for the creature: it cannot path into or walk
    // through them, but only while the zone is active (its lamp has fuel). Waypoints inside (or
    // right next to) a zone are dropped.
    const zones = world.safeZones || [];
    const m = CFG.zoneMargin;
    this.blockers = [
      ...world.colliders,
      ...zones.map((z) => ({ minX: z.minX, maxX: z.maxX, minZ: z.minZ, maxZ: z.maxZ, top: 99, zone: true, src: z })),
    ];
    const nodes = world.waypoints.filter(
      (n) => !zones.some((z) => n.x > z.minX - m && n.x < z.maxX + m && n.z > z.minZ - m && n.z < z.maxZ + m)
    );
    this.nav = new Nav(this.blockers, nodes);

    this.pos = new THREE.Vector3();
    this.rig = makeRig();
    scene.add(this.rig.group);
    this.active = false;   // only hunts when main.js activates it (at night)
    this.reset();
  }

  /** A zone whose lamp has gone out stops being a wall to the creature. */
  syncZones() {
    for (const b of this.blockers) if (b.zone) b.active = b.src.active !== false;
  }

  /** Start hunting just outside the player's safe room, rather than at the far end of the map. */
  activate(from) {
    this.active = true;
    this.reset(from);
  }

  /** Stop hunting and disappear (dawn). */
  deactivate() {
    this.active = false;
    this.state = 'wander';
    this.path = [];
    this.pi = 0;
    this.sees = false;
    this.speedNow = 0;
    this.rig.group.visible = false;
  }

  /** Spawn at the waiting-room entrance when the player is safe, otherwise near the player. */
  reset(from = { x: -4, z: 3 }) {
    const target = this.world.inSafe?.(from.x, from.z) ? { x: 7.2, z: 0 } : from;
    let best = this.nav.nodes[0], bd = Infinity;
    for (const n of this.nav.nodes) {
      const d = Math.hypot(n.x - target.x, n.z - target.z);
      if (d < bd) { bd = d; best = n; }
    }
    this.pos.set(best.x, 0, best.z);
    this.face = Math.atan2(-(from.x - best.x), -(from.z - best.z));
    this.state = 'wander';
    this.path = [];
    this.pi = 0;
    this.idle = 1.5;
    this.last = { x: best.x, z: best.z };
    this.loseT = 0;
    this.reactT = 0;
    this.searchT = 0;
    this.repath = 0;
    this.stuckT = 0;
    this.phase = 0;
    this.lastSin = 0;
    this.speedNow = 0;
    this.dist = 99;
    this.sees = false;
    this.caught = false;
    this.rig.group.visible = this.active;
  }

  // ---- Senses ---------------------------------------------------------------------------
  /** Called when something makes noise: footsteps, doors, and so on. */
  hear(pos, radius) {
    if (!this.active || this.caught) return;
    this.syncZones();
    if (this.world.inSafe && this.world.inSafe(pos.x, pos.z)) return;   // the safe room muffles everything
    const d = Math.hypot(pos.x - this.pos.x, pos.z - this.pos.z);
    const los = segClear(this.pos.x, this.pos.z, pos.x, pos.z, this.blockers, 0, EYE);
    if (d > radius * (los ? 1 : CFG.hearThroughWalls)) return;
    if (this.state === 'chase') {
      this.last.x = pos.x; this.last.z = pos.z;
      return;
    }
    this.last.x = pos.x; this.last.z = pos.z;
    this.goTo(pos.x, pos.z);
    this.state = 'investigate';
  }

  canSee(player, dist) {
    let range = player.lightOn ? CFG.sightLit : CFG.sightDark;
    if (player.crouch > 0.5) range *= CFG.crouchSight;
    if (dist > range) return false;
    if (dist > CFG.closeSense) {
      const fx = -Math.sin(this.face), fz = -Math.cos(this.face);
      const nx = (player.pos.x - this.pos.x) / dist, nz = (player.pos.z - this.pos.z) / dist;
      if (fx * nx + fz * nz < CFG.fov) return false;
    }
    return segClear(this.pos.x, this.pos.z, player.pos.x, player.pos.z, this.blockers, 0, EYE);
  }

  // ---- Movement -------------------------------------------------------------------------
  goTo(x, z) {
    this.path = this.nav.path(this.pos.x, this.pos.z, x, z);
    this.pi = 0;
    this.stuckT = 0;
  }

  collide() {
    const p = this.pos, R = CFG.radius;
    for (const c of this.blockers) {
      if (c.active === false) continue;
      const cx = Math.max(c.minX, Math.min(c.maxX, p.x)), cz = Math.max(c.minZ, Math.min(c.maxZ, p.z));
      const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      if (d2 > 1e-8) {
        const d = Math.sqrt(d2), push = R - d;
        p.x += (dx / d) * push;
        p.z += (dz / d) * push;
      } else {
        // Embedded at the rectangle centre: push out along the nearest face.
        const left = Math.abs(p.x - c.minX), right = Math.abs(c.maxX - p.x);
        const nearZ = Math.abs(p.z - c.minZ), farZ = Math.abs(c.maxZ - p.z);
        const m = Math.min(left, right, nearZ, farZ);
        if (m === left) p.x = c.minX - R;
        else if (m === right) p.x = c.maxX + R;
        else if (m === nearZ) p.z = c.minZ - R;
        else p.z = c.maxZ + R;
      }
    }
  }

  /** Walk along the current path. Returns true once the path is finished. */
  follow(dt, speed) {
    if (this.pi >= this.path.length) { this.speedNow = 0; return true; }
    const t = this.path[this.pi];
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.25) {
      this.pi++;
      if (this.pi >= this.path.length) { this.speedNow = 0; return true; }
      return false;
    }
    const m = Math.min(speed * dt, d);
    const bx = this.pos.x, bz = this.pos.z;
    this.pos.x += (dx / d) * m;
    this.pos.z += (dz / d) * m;
    this.collide();

    // Stuck detection: barely moved even though it tried to
    const moved = Math.hypot(this.pos.x - bx, this.pos.z - bz);
    if (moved < m * 0.3) this.stuckT += dt; else this.stuckT = 0;
    if (this.stuckT > CFG.stuckTime) { this.path = []; this.pi = 0; this.stuckT = 0; this.speedNow = 0; return true; }

    const target = Math.atan2(-dx, -dz);
    let diff = target - this.face;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.face += diff * (1 - Math.exp(-8 * dt));
    this.speedNow = moved / dt;
    return false;
  }

  // ---- State changes --------------------------------------------------------------------
  startChase(player) {
    this.state = 'chase';
    this.last.x = player.pos.x; this.last.z = player.pos.z;
    this.loseT = 0;
    this.repath = 0;
    this.reactT = CFG.reactTime;   // it freezes and roars for a moment: your head start
    this.sound.growl(Math.max(0.15, 1 - this.dist / 25));
  }

  enterSearch(seconds) {
    this.state = 'search';
    this.searchT = seconds;
    this.path = []; this.pi = 0;
    this.speedNow = 0;
  }

  enterWander() {
    this.state = 'wander';
    this.path = []; this.pi = 0;
    this.idle = rand(CFG.idleMin, CFG.idleMax);
  }

  pickWanderTarget(player) {
    const nodes = this.nav.nodes;
    const here = this.nav.nearest(this.pos.x, this.pos.z);
    // While the player is protected, patrol the entrance instead of wandering deeper
    // into the map. This keeps the creature near the doorway.
    if (this.world.inSafe?.(player.pos.x, player.pos.z)) {
      const entrance = this.nav.nearest(7.2, 0);
      if (here === entrance) {
        this.idle = rand(CFG.idleMin, CFG.idleMax);
        return;
      }
      this.goTo(nodes[entrance].x, nodes[entrance].z);
      return;
    }
    let idx;
    if (Math.random() < CFG.huntBias) idx = this.nav.nearest(player.pos.x, player.pos.z);
    else idx = Math.floor(Math.random() * nodes.length);
    if (idx === here && nodes.length > 1) idx = (idx + 1 + Math.floor(Math.random() * (nodes.length - 1))) % nodes.length;
    this.goTo(nodes[idx].x, nodes[idx].z);
  }

  // ---- Per-frame update -----------------------------------------------------------------
  update(dt, player) {
    if (!this.active || this.caught) return;
    this.syncZones();
    const p = player.pos;
    const safe = this.world.inSafe ? this.world.inSafe(p.x, p.z) : false;
    this.dist = Math.hypot(p.x - this.pos.x, p.z - this.pos.z);
    this.sees = !safe && this.canSee(player, this.dist);   // it can't see into the safe room
    this.speedNow = 0;

    if (this.sees && this.state !== 'chase') this.startChase(player);
    if (safe && this.state === 'chase') this.enterSearch(CFG.searchTime);   // lost you at the threshold

    switch (this.state) {
      case 'wander':
        if (this.idle > 0) {
          this.idle -= dt;
          this.face += Math.sin(this.idle * 1.3) * dt * 0.4; // slow look around while waiting
        } else {
          if (this.pi >= this.path.length) this.pickWanderTarget(player);
          if (this.follow(dt, CFG.speed.wander)) this.idle = rand(CFG.idleMin, CFG.idleMax);
        }
        break;

      case 'investigate':
        if (this.follow(dt, CFG.speed.investigate)) this.enterSearch(CFG.searchShort);
        break;

      case 'chase': {
        if (this.sees) { this.last.x = p.x; this.last.z = p.z; this.loseT = 0; }
        else this.loseT += dt;

        // First moment of the chase: it stops and turns to face you. Not if you are right on top of it.
        if (this.reactT > 0 && this.dist > 2.5) {
          this.reactT -= dt;
          let diff = Math.atan2(-(p.x - this.pos.x), -(p.z - this.pos.z)) - this.face;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          this.face += diff * (1 - Math.exp(-10 * dt));
          break;
        }

        if (this.sees && segClear(this.pos.x, this.pos.z, p.x, p.z, this.blockers, PLAN_R)) {
          this.path = [{ x: p.x, z: p.z }]; this.pi = 0;      // straight at the player
        } else {
          this.repath -= dt;
          if (this.repath <= 0 || this.pi >= this.path.length) {
            this.goTo(this.last.x, this.last.z);
            this.repath = 0.4;
          }
        }
        // Full speed while it can see you, slower while it is following your trail
        const arrived = this.follow(dt, this.sees ? CFG.speed.chase : CFG.speed.chaseBlind);
        if (!this.sees && (arrived || this.loseT > CFG.loseTime)) this.enterSearch(CFG.searchTime);

        if (this.dist < CFG.catchDist && !safe) {
          this.caught = true;
          this.state = 'caught';
          this.sound.growl(1);
        }
        break;
      }

      case 'search':
        this.searchT -= dt;
        this.face += Math.sin(this.searchT * 1.6) * dt * 1.2;  // sweep side to side
        if (this.searchT <= 0) this.enterWander();
        break;
    }

    this.animate(dt);
  }

  animate(dt) {
    const r = this.rig;
    const sp = this.speedNow;
    this.phase += sp * dt * 2.2;
    const amp = Math.min(1, sp / CFG.speed.chase) * 0.8 + (sp > 0.1 ? 0.15 : 0);
    const sw = Math.sin(this.phase) * amp;
    r.legL.rotation.x = sw;
    r.legR.rotation.x = -sw;
    r.armL.rotation.x = -sw * 0.7;
    r.armR.rotation.x = sw * 0.7;
    r.upper.rotation.x = -(this.state === 'chase' ? 0.3 : 0.05);          // lean forward when hunting
    const scanning = this.state === 'search' || (this.state === 'wander' && this.idle > 0);
    r.upper.rotation.y = scanning ? Math.sin(performance.now() / 700) * 0.6 : 0;
    r.group.position.copy(this.pos);
    r.group.rotation.y = this.face;

    // Footsteps get louder the closer it is, so you can hear it coming
    const s = Math.sin(this.phase);
    if (sp > 0.3 && Math.sign(s) !== Math.sign(this.lastSin)) {
      const v = Math.max(0, 1 - this.dist / 20);
      if (v > 0.02) this.sound.thud(v);
    }
    this.lastSin = s;
  }
}
