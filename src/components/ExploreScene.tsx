import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { ROUTE, streetLevel } from '../three/route';
import { buildStationScene } from '../three/stationScenes';
import type { HotspotDef, HotspotKind } from '../data/exploration';

const KIND_COLORS: Record<HotspotKind, number> = {
  investigate: 0xc5a875, // warm gold
  pickup: 0x7fa88f,      // jade
  puzzle: 0xa93d32,      // cinnabar
};

interface ExploreSceneProps {
  stationId: string;
  stationIndex: number;
  title: string;
  hotspots: HotspotDef[];
  /** hotspot ids already consumed (picked up / one-shot used) */
  consumed: Set<string>;
  /** puzzle ids already solved — their puzzle hotspots render dimmed */
  solvedPuzzles: Set<string>;
  onHotspot: (hotspot: HotspotDef) => void;
  onClose: () => void;
}

export default function ExploreScene({ stationIndex, title, hotspots, consumed, solvedPuzzles, onHotspot, onClose }: ExploreSceneProps) {
  const host = useRef<HTMLDivElement>(null);
  const callback = useRef(onHotspot);
  const closeCallback = useRef(onClose);
  const hotspotButtons = useRef<Array<HTMLButtonElement | null>>([]);
  callback.current = onHotspot;
  closeCallback.current = onClose;
  // Keep latest hotspot/consumed state for the 3D loop without re-creating the scene.
  const live = useRef({ hotspots, consumed, solvedPuzzles });
  live.current = { hotspots, consumed, solvedPuzzles };

  const stationPoint = useMemo(() => {
    const [x, z] = ROUTE[Math.max(0, Math.min(ROUTE.length - 1, stationIndex))];
    return { x, z, y: streetLevel(x, z) };
  }, [stationIndex]);

  const focusHotspot = (index: number) => {
    const buttons = hotspotButtons.current;
    if (!buttons.length) return;
    buttons[(index + buttons.length) % buttons.length]?.focus();
  };

  const onHotspotKeyDown = (event: React.KeyboardEvent, index: number) => {
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') { event.preventDefault(); focusHotspot(index + 1); }
    else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') { event.preventDefault(); focusHotspot(index - 1); }
    else if (event.key === 'Escape') { event.preventDefault(); closeCallback.current(); }
  };

  useEffect(() => {
    if (!host.current) return;
    const element = host.current;
    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#131a1c');
    scene.fog = new THREE.FogExp2('#131a1c', 0.042);
    const camera = new THREE.PerspectiveCamera(46, 1, 0.1, 100);
    const { x: sx, z: sz, y: sy } = stationPoint;
    // Camera pulls in close to the station: the scene itself is the gameplay.
    camera.position.set(sx + 1.15, sy + 1.72, sz + 6.3);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch {
      element.classList.add('model-unavailable');
      return () => { element.classList.remove('model-unavailable'); };
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    element.appendChild(renderer.domElement);

    scene.add(new THREE.HemisphereLight('#8fa39b', '#14181a', 1.05));
    const moon = new THREE.DirectionalLight('#9fb4ac', 1.5);
    moon.position.set(sx - 6, 10, sz + 4);
    moon.castShadow = true;
    moon.shadow.mapSize.set(1024, 1024);
    moon.shadow.camera.left = -8;
    moon.shadow.camera.right = 8;
    moon.shadow.camera.top = 8;
    moon.shadow.camera.bottom = -8;
    moon.shadow.camera.far = 30;
    moon.shadow.bias = -0.0006;
    moon.target.position.set(sx, sy, sz);
    scene.add(moon);
    scene.add(moon.target);
    // Warm lantern glow at the station so hotspots read in the dark.
    const lampLight = new THREE.PointLight('#c98a3e', 26, 10.5, 2);
    lampLight.position.set(sx, sy + 2.2, sz);
    scene.add(lampLight);

    // Ground disc around the station.
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(14, 40),
      new THREE.MeshStandardMaterial({ color: '#191e1e', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(sx, sy - 0.12, sz);
    ground.receiveShadow = true;
    scene.add(ground);

    // Modeled set for this station (see src/three/stationScenes.ts):
    // each of the twelve stations has its own built space instead of
    // the old shared grey-house silhouettes.
    const updateStation = buildStationScene(scene, stationIndex, sx, sy, sz);

    // Hotspot markers.
    type Marker = { mesh: THREE.Mesh; ring: THREE.Mesh; def: HotspotDef };
    const markers: Marker[] = [];
    const markerGroup = new THREE.Group();
    scene.add(markerGroup);
    const buildMarkers = () => {
      while (markerGroup.children.length) {
        const child = markerGroup.children.pop()!;
        markerGroup.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          const material = child.material;
          (Array.isArray(material) ? material : [material]).forEach((item) => item.dispose());
        }
      }
      markers.length = 0;
      for (const def of live.current.hotspots) {
        const isConsumed = live.current.consumed.has(def.id);
        const isSolved = def.puzzleId != null && live.current.solvedPuzzles.has(def.puzzleId);
        const dimmed = isConsumed || isSolved;
        const color = KIND_COLORS[def.kind];
        const [ox, oy, oz] = def.offset;
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.045, 12, 10),
          new THREE.MeshStandardMaterial({
            color, emissive: color, emissiveIntensity: dimmed ? 0.08 : 0.55,
            roughness: 0.3, transparent: true, opacity: dimmed ? 0.45 : 1,
          }),
        );
        mesh.position.set(sx + ox, sy + oy, sz + oz);
        mesh.userData.hotspotId = def.id;
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.09, 0.008, 8, 24),
          new THREE.MeshBasicMaterial({ color, transparent: true, opacity: dimmed ? 0.15 : 0.4 }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.copy(mesh.position);
        ring.position.y -= 0.07;
        markerGroup.add(mesh);
        markerGroup.add(ring);
        markers.push({ mesh, ring, def });
      }
    };
    buildMarkers();

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(sx, sy + 1.25, sz);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 2.5;
    controls.maxDistance = 13;
    controls.maxPolarAngle = 1.52;
    controls.minPolarAngle = 0.95;
    // Keep the painted backdrop behind the set: a held cinematic shot,
    // not a free orbit around a white model.
    controls.minAzimuthAngle = -0.62;
    controls.maxAzimuthAngle = 0.95;
    controls.enablePan = false; // keep the player at this station; no wandering off
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let hovered: Marker | null = null;

    const pick = (clientX: number, clientY: number): Marker | null => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const meshes = markers.map((m) => m.mesh);
      const hit = raycaster.intersectObjects(meshes)[0];
      if (!hit) return null;
      return markers.find((m) => m.mesh === hit.object) ?? null;
    };

    const setHovered = (marker: Marker | null) => {
      if (hovered === marker) return;
      if (hovered) {
        const mat = hovered.mesh.material as THREE.MeshStandardMaterial;
        const dimmed = live.current.consumed.has(hovered.def.id);
        mat.emissiveIntensity = dimmed ? 0.12 : 0.75;
        renderer.domElement.style.cursor = '';
      }
      hovered = marker;
      if (hovered) {
        (hovered.mesh.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.6;
        renderer.domElement.style.cursor = 'pointer';
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      // Distinguish tap from orbit-drag: only treat as a tap if the pointer
      // barely moved between down and up.
      const startX = event.clientX;
      const startY = event.clientY;
      const onUp = (up: PointerEvent) => {
        renderer.domElement.removeEventListener('pointerup', onUp);
        if (Math.hypot(up.clientX - startX, up.clientY - startY) > 9) return;
        const marker = pick(up.clientX, up.clientY);
        if (marker) callback.current(marker.def);
      };
      renderer.domElement.addEventListener('pointerup', onUp);
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const onPointerMove = (event: PointerEvent) => {
      if (coarsePointer) return; // no hover on touch
      setHovered(pick(event.clientX, event.clientY));
    };
    renderer.domElement.addEventListener('pointermove', onPointerMove);

    const resize = new ResizeObserver(() => {
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    });
    resize.observe(element);

    let frame = 0;
    let lastFrame = 0;
    let animation = 0;
    let lastConsumedSize = -1;
    let lastSolvedSize = -1;
    const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.explore-hotspot-button'));
    const projected = new THREE.Vector3();
    let lastInteract = 0;
    renderer.domElement.addEventListener('pointerdown', () => { lastInteract = performance.now(); });
    renderer.domElement.addEventListener('wheel', () => { lastInteract = performance.now(); }, { passive: true });
    const render = (time: number) => {
      animation = requestAnimationFrame(render);
      if (time - lastFrame < 33) return;
      lastFrame = time;
      if (!reduceMotion) {
        frame += 0.016;
        updateStation(frame);
        // Lantern light breathes and occasionally stutters.
        lampLight.intensity = 26 + Math.sin(frame * 7.3) * 2 + (Math.sin(frame * 2.1) > 0.985 ? -7 : 0);
        // Idle camera drift: slow push-in and sway, like a video shot.
        // Any touch takes over instantly and holds for a few seconds.
        if (performance.now() - lastInteract > 3500) {
          const azimuth = Math.sin(frame * 0.11) * 0.16;
          const polar = 1.42 + Math.sin(frame * 0.07) * 0.035;
          const radius = 6.6 + Math.sin(frame * 0.05) * 0.5;
          camera.position.set(
            sx + Math.sin(azimuth) * Math.sin(polar) * radius + 0.55,
            sy + Math.cos(polar) * radius + 1.05,
            sz + Math.cos(azimuth) * Math.sin(polar) * radius,
          );
        }
      }
      controls.update();
      // Rebuild markers when consumed/solved sets change (React state lives outside).
      if (live.current.consumed.size !== lastConsumedSize || live.current.solvedPuzzles.size !== lastSolvedSize) {
        lastConsumedSize = live.current.consumed.size;
        lastSolvedSize = live.current.solvedPuzzles.size;
        buildMarkers();
        if (hovered && !markers.includes(hovered)) setHovered(null);
      }
      const width = element.clientWidth;
      const height = element.clientHeight;
      markers.forEach((marker) => {
        const isActive = hovered === marker;
        const dimmed = live.current.consumed.has(marker.def.id)
          || (marker.def.puzzleId != null && live.current.solvedPuzzles.has(marker.def.puzzleId));
        if (!reduceMotion && !dimmed) {
          marker.mesh.position.y += Math.sin(frame * 2 + marker.mesh.position.x * 3) * 0.0016;
          const s = 1 + (isActive ? 0.35 : Math.sin(frame * 2.4) * 0.08);
          marker.mesh.scale.setScalar(s);
        } else {
          marker.mesh.scale.setScalar(isActive ? 1.35 : 1);
        }
        if (!reduceMotion && !dimmed) {
          (marker.ring.material as THREE.MeshBasicMaterial).opacity = 0.55 + Math.sin(frame * 2.4) * 0.18;
        }
      });
      // Keep the keyboard/screen-reader buttons aligned with their 3D markers.
      // Positions are rounded and only written when they move ≥1px, so the
      // buttons stay stable enough to click (and don't jitter for users).
      const btns = buttons();
      markers.forEach((marker, index) => {
        const button = btns[index];
        if (!button || !width || !height) return;
        projected.copy(marker.mesh.position).project(camera);
        if (projected.z > 1) {
          if (button.style.display !== 'none') button.style.display = 'none';
        } else {
          const left = Math.round((projected.x * 0.5 + 0.5) * width);
          const top = Math.round((-projected.y * 0.5 + 0.5) * height);
          if (button.style.display === 'none') button.style.display = '';
          if (button.dataset.px !== `${left},${top}`) {
            button.dataset.px = `${left},${top}`;
            button.style.left = `${left}px`;
            button.style.top = `${top}px`;
          }
        }
      });
      renderer.render(scene, camera);
    };
    render(34);

    return () => {
      cancelAnimationFrame(animation);
      resize.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      renderer.dispose();
      // Force-release the WebGL context: dispose() alone leaves the context
      // alive until GC, and repeated open/close hits the browser's context limit.
      const gl = renderer.getContext() as WebGLRenderingContext | null;
      const loseExt = gl?.getExtension('WEBGL_lose_context') as { loseContext(): void } | null;
      loseExt?.loseContext();
      scene.traverse((object) => {
        if (object instanceof THREE.Mesh) {
          object.geometry.dispose();
          const material = object.material;
          (Array.isArray(material) ? material : [material]).forEach((item) => item.dispose());
        }
      });
      renderer.domElement.remove();
    };
  }, [stationIndex, stationPoint]);

  return (
    <div className="explore-scene" ref={host} role="group" aria-label={`${title}的可探索三维现场`}>
      {hotspots.map((hotspot, index) => {
        const dimmed = consumed.has(hotspot.id)
          || (hotspot.puzzleId != null && solvedPuzzles.has(hotspot.puzzleId));
        return (
          <button
            key={hotspot.id}
            type="button"
            ref={(element) => { hotspotButtons.current[index] = element; }}
            className={`explore-hotspot-button kind-${hotspot.kind}${dimmed ? ' is-dimmed' : ''}`}
            aria-label={`${hotspot.kind === 'pickup' ? '拾取' : hotspot.kind === 'puzzle' ? '解谜' : '调查'}：${hotspot.label}${dimmed ? '（已处理）' : ''}`}
            title={hotspot.label}
            onClick={() => callback.current(hotspot)}
            onKeyDown={(event) => onHotspotKeyDown(event, index)}
          >
            <span aria-hidden="true" className="hotspot-dot" />
            <span className="hotspot-label">{hotspot.label}</span>
          </button>
        );
      })}
      <span className="explore-hint" aria-hidden="true">拖动环视 · 点击发光处调查</span>
    </div>
  );
}
