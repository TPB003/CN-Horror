import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, NoiseEffect } from 'postprocessing';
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
  onReachNext?: () => void;
  /** 忌值 0–3：灯语预警，焰色转青绿 */
  ji?: number;
  /** 难度灯油消耗倍率 */
  oilDrain?: number;
  quality?: 'auto' | 'high' | 'low';
  joySensitivity?: number;
}

export default function ExploreScene({ stationIndex, title, hotspots, consumed, solvedPuzzles, onHotspot, onClose, onReachNext, ji = 0, oilDrain = 1, quality = 'auto', joySensitivity = 1 }: ExploreSceneProps) {
  const liveFx = useRef({ ji, oilDrain, joySensitivity });
  liveFx.current = { ji, oilDrain, joySensitivity };
  const host = useRef<HTMLDivElement>(null);
  const callback = useRef(onHotspot);
  const closeCallback = useRef(onClose);
  const hotspotButtons = useRef<Array<HTMLButtonElement | null>>([]);
  callback.current = onHotspot;
  closeCallback.current = onClose;
  const reachCallback = useRef(onReachNext); reachCallback.current = onReachNext;
  // Keep latest hotspot/consumed state for the 3D loop without re-creating the scene.
  const live = useRef({ hotspots, consumed, solvedPuzzles });
  live.current = { hotspots, consumed, solvedPuzzles };

  const stationPoint = useMemo(() => {
    const [rx, rz] = ROUTE[Math.max(0, Math.min(ROUTE.length - 1, stationIndex))];
    const x = rx * 2.4; const z = rz * 2.4;
    return { x, z, y: streetLevel(rx, rz) };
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
    camera.position.set(sx, sy + 1.62, sz + 5.6);
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'low-power' });
    } catch {
      element.classList.add('model-unavailable');
      return () => { element.classList.remove('model-unavailable'); };
    }
    renderer.setPixelRatio(quality === 'low' ? 1 : Math.min(window.devicePixelRatio || 1, quality === 'high' ? 2 : 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    element.appendChild(renderer.domElement);
    // 后期光影（学 Lynn 帖：别从零写光影，用 postprocessing）
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new EffectPass(camera,
      new BloomEffect({ intensity: 0.55, luminanceThreshold: 0.55 }),
      new VignetteEffect({ darkness: 0.72, offset: 0.28 }),
      new NoiseEffect({ premultiply: true }),
    ));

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
    lampLight.position.set(sx + 0.35, sy + 1.35, sz + 5.2);
    scene.add(lampLight);

    // 风吹纸钱：忌值越高飘得越密越急（灯语预警的视觉层）
    const paperCount = 90;
    const paperPos = new Float32Array(paperCount * 3);
    for (let i = 0; i < paperCount; i += 1) {
      paperPos[i * 3] = sx + (Math.random() - 0.5) * 14;
      paperPos[i * 3 + 1] = sy + Math.random() * 5;
      paperPos[i * 3 + 2] = sz + (Math.random() - 0.5) * 14;
    }
    const paperGeo = new THREE.BufferGeometry();
    paperGeo.setAttribute('position', new THREE.BufferAttribute(paperPos, 3));
    const paperMoney = new THREE.Points(paperGeo, new THREE.PointsMaterial({
      color: '#cbbd93', size: 0.07, transparent: true, opacity: 0.55, depthWrite: false,
    }));
    scene.add(paperMoney);

    // Ground disc around the station.
    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(46, 40),
      new THREE.MeshStandardMaterial({ color: '#191e1e', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(sx, sy - 0.12, sz);
    ground.receiveShadow = true;
    scene.add(ground);

    // Modeled set for this station (see src/three/stationScenes.ts):
    // each of the twelve stations has its own built space instead of
    // the old shared grey-house silhouettes.
    // 连通老街：12 站全部建在同一条街上，沿路线排布，走过去就到下一站
    const updates = ROUTE.map(([rx, rz], i) =>
      Math.abs(i - stationIndex) <= 2
        ? buildStationScene(scene, i, rx * 2.4, streetLevel(rx, rz), rz * 2.4)
        : () => {});
    const updateStation = (t: number) => updates.forEach((u) => u(t));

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

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
    // 第一人称行走：拖动转头，WASD/方向键/虚拟摇杆移动，提灯跟随。
    const player = { x: sx, z: sz + 5.6, yaw: 0, pitch: -0.06, bob: 0 };
    let lanternOil = 100; // 灯油：随时间烧，查热点添油；油低光缩、心跳压迫（多模型共识）
    const keys = new Set<string>();
    const onKeyDown = (e: KeyboardEvent) => { keys.add(e.key.toLowerCase()); };
    const onKeyUp = (e: KeyboardEvent) => { keys.delete(e.key.toLowerCase()); };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    let lookDrag: { id: number; x: number; y: number } | null = null;
    let joyDrag: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
    const joyEl = element.querySelector<HTMLElement>('.fp-joystick');
    const joyKnob = element.querySelector<HTMLElement>('.fp-joystick-knob');
    const onLookDown = (e: PointerEvent) => {
      const rect = element.getBoundingClientRect();
      const relX = e.clientX - rect.left;
      if (e.pointerType === 'touch' && relX < rect.width * 0.42 && e.clientY - rect.top > rect.height * 0.45) {
        joyDrag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      } else {
        lookDrag = { id: e.pointerId, x: e.clientX, y: e.clientY };
      }
    };
    const onLookMove = (e: PointerEvent) => {
      if (lookDrag && e.pointerId === lookDrag.id) {
        player.yaw -= (e.clientX - lookDrag.x) * 0.0042;
        player.pitch = Math.max(-0.65, Math.min(0.55, player.pitch - (e.clientY - lookDrag.y) * 0.0035));
        lookDrag.x = e.clientX; lookDrag.y = e.clientY;
        lastInteract = performance.now();
      } else if (joyDrag && e.pointerId === joyDrag.id) {
        joyDrag.dx = Math.max(-1, Math.min(1, ((e.clientX - joyDrag.x) / 46) * liveFx.current.joySensitivity));
        joyDrag.dy = Math.max(-1, Math.min(1, ((e.clientY - joyDrag.y) / 46) * liveFx.current.joySensitivity));
        if (joyKnob) joyKnob.style.transform = `translate(${joyDrag.dx * 26}px, ${joyDrag.dy * 26}px)`;
        lastInteract = performance.now();
      }
    };
    const onLookUp = (e: PointerEvent) => {
      if (lookDrag && e.pointerId === lookDrag.id) lookDrag = null;
      if (joyDrag && e.pointerId === joyDrag.id) {
        joyDrag = null;
        if (joyKnob) joyKnob.style.transform = '';
      }
    };
    renderer.domElement.addEventListener('pointerdown', onLookDown);
    window.addEventListener('pointermove', onLookMove);
    window.addEventListener('pointerup', onLookUp);
    void joyEl;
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
        if (marker) { lanternOil = Math.min(100, lanternOil + 28); element.classList.add('juice-flash'); setTimeout(() => element.classList.remove('juice-flash'), 260); callback.current(marker.def); }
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
      composer.setSize(width, height);
    });
    resize.observe(element);

    let frame = 0;
    let lastFrame = 0;
    let animation = 0;
    let lastConsumedSize = -1;
    let lastSolvedSize = -1;
    const buttons = () => Array.from(element.querySelectorAll<HTMLButtonElement>('.explore-hotspot-button'));
    const projected = new THREE.Vector3();
    let lastInteract = 0; void lastInteract;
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
        lanternOil = Math.max(6, lanternOil - 0.022 * liveFx.current.oilDrain);
        // 灯语预警：忌值越高焰色越青绿，抖动越急
        lampLight.color.set(['#c98a3e', '#b8a04a', '#7fae7a', '#4fd8a8'][Math.min(3, liveFx.current.ji)]);
        const pp = paperGeo.attributes.position as THREE.BufferAttribute;
        const fall = 0.008 + liveFx.current.ji * 0.006;
        for (let i = 0; i < paperCount; i += 1) {
          let y = pp.getY(i) - fall;
          if (y < sy - 0.1) y = sy + 5;
          pp.setY(i, y);
          pp.setX(i, pp.getX(i) + Math.sin(frame * 1.7 + i) * 0.004);
        }
        pp.needsUpdate = true;
        (paperMoney.material as THREE.PointsMaterial).opacity = 0.35 + liveFx.current.ji * 0.18;
        const oilScale = 0.25 + (lanternOil / 100) * 0.75;
        lampLight.intensity = (26 * oilScale) + Math.sin(frame * 7.3) * 2 + (Math.sin(frame * (lanternOil < 30 ? 13 : 2.1)) > 0.985 ? -7 : 0);
        lampLight.distance = 4 + oilScale * 7;
        const fill = element.querySelector<HTMLElement>('.lantern-fill');
        if (fill) fill.style.height = `${lanternOil}%`;
        element.classList.toggle('oil-low', lanternOil < 30);
        // 行走：速度 1.9 m/s，活动范围巷内 x±3.4 / z -3.2..+6.2（相对站心）
        let mx = 0; let mz = 0;
        if (keys.has('w') || keys.has('arrowup')) mz -= 1;
        if (keys.has('s') || keys.has('arrowdown')) mz += 1;
        if (keys.has('a') || keys.has('arrowleft')) mx -= 1;
        if (keys.has('d') || keys.has('arrowright')) mx += 1;
        if (joyDrag) { mx += joyDrag.dx; mz += joyDrag.dy; }
        const mag = Math.hypot(mx, mz);
        if (mag > 0.08) {
          const sp = 1.9 * 0.033 / Math.max(1, mag);
          const sin = Math.sin(player.yaw); const cos = Math.cos(player.yaw);
          // 前进 = 镜头朝向 (-sin yaw, -cos yaw)；右移 = (cos yaw, -sin yaw)
          player.x += (mz * sin + mx * cos) * sp;
          player.z += (mz * cos - mx * sin) * sp;
          player.x = Math.max(-19, Math.min(19, player.x));
          player.z = Math.max(-17, Math.min(19, player.z));
          // 碰撞：不能穿过场景里的物件（热点物件半径 0.5m 推开）
          for (const m of markers) {
            const dx = player.x - m.mesh.position.x;
            const dz = player.z - m.mesh.position.z;
            const d = Math.hypot(dx, dz);
            if (d > 0.001 && d < 0.5) {
              player.x = m.mesh.position.x + (dx / d) * 0.5;
              player.z = m.mesh.position.z + (dz / d) * 0.5;
            }
          }
          player.bob += 0.24;
          if (stationIndex < ROUTE.length - 1) {
            const [nx, nz] = ROUTE[stationIndex + 1];
            if (Math.hypot(player.x - nx * 2.4, player.z - nz * 2.4) < 2.6) reachCallback.current?.();
          }
          lastInteract = performance.now();
        }
        const bobY = Math.sin(player.bob) * 0.035;
        camera.position.set(player.x, sy + 1.62 + bobY, player.z);
        camera.rotation.order = 'YXZ';
        camera.rotation.y = player.yaw;
        camera.rotation.x = player.pitch;
        // 提灯在手边晃
        lampLight.position.set(
          player.x + Math.cos(player.yaw) * 0.38,
          sy + 1.32 + Math.sin(player.bob * 0.5) * 0.03,
          player.z - Math.sin(player.yaw) * 0.38,
        );
      }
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
      composer.render();
    };
    render(34);

    return () => {
      cancelAnimationFrame(animation);
      resize.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('pointermove', onLookMove);
      window.removeEventListener('pointerup', onLookUp);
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
      <span className="explore-hint" aria-hidden="true">左手摇杆走 · 右手拖动看 · 走近发光处点它</span>
      <div className="fp-joystick" aria-hidden="true"><div className="fp-joystick-knob" /></div>
      <div className="lantern-hud" aria-hidden="true">灯油<div className="lantern-bar"><div className="lantern-fill" style={{ height: '100%' }} /></div></div>
    </div>
  );
}
