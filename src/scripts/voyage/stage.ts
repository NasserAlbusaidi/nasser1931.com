import * as THREE from 'three';
import { focusRadius, sphereDistance, type Body } from '../../lib/orrery';
import { streakAmount, voyageOpacity, voyagePose, type Band } from '../../lib/voyage';
import * as parts from '../orrery/bodies';
import { loadTextures } from '../orrery/textures';
import type { Payload, World } from '../orrery/types';

const FOV = 40;
const MAX_DT = 0.05;
// Same light as the hero: the look was tuned with no falloff, which physical lights give with decay 0 and π.
const LIGHT_SCALE = Math.PI;
// Where each body waits, around the sun at the origin (the Earth shader lights from there). Spread out and
// spiralling outwards, so every flight is a real trip and passes the body it leaves.
// `view` is how high the camera looks from: Saturn's ring carries the reading progress, so it is seen open.
const PLACES: Record<string, { orbit: number; angle: number; lift: number; view: number }> = {
  earth: { orbit: 16, angle: 0.35, lift: 0.6, view: 0.18 },
  mars: { orbit: 26, angle: 1.15, lift: -0.8, view: 0.18 },
  notes: { orbit: 35, angle: 1.95, lift: 0.9, view: 0.18 },
  saturn: { orbit: 46, angle: 2.75, lift: -0.5, view: 0.7 },
};
// The camera stands this far (radians) off the line to the sun: a mostly lit disc, the sun out of frame.
const SUN_OFFSET = 0.9;
// The body sits this share of the way across the screen, as wide as these shares of the viewport allow.
const BODY_X = 0.74;
const BODY_HEIGHT = 0.4;
const BODY_WIDTH = 0.3;
// A flight swoops up by this share of the distance flown, at its middle.
const ARC = 0.12;
const STAR_COUNT = 1100;
const STREAK_LENGTH = 26;
// How quickly the streaks follow the camera's speed, per second.
const STREAK_EASE = 8;

type Stop = { el: HTMLElement; heading: HTMLElement; body: Body; pos: THREE.Vector3; dir: THREE.Vector3; dist: number };
export type Voyage = { setActive(on: boolean): void };

const seededRandom = () => {
  let s = 1931;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
};

// A far shell of stars, plus a matching set of segments that stretch along the flight while the camera moves.
function starfield() {
  const rand = seededRandom();
  const stars = new Float32Array(STAR_COUNT * 3);
  for (let i = 0; i < STAR_COUNT; i++) {
    const r = 180 + rand() * 80;
    const t = rand() * Math.PI * 2;
    const p = Math.acos(2 * rand() - 1);
    stars.set([r * Math.sin(p) * Math.cos(t), r * Math.cos(p), r * Math.sin(p) * Math.sin(t)], i * 3);
  }
  const pointGeo = new THREE.BufferGeometry();
  pointGeo.setAttribute('position', new THREE.BufferAttribute(stars, 3));
  const points = new THREE.Points(pointGeo, new THREE.PointsMaterial({ color: 0xc9d3e6, size: 0.75, transparent: true, opacity: 0.75 }));
  const segments = new Float32Array(STAR_COUNT * 6);
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute('position', new THREE.BufferAttribute(segments, 3));
  const streakMaterial = new THREE.LineBasicMaterial({ color: 0xc9d3e6, transparent: true, opacity: 0, depthWrite: false });
  const lines = new THREE.LineSegments(lineGeo, streakMaterial);
  lines.visible = false;
  const stretch = (direction: THREE.Vector3, amount: number) => {
    lines.visible = amount > 0.01;
    if (!lines.visible) return;
    const len = STREAK_LENGTH * amount;
    for (let i = 0; i < STAR_COUNT; i++) {
      const [x, y, z] = [stars[i * 3], stars[i * 3 + 1], stars[i * 3 + 2]];
      segments.set([x, y, z, x - direction.x * len, y - direction.y * len, z - direction.z * len], i * 6);
    }
    lineGeo.attributes.position.needsUpdate = true;
    streakMaterial.opacity = 0.6 * amount;
  };
  return { points, lines, stretch };
}

// The moons the hero gives Earth (projects) and Mars (races), without labels or picking: here they are scenery.
function addMoons(anchor: THREE.Group, b: Body, moonMap: THREE.Texture, rockMap: THREE.Texture, pivots: THREE.Object3D[]) {
  b.moons.forEach((_, i) => {
    const pivot = new THREE.Group();
    pivot.rotation.set(0.25 * (i % 2 ? 1 : -1), i * 1.3, 0.15 * i);
    pivot.userData.spin = (b.key === 'earth' ? 0.9 : 0.6) / (1 + i * 0.35);
    const moon = parts.moonMesh(0.09 + (b.key === 'earth' ? 0.04 : 0), b.key === 'earth' ? moonMap : rockMap);
    moon.position.set(b.radius + 0.45 + i * 0.26, 0, 0);
    pivot.add(moon);
    anchor.add(pivot);
    pivots.push(pivot);
  });
}

/**
 * Builds the voyage scene in `layer` and returns its switch. Rejects (after cleaning up) if WebGL or a texture
 * fails, so the page keeps its still markers. `onLost` runs if the WebGL context is lost later.
 */
