import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const TARGET_HEIGHT = 1.75;   // metres, models are rescaled to this
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Loads a rigged character (.glb), scales it to human height, and wires up animations.
 *
 * Animation clips are matched by name (case-insensitive): idle, walk, sprint/run, crouch.
 * The clip names found in the file are printed to the browser console, so if a clip is not
 * picked up you can see what it is called and add it to the matching below.
 *
 * Returns { group, update(dt, speed, sprinting, crouching, crouchAmount), clipNames }.
 * `group` is what you position and rotate: its local forward is -Z, like the box character.
 */
export async function loadCharacter(url, { flip = false } = {}) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene;

  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    o.frustumCulled = false;   // skinned meshes can be wrongly culled by their bind-pose bounds
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (m && m.isMeshStandardMaterial) { m.metalness = 0; m.roughness = 0.9; }  // matte, fits the lighting
    }
  });

  // Scale to a human height, stand on the floor, centre on the origin
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const h = box.max.y - box.min.y;
  root.scale.multiplyScalar(h > 0 ? TARGET_HEIGHT / h : 1);
  root.updateMatrixWorld(true);
  box.setFromObject(root);
  const c = box.getCenter(new THREE.Vector3());
  root.position.set(-c.x, -box.min.y, -c.z);

  // glTF models face +Z but our characters face -Z, so turn the model around.
  // If the character walks backwards, open the page with ?flip to undo this.
  const holder = new THREE.Group();
  holder.rotation.y = flip ? 0 : Math.PI;
  holder.add(root);
  const group = new THREE.Group();
  group.add(holder);

  // Animations
  const clips = gltf.animations;
  const clipNames = clips.map((cl) => cl.name);
  console.log(`[character] ${url} animations:`, clipNames);
  const mixer = new THREE.AnimationMixer(root);
  const find = (re) => clips.find((cl) => re.test(cl.name));
  const make = (clip) => (clip ? mixer.clipAction(clip) : null);
  const actions = {
    idle: make(find(/idle/i) || clips[0]),
    walk: make(find(/walk/i)),
    run: make(find(/sprint|run/i)),
    crouch: make(find(/crouch/i)),
  };

  let current = null;
  function play(next, fade = 0.2) {
    if (!next || next === current) return;
    next.reset().fadeIn(fade).play();
    if (current) current.fadeOut(fade);
    current = next;
  }

  return {
    group,
    clipNames,
    update(dt, speed, sprinting, crouching, crouchAmount) {
      const moving = speed > 0.3;
      let want = actions.idle;
      if (crouching) want = actions.crouch || (moving ? actions.walk : actions.idle) || actions.idle;
      else if (moving) want = (sprinting && actions.run) || actions.walk || actions.idle;
      play(want);

      // Match playback speed to movement speed so the feet don't slide
      if (want && want === actions.walk) want.timeScale = clamp(speed / 2.3, 0.6, 1.6);
      else if (want && want === actions.run) want.timeScale = clamp(speed / 4.8, 0.7, 1.3);
      else if (want) want.timeScale = 1;

      // No crouch animation in the file: squash slightly so crouching is still visible
      holder.scale.y = actions.crouch ? 1 : 1 - crouchAmount * 0.2;
      mixer.update(dt);
    },
  };
}
