"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Where the story is, 0..1, written by the scroll trigger and read every frame. */
export interface Progress {
  current: number;
}

const GOLD = 0xffbe4c;
const SKY = 0x7dc4ff;
const INK = 0x343433;
const VIOLET = 0x5f5de7;
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const LANES: { name: string; y: number }[] = [
  { name: "Ethereum", y: 1.6 },
  { name: "Base", y: 0 },
  { name: "Unichain", y: -1.6 },
];
/** HTML labels, placed by projecting a point of the scene to the screen. */
const LABELS: { text: string; at: [number, number, number]; violet?: boolean }[] = [
  ...LANES.map((l) => ({ text: l.name, at: [-4.5, l.y + 0.98, 0] as [number, number, number] })),
  { text: "Reactive · Lasna", at: [0, -2.05, 0], violet: true },
  { text: "Pledge contract", at: [5, 2.15, 0] },
  { text: "The cause", at: [5, -2.15, 0] },
];

/**
 * Gifts run along three chain lanes into Lasna's ring, a callback leaves for the pledge on Base and the match lands on the
 * cause. Every position is a pure function of `progress`, so scrolling back plays it backwards. Plain three.js, loaded only
 * on this page; the canvas is decorative (the steps beside it say the same in words).
 */
export default function ReactiveScene({ progress, onFail }: { progress: Progress; onFail: () => void }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    } catch {
      onFail();
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.domElement.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    el.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
    scene.add(new THREE.AmbientLight(0xffffff, 1.2));
    const sun = new THREE.DirectionalLight(0xffffff, 2.2);
    sun.position.set(3, 6, 9);
    scene.add(sun);

    const disposables: { dispose(): void }[] = [];
    // three flat tones, like the flat illustrations everywhere else on the site
    const ramp = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat);
    ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
    ramp.needsUpdate = true;
    disposables.push(ramp);
    const toon = (color: number, extra: THREE.MeshToonMaterialParameters = {}) => {
      const m = new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
      disposables.push(m);
      return m;
    };
    const inkMat = new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide });
    disposables.push(inkMat);
    const geo = <T extends THREE.BufferGeometry>(g: T) => (disposables.push(g), g);
    /** Adds a mesh; `outline` wraps it in the ink line every illustration on the site has (an inverted, slightly larger hull). */
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0, outline = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      if (outline) {
        const hull = new THREE.Mesh(g, inkMat);
        hull.scale.setScalar(outline);
        mesh.add(hull);
      }
      scene.add(mesh);
      return mesh;
    };

    const laneGeo = geo(new THREE.BoxGeometry(4.7, 0.1, 0.7));
    const laneMat = toon(0xd6cdbf);
    LANES.forEach((l) => add(laneGeo, laneMat, -3.45, l.y, 0));
    const coinGeo = geo(new THREE.CylinderGeometry(0.42, 0.42, 0.14, 48).rotateX(Math.PI / 2));
    const goldMat = toon(GOLD);
    const skyMat = toon(SKY);
    const coins = LANES.map((l) => add(coinGeo, goldMat, -5.5, l.y + 0.3, 0.1, 1.12));

    // Reactive: a violet ring with a glowing core
    const ring = add(geo(new THREE.TorusGeometry(1.25, 0.2, 20, 80)), toon(VIOLET), 0, 0, 0, 1.1);
    const coreMat = toon(SKY, { emissive: SKY, emissiveIntensity: 0.25 });
    const core = add(geo(new THREE.SphereGeometry(0.42, 32, 32)), coreMat, 0, 0, 0, 1.12);

    const plate = geo(new RoundedBoxGeometry(2.3, 1, 0.3, 4, 0.14));
    const pledgePlate = add(plate, toon(0xffffff), 5, 1.4, 0, 1.05);
    const causePlate = add(plate, toon(0xfff3d6), 5, -1.4, 0, 1.05);
    const pulse = add(
      geo(new THREE.SphereGeometry(0.17, 20, 20)),
      toon(VIOLET, { emissive: VIOLET, emissiveIntensity: 0.8 }),
      0,
      0,
      0.3,
    );
    const match = add(coinGeo, skyMat, 5, 1.4, 0.4, 1.12);

    const labels = Array.from(el.querySelectorAll<HTMLElement>("[data-label]"));
    const v = new THREE.Vector3();
    const place = () => {
      LABELS.forEach((l, i) => {
        v.set(...l.at).project(camera);
        const node = labels[i];
        if (!node) return;
        node.style.left = `${((v.x + 1) / 2) * 100}%`;
        node.style.top = `${((1 - v.y) / 2) * 100}%`;
      });
    };

    const resize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // keep the whole scene (about 12.6 units wide) in frame on narrow screens
      camera.position.set(0, 0.4, 12.5 * Math.max(1, 14.4 / (7.17 * camera.aspect)));
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      place();
    };
    const ro = new ResizeObserver(resize);
    ro.observe(el);
    resize();

    let smooth = 0;
    let spin = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      smooth += (progress.current - smooth) * (1 - Math.exp(-7 * dt));
      const p = smooth;
      spin += dt * (0.3 + 1.6 * Math.sin(clamp((p - 0.25) / 0.25) * Math.PI));

      // 1. gifts run along the lanes into the ring
      coins.forEach((c, i) => {
        const t = clamp((p / 0.25) * 1.35 - i * 0.18);
        c.position.x = lerp(-5.5, -1.25, ease(t));
        c.rotation.y = t * Math.PI * 4;
        c.visible = t < 0.98;
      });
      // 2. Lasna sees them: the ring pulses
      const pu = Math.sin(clamp((p - 0.25) / 0.25) * Math.PI);
      ring.rotation.z = spin;
      ring.scale.setScalar(1 + 0.12 * pu);
      coreMat.emissiveIntensity = 0.25 + 1.3 * pu;
      core.scale.setScalar(1 + 0.2 * pu);
      // 3. a callback leaves for the pledge
      const t3 = clamp((p - 0.5) / 0.25);
      pulse.visible = t3 > 0 && t3 < 1;
      pulse.position.set(
        (1 - t3) ** 2 * 1.1 + 2 * (1 - t3) * t3 * 2.8 + t3 ** 2 * 3.75,
        (1 - t3) ** 2 * 0.2 + 2 * (1 - t3) * t3 * 2.8 + t3 ** 2 * 1.4,
        0.3,
      );
      pledgePlate.scale.setScalar(1 + 0.06 * Math.sin(clamp((p - 0.72) / 0.06) * Math.PI));
      // 4. the pledge pays the cause
      const t4 = clamp((p - 0.75) / 0.25);
      match.visible = t4 > 0;
      match.position.set(5, lerp(1.4, -1.4, ease(t4)), 0.4 + Math.sin(t4 * Math.PI) * 1.1);
      match.rotation.y = t4 * Math.PI * 4;
      causePlate.scale.setScalar(1 + 0.08 * Math.sin(clamp((t4 - 0.8) / 0.2) * Math.PI));

      renderer.render(scene, camera);
    };

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = !!e?.isIntersecting;
      renderer.setAnimationLoop(visible ? frame : null);
      if (visible) last = performance.now();
    });
    io.observe(el);
    renderer.setAnimationLoop(frame);

    return () => {
      renderer.setAnimationLoop(null);
      io.disconnect();
      ro.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [progress, onFail]);

  return (
    <div
      ref={host}
      className="relative aspect-[4/3] w-full overflow-hidden rounded-[24px] bg-stone sm:aspect-[16/9]"
      aria-hidden="true"
    >
      {LABELS.map((l) => (
        <span
          key={l.text}
          data-label
          className={`pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-chip px-1.5 py-0.5 font-mono text-[10px] shadow-sm sm:text-xs ${l.violet ? "bg-violet-pale text-violet-text" : "bg-white text-ink"}`}
        >
          {l.text}
        </span>
      ))}
    </div>
  );
}