export async function startVoyage(layer: HTMLElement, content: HTMLElement, payload: Payload, onLost: () => void): Promise<Voyage> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  const controller = new AbortController();
  const { signal } = controller;
  try {
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    renderer.setClearColor(0x000000, 0);
    const canvas = renderer.domElement;
    layer.append(canvas);
    const t = await loadTextures(payload.textures, renderer.capabilities.getMaxAnisotropy());

    const world: World = { scene: new THREE.Scene(), anchors: [], pickables: [], labels: [], spinners: [], orbitLines: [] };
    const { scene } = world;
    scene.add(new THREE.AmbientLight(0xffffff, 0.08 * LIGHT_SCALE));
    scene.add(new THREE.PointLight(0xfff1dc, 2.85 * LIGHT_SCALE, 0, 0));
    const sky = starfield();
    scene.add(sky.points, sky.lines);
    const glow = parts.glowTexture();
    const pivots: THREE.Object3D[] = [];
    const sunBody = payload.bodies.find((b) => b.kind === 'sun');
    if (sunBody) {
      const sunAnchor = new THREE.Group();
      parts.sun(world, sunAnchor, sunBody, t, glow);
      scene.add(sunAnchor);
    }

    const stops: Stop[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('[data-voyage-stop]')) {
      const body = payload.bodies.find((b) => b.key === el.dataset.voyageStop);
      const place = body && PLACES[body.key];
      const heading = el.querySelector<HTMLElement>('.planet-heading');
      if (!body || !place || !heading) continue;
      const anchor = new THREE.Group();
      const pos = new THREE.Vector3(Math.cos(place.angle) * place.orbit, place.lift, Math.sin(place.angle) * place.orbit);
      anchor.position.copy(pos);
      parts.body(world, anchor, body, t, glow);
      addMoons(anchor, body, t.moon, t.rock, pivots);
      scene.add(anchor);
      const toSun = pos.clone().negate().setY(0).normalize();
      const dir = toSun.applyAxisAngle(new THREE.Vector3(0, 1, 0), SUN_OFFSET).setY(place.view).normalize();
      stops.push({ el, heading, body, pos, dir, dist: 10 });
    }
    if (!stops.length) throw new Error('no homepage section is marked as a voyage stop');

    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 600);
    let width = 0;
    let height = 0;
    let bands: Band[] = [];
    let start = 0;
    let end = Infinity;
    const pageY = (el: Element) => el.getBoundingClientRect().top + scrollY;
    const measure = () => {
      width = innerWidth;
      height = innerHeight;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      const px = Math.min(BODY_HEIGHT * height, BODY_WIDTH * width) / 2;
      for (const s of stops) s.dist = sphereDistance(px, height, FOV, focusRadius(s.body));
      // A band is the room the section leaves above its heading: the body sits level with its middle.
      bands = stops.map((s) => ({ top: pageY(s.el), bottom: pageY(s.heading) }));
      start = pageY(content);
      end = content.lastElementChild ? pageY(content.lastElementChild) : Infinity;
    };

    const target = new THREE.Vector3();
    const dir = new THREE.Vector3();
    const lastCam = new THREE.Vector3();
    const velocity = new THREE.Vector3();
    let streak = 0;
    let placed = false;
    const pose = () => {
      const p = voyagePose(scrollY, height, bands);
      if (!p) return;
      const a = stops[p.from];
      const b = stops[p.to];
      target.lerpVectors(a.pos, b.pos, p.t);
      dir.lerpVectors(a.dir, b.dir, p.t).normalize();
      const dist = Math.exp(Math.log(a.dist) + (Math.log(b.dist) - Math.log(a.dist)) * p.t);
      camera.position.copy(target).addScaledVector(dir, dist);
      camera.position.y += ARC * a.pos.distanceTo(b.pos) * Math.sin(Math.PI * p.t);
      camera.lookAt(target);
      // A negative window offset moves what is drawn to the right and down.
      camera.setViewOffset(width, height, -(BODY_X - 0.5) * width, -p.shiftY, width, height);
    };

    let raf = 0;
    let active = false;
    let lost = false;
    let last = performance.now();
    const tick = (time: number) => {
      raf = 0;
      const dt = Math.min(MAX_DT, (time - last) / 1000);
      last = time;
      const opacity = voyageOpacity(scrollY, height, start, end);
      layer.style.opacity = String(opacity);
      if (opacity <= 0) return; // a scroll back into range starts it again
      for (const s of world.spinners) s.obj.rotation.y += s.speed * dt;
      for (const p of pivots) p.rotation.y += p.userData.spin * dt;
      pose();
      if (placed && dt > 0) {
        velocity.subVectors(camera.position, lastCam);
        const speed = velocity.length() / dt;
        streak += (streakAmount(speed) - streak) * (1 - Math.exp(-dt * STREAK_EASE));
        if (speed > 0) velocity.normalize();
        sky.stretch(velocity, streak);
      }
      lastCam.copy(camera.position);
      placed = true;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!active || lost || document.hidden || raf) return;
      last = performance.now();
      raf = requestAnimationFrame(tick);
    };
    const sleep = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    addEventListener('scroll', wake, { passive: true, signal });
    document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()), { signal });
    const resizer = new ResizeObserver(() => {
      measure();
      wake();
    });
    resizer.observe(content);
    signal.addEventListener('abort', () => resizer.disconnect());
    canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      lost = true;
      sleep();
      layer.style.opacity = '0';
      console.error('Voyage: the WebGL context was lost; showing the still markers.');
      onLost();
    }, { signal });

    measure();
    return {
      setActive(on: boolean) {
        active = on;
        if (on) {
          measure();
          placed = false;
          wake();
        } else {
          sleep();
          layer.style.opacity = '0';
        }
      },
    };
  } catch (error) {
    controller.abort();
    renderer.dispose();
    renderer.domElement.remove();
    throw error;
  }
}
