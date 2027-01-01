import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/**
 * 十二站场景：纸嫁衣式 2.5D —— 每站原有绘画场景图作远景，
 * 前景是可探索的程序化建模道具，材质全部带程序化纹理
 * （石墙、木纹、瓦、纸、布、石板地面），配阴影、雾、尘粒与暗角。
 * 招牌文字用 Canvas 绘制，保证可读（生成图不承担可核验文字）。
 */

type Update = (t: number) => void;

// ---- 程序化材质纹理 -----------------------------------------------------
function makeTexture(size: number, draw: (ctx: CanvasRenderingContext2D, rand: () => number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  let seed = size * 131 + 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  draw(ctx, rand);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const grain = (ctx: CanvasRenderingContext2D, rand: () => number, n: number, alpha: number, dark = true) => {
  for (let i = 0; i < n; i += 1) {
    const v = Math.floor(rand() * 70);
    ctx.fillStyle = dark ? `rgba(0,0,0,${alpha * rand()})` : `rgba(255,250,235,${alpha * rand()})`;
    ctx.fillRect(rand() * 256, rand() * 256, 1 + v / 18, 1 + v / 30);
  }
};
const TEXTURES: Record<string, THREE.Texture> = {};
function texture(kind: string): THREE.Texture {
  if (TEXTURES[kind]) return TEXTURES[kind];
  const tex = makeTexture(256, (ctx, rand) => {
    ctx.fillStyle = '#cfcfcf';
    ctx.fillRect(0, 0, 256, 256);
    if (kind === 'stone') {
      // Irregular ashlar blocks with mortar lines and damp stains.
      for (let row = 0; row < 5; row += 1) {
        let x = -rand() * 40;
        while (x < 256) {
          const w = 52 + rand() * 56;
          const shade = 168 + Math.floor(rand() * 62);
          ctx.fillStyle = `rgb(${shade},${shade},${shade - 6})`;
          ctx.fillRect(x + 2, row * 52 + 2, w - 4, 48);
          ctx.fillStyle = 'rgba(40,44,40,0.55)';
          ctx.fillRect(x, row * 52 + 50, w, 3);
          ctx.fillRect(x + w - 2, row * 52, 3, 52);
          x += w;
        }
      }
      for (let i = 0; i < 26; i += 1) {
        ctx.fillStyle = `rgba(52,64,54,${0.05 + rand() * 0.13})`;
        ctx.beginPath();
        ctx.ellipse(rand() * 256, rand() * 256, 14 + rand() * 42, 8 + rand() * 26, rand(), 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'plaster') {
      ctx.fillStyle = '#d6d2c4';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 40; i += 1) {
        ctx.fillStyle = `rgba(120,112,92,${0.05 + rand() * 0.14})`;
        ctx.beginPath();
        ctx.ellipse(rand() * 256, rand() * 256, 10 + rand() * 46, 6 + rand() * 30, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = 'rgba(70,64,52,0.5)';
      for (let i = 0; i < 7; i += 1) {
        ctx.lineWidth = 1;
        ctx.beginPath();
        let x = rand() * 256; let y = rand() * 120;
        ctx.moveTo(x, y);
        for (let j = 0; j < 6; j += 1) { x += (rand() - 0.5) * 36; y += 18 + rand() * 22; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    } else if (kind === 'wood') {
      for (let plank = 0; plank < 4; plank += 1) {
        const shade = 172 + Math.floor(rand() * 46);
        ctx.fillStyle = `rgb(${shade},${shade - 14},${shade - 34})`;
        ctx.fillRect(0, plank * 64, 256, 64);
        ctx.fillStyle = 'rgba(46,32,18,0.75)';
        ctx.fillRect(0, plank * 64 + 62, 256, 3);
        for (let i = 0; i < 22; i += 1) {
          ctx.strokeStyle = `rgba(92,64,36,${0.16 + rand() * 0.3})`;
          ctx.lineWidth = 1 + rand() * 1.6;
          ctx.beginPath();
          const y = plank * 64 + rand() * 60;
          ctx.moveTo(0, y);
          ctx.bezierCurveTo(80, y + (rand() - 0.5) * 9, 170, y + (rand() - 0.5) * 9, 256, y);
          ctx.stroke();
        }
        const kx = rand() * 256; const ky = plank * 64 + 14 + rand() * 36;
        ctx.strokeStyle = 'rgba(70,46,24,0.65)';
        for (let r = 3; r < 11; r += 3) { ctx.beginPath(); ctx.ellipse(kx, ky, r * 1.5, r, 0, 0, Math.PI * 2); ctx.stroke(); }
      }
    } else if (kind === 'tile') {
      ctx.fillStyle = '#9aa0a2';
      ctx.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 6; row += 1) {
        for (let col = 0; col < 8; col += 1) {
          const shade = 132 + Math.floor(rand() * 58);
          ctx.fillStyle = `rgb(${shade},${shade + 3},${shade + 6})`;
          ctx.beginPath();
          ctx.arc(col * 32 + 16, row * 44 + 40, 17, Math.PI, 0);
          ctx.fill();
          ctx.fillRect(col * 32, row * 44 + 38, 32, 6);
        }
      }
    } else if (kind === 'ground') {
      ctx.fillStyle = '#8f948e';
      ctx.fillRect(0, 0, 256, 256);
      for (let row = 0; row < 3; row += 1) {
        for (let col = 0; col < 3; col += 1) {
          const shade = 138 + Math.floor(rand() * 52);
          ctx.fillStyle = `rgb(${shade},${shade + 2},${shade - 4})`;
          ctx.fillRect(col * 86 + 3, row * 86 + 3, 80, 80);
        }
      }
      ctx.strokeStyle = 'rgba(38,42,38,0.8)';
      ctx.lineWidth = 5;
      for (let i = 0; i <= 3; i += 1) {
        ctx.beginPath(); ctx.moveTo(i * 86, 0); ctx.lineTo(i * 86, 256); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * 86); ctx.lineTo(256, i * 86); ctx.stroke();
      }
      for (let i = 0; i < 30; i += 1) {
        ctx.fillStyle = `rgba(50,62,50,${0.06 + rand() * 0.16})`;
        ctx.beginPath();
        ctx.ellipse(rand() * 256, rand() * 256, 8 + rand() * 30, 5 + rand() * 16, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'paper') {
      ctx.fillStyle = '#e4dcc4';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 90; i += 1) {
        ctx.strokeStyle = `rgba(160,146,112,${0.12 + rand() * 0.2})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x = rand() * 256; const y = rand() * 256;
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rand() - 0.5) * 34, y + (rand() - 0.5) * 10);
        ctx.stroke();
      }
      for (let i = 0; i < 12; i += 1) {
        ctx.fillStyle = `rgba(150,124,78,${0.05 + rand() * 0.1})`;
        ctx.beginPath();
        ctx.ellipse(rand() * 256, rand() * 256, 12 + rand() * 36, 8 + rand() * 20, rand() * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'cloth') {
      ctx.fillStyle = '#d8d8d8';
      ctx.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 256; i += 3) {
        ctx.fillStyle = i % 6 === 0 ? 'rgba(0,0,0,0.13)' : 'rgba(255,255,255,0.07)';
        ctx.fillRect(i, 0, 1, 256);
        ctx.fillRect(0, i, 256, 1);
      }
      for (let i = 0; i < 18; i += 1) {
        ctx.fillStyle = `rgba(60,48,36,${0.04 + rand() * 0.1})`;
        ctx.beginPath();
        ctx.ellipse(rand() * 256, rand() * 256, 10 + rand() * 34, 16 + rand() * 44, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'curtain') {
      for (let x = 0; x < 256; x += 1) {
        const v = 150 + Math.floor(Math.sin(x / 9) * 62 + Math.sin(x / 23) * 30);
        ctx.fillStyle = `rgb(${v},${v - 8},${v - 8})`;
        ctx.fillRect(x, 0, 1, 256);
      }
      const grad = ctx.createLinearGradient(0, 0, 0, 256);
      grad.addColorStop(0, 'rgba(0,0,0,0.34)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0)');
      grad.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 256);
    }
    grain(ctx, rand, 2600, 0.16);
    grain(ctx, rand, 900, 0.1, false);
  });
  TEXTURES[kind] = tex;
  return tex;
}

const C = {
  stone: '#5f6a66', stoneDark: '#3d4542', wall: '#7e8478', wallGreen: '#42584c',
  wood: '#66502f', woodDark: '#40301d', paper: '#c9c0a4', paperOld: '#a8946e',
  red: '#7e1f1a', redBright: '#93271e', white: '#cfc7b2', black: '#171a1a',
  blue: '#2c445e', brass: '#8a6c34', lampGlow: '#d98f3a', screen: '#93a698',
};
const TEX_BY_COLOR: Record<string, string> = {
  [C.stone]: 'stone', [C.stoneDark]: 'stone', [C.wall]: 'plaster', [C.wallGreen]: 'plaster',
  [C.wood]: 'wood', [C.woodDark]: 'wood', [C.paper]: 'paper', [C.paperOld]: 'paper',
  [C.red]: 'cloth', [C.redBright]: 'cloth', [C.white]: 'cloth', [C.blue]: 'cloth',
};

// Gemini 建模建议落地：粗糙度扰动贴图，潮处发亮、干处发乌，不再是塑料纯色。
let roughTex: THREE.Texture | undefined;
function roughnessTexture() {
  if (roughTex) return roughTex;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#b4b4b4'; ctx.fillRect(0, 0, 256, 256);
  let seed = 7;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 90; i += 1) {
    const r = 12 + rand() * 60;
    const g = ctx.createRadialGradient(rand() * 256, rand() * 256, 0, rand() * 256, rand() * 256, r);
    const dark = rand() > 0.5;
    g.addColorStop(0, dark ? 'rgba(40,40,40,0.55)' : 'rgba(235,235,235,0.5)');
    g.addColorStop(1, 'rgba(180,180,180,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  }
  roughTex = new THREE.CanvasTexture(canvas);
  roughTex.wrapS = roughTex.wrapT = THREE.RepeatWrapping;
  return roughTex;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string, opts: { rough?: number; emissive?: string; ei?: number; metal?: number; tex?: string; repeat?: number } = {}) {
  const kind = opts.tex ?? TEX_BY_COLOR[color];
  const key = `${color}|${kind ?? ''}|${opts.repeat ?? 1}|${opts.rough ?? 0.92}|${opts.emissive ?? ''}|${opts.ei ?? 0}|${opts.metal ?? 0}`;
  let m = matCache.get(key);
  if (!m) {
    let map: THREE.Texture | undefined;
    if (kind) {
      map = texture(kind).clone();
      map.needsUpdate = true;
      const repeat = opts.repeat ?? (kind === 'stone' ? 2.2 : kind === 'plaster' ? 1.6 : 1);
      map.repeat.set(repeat, repeat);
    }
    m = new THREE.MeshStandardMaterial({
      color,
      map,
      roughness: opts.rough ?? 0.92,
      roughnessMap: roughnessTexture(),
      metalness: opts.metal ?? 0,
      ...(opts.emissive ? { emissive: opts.emissive, emissiveIntensity: opts.ei ?? 0.7 } : {}),
    });
    matCache.set(key, m);
  }
  return m;
}

function box(parent: THREE.Object3D, w: number, h: number, d: number, material: THREE.Material,
  x = 0, y = 0, z = 0, ry = 0) {
  const geo = new THREE.BoxGeometry(w, h, d, 2, 2, 2);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const j = 0.006;
    pos.setXYZ(i,
      pos.getX(i) + Math.sin(i * 12.9898) * j,
      pos.getY(i) + Math.sin(i * 78.233) * j,
      pos.getZ(i) + Math.sin(i * 37.719) * j);
  }
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function cyl(parent: THREE.Object3D, rTop: number, rBottom: number, h: number, material: THREE.Material,
  x = 0, y = 0, z = 0, seg = 14) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function cone(parent: THREE.Object3D, r: number, h: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, 18), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}
function ball(parent: THREE.Object3D, r: number, material: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function signTexture(text: string, bg: string, fg: string, vertical = false) {
  const canvas = document.createElement('canvas');
  canvas.width = vertical ? 160 : 640;
  canvas.height = vertical ? 640 : 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 14, canvas.width - 28, canvas.height - 28);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (vertical) {
    ctx.font = '92px "Kaiti SC","STKaiti","KaiTi",serif';
    [...text].forEach((ch, i) => {
      ctx.fillText(ch, canvas.width / 2, (canvas.height / (text.length + 0.4)) * (i + 0.75));
    });
  } else {
    ctx.font = `${Math.min(96, 560 / Math.max(2, text.length))}px "Kaiti SC","STKaiti","KaiTi",serif`;
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
function sign(parent: THREE.Object3D, text: string, w: number, h: number, x: number, y: number, z: number,
  opts: { bg?: string; fg?: string; vertical?: boolean; ry?: number } = {}) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: signTexture(text, opts.bg ?? '#26211d', opts.fg ?? '#e8dcc0', opts.vertical),
      roughness: 0.9,
    }),
  );
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.rotation.y = opts.ry ?? 0;
  box(group, w + 0.06, h + 0.06, 0.04, mat(C.woodDark), 0, 0, -0.035);
  mesh.position.set(0, 0, 0);
  group.add(mesh);
  parent.add(group);
  return mesh;
}

/** Hanging lantern; returns group so callers can sway it. */
function lantern(parent: THREE.Object3D, x: number, y: number, z: number,
  color = C.redBright, scale = 1, glow = true) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  cyl(g, 0.012, 0.012, 0.34, mat(C.black), 0, 0.3, 0, 6);
  const lampPts = [[0.02,-0.19],[0.13,-0.16],[0.20,-0.06],[0.215,0.02],[0.18,0.12],[0.09,0.18]].map(([a,b]) => new THREE.Vector2(a,b));
  const body = new THREE.Mesh(new THREE.LatheGeometry(lampPts, 20),
    mat(color, glow ? { emissive: color, ei: 0.55, rough: 0.7 } : { rough: 0.85 }));
  body.castShadow = true; g.add(body);
  for (let i = 0; i < 8; i += 1) { // 灯笼骨架肋
    const rib = new THREE.Mesh(new THREE.TorusGeometry(0.205, 0.004, 5, 24, Math.PI), mat(C.woodDark));
    rib.rotation.y = (i / 8) * Math.PI; rib.rotation.z = Math.PI / 2; rib.scale.y = 0.88; g.add(rib);
  }
  cyl(g, 0.09, 0.09, 0.05, mat(C.woodDark), 0, 0.18, 0, 10);
  cyl(g, 0.07, 0.05, 0.16, mat(color), 0, -0.26, 0, 8);
  g.scale.setScalar(scale);
  parent.add(g);
  return g;
}

function table(parent: THREE.Object3D, x: number, z: number, w = 1.5, d = 0.8, h = 0.78, ry = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, w, 0.06, d, mat(C.wood), 0, h, 0);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    box(g, 0.07, h, 0.07, mat(C.woodDark), lx * (w / 2 - 0.08), h / 2, lz * (d / 2 - 0.08));
  }
  parent.add(g);
  return g;
}
function chair(parent: THREE.Object3D, x: number, z: number, ry = 0, color = C.wood) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, 0.44, 0.05, 0.42, mat(color), 0, 0.46, 0);
  box(g, 0.44, 0.48, 0.05, mat(color), 0, 0.82, 0.2);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    box(g, 0.045, 0.46, 0.045, mat(C.woodDark), lx * 0.18, 0.23, lz * 0.17);
  }
  parent.add(g);
  return g;
}
function bookStack(parent: THREE.Object3D, x: number, y: number, z: number, n = 5, seed = 1) {
  let rand = seed * 7919;
  const next = () => { rand = (rand * 16807) % 2147483647; return rand / 2147483647; };
  const colors = ['#7a4a3a', '#44586e', '#5d6b4a', '#8a7346', '#6e3a44', '#3f4a4a'];
  let cy = y;
  for (let i = 0; i < n; i += 1) {
    const h = 0.045 + next() * 0.04;
    const book = box(parent, 0.3 + next() * 0.1, h, 0.42, mat(colors[Math.floor(next() * colors.length)]),
      x + (next() - 0.5) * 0.05, cy + h / 2, z, (next() - 0.5) * 0.3);
    book.castShadow = false;
    cy += h;
  }
  return cy;
}
function paperPile(parent: THREE.Object3D, x: number, y: number, z: number, h = 0.16) {
  box(parent, 0.34, h, 0.46, mat(C.paper), x, y + h / 2, z);
  box(parent, 0.36, 0.015, 0.48, mat(C.paperOld), x, y + h + 0.008, z, 0.12);
}
/** Standing figure, head bowed. Used sparingly: silhouettes, not characters. */
function figure(parent: THREE.Object3D, x: number, z: number, color: string, ry = 0, scale = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  g.scale.setScalar(scale);
  // 车削长袍轮廓（学 Sac 的方法：模型靠轮廓不靠盒子堆）
  const robePts = [[0.31,0],[0.30,0.25],[0.24,0.7],[0.20,1.05],[0.23,1.28],[0.16,1.38]].map(([a,b]) => new THREE.Vector2(a,b));
  const robe = new THREE.Mesh(new THREE.LatheGeometry(robePts, 18), mat(color));
  robe.scale.z = 0.72; robe.castShadow = true; g.add(robe);
  const shoulders = ball(g, 0.2, mat(color), 0, 1.3, 0);
  shoulders.scale.set(1.2, 0.55, 0.75);
  const head = new THREE.Group();
  head.position.set(0, 1.44, -0.04);
  head.rotation.x = 0.74;
  const skull = ball(head, 0.115, mat('#4a4238'), 0, 0.1, 0);
  skull.scale.set(0.9, 1.1, 0.96);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.122, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), mat('#1c1a18'),
  );
  hair.position.set(0, 0.115, 0.02);
  hair.rotation.x = -0.5;
  head.add(hair);
  g.add(head);
  for (const side of [-1, 1]) {
    const arm = cyl(g, 0.045, 0.055, 0.62, mat(color), side * 0.24, 0.98, 0, 10);
    arm.rotation.z = side * 0.08;
    ball(g, 0.045, mat('#4a4238'), side * 0.27, 0.65, 0);
  }
  parent.add(g);
  return g;
}
function stoneHouse(parent: THREE.Object3D, x: number, z: number, w: number, h: number, d: number, ry = 0, lit = true) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  box(g, w, h, d, mat(C.stone), 0, h / 2, 0);
  // 坡屋顶轮廓挤出：屋脊+飞檐，不再是平板
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-(d / 2 + 0.42), 0); roofShape.lineTo(0, 0.62); roofShape.lineTo(d / 2 + 0.42, 0);
  roofShape.lineTo(d / 2 + 0.30, -0.10); roofShape.lineTo(0, 0.44); roofShape.lineTo(-(d / 2 + 0.30), -0.10); roofShape.closePath();
  const roof = new THREE.Mesh(
    new THREE.ExtrudeGeometry(roofShape, { depth: w + 0.4, bevelEnabled: false }),
    mat('#6a7276', { tex: 'tile', repeat: 3 }),
  );
  roof.rotation.y = Math.PI / 2;
  roof.position.set((w + 0.4) / 2, h + 0.02, 0);
  roof.castShadow = true; g.add(roof);
  box(g, w * 0.24, h * 0.52, 0.06, mat(C.black), -w * 0.22, h * 0.27, d / 2 + 0.02);
  box(g, w * 0.26, h * 0.26, 0.06,
    lit ? mat('#c98a3e', { emissive: '#a86227', ei: 0.8 }) : mat(C.black),
    w * 0.22, h * 0.62, d / 2 + 0.02);
  box(g, 0.035, h * 0.26, 0.07, mat(C.woodDark), w * 0.22, h * 0.62, d / 2 + 0.03);
  parent.add(g);
  return g;
}
let currentStation = 0;
export const playerWorld = { x: 0, z: 0 }; // ExploreScene 每帧写入，掌柜视线跟随用
function backdrop(parent: THREE.Object3D, _color = '#4a504c') {
  // 纯 3D 环境（不要 2.5D 绘画远景）：夜空穹顶、月亮、两侧石屋纵深、
  // 远处牌楼与山影，全部程序化建模，雾负责纵深衰减。
  const skyTex = makeTexture(64, (ctx) => {
    const grad = ctx.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, '#0a1218');
    grad.addColorStop(0.55, '#16222a');
    grad.addColorStop(1, '#24333a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 64, 64);
  });
  skyTex.wrapS = THREE.ClampToEdgeWrapping;
  skyTex.wrapT = THREE.ClampToEdgeWrapping;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(30, 24, 14),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  sky.position.y = 2;
  parent.add(sky);
  // 月亮 + 光晕
  const moon = ball(parent, 0.85, new THREE.MeshBasicMaterial({ color: '#e8e4d2', fog: false }), 7.5, 9.5, -20);
  moon.castShadow = false;
  const halo = ball(parent, 1.7, new THREE.MeshBasicMaterial({
    color: '#cfd4c2', transparent: true, opacity: 0.14, fog: false, depthWrite: false,
  }), 7.5, 9.5, -20.4);
  halo.castShadow = false;
  // 远山剪影
  for (const [x, z, r, h] of [[-11, -19, 7, 5.5], [2, -21, 9, 6.5], [12, -18, 6, 4.5]] as const) {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat('#1c272c', { rough: 1 }));
    m.position.set(x, h / 2 - 0.4, z);
    parent.add(m);
  }
  // 两侧石屋纵深：越远越小、灯越少，巷子向黑暗收口
  const rows: Array<[number, number, number, number, number]> = [
    // x, z, w, h, ry
    [-5.6, -2.5, 3.4, 3.6, 0.32], [5.8, -2.8, 3.6, 3.9, -0.3],
    [-5.2, -6.0, 3.2, 3.3, 0.22], [5.4, -6.4, 3.3, 3.5, -0.2],
    [-4.6, -9.5, 3.0, 3.1, 0.14], [4.8, -10.0, 3.1, 3.2, -0.12],
    [-4.0, -13.0, 2.8, 2.9, 0.08], [4.2, -13.6, 2.9, 3.0, -0.06],
  ];
  rows.forEach(([x, z, w, h, ry], i) => {
    stoneHouse(parent, x, z, w, h, 2.6, ry, i % 3 !== 2);
  });
  // 巷尾牌楼剪影
  const gate = mat('#232d30', { rough: 1 });
  box(parent, 0.4, 4.6, 0.4, gate, -2.2, 2.3, -15.5);
  box(parent, 0.4, 4.6, 0.4, gate, 2.2, 2.3, -15.5);
  const lintel = box(parent, 5.6, 0.5, 0.5, gate, 0, 4.7, -15.5);
  lintel.rotation.z = 0.015;
  box(parent, 4.4, 0.4, 0.45, gate, 0, 3.9, -15.5);
  // 沿巷灯笼串（红白交替只留一盏红焦点，其余惨白）
  for (let i = 0; i < 5; i += 1) {
    const z = -3.5 - i * 2.6;
    const x = i % 2 === 0 ? -3.4 : 3.4;
    const isRed = i === 1;
    const lamp = ball(parent, 0.17, mat(isRed ? C.redBright : C.white, {
      emissive: isRed ? '#7e1f1a' : '#8a7a52', ei: 0.85,
    }), x, 2.6 - i * 0.12, z);
    lamp.scale.y = 1.25;
    cyl(parent, 0.012, 0.012, 0.7, mat(C.black), x, 3.15 - i * 0.12, z, 6);
  }
  // Wet stone-slab floor.
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(8.4, 44),
    mat('#565e58', { tex: 'ground', repeat: 4.5, rough: 0.34 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.01;
  floor.receiveShadow = true;
  parent.add(floor);
  // Foreground occlusion: dark doorframe posts + eave silhouette at the
  // camera side, so the shot reads as looking through a doorway, not at a model.
  const fg = mat('#101313', { rough: 1 });
  box(parent, 0.55, 5.2, 0.55, fg, -3.9, 2.2, 3.6);
  box(parent, 0.55, 5.2, 0.55, fg, 4.15, 2.2, 3.9);
  const eave = box(parent, 9.5, 0.5, 1.1, fg, 0, 4.35, 3.7);
  eave.rotation.x = 0.18;
  // Damp stain decals breaking the floor repeat.
  let stainSeed = currentStation * 613 + 7;
  const srand = () => { stainSeed = (stainSeed * 16807) % 2147483647; return stainSeed / 2147483647; };
  for (let i = 0; i < 14; i += 1) {
    const stain = new THREE.Mesh(
      new THREE.CircleGeometry(0.5 + srand() * 1.3, 20),
      new THREE.MeshBasicMaterial({ color: '#0d1111', transparent: true, opacity: 0.32 + srand() * 0.3, depthWrite: false }),
    );
    stain.rotation.x = -Math.PI / 2;
    stain.position.set((srand() - 0.5) * 9, 0.025, (srand() - 0.5) * 7 - 0.6);
    stain.scale.y = 0.55 + srand() * 0.5;
    parent.add(stain);
  }
  // Scattered wet papers and rubble so the ground is not a clean disc.
  let seed = currentStation * 977 + 31;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < 26; i += 1) {
    const angle = rand() * Math.PI * 2;
    const dist = 1.2 + rand() * 4.6;
    const x = Math.cos(angle) * dist;
    const z = Math.sin(angle) * dist * 0.8 - 0.4;
    if (rand() > 0.45) {
      const sheet = box(parent, 0.22, 0.012, 0.32, mat('#a99a78', { tex: 'paper' }), x, 0.03, z, rand() * 3);
      sheet.castShadow = false;
    } else {
      const rock = ball(parent, 0.05 + rand() * 0.09, mat(C.stoneDark), x, 0.04, z);
      rock.scale.y = 0.55;
    }
  }
}

// ---- 01 雨夜街口 -------------------------------------------------------

/** Meshy 生成资产（CC BY 4.0）统一加载：按目标高度缩放落地 */
function loadModel(g: THREE.Group, file: string, x: number, z: number, height: number, ry = 0) {
  new GLTFLoader().load(`/assets/models/${file}.glb`, (gltf) => {
    const model = gltf.scene;
    const bbox = new THREE.Box3().setFromObject(model);
    const size = bbox.getSize(new THREE.Vector3());
    const scale = height / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.set(x, -bbox.min.y * scale, z);
    model.rotation.y = ry;
    model.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(model);
  }, undefined, () => { /* 失败保留程序化 */ });
}

function station01(g: THREE.Group): Update {
  backdrop(g, '#232a2c');
  // Stone alley walls converging into the dark.
  box(g, 0.5, 2.9, 6.4, mat(C.stone), -3.15, 1.45, -1.9);
  box(g, 0.5, 2.7, 6.4, mat(C.stone), 3.35, 1.35, -2.1);
  box(g, 6.2, 0.4, 0.5, mat(C.woodDark), 0, 3.35, -3.4);
  sign(g, '连云老街', 2.2, 0.55, 0, 2.85, -3.12);
  const lampA = lantern(g, -1.7, 2.45, -2.6, C.red, 1.25);
  const lampB = lantern(g, 1.9, 2.3, -1.4, C.red, 1.05);
  // Wonton stall: cart, steaming pot, stools, sign.
  const stall = new THREE.Group();
  stall.position.set(1.55, 0, 0.7);
  stall.rotation.y = -0.35;
  box(stall, 1.7, 0.85, 0.85, mat('#5d6b62'), 0, 0.55, 0);
  box(stall, 1.85, 0.06, 1.0, mat(C.wood), 0, 1.0, 0);
  cyl(stall, 0.3, 0.3, 0.34, mat('#9aa0a0', { metal: 0.55, rough: 0.4 }), -0.4, 1.2, 0, 18);
  cyl(stall, 0.27, 0.27, 0.03, mat('#d8c9a0', { emissive: '#8a6a30', ei: 0.35 }), -0.4, 1.38, 0, 18);
  for (const sx of [-0.55, 0.15, 0.75]) cyl(stall, 0.17, 0.15, 0.42, mat(C.red), sx, 0.21, 0.85, 12);
  sign(stall, '馄饨', 0.85, 0.42, 0.45, 1.45, 0.2);
  box(stall, 0.05, 1.1, 0.05, mat(C.woodDark), 0.45, 0.95, 0.15);
  g.add(stall);
  // Transparent umbrella leaning on the wall, wet handprint side out.
  const umbrella = new THREE.Group();
  umbrella.position.set(-1.85, 0, 0.9);
  umbrella.rotation.z = 0.32;
  const canopy = cone(umbrella, 0.72, 0.34,
    new THREE.MeshStandardMaterial({ color: '#c8d4d2', transparent: true, opacity: 0.42, roughness: 0.25, side: THREE.DoubleSide }),
    0, 1.32, 0);
  canopy.castShadow = false;
  cyl(umbrella, 0.018, 0.018, 1.35, mat(C.black), 0, 0.68, 0, 8);
  g.add(umbrella);
  // Puddles catching the lantern light.
  for (const [x, z, r] of [[-0.7, 1.4, 0.85], [0.9, -0.6, 0.65], [-1.4, -1.8, 0.55]] as const) {
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(r, 26),
      mat('#3d4a4e', { rough: 0.12, metal: 0.35, emissive: '#5a3a22', ei: 0.25 }));
    puddle.rotation.x = -Math.PI / 2;
    puddle.position.set(x, 0.025, z);
    g.add(puddle);
  }
  figure(g, -1.15, -2.9, '#33383a', 0.4);
  figure(g, 1.25, -3.1, '#3a3436', -0.3);
  // Rain.
  const rainCount = 650;
  const positions = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 1] = Math.random() * 5;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 9 - 0.5;
  }
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const rain = new THREE.Points(rainGeo, new THREE.PointsMaterial({
    color: '#b9c8c8', size: 0.035, transparent: true, opacity: 0.55,
  }));
  g.add(rain);
  return (t) => {
    lampA.rotation.z = Math.sin(t * 1.1) * 0.09;
    lampB.rotation.z = Math.sin(t * 1.3 + 1) * 0.11;
    rain.position.y = -((t * 2.6) % 5);
  };
}

// ---- 02 旧书摊 ---------------------------------------------------------
function station02(g: THREE.Group): Update {
  backdrop(g);
  // Canopy stall with sagging canvas roof.
  for (const [x, z] of [[-1.9, -1.5], [1.9, -1.5], [-1.9, 0.9], [1.9, 0.9]] as const) {
    cyl(g, 0.045, 0.045, 2.5, mat(C.woodDark), x, 1.25, z, 8);
  }
  const canopy = box(g, 4.4, 0.07, 3.0, mat('#5a6152'), 0, 2.55, -0.3);
  canopy.rotation.x = 0.1;
  sign(g, '旧书', 1.1, 0.5, 0, 2.05, 1.02);
  table(g, -1.05, -0.2, 1.9, 0.95);
  table(g, 1.15, -0.35, 1.7, 0.9);
  bookStack(g, -1.55, 0.81, -0.3, 7, 3);
  bookStack(g, -0.75, 0.81, -0.05, 5, 5);
  bookStack(g, 0.8, 0.81, -0.5, 8, 7);
  bookStack(g, 1.5, 0.81, -0.2, 4, 11);
  // The book under the lamp, open.
  const open = new THREE.Group();
  open.position.set(0.05, 0.86, 0.55);
  open.rotation.y = -0.2;
  const leftPage = box(open, 0.34, 0.025, 0.48, mat(C.paperOld), -0.17, 0, 0);
  leftPage.rotation.z = 0.1;
  const rightPage = box(open, 0.34, 0.025, 0.48, mat(C.paperOld), 0.17, 0, 0);
  rightPage.rotation.z = -0.1;
  g.add(open);
  table(g, 0.05, 0.55, 1.0, 0.7, 0.8);
  // Oil lamp with a real flame glow.
  const lamp = new THREE.Group();
  lamp.position.set(0.55, 0.82, 0.35);
  cyl(lamp, 0.09, 0.12, 0.16, mat(C.brass, { metal: 0.6, rough: 0.35 }), 0, 0.08, 0, 14);
  const flame = ball(lamp, 0.045, mat('#ffca7a', { emissive: '#ff9a3a', ei: 2.2 }), 0, 0.24, 0);
  flame.scale.y = 1.7;
  g.add(lamp);
  // Bookshelf behind, leaning photo frame.
  box(g, 3.4, 2.0, 0.32, mat(C.woodDark), 0, 1.0, -2.2);
  for (let shelf = 0; shelf < 3; shelf += 1) {
    box(g, 3.2, 0.05, 0.36, mat(C.wood), 0, 0.45 + shelf * 0.62, -2.18);
    for (let i = 0; i < 11; i += 1) {
      const h = 0.34 + ((i * 37 + shelf * 13) % 10) / 55;
      box(g, 0.09, h, 0.24, mat(['#6e4a3a', '#44586e', '#5d6b4a', '#7a6242'][(i + shelf) % 4]),
        -1.45 + i * 0.29, 0.48 + shelf * 0.62 + h / 2, -2.16, (i % 5 === 4) ? 0.16 : 0);
    }
  }
  const photo = box(g, 0.52, 0.66, 0.04, mat(C.woodDark), -2.15, 0.42, 0.75, 0.5);
  photo.rotation.x = -0.18;
  box(g, 0.42, 0.56, 0.045, mat('#a89a80'), -2.15, 0.42, 0.77, 0.5);
  figure(g, 2.25, 0.55, '#3c3a34', -0.7);
  return (t) => { flame.scale.set(1 + Math.sin(t * 9) * 0.14, 1.7 + Math.sin(t * 11) * 0.22, 1); };
}

// ---- 03 旧课桌 ---------------------------------------------------------
function station03(g: THREE.Group): Update {
  backdrop(g, '#2a2f2c');
  // Blackboard corner of a classroom that should not be on this street.
  box(g, 4.6, 2.9, 0.24, mat('#7d8074'), 0, 1.45, -2.6);
  box(g, 3.6, 1.35, 0.08, mat('#22332b'), -0.2, 1.95, -2.45);
  sign(g, '好好学习', 1.9, 0.42, -0.2, 2.95, -2.44, { bg: C.red, fg: '#f0e4c8' });
  sign(g, '沈', 0.5, 0.5, -1.35, 1.95, -2.4, { bg: '#22332b', fg: '#e8eee6' });
  // Three desks; the middle one is yours.
  for (const [x, z] of [[-1.5, -0.4], [0, 0.15], [1.5, -0.4]] as const) {
    table(g, x, z, 1.15, 0.58, 0.74);
    chair(g, x, z + 0.55, Math.PI);
    paperPile(g, x - 0.3, 0.77, z, 0.1);
  }
  paperPile(g, 0.08, 0.77, 0.18, 0.02);
  const photo = box(g, 0.4, 0.5, 0.03, mat('#b8a888'), 0.42, 0.98, -0.02, -0.3);
  photo.rotation.x = -0.35;
  // Green-shaded desk lamp, still on.
  const lampArm = cyl(g, 0.02, 0.02, 0.55, mat(C.black), -0.48, 1.05, 0.0, 8);
  lampArm.rotation.z = 0.5;
  const shade = cone(g, 0.17, 0.18, mat('#2e5a44', { emissive: '#3a7a54', ei: 0.5 }), -0.34, 1.32, 0.05);
  shade.rotation.z = 0.7;
  // A classmate standing by the window desk, head bowed.
  figure(g, 2.15, -0.15, C.blue, 0.5);
  figure(g, -2.2, -0.7, '#39424e', 0.9);
  const lampGlow = lantern(g, -2.3, 2.4, -2.0, C.red, 0.9);
  return (t) => { lampGlow.rotation.z = Math.sin(t * 0.9) * 0.05; };
}

// ---- 04 祖宅 -----------------------------------------------------------
function station04(g: THREE.Group): Update {
  backdrop(g);
  loadModel(g, 'wedding-dress', 1.6, -1.2, 1.7, -0.3);
  stoneHouse(g, 0, -3.1, 5.2, 3.3, 1.6, 0, true);
  sign(g, '沈宅', 0.55, 1.3, 2.15, 1.9, -2.22, { vertical: true });
  // Ancestral altar with candles and photo frames.
  table(g, -1.45, -1.15, 1.9, 0.7, 0.92);
  for (const dx of [-0.65, 0.65]) {
    cyl(g, 0.035, 0.045, 0.3, mat(C.redBright), -1.45 + dx, 1.1, -1.2, 10);
    const flame = ball(g, 0.032, mat('#ffca7a', { emissive: '#ff9a3a', ei: 2 }), -1.45 + dx, 1.3, -1.2);
    flame.scale.y = 1.8;
  }
  box(g, 0.5, 0.64, 0.05, mat(C.woodDark), -1.45, 1.3, -1.32);
  box(g, 0.4, 0.54, 0.055, mat('#b0a088'), -1.45, 1.3, -1.3);
  cyl(g, 0.14, 0.1, 0.16, mat(C.brass, { metal: 0.55, rough: 0.4 }), -1.45, 1.02, -0.95, 14);
  // Red wedding dress on a stand, nobody inside it.
  const dress = new THREE.Group();
  dress.position.set(1.55, 0, -0.9);
  dress.rotation.y = -0.35;
  cyl(dress, 0.03, 0.03, 1.5, mat(C.woodDark), 0, 0.75, 0, 8);
  const skirt = cone(dress, 0.52, 1.15, mat('#9e1f1a', { rough: 0.75 }), 0, 0.62, 0);
  skirt.scale.z = 0.78;
  const bodice = cyl(dress, 0.16, 0.24, 0.55, mat('#a8241e', { rough: 0.7 }), 0, 1.42, 0, 16);
  bodice.scale.z = 0.7;
  const veil = cone(dress, 0.3, 0.62,
    new THREE.MeshStandardMaterial({ color: '#c03028', transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
    0, 1.78, 0.06);
  veil.scale.z = 0.8;
  g.add(dress);
  // Zodiac wheel lock leaning by the door.
  const wheel = new THREE.Group();
  wheel.position.set(0.55, 0.72, 0.75);
  wheel.rotation.x = -0.22;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.055, 10, 36), mat(C.brass, { metal: 0.5, rough: 0.4 }));
  rim.castShadow = true;
  wheel.add(rim);
  for (let i = 0; i < 12; i += 1) {
    const spoke = box(wheel, 0.045, 0.98, 0.04, mat(C.woodDark), 0, 0, 0);
    spoke.rotation.z = (i / 12) * Math.PI;
    ball(wheel, 0.055, mat(i === 0 ? C.redBright : C.paperOld),
      Math.sin((i / 12) * Math.PI * 2) * 0.52, Math.cos((i / 12) * Math.PI * 2) * 0.52, 0.05);
  }
  ball(wheel, 0.11, mat(C.red), 0, 0, 0.05);
  g.add(wheel);
  paperPile(g, -0.4, 0.02, 0.9, 0.05);
  const lamp = lantern(g, -2.5, 2.5, -1.9, C.red, 1.1);
  return (t) => {
    lamp.rotation.z = Math.sin(t * 1.0) * 0.07;
    dress.rotation.y = -0.35 + Math.sin(t * 0.45) * 0.05;
  };
}

// ---- 05 石街：红衣与白衣同行 -------------------------------------------
function station05(g: THREE.Group): Update {
  backdrop(g, '#272c2a');
  // Stone steps climbing between walls.
  for (let i = 0; i < 7; i += 1) {
    box(g, 3.6, 0.22, 0.85, mat(i % 2 ? C.stone : '#686e68'), 0, 0.11 + i * 0.22, 1.6 - i * 0.82);
  }
  box(g, 0.5, 2.8, 7.0, mat(C.stoneDark), -2.85, 1.4, -1.5);
  box(g, 0.5, 2.8, 7.0, mat(C.stoneDark), 2.85, 1.4, -1.5);
  // Offering altar mid-steps: coins, wine pot, empty cup.
  table(g, 0, -0.55, 1.5, 0.65, 0.72);
  for (let i = 0; i < 3; i += 1) {
    const coin = cyl(g, 0.09, 0.09, 0.025, mat(C.brass, { metal: 0.65, rough: 0.3 }), -0.35 + i * 0.24, 0.78, -0.5, 18);
    coin.rotation.x = 0.15;
  }
  const pot = ball(g, 0.17, mat('#7a4a3a'), 0.42, 0.88, -0.62);
  pot.scale.y = 1.15;
  cyl(g, 0.045, 0.07, 0.14, mat('#7a4a3a'), 0.42, 1.08, -0.62, 10);
  cyl(g, 0.07, 0.045, 0.09, mat(C.white), 0.68, 0.8, -0.42, 12);
  // Blank stone tablet.
  const tablet = box(g, 0.75, 1.25, 0.14, mat('#767c76'), -1.55, 0.85, -2.3, 0.3);
  tablet.rotation.x = -0.06;
  box(g, 0.95, 0.22, 0.4, mat(C.stoneDark), -1.55, 0.11, -2.3, 0.3);
  // Two processions: red lanterns left, white lanterns right.
  const reds: THREE.Group[] = [];
  const whites: THREE.Group[] = [];
  for (let i = 0; i < 4; i += 1) {
    reds.push(lantern(g, -1.75, 2.35 - i * 0.12, 1.1 - i * 1.35, C.redBright, 1.05));
    whites.push(lantern(g, 1.75, 2.35 - i * 0.12, 1.1 - i * 1.35, '#e8e2d2', 1.05));
  }
  figure(g, -0.85, -3.3, '#8e211e', 0.15, 1.02);
  figure(g, 0.85, -3.3, '#ddd6c4', -0.15, 1.02);
  figure(g, -1.15, -1.9, '#5d201c', 0.3, 0.96);
  figure(g, 1.15, -1.9, '#b9b2a0', -0.3, 0.96);
  return (t) => {
    reds.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.2 + i) * 0.1; });
    whites.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.2 + i + 2) * 0.1; });
  };
}

// ---- 06 纸扎铺 ---------------------------------------------------------
function station06(g: THREE.Group): Update {
  backdrop(g);
  loadModel(g, 'paper-horse', -2.1, -1.0, 1.35, 0.6);
  loadModel(g, 'wuchang', 0, -3.4, 2.0, 0);
  stoneHouse(g, 0, -3.2, 5.6, 3.4, 1.6, 0, true);
  sign(g, '纸扎', 0.6, 1.5, -2.35, 2.0, -2.32, { vertical: true, bg: '#e6ddc6', fg: '#33302a' });
  sign(g, '寿衣花圈', 1.7, 0.45, 0.7, 2.85, -2.36);
  // Counter with register and invitations.
  table(g, 0.1, -0.7, 2.4, 0.85, 0.88);
  paperPile(g, -0.55, 0.91, -0.75, 0.07);
  box(g, 0.42, 0.03, 0.3, mat(C.red), 0.55, 0.93, -0.65, 0.25);
  box(g, 0.42, 0.03, 0.3, mat(C.white), 0.72, 0.95, -0.85, -0.15);
  // Paper house model, complete with roof and tiny lanterns.
  const house = new THREE.Group();
  house.position.set(-1.85, 0, 0.55);
  house.rotation.y = 0.45;
  box(house, 1.25, 0.95, 1.0, mat('#e3d9bd'), 0, 0.48, 0);
  const roofL = box(house, 0.85, 0.05, 1.2, mat('#7a8a94'), -0.34, 1.18, 0);
  roofL.rotation.z = 0.62;
  const roofR = box(house, 0.85, 0.05, 1.2, mat('#7a8a94'), 0.34, 1.18, 0);
  roofR.rotation.z = -0.62;
  box(house, 0.34, 0.6, 0.05, mat(C.red), 0, 0.32, 0.52);
  box(house, 0.3, 0.3, 0.05, mat('#c98a3e', { emissive: '#a86227', ei: 0.7 }), -0.38, 0.58, 0.52);
  box(house, 0.3, 0.3, 0.05, mat('#c98a3e', { emissive: '#a86227', ei: 0.7 }), 0.38, 0.58, 0.52);
  g.add(house);
  // Meshy 生成的真纸扎人模型（CC BY 4.0，学 Sac 资产拼装法）
  new GLTFLoader().load('/assets/models/paper-effigy.glb', (gltf) => {
    const model = gltf.scene;
    const bbox = new THREE.Box3().setFromObject(model);
    const size = bbox.getSize(new THREE.Vector3());
    const scale = 1.62 / (size.y || 1);
    model.scale.setScalar(scale);
    model.position.set(1.75, -bbox.min.y * scale, 0.5);
    model.rotation.y = -0.35;
    model.traverse((o) => { if (o instanceof THREE.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(model);
  }, undefined, () => { /* 加载失败保留程序化纸人 */ });
  // Paper figures waiting for names.
  for (const [x, z, color] of [[2.25, -0.35, '#d8cdb2'], [1.3, -1.7, '#e8dfc8']] as const) {
    figure(g, x, z, color, -0.5, 0.94);
    ball(g, 0.09, mat('#e8c8b8'), x, 1.52, z - 0.05);
  }
  // Stacks of spirit money and wreaths.
  for (let i = 0; i < 4; i += 1) paperPile(g, -0.9 + i * 0.55, 0.02, 1.35, 0.22 + (i % 2) * 0.12);
  for (const [x, y] of [[-2.5, 1.5], [2.55, 1.65]] as const) {
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 10, 28), mat('#e6ddc6'));
    wreath.position.set(x, y, -2.25);
    wreath.castShadow = true;
    g.add(wreath);
    ball(g, 0.12, mat('#c8b8d8'), x, y + 0.42, -2.2);
  }
  const lamp = lantern(g, 0, 2.65, -1.5, '#e8e2d2', 1.15);
  // 掌柜视线跟随（五Agent协作）：眼窝局部微光透出黑眼珠，斗笠阴影下仍可见，不露正脸
  const eyeGlow = new THREE.PointLight('#d8c9a0', 0.55, 1.1, 2);
  eyeGlow.position.set(1.75, 1.48, 0.72); g.add(eyeGlow);
  const eyeMat = new THREE.MeshStandardMaterial({ color: '#0a0a0a', roughness: 0.25, emissive: '#1a0505', emissiveIntensity: 0.4 });
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), eyeMat);
  const eyeR = eyeL.clone();
  eyeL.position.set(1.68, 1.47, 0.68); eyeR.position.set(1.82, 1.47, 0.68);
  g.add(eyeL); g.add(eyeR);
  let lastStep = 0;
  return (t) => {
    lamp.rotation.z = Math.sin(t * 0.8) * 0.06;
    // 眼珠卡顿跟随：每0.2s阶梯更新，位移≤0.03m（纸质僵硬感）
    if (t - lastStep > 0.2) {
      lastStep = t;
      const wp = new THREE.Vector3(); g.getWorldPosition(wp);
      const dx = playerWorld.x - (wp.x + 1.75);
      const dz = playerWorld.z - (wp.z + 0.5);
      const dist = Math.hypot(dx, dz);
      const look = dist < 4.5 ? Math.max(-0.03, Math.min(0.03, dx * 0.012)) : 0;
      eyeL.position.x = 1.68 + look; eyeR.position.x = 1.82 + look;
      eyeMat.emissiveIntensity = dist < 2.5 ? 1.6 : 0.4; // 靠近眼白泛红
      eyeGlow.intensity = dist < 4.5 ? 0.9 : 0.4;
    }
  };
}

// ---- 07 客栈后廊 -------------------------------------------------------
function station07(g: THREE.Group): Update {
  backdrop(g, '#252b2a');
  // Corridor: pillars, doors, hanging lanterns receding into dark.
  for (let i = 0; i < 5; i += 1) {
    const z = 1.8 - i * 1.45;
    cyl(g, 0.11, 0.13, 3.1, mat('#5d2a24'), -2.15, 1.55, z, 12);
    cyl(g, 0.11, 0.13, 3.1, mat('#5d2a24'), 2.15, 1.55, z, 12);
    box(g, 4.6, 0.16, 0.2, mat(C.woodDark), 0, 3.12, z);
    // Guest-room doors on both sides.
    box(g, 0.08, 2.15, 0.95, mat(i === 2 ? '#3a4a42' : '#4c3a28'), -2.62, 1.08, z - 0.7);
    box(g, 0.08, 2.15, 0.95, mat('#4c3a28'), 2.62, 1.08, z - 0.7);
    ball(g, 0.045, mat(C.brass, { metal: 0.6, rough: 0.3 }), -2.55, 1.05, z - 0.38);
    ball(g, 0.045, mat(C.brass, { metal: 0.6, rough: 0.3 }), 2.55, 1.05, z - 0.38);
  }
  box(g, 0.24, 3.3, 8.2, mat(C.stoneDark), -3.15, 1.65, -1.2);
  box(g, 0.24, 3.3, 8.2, mat(C.stoneDark), 3.15, 1.65, -1.2);
  // High threshold and wooden gate you must step over, not through.
  box(g, 3.4, 0.34, 0.3, mat(C.woodDark), 0, 0.17, 1.15);
  for (let i = 0; i < 7; i += 1) {
    cyl(g, 0.035, 0.035, 1.5, mat(C.wood), -1.35 + i * 0.45, 1.05, 1.15, 8);
  }
  box(g, 3.2, 0.09, 0.09, mat(C.woodDark), 0, 1.82, 1.15);
  box(g, 3.2, 0.09, 0.09, mat(C.woodDark), 0, 0.55, 1.15);
  const lamps = [
    lantern(g, 0, 2.62, 0.6, C.red, 1.0),
    lantern(g, 0, 2.62, -1.5, C.red, 0.92),
    lantern(g, 0, 2.62, -3.4, '#e8e2d2', 0.85),
  ];
  // Suitcase and a soaked ticket on the floor.
  box(g, 0.72, 0.48, 0.22, mat('#6e4a34'), 1.45, 0.25, 1.75, 0.4);
  box(g, 0.74, 0.07, 0.24, mat(C.woodDark), 1.45, 0.42, 1.75, 0.4);
  const ticket = box(g, 0.34, 0.015, 0.2, mat('#cbbfa2'), -0.8, 0.04, 0.35, 0.7);
  ticket.castShadow = false;
  // Something at the far end, facing you, not moving.
  figure(g, 0, -4.35, '#22262a', Math.PI, 1.06);
  return (t) => { lamps.forEach((l, i) => { l.rotation.z = Math.sin(t * 1.15 + i * 1.4) * 0.09; }); };
}

// ---- 08 旧戏台 ---------------------------------------------------------
function station08(g: THREE.Group): Update {
  backdrop(g);
  // Stage platform with steps.
  box(g, 5.2, 0.55, 2.6, mat(C.woodDark), 0, 0.28, -2.2);
  box(g, 5.2, 0.08, 2.6, mat(C.wood), 0, 0.6, -2.2);
  for (let i = 0; i < 3; i += 1) box(g, 1.3, 0.18, 0.42, mat(C.stone), 0, 0.09 + i * 0.18, -0.65 + i * -0.05);
  // Proscenium pillars, valance, curtains.
  cyl(g, 0.13, 0.15, 3.6, mat('#6e241e'), -2.55, 1.8, -1.15, 14);
  cyl(g, 0.13, 0.15, 3.6, mat('#6e241e'), 2.55, 1.8, -1.15, 14);
  box(g, 5.5, 0.5, 0.24, mat('#8e211e', { tex: 'curtain' }), 0, 3.45, -1.15);
  sign(g, '戏台', 1.2, 0.44, 0, 3.45, -1.0, { bg: '#26211d', fg: '#e8c87a' });
  const curtainMat = mat('#8e211e', { tex: 'curtain', rough: 0.85 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) {
      const fold = cyl(g, 0.16, 0.2, 2.9, curtainMat, side * (2.28 - i * 0.17), 1.95, -1.35 - i * 0.05, 10);
      fold.scale.z = 0.55;
    }
  }
  // Backdrop screen with a painted moon gate.
  box(g, 3.9, 2.7, 0.12, mat('#cbbfa2'), 0, 1.95, -3.35);
  const moonGate = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.07, 10, 36), mat('#5d6b62'));
  moonGate.position.set(0, 1.85, -3.26);
  g.add(moonGate);
  // Performer silhouette centre stage, mid-gesture, frozen.
  const actor = figure(g, 0, -2.35, '#a8241e', 0.25, 1.0);
  actor.position.y = 0.64;
  // Rows of empty chairs; one chair turned to face the audience.
  for (let row = 0; row < 2; row += 1) {
    for (let i = 0; i < 5; i += 1) {
      chair(g, -1.9 + i * 0.95, 0.75 + row * 0.95, Math.PI + (row === 1 && i === 2 ? Math.PI : 0));
    }
  }
  // Cassette recorder on a stool.
  const stool = cyl(g, 0.24, 0.2, 0.5, mat(C.wood), 2.15, 0.25, 0.4, 12);
  stool.castShadow = false;
  box(g, 0.52, 0.16, 0.34, mat('#33383c'), 2.15, 0.58, 0.4, -0.4);
  for (const dx of [-0.13, 0.13]) {
    const reel = cyl(g, 0.07, 0.07, 0.03, mat(C.paperOld), 2.15 + dx, 0.67, 0.4, 16);
    reel.rotation.x = Math.PI / 2;
  }
  const lamps = [lantern(g, -2.55, 2.9, -0.85, C.red, 0.95), lantern(g, 2.55, 2.9, -0.85, C.red, 0.95)];
  return (t) => { lamps.forEach((l, i) => { l.rotation.z = Math.sin(t + i * 2) * 0.06; }); };
}

// ---- 09 老影院 ---------------------------------------------------------
function station09(g: THREE.Group): Update {
  backdrop(g, '#20262a');
  // Screen with one wrong frame: a face in the family photo that should not be there.
  box(g, 5.4, 3.3, 0.2, mat(C.black), 0, 1.95, -3.3);
  const screenTex = (() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 576;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#c9c2ae'; ctx.fillRect(0, 0, 1024, 576);
    ctx.fillStyle = '#8b8272'; ctx.fillRect(0, 400, 1024, 176);
    // Family silhouettes; the middle one is too tall and facing the camera.
    const person = (x: number, h: number, color: string) => {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, 400 - h, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x - 42, 400 - h + 30, 84, h - 30);
    };
    person(300, 190, '#4a4640');
    person(512, 265, '#2c2c30');
    person(724, 175, '#5a5348');
    ctx.fillStyle = 'rgba(240,236,220,0.9)';
    ctx.beginPath(); ctx.arc(500, 400 - 265 - 6, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(526, 400 - 265 - 6, 5, 0, Math.PI * 2); ctx.fill();
    for (let i = 0; i < 40; i += 1) {
      ctx.fillStyle = `rgba(60,56,48,${Math.random() * 0.25})`;
      ctx.fillRect(Math.random() * 1024, 0, 2, 576);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  })();
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(4.9, 2.75),
    new THREE.MeshBasicMaterial({ map: screenTex }));
  screen.position.set(0, 1.98, -3.18);
  g.add(screen);
  // Rows of cinema seats.
  for (let row = 0; row < 3; row += 1) {
    for (let i = 0; i < 6; i += 1) {
      if (row === 1 && i === 3) continue; // the empty seat
      const seat = new THREE.Group();
      seat.position.set(-2.4 + i * 0.96, row * 0.16, -0.7 + row * 1.05);
      box(seat, 0.62, 0.14, 0.55, mat('#6e2a2a'), 0, 0.48, 0);
      const back = box(seat, 0.62, 0.72, 0.14, mat('#7e3232'), 0, 0.85, 0.3);
      back.rotation.x = 0.12;
      box(seat, 0.08, 0.48, 0.5, mat(C.black), -0.34, 0.24, 0);
      box(seat, 0.08, 0.48, 0.5, mat(C.black), 0.34, 0.24, 0);
      g.add(seat);
    }
  }
  // Projector behind the audience, beam over their heads.
  const projector = new THREE.Group();
  projector.position.set(0, 1.55, 2.9);
  box(projector, 0.55, 0.45, 0.8, mat('#33383c', { metal: 0.4, rough: 0.45 }), 0, 0, 0);
  for (const dx of [-0.32, 0.32]) {
    const reel = cyl(projector, 0.3, 0.3, 0.05, mat('#565c60', { metal: 0.5, rough: 0.4 }), dx, 0.42, -0.1, 24);
    reel.rotation.z = Math.PI / 2;
  }
  cyl(projector, 0.07, 0.09, 0.22, mat(C.black), 0, 0.05, -0.5, 12).rotation.x = Math.PI / 2;
  g.add(projector);
  box(g, 0.9, 1.3, 0.9, mat(C.woodDark), 0, 0.65, 2.9);
  const beam = new THREE.Mesh(new THREE.ConeGeometry(1.55, 5.6, 24, 1, true),
    new THREE.MeshBasicMaterial({
      color: '#f2ecd4', transparent: true, opacity: 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
  beam.rotation.x = -Math.PI / 2 - 0.06;
  beam.position.set(0, 1.75, 0.05);
  g.add(beam);
  sign(g, '电影', 0.55, 1.4, -3.1, 2.0, -2.4, { vertical: true, bg: '#26211d', fg: '#e8c87a' });
  return (t) => {
    const flicker = 0.82 + Math.sin(t * 23) * 0.06 + (Math.sin(t * 7.3) > 0.97 ? -0.3 : 0);
    (screen.material as THREE.MeshBasicMaterial).color.setScalar(flicker);
    (beam.material as THREE.MeshBasicMaterial).opacity = 0.08 + flicker * 0.035;
  };
}

// ---- 10 游戏铺 ---------------------------------------------------------
function station10(g: THREE.Group): Update {
  backdrop(g, '#22262c');
  sign(g, '游戏厅', 2.0, 0.55, 0, 3.0, -2.9, { bg: '#1c2432', fg: '#7ad4c8' });
  box(g, 6.4, 3.2, 0.24, mat('#2c3038'), 0, 1.6, -3.1);
  const screenMats: THREE.MeshBasicMaterial[] = [];
  const mazeTex = (seed: number, hue: string) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 320;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#10141c'; ctx.fillRect(0, 0, 256, 320);
    ctx.strokeStyle = hue; ctx.lineWidth = 5;
    let rand = seed * 3313;
    const next = () => { rand = (rand * 16807) % 2147483647; return rand / 2147483647; };
    for (let y = 0; y < 8; y += 1) for (let x = 0; x < 6; x += 1) {
      if (next() > 0.45) ctx.strokeRect(14 + x * 38, 14 + y * 38, 32, 32);
    }
    ctx.fillStyle = '#e8c87a';
    ctx.beginPath(); ctx.arc(128, 160, 13, 0.5, Math.PI * 2 - 0.5); ctx.fill();
    ctx.fillStyle = '#e8e2d2';
    ctx.font = '24px monospace';
    ctx.fillText('3UP', 96, 306);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  };
  const cabinetColors = ['#7e2a3a', '#2a4a6e', '#3a5a44', '#6e4a2a'];
  for (let i = 0; i < 4; i += 1) {
    const cab = new THREE.Group();
    cab.position.set(-2.25 + i * 1.5, 0, -1.55);
    cab.rotation.y = (i - 1.5) * 0.1;
    box(cab, 0.95, 1.85, 0.85, mat(cabinetColors[i]), 0, 0.93, 0);
    const screenMat = new THREE.MeshBasicMaterial({ map: mazeTex(i + 2, ['#4ac8e8', '#e84a7a', '#7ae84a', '#e8c84a'][i]) });
    screenMats.push(screenMat);
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.85), screenMat);
    scr.position.set(0, 1.32, 0.44);
    scr.rotation.x = -0.14;
    cab.add(scr);
    box(cab, 0.85, 0.08, 0.34, mat(C.black), 0, 0.78, 0.5);
    ball(cab, 0.055, mat(C.redBright), -0.18, 0.9, 0.52);
    cyl(cab, 0.015, 0.015, 0.16, mat('#9aa0a0', { metal: 0.6, rough: 0.3 }), -0.18, 0.82, 0.52, 8);
    for (let b = 0; b < 3; b += 1) {
      cyl(cab, 0.04, 0.04, 0.03, mat(['#e8c84a', '#4ac8e8', '#e84a7a'][b]), 0.08 + b * 0.15, 0.83, 0.54, 12);
    }
    sign(cab, ['街机', '迷局', '存档', '回环'][i], 0.8, 0.3, 0, 1.98, 0.3, { bg: '#14181f', fg: '#e8dcc0' });
    g.add(cab);
    cyl(g, 0.24, 0.2, 0.52, mat('#8a2a2a'), -2.25 + i * 1.5, 0.26, -0.55, 14);
  }
  // Player silhouette at the third cabinet, hands on controls, not moving.
  figure(g, 0.75, -0.45, '#2c3440', Math.PI, 0.98);
  // Game coins spilled on the floor.
  for (let i = 0; i < 14; i += 1) {
    const coin = cyl(g, 0.055, 0.055, 0.015, mat(C.brass, { metal: 0.7, rough: 0.25 }),
      -1.4 + (i % 7) * 0.42, 0.03, 0.75 + Math.floor(i / 7) * 0.4, 14);
    coin.castShadow = false;
  }
  return (t) => {
    screenMats.forEach((m, i) => {
      const glitch = Math.sin(t * (9 + i * 3)) > 0.94 ? 0.45 : 1;
      m.color.setScalar(glitch * (0.9 + Math.sin(t * 3 + i) * 0.1));
    });
  };
}

// ---- 11 旅社账簿 -------------------------------------------------------
function station11(g: THREE.Group): Update {
  backdrop(g);
  stoneHouse(g, -1.6, -3.2, 4.2, 3.2, 1.5, 0, true);
  sign(g, '旅社', 0.6, 1.5, -3.35, 2.0, -2.35, { vertical: true });
  // Counter with ledger, abacus, brass lamp.
  table(g, -0.7, -1.0, 2.6, 0.9, 1.02);
  box(g, 2.6, 0.85, 0.08, mat(C.woodDark), -0.7, 0.45, -0.58);
  paperPile(g, -1.35, 1.05, -1.05, 0.09);
  const abacus = new THREE.Group();
  abacus.position.set(0.15, 1.1, -0.95);
  abacus.rotation.x = -0.35;
  box(abacus, 0.72, 0.05, 0.42, mat(C.woodDark), 0, 0, 0);
  for (let row = 0; row < 4; row += 1) {
    for (let i = 0; i < 9; i += 1) {
      ball(abacus, 0.032, mat(row === 1 && i > 5 ? C.redBright : C.wood),
        -0.3 + i * 0.075, 0.05, -0.14 + row * 0.09);
    }
  }
  g.add(abacus);
  const lampBase = cyl(g, 0.05, 0.09, 0.34, mat(C.brass, { metal: 0.6, rough: 0.35 }), -0.35, 1.22, -1.25, 12);
  lampBase.castShadow = false;
  ball(g, 0.09, mat('#ffca7a', { emissive: '#ff9a3a', ei: 1.6 }), -0.35, 1.48, -1.25);
  // Key board: every hook full except one.
  box(g, 1.5, 1.5, 0.08, mat(C.woodDark), 1.85, 1.85, -2.5);
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const x = 1.35 + col * 0.26;
      const y = 2.35 - row * 0.34;
      ball(g, 0.025, mat(C.brass, { metal: 0.6, rough: 0.3 }), x, y, -2.43);
      if (!(row === 1 && col === 2)) {
        box(g, 0.035, 0.17, 0.02, mat('#c8b88a', { metal: 0.5, rough: 0.35 }), x, y - 0.11, -2.43);
        box(g, 0.09, 0.07, 0.02, mat(C.paperOld), x, y - 0.23, -2.43);
      }
    }
  }
  // Window onto a funeral shed: pale light and a wreath outside.
  const winGroup = new THREE.Group();
  winGroup.position.set(3.0, 1.55, -1.35);
  winGroup.rotation.y = -0.55;
  box(winGroup, 1.5, 2.0, 0.12, mat(C.woodDark), 0, 0, -0.04);
  const winGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 1.78),
    new THREE.MeshBasicMaterial({ color: '#c3cbb6' }));
  winGlow.position.z = 0.03;
  winGroup.add(winGlow);
  box(winGroup, 0.06, 1.78, 0.05, mat(C.woodDark), 0, 0, 0.05);
  box(winGroup, 1.28, 0.06, 0.05, mat(C.woodDark), 0, 0.2, 0.05);
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.08, 10, 26), mat('#e6ddc6'));
  wreath.position.set(0, 0.28, 0.1);
  wreath.castShadow = true;
  winGroup.add(wreath);
  g.add(winGroup);
  // Black and white figures checking names at the counter.
  figure(g, -1.9, 0.15, '#1d1f24', Math.PI + 0.4, 1.04);
  figure(g, -0.15, 0.3, '#e2dcc8', Math.PI - 0.35, 1.04);
  const lamp = lantern(g, -0.7, 2.7, -0.6, C.red, 1.05);
  return (t) => { lamp.rotation.z = Math.sin(t * 0.95) * 0.06; };
}

// ---- 12 黎明双结局 -----------------------------------------------------
function station12(g: THREE.Group): Update {
  backdrop(g, '#3d4540');
  // River.
  const river = new THREE.Mesh(new THREE.PlaneGeometry(17, 6.5),
    mat('#2e4448', { rough: 0.18, metal: 0.3, emissive: '#7a5228', ei: 0.28 }));
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, 0.02, -4.6);
  g.add(river);
  // Stone bridge arc over the water.
  for (let i = 0; i < 9; i += 1) {
    const t = i / 8;
    const x = -3.2 + t * 6.4;
    const y = 0.35 + Math.sin(t * Math.PI) * 0.85;
    const step = box(g, 0.85, 0.2, 1.5, mat(i % 2 ? C.stone : '#686e68'), x, y, -3.1);
    step.rotation.z = Math.cos(t * Math.PI) * 0.32;
    cyl(g, 0.05, 0.05, 0.62, mat(C.stoneDark), x, y + 0.4, -3.78, 8);
    cyl(g, 0.05, 0.05, 0.62, mat(C.stoneDark), x, y + 0.4, -2.42, 8);
  }
  // Seven lanterns in a row; only the middle one is yours to light.
  const lamps: THREE.Group[] = [];
  for (let i = 0; i < 7; i += 1) {
    const x = -2.4 + i * 0.8;
    cyl(g, 0.035, 0.045, 1.5, mat(C.woodDark), x, 0.75, 0.9, 8);
    lamps.push(lantern(g, x, 1.72, 0.9, i === 3 ? '#e8a24a' : '#8a4a3a', i === 3 ? 1.2 : 0.92, i === 3));
  }
  // Brass oil lamp on a stone table, ledger beside it.
  table(g, 0, -0.55, 1.4, 0.75, 0.72);
  cyl(g, 0.16, 0.2, 0.12, mat(C.brass, { metal: 0.65, rough: 0.3 }), -0.3, 0.82, -0.55, 16);
  const flame = ball(g, 0.05, mat('#ffca7a', { emissive: '#ff9a3a', ei: 2.4 }), -0.3, 1.0, -0.55);
  flame.scale.y = 1.8;
  paperPile(g, 0.35, 0.75, -0.55, 0.06);
  // Door frame and threshold: stay or go.
  box(g, 0.18, 2.7, 0.18, mat(C.woodDark), 2.55, 1.35, 0.4);
  box(g, 0.18, 2.7, 0.18, mat(C.woodDark), 3.85, 1.35, 0.4);
  box(g, 1.65, 0.2, 0.2, mat(C.woodDark), 3.2, 2.78, 0.4);
  box(g, 1.5, 0.22, 0.34, mat(C.wood), 3.2, 0.11, 0.4);
  sign(g, '归灯', 0.95, 0.4, 3.2, 2.42, 0.52, { bg: '#26211d', fg: '#e8c87a' });
  figure(g, -2.9, 0.5, '#3a3f42', 0.7, 0.98);
  return (t) => {
    lamps.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.9 + i * 0.8) * 0.07; });
    flame.scale.set(1 + Math.sin(t * 8) * 0.12, 1.8 + Math.sin(t * 10) * 0.2, 1);
    river.position.y = 0.02 + Math.sin(t * 0.7) * 0.008;
  };
}

const BUILDERS: Array<(g: THREE.Group) => Update> = [
  station01, station02, station03, station04, station05, station06,
  station07, station08, station09, station10, station11, station12,
];

export const STATION_SCENE_NAMES = [
  '雨夜街口·馄饨摊', '旧书摊', '旧课桌', '祖宅·红嫁衣', '石街·红白队', '纸扎铺',
  '客栈后廊', '旧戏台', '老影院', '游戏铺', '旅社账房', '黎明石桥·七灯',
];

/**
 * Build the modeled set for one station at its route point.
 * Returns an animation update callback (call with elapsed seconds).
 */
export function buildStationScene(
  scene: THREE.Scene, stationIndex: number, sx: number, sy: number, sz: number,
): Update {
  currentStation = Math.max(0, Math.min(BUILDERS.length - 1, stationIndex));
  const group = new THREE.Group();
  group.position.set(sx, sy, sz);
  scene.add(group);
  const update = BUILDERS[currentStation](group);
  // Dust motes drifting in the lantern light — the air itself moves,
  // like a held shot in a short drama rather than a static model.
  const dustCount = 240;
  const positions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * 9;
    positions[i * 3 + 1] = Math.random() * 3.6 + 0.2;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 7 - 0.6;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({
    color: '#d8c9a4', size: 0.028, transparent: true, opacity: 0.5, depthWrite: false,
  }));
  group.add(dust);
  // 低空地表雾：脚踝高度半透明雾面，阴气下沉（Gemini 建议）。
  const fogCanvas = document.createElement('canvas');
  fogCanvas.width = fogCanvas.height = 256;
  const fctx = fogCanvas.getContext('2d')!;
  for (let i = 0; i < 46; i += 1) {
    const x = Math.random() * 256; const y = Math.random() * 256; const r = 30 + Math.random() * 80;
    const g = fctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(190,200,196,0.16)');
    g.addColorStop(1, 'rgba(190,200,196,0)');
    fctx.fillStyle = g; fctx.fillRect(0, 0, 256, 256);
  }
  const fogTex = new THREE.CanvasTexture(fogCanvas);
  fogTex.wrapS = fogTex.wrapT = THREE.RepeatWrapping;
  fogTex.repeat.set(3, 3);
  const groundFog = new THREE.Mesh(
    new THREE.PlaneGeometry(13, 10),
    new THREE.MeshBasicMaterial({ map: fogTex, transparent: true, opacity: 0.5, depthWrite: false }),
  );
  groundFog.rotation.x = -Math.PI / 2;
  groundFog.position.set(0, 0.22, -0.8);
  group.add(groundFog);
  // 悬浮死灰：比尘粒大、灰、慢坠（Gemini 建议）。
  const ashCount = 90;
  const ashPos = new Float32Array(ashCount * 3);
  for (let i = 0; i < ashCount; i += 1) {
    ashPos[i * 3] = (Math.random() - 0.5) * 8;
    ashPos[i * 3 + 1] = Math.random() * 3.4 + 0.3;
    ashPos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 0.6;
  }
  const ashGeo = new THREE.BufferGeometry();
  ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
  // 纸钱飘落（Gemini 建议：动态纸钱打破塑料感）
  const moneyGeo = new THREE.BufferGeometry();
  const moneyPos = new Float32Array(60 * 3);
  for (let i = 0; i < 60; i += 1) {
    moneyPos[i * 3] = sx + (Math.sin(i * 17.3) * 4.5);
    moneyPos[i * 3 + 1] = sy + 0.5 + ((i * 37) % 40) / 10;
    moneyPos[i * 3 + 2] = sz - 2 + Math.cos(i * 11.1) * 4;
  }
  moneyGeo.setAttribute('position', new THREE.BufferAttribute(moneyPos, 3));
  const paperMoney = new THREE.Points(moneyGeo, new THREE.PointsMaterial({
    color: '#c9a84c', size: 0.09, transparent: true, opacity: 0.75, depthWrite: false,
  }));
  scene.add(paperMoney);
  const ash = new THREE.Points(ashGeo, new THREE.PointsMaterial({
    color: '#9aa39c', size: 0.045, transparent: true, opacity: 0.55, depthWrite: false,
  }));
  group.add(ash);
  return (t) => {
    update(t);
    fogTex.offset.set(t * 0.008, t * 0.005);
    ash.position.y = -((t * 0.05) % 0.9);
    ash.rotation.y = -t * 0.01;
    dust.position.y = Math.sin(t * 0.24) * 0.16;
    dust.position.x = Math.sin(t * 0.16) * 0.22;
    dust.rotation.y = t * 0.012;
  };
}
