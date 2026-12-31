import * as THREE from 'three';
import './style.css';

/**
 * 《归灯》番外副本「考棚教室」
 * 第一人称程序化建模：破败教室、全班低头站立、点名册错名玩法。
 * 恐怖机制来自参考图：不是跳吓，是“秩序还在，人已经不对了”——
 * 玩家坐在自己的座位上，试卷姓名栏写着被误抄的名字。
 * 史料分层见 docs/research/考棚教室副本-民俗与地方志素材.md
 */

// ---------- UI ----------
const app = document.querySelector<HTMLDivElement>('#app')!;
app.innerHTML = `
  <div id="scene" aria-label="第一人称破败教室三维场景，拖动可以环顾"></div>
  <div class="vignette"></div>
  <div class="grain"></div>
  <header class="topbar">
    <div class="brand">归灯<small>番外副本 · 考棚教室</small></div>
    <div class="spacer"></div>
    <span class="clue-count" id="clueCount">线索 0 / 4</span>
    <button class="chip" id="soundBtn" type="button">声音：关</button>
    <button class="chip" id="sourceBtn" type="button">史料来源</button>
    <a class="chip" href="/">回老街</a>
  </header>
  <div class="hint" id="hint">拖 动 环 顾 教 室 · 点 桌 上 的 东 西</div>
  <section class="panel" aria-live="polite">
    <div class="speaker" id="speaker">上课铃</div>
    <div class="narrative" id="narrative"></div>
    <div class="actions" id="actions"></div>
    <div class="hotspots" id="hotspots"></div>
  </section>
  <div class="overlay" id="startOverlay">
    <div class="overlay-card">
      <div class="kicker">归 灯 · 番 外 副 本</div>
      <h1>考棚教室</h1>
      <h2>点 到 错 名 时 ， 不 要 答 到</h2>
      <p>上课铃响过很久了。全班都站着，低着头，没有人说话。<br>
      你坐在自己的座位上，试卷姓名栏里，写着一个被水泡开的名字。<br>
      <span class="rule">先看清教室，再等老师点名。</span></p>
      <button class="btn primary" id="startBtn" type="button">坐 好</button>
    </div>
  </div>
  <div class="overlay hidden" id="sourceOverlay" role="dialog" aria-label="史料来源">
    <div class="overlay-card sources-card">
      <div class="kicker">史 料 分 层</div>
      <h2>这间教室借了什么，没借什么</h2>
      <div id="sourceList"></div>
      <div class="close-row"><button class="btn" id="sourceClose" type="button">合 上</button></div>
    </div>
  </div>
`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const narrativeEl = $('narrative');
const speakerEl = $('speaker');
const actionsEl = $('actions');
const hotspotsEl = $('hotspots');
const clueCountEl = $('clueCount');

interface SourceItem { tag: string; cls: string; title: string; body: string; url?: string }
const SOURCES: SourceItem[] = [
  {
    tag: '地方志转述', cls: '',
    title: '海州石室书院与考棚（连云港）',
    body: '清嘉庆七年（1802）海州知州唐仲冕建石室书院；嘉庆十年增建号房（俗称考棚）850 间，请学政到海州主持考试；书院历经变迁，最终成为现在的海州高级中学。本副本“考棚—教室”叠影取材于此，但教室里的人和事均为虚构，不指认任何真实学校发生过剧情。',
    url: 'https://m.thepaper.cn/newsDetail_forward_34504202',
  },
  {
    tag: '地方志转述', cls: '',
    title: '书院建在庙里、书院旁建文昌阁',
    body: '朐山书院乾隆五十三年（1788）在海州南门外蒲神庙重建；板浦敦善书院旁建文昌阁，“俨然学官规制”。读书的地方与祭祀的地方在海州历史上本就叠在一起——这是场景气质的依据，不是灵异证据。',
    url: 'https://m.thepaper.cn/newsDetail_forward_34504202',
  },
  {
    tag: '文献', cls: '',
    title: '《钦定大清会典》：听唱名、搜检、给卷、各归号舍',
    body: '乡试入场要依次唱名、搜检、领卷、归号舍；号舍按《千字文》“天地玄黄”编号，一人一间。副本里“点名—领卷—对号入座”的秩序感借自这套科举入场程序，抽屉里的号牌即由此转译。',
    url: 'https://www.gz.gov.cn/zlgz/whgz/content/post_8393826.html',
  },
  {
    tag: '文献', cls: '',
    title: '魁星朱笔与文昌司禄',
    body: '《史记·天官书》载文昌宫六星，其一曰司禄；后世文昌帝君主管功名禄位，魁星手持朱笔“点斗”，民间有“任你文章高八斗，就怕朱笔不点头”之说。副本结尾用朱笔划开错名，是对“朱笔定名次”的创作转译。',
    url: 'https://news.qq.com/rain/a/20220527A0926200?suid=&media_id=',
  },
  {
    tag: '口头', cls: 'oral',
    title: '“十个学校九个坟”与校园传说',
    body: '这是民间概括，不是统计结论：城市扩张时学校常建在城外荒地、旧墓地附近，土地反复利用催生校园口述传说。副本只借“老校舍是记忆锚点”的氛围，不宣称任何学校靠学生阳气镇压阴气——那类说法没有可靠依据。',
    url: 'https://www.tnttimes.net/?p=338248',
  },
  {
    tag: '待核', cls: 'oral',
    title: '“夜里有人叫全名不要应”——出处未核实',
    body: '网络文章常引袁枚《子不语》称“夜行闻呼姓名，切不可应”，本次检索未在《子不语》原文中找到对应篇目，按台账规则标为“网络转载、原文待核对”，不作为解谜依据。副本“点到错名不要答到”是游戏规则（创作转译），与《归灯》客簿错名母题相连，不冒充古训。',
  },
  {
    tag: '创作转译', cls: 'fiction',
    title: '全班低头站立、点名册与客簿同栏',
    body: '蓝白校服、低头罚站、试卷姓名栏、点名册出现“姓名／去处”两栏，均为本作虚构：把《归灯》“沈｜归家被误抄成沈归”的错名机制，搬进一代人共同的教室记忆里。短剧靠台词反转，副本靠玩家自己坐在座位上发现不对。',
  },
];
$('sourceList').innerHTML = SOURCES.map((s) => `
  <div class="source-item">
    <span class="tag ${s.cls}">${s.tag}</span><b>${s.title}</b>
    <p>${s.body}${s.url ? `<br><a href="${s.url}" target="_blank" rel="noreferrer">查看来源 ↗</a>` : ''}</p>
  </div>`).join('');

// ---------- Canvas textures ----------
function canvasTexture(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
// Deterministic pseudo-random so the room looks the same every visit.
function rng(seed: number) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
function grime(ctx: CanvasRenderingContext2D, w: number, h: number, rand: () => number, n: number, alpha: number) {
  for (let i = 0; i < n; i += 1) {
    const x = rand() * w; const y = rand() * h; const r = 8 + rand() * 90;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    const tone = rand() > 0.5 ? '58,56,44' : '30,34,30';
    g.addColorStop(0, `rgba(${tone},${alpha * (0.4 + rand() * 0.6)})`);
    g.addColorStop(1, `rgba(${tone},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

const wallTex = canvasTexture(1024, 512, (ctx, w, h) => {
  const rand = rng(11);
  ctx.fillStyle = '#a8aba0'; ctx.fillRect(0, 0, w, h);
  // Classic Chinese classroom green wainscot.
  ctx.fillStyle = '#4d6357'; ctx.fillRect(0, h * 0.62, w, h * 0.38);
  ctx.fillStyle = 'rgba(20,26,22,0.55)'; ctx.fillRect(0, h * 0.62, w, 5);
  grime(ctx, w, h, rand, 55, 0.2);
  // Water streaks from the ceiling.
  for (let i = 0; i < 26; i += 1) {
    const x = rand() * w; const len = 60 + rand() * 260;
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, 'rgba(52,50,38,0.5)'); g.addColorStop(1, 'rgba(52,50,38,0)');
    ctx.fillStyle = g; ctx.fillRect(x, 0, 3 + rand() * 14, len);
  }
  // Peeling patches.
  for (let i = 0; i < 18; i += 1) {
    ctx.fillStyle = `rgba(122,116,100,${0.1 + rand() * 0.18})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h * 0.6, 6 + rand() * 42, 4 + rand() * 22, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
});
wallTex.wrapS = THREE.RepeatWrapping;

const floorTex = canvasTexture(1024, 1024, (ctx, w, h) => {
  const rand = rng(23);
  ctx.fillStyle = '#777a72'; ctx.fillRect(0, 0, w, h);
  const tile = w / 8;
  for (let x = 0; x < 8; x += 1) for (let y = 0; y < 8; y += 1) {
    ctx.fillStyle = `rgba(${96 + rand() * 30},${100 + rand() * 28},${92 + rand() * 24},1)`;
    ctx.fillRect(x * tile + 2, y * tile + 2, tile - 4, tile - 4);
  }
  grime(ctx, w, h, rand, 120, 0.4);
});
floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
floorTex.repeat.set(3, 3);

const ceilingTex = canvasTexture(1024, 1024, (ctx, w, h) => {
  const rand = rng(37);
  ctx.fillStyle = '#b2b4aa'; ctx.fillRect(0, 0, w, h);
  const tile = w / 6;
  for (let x = 0; x < 6; x += 1) for (let y = 0; y < 6; y += 1) {
    const missing = rand() > 0.86;
    ctx.fillStyle = missing ? '#14161a' : `rgb(${148 + rand() * 26},${150 + rand() * 24},${140 + rand() * 20})`;
    ctx.fillRect(x * tile + 3, y * tile + 3, tile - 6, tile - 6);
    if (!missing) grime(ctx, tile, tile, rand, 2, 0.25);
  }
  ctx.strokeStyle = 'rgba(40,42,40,0.7)'; ctx.lineWidth = 4;
  for (let i = 0; i <= 6; i += 1) {
    ctx.beginPath(); ctx.moveTo(i * tile, 0); ctx.lineTo(i * tile, h); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * tile); ctx.lineTo(w, i * tile); ctx.stroke();
  }
  grime(ctx, w, h, rand, 70, 0.45);
});
ceilingTex.wrapS = ceilingTex.wrapT = THREE.RepeatWrapping;
ceilingTex.repeat.set(2, 2);

const blackboardTex = canvasTexture(1600, 560, (ctx, w, h) => {
  const rand = rng(41);
  ctx.fillStyle = '#22332b'; ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, rand, 60, 0.3);
  // Chalk smears from years of erasing.
  for (let i = 0; i < 46; i += 1) {
    ctx.fillStyle = `rgba(220,228,218,${0.03 + rand() * 0.07})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 60 + rand() * 220, 10 + rand() * 30, (rand() - 0.5) * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(232,238,230,0.92)';
  ctx.font = '64px "Kaiti SC","STKaiti","KaiTi",serif';
  ctx.fillText('点 名', 70, 105);
  ctx.font = '40px "Kaiti SC","STKaiti","KaiTi",serif';
  ctx.fillStyle = 'rgba(232,238,230,0.78)';
  const names = ['陈小满', '陆守成', '沈映禾', '沈 归', '……'];
  names.forEach((name, i) => ctx.fillText(name, 80, 190 + i * 72));
  // The wrong name, circled in faded red chalk.
  ctx.strokeStyle = 'rgba(196,64,48,0.85)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(150, 392, 118, 44, -0.04, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = 'rgba(232,238,230,0.55)';
  ctx.font = '36px "Kaiti SC","STKaiti","KaiTi",serif';
  ctx.fillText('不在座位上的人，不要替他答到。', 560, 200);
  ctx.fillText('姓名写错的人，不要认。', 560, 280);
  ctx.fillStyle = 'rgba(232,238,230,0.34)';
  ctx.font = '32px "Kaiti SC","STKaiti","KaiTi",serif';
  ctx.fillText('2006 年 · 暴雨 · 早自习', 1080, 500);
  // Faint repeated writing in the corner, as if practised by someone else.
  ctx.fillStyle = 'rgba(232,238,230,0.2)';
  ctx.font = '30px "Kaiti SC","STKaiti","KaiTi",serif';
  for (let i = 0; i < 5; i += 1) ctx.fillText('沈归 沈归 沈归', 1060, 120 + i * 46);
});

const sloganTex = canvasTexture(1600, 150, (ctx, w, h) => {
  const rand = rng(53);
  ctx.fillStyle = '#8d2a20'; ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, rand, 36, 0.4);
  ctx.fillStyle = 'rgba(244,232,205,0.94)';
  ctx.font = '92px "Kaiti SC","STKaiti","KaiTi",serif';
  ctx.textAlign = 'center';
  ctx.fillText('好 好 学 习', w * 0.27, 108);
  // The second half has faded almost to nothing.
  ctx.fillStyle = 'rgba(244,232,205,0.16)';
  ctx.fillText('天 天 向 上', w * 0.74, 108);
});

function paperTexture(nameLine: string, seed: number, redMarks: boolean) {
  return canvasTexture(640, 880, (ctx, w, h) => {
    const rand = rng(seed);
    ctx.fillStyle = '#ddd6bf'; ctx.fillRect(0, 0, w, h);
    grime(ctx, w, h, rand, 34, 0.28);
    ctx.strokeStyle = 'rgba(70,66,54,0.65)'; ctx.lineWidth = 2;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.fillStyle = '#33302a';
    ctx.font = '34px "Kaiti SC","STKaiti","KaiTi",serif';
    ctx.fillText('语文 · 期中试卷', 190, 84);
    ctx.font = '27px "Kaiti SC","STKaiti","KaiTi",serif';
    ctx.fillText(nameLine, 52, 146);
    ctx.strokeStyle = 'rgba(90,86,70,0.4)'; ctx.lineWidth = 1;
    for (let y = 210; y < h - 70; y += 52) {
      ctx.beginPath(); ctx.moveTo(52, y); ctx.lineTo(w - 52, y); ctx.stroke();
      // Handwriting-like strokes, deliberately unreadable at a glance.
      ctx.strokeStyle = 'rgba(48,50,66,0.55)';
      let x = 60 + rand() * 30;
      while (x < w - 110) {
        const len = 14 + rand() * 30;
        ctx.beginPath();
        ctx.moveTo(x, y - 12 + rand() * 6);
        ctx.quadraticCurveTo(x + len / 2, y - 24 + rand() * 14, x + len, y - 10 + rand() * 6);
        ctx.stroke();
        x += len + 12 + rand() * 22;
      }
      ctx.strokeStyle = 'rgba(90,86,70,0.4)';
    }
    if (redMarks) {
      ctx.strokeStyle = 'rgba(172,40,30,0.8)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(120, 300); ctx.lineTo(180, 360); ctx.lineTo(300, 250); ctx.stroke();
      ctx.font = '56px "Kaiti SC","STKaiti","KaiTi",serif';
      ctx.fillStyle = 'rgba(172,40,30,0.85)';
      ctx.fillText('阅', w - 150, 170);
    }
    // Water stain swallowing the name field.
    const g = ctx.createRadialGradient(300, 140, 10, 300, 140, 240);
    g.addColorStop(0, 'rgba(120,104,66,0.4)'); g.addColorStop(1, 'rgba(120,104,66,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, 380);
  });
}

const uniformTex = canvasTexture(512, 512, (ctx, w, h) => {
  const rand = rng(67);
  ctx.fillStyle = '#b9bcb2'; ctx.fillRect(0, 0, w, h);
  grime(ctx, w, h, rand, 46, 0.22);
  for (let i = 0; i < 22; i += 1) {
    ctx.fillStyle = `rgba(74,72,58,${0.06 + rand() * 0.16})`;
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 8 + rand() * 46, 5 + rand() * 26, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
});

const crackTex = canvasTexture(512, 640, (ctx, w, h) => {
  const rand = rng(71);
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(240,246,244,0.75)'; ctx.lineWidth = 2;
  const cx = w * 0.3; const cy = h * 0.42;
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2 + rand() * 0.3;
    const len = 90 + rand() * 260;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.stroke();
  }
  for (let r = 36; r < 210; r += 34) {
    ctx.beginPath(); ctx.arc(cx, cy, r, rand() * 2, rand() * 2 + 3.6); ctx.stroke();
  }
});

// ---------- Scene ----------
const host = $('scene');
const scene = new THREE.Scene();
scene.background = new THREE.Color('#aeb6ae');
scene.fog = new THREE.FogExp2('#b4bcb2', 0.038);

const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 60);
// Seated at your own desk, second column from the right, back row.
const CAMERA_POS = new THREE.Vector3(1.74, 1.6, 3.18);
camera.position.copy(CAMERA_POS);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);

scene.add(new THREE.HemisphereLight('#e2e8dc', '#565e54', 1.65));
scene.add(new THREE.AmbientLight('#cfd4c6', 0.38));
const windowLight = new THREE.DirectionalLight('#f0f3e8', 3.1);
windowLight.position.set(-9, 5.5, 1.5);
windowLight.target.position.set(3, 0.6, -1);
windowLight.castShadow = true;
windowLight.shadow.mapSize.set(1024, 1024);
windowLight.shadow.camera.left = -8; windowLight.shadow.camera.right = 8;
windowLight.shadow.camera.top = 8; windowLight.shadow.camera.bottom = -8;
scene.add(windowLight, windowLight.target);
const tubeLight = new THREE.PointLight('#dfe8d8', 7, 11, 1.8);
tubeLight.position.set(0, 3.25, -1.2);
scene.add(tubeLight);

const MAT = {
  wall: new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.96 }),
  floor: new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.94 }),
  ceiling: new THREE.MeshStandardMaterial({ map: ceilingTex, roughness: 1 }),
  deskTop: new THREE.MeshStandardMaterial({ color: '#7a6650', roughness: 0.86 }),
  deskLeg: new THREE.MeshStandardMaterial({ color: '#4c4f4c', roughness: 0.6, metalness: 0.45 }),
  chair: new THREE.MeshStandardMaterial({ color: '#6e5a44', roughness: 0.9 }),
  paper: new THREE.MeshStandardMaterial({ color: '#d9d2ba', roughness: 0.95, side: THREE.DoubleSide }),
  uniformTop: new THREE.MeshStandardMaterial({ map: uniformTex, roughness: 0.96 }),
  uniformBlue: new THREE.MeshStandardMaterial({ color: '#2e4d7d', roughness: 0.92 }),
  uniformBlueDark: new THREE.MeshStandardMaterial({ color: '#243d63', roughness: 0.95 }),
  skin: new THREE.MeshStandardMaterial({ color: '#b99f88', roughness: 0.85 }),
  hair: new THREE.MeshStandardMaterial({ color: '#1c1a18', roughness: 0.95 }),
  dark: new THREE.MeshStandardMaterial({ color: '#22251f', roughness: 0.95 }),
  board: new THREE.MeshStandardMaterial({ map: blackboardTex, roughness: 0.9 }),
  frame: new THREE.MeshStandardMaterial({ color: '#5c665f', roughness: 0.7, metalness: 0.3 }),
};

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

// Room shell: 10m wide, 11m deep, 3.6m high. Blackboard at z=-6.
const ROOM = { w: 10, d: 11, h: 3.6, front: -6, back: 5 };
{
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), MAT.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (ROOM.front + ROOM.back) / 2);
  floor.receiveShadow = true;
  scene.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.d), MAT.ceiling);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, ROOM.h, (ROOM.front + ROOM.back) / 2);
  scene.add(ceiling);

  const front = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, ROOM.h), MAT.wall);
  front.position.set(0, ROOM.h / 2, ROOM.front);
  front.receiveShadow = true;
  scene.add(front);

  const back = front.clone();
  back.position.z = ROOM.back;
  back.rotation.y = Math.PI;
  scene.add(back);

  const right = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.d, ROOM.h), MAT.wall);
  right.rotation.y = -Math.PI / 2;
  right.position.set(ROOM.w / 2, ROOM.h / 2, (ROOM.front + ROOM.back) / 2);
  right.receiveShadow = true;
  scene.add(right);

  // Left wall is built around four tall windows.
  const leftGroup = new THREE.Group();
  const wallSeg = (z0: number, z1: number, y0: number, y1: number) => {
    const seg = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), MAT.wall);
    seg.rotation.y = Math.PI / 2;
    seg.position.set(-ROOM.w / 2, (y0 + y1) / 2, (z0 + z1) / 2);
    seg.receiveShadow = true;
    leftGroup.add(seg);
  };
  const windowZ = [-4.4, -1.9, 0.6, 3.1];
  const winW = 1.9; const winY0 = 0.95; const winY1 = 3.05;
  wallSeg(ROOM.front, ROOM.back, 0, winY0);
  wallSeg(ROOM.front, ROOM.back, winY1, ROOM.h);
  let cursor = ROOM.front;
  for (const z of windowZ) {
    wallSeg(cursor, z - winW / 2, winY0, winY1);
    cursor = z + winW / 2;
  }
  wallSeg(cursor, ROOM.back, winY0, winY1);
  scene.add(leftGroup);

  // Window glass, frames, cracks, and the blown-out daylight beyond.
  const glassMat = new THREE.MeshBasicMaterial({ color: '#e9f0e9', transparent: true, opacity: 0.88 });
  const crackMat = new THREE.MeshBasicMaterial({ map: crackTex, transparent: true, opacity: 0.9, depthWrite: false });
  windowZ.forEach((z, i) => {
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, winY1 - winY0), glassMat);
    glass.rotation.y = Math.PI / 2;
    glass.position.set(-ROOM.w / 2 - 0.06, (winY0 + winY1) / 2, z);
    scene.add(glass);
    if (i === 0 || i === 3) {
      const crack = new THREE.Mesh(new THREE.PlaneGeometry(winW, winY1 - winY0), crackMat);
      crack.rotation.y = Math.PI / 2;
      crack.position.set(-ROOM.w / 2 + 0.02, (winY0 + winY1) / 2, z);
      scene.add(crack);
    }
    const frameMat = MAT.frame;
    const top = box(0.09, 0.09, winW + 0.12, frameMat, -ROOM.w / 2, winY1, z);
    const sill = box(0.24, 0.07, winW + 0.16, frameMat, -ROOM.w / 2 + 0.05, winY0 - 0.03, z);
    const midV = box(0.07, winY1 - winY0, 0.07, frameMat, -ROOM.w / 2, (winY0 + winY1) / 2, z);
    const midH = box(0.07, 0.07, winW, frameMat, -ROOM.w / 2, (winY0 + winY1) / 2 + 0.35, z);
    scene.add(top, sill, midV, midH);
    // Light shaft slanting in from each window.
    const shaft = new THREE.Mesh(
      new THREE.PlaneGeometry(6.4, winY1 - winY0 - 0.2),
      new THREE.MeshBasicMaterial({
        color: '#f2f4e4', transparent: true, opacity: 0.055,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      }),
    );
    shaft.position.set(-ROOM.w / 2 + 3.0, 1.75, z);
    shaft.rotation.set(0, Math.PI / 2, 0.32);
    scene.add(shaft);
  });

  // Blackboard, slogan banner, podium.
  const board = box(5.6, 1.55, 0.08, MAT.board, -0.4, 1.95, ROOM.front + 0.09);
  const boardFrame = box(5.8, 1.72, 0.05, MAT.frame, -0.4, 1.95, ROOM.front + 0.04);
  const slogan = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 0.52),
    new THREE.MeshStandardMaterial({ map: sloganTex, roughness: 0.9 }),
  );
  slogan.position.set(-0.4, 3.12, ROOM.front + 0.07);
  const podium = box(1.5, 0.22, 1.1, MAT.deskTop, -0.4, 0.11, ROOM.front + 1.0);
  const lectern = box(1.15, 0.95, 0.62, MAT.deskTop, -0.4, 0.68, ROOM.front + 0.95);
  scene.add(boardFrame, board, slogan, podium, lectern);

  // Roll book left open on the lectern — its columns are not a class list.
  const rollTex = canvasTexture(640, 420, (ctx, w, h) => {
    const rand = rng(83);
    ctx.fillStyle = '#d8cfb2'; ctx.fillRect(0, 0, w, h);
    grime(ctx, w, h, rand, 26, 0.3);
    ctx.fillStyle = '#35322a';
    ctx.font = '30px "Kaiti SC","STKaiti","KaiTi",serif';
    ctx.fillText('姓名', 90, 58); ctx.fillText('去处', 400, 58);
    ctx.strokeStyle = 'rgba(70,64,50,0.6)';
    ctx.beginPath(); ctx.moveTo(320, 24); ctx.lineTo(320, h - 24); ctx.stroke();
    const rows: Array<[string, string]> = [
      ['陈小满', '（空）'], ['陆守成', '无名'], ['沈映禾', '带沈归归家'], ['沈 归', '？'],
    ];
    rows.forEach(([a, b], i) => {
      ctx.fillText(a, 90, 128 + i * 72);
      ctx.fillText(b, 400, 128 + i * 72);
      ctx.beginPath(); ctx.moveTo(40, 150 + i * 72); ctx.lineTo(w - 40, 150 + i * 72); ctx.stroke();
    });
  });
  const roll = new THREE.Mesh(
    new THREE.PlaneGeometry(0.78, 0.52),
    new THREE.MeshStandardMaterial({ map: rollTex, roughness: 0.95 }),
  );
  roll.rotation.x = -Math.PI / 2 + 0.24;
  roll.position.set(-0.4, 1.19, ROOM.front + 0.95);
  scene.add(roll);

  // Back-wall honour board nobody has updated in twenty years.
  const honourTex = canvasTexture(900, 520, (ctx, w, h) => {
    const rand = rng(97);
    ctx.fillStyle = '#6d3a2c'; ctx.fillRect(0, 0, w, h);
    grime(ctx, w, h, rand, 40, 0.4);
    ctx.fillStyle = 'rgba(244,232,205,0.9)';
    ctx.font = '58px "Kaiti SC","STKaiti","KaiTi",serif';
    ctx.textAlign = 'center';
    ctx.fillText('光 荣 榜', w / 2, 92);
    ctx.font = '34px "Kaiti SC","STKaiti","KaiTi",serif';
    ctx.fillStyle = 'rgba(244,232,205,0.62)';
    ['第一名', '第二名', '第三名'].forEach((t, i) => ctx.fillText(t, 190 + i * 260, 210));
    ctx.fillStyle = 'rgba(244,232,205,0.3)';
    ctx.fillText('（名字被水泡掉了）', w / 2, 360);
  });
  const honour = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.5),
    new THREE.MeshStandardMaterial({ map: honourTex, roughness: 0.95 }),
  );
  honour.rotation.y = Math.PI;
  honour.position.set(-1.6, 2.1, ROOM.back - 0.06);
  scene.add(honour);

  // Door on the right wall, shut. Light under it, sometimes.
  const door = box(0.08, 2.25, 1.0, new THREE.MeshStandardMaterial({ color: '#54655a', roughness: 0.85 }), ROOM.w / 2 - 0.05, 1.12, -4.6);
  const doorGlass = box(0.04, 0.7, 0.55, new THREE.MeshBasicMaterial({ color: '#cdd8cc' }), ROOM.w / 2 - 0.1, 1.62, -4.6);
  scene.add(door, doorGlass);
}

// Ceiling fans, turning far too slowly.
const fans: THREE.Group[] = [];
for (const [fx, fz] of [[-1.6, -3.2], [1.6, -0.4], [-1.6, 2.4]] as const) {
  const fan = new THREE.Group();
  fan.position.set(fx, ROOM.h - 0.42, fz);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.42, 8), MAT.frame);
  rod.position.y = 0.21;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.16, 14), MAT.frame);
  fan.add(rod, hub);
  for (let i = 0; i < 3; i += 1) {
    const blade = box(1.02, 0.02, 0.2, new THREE.MeshStandardMaterial({ color: '#8b968a', roughness: 0.8 }), 0.6, 0, 0);
    const holder = new THREE.Group();
    holder.rotation.y = (i / 3) * Math.PI * 2;
    blade.rotation.z = 0.1;
    holder.add(blade);
    fan.add(holder);
  }
  fans.push(fan);
  scene.add(fan);
}

// Fluorescent tubes; one of them cannot decide whether it is on.
const tubeMat = new THREE.MeshBasicMaterial({ color: '#dde5d4' });
for (const [tx, tz] of [[-2.4, -2.2], [2.4, -2.2], [-2.4, 1.4], [2.4, 1.4]] as const) {
  const tube = box(1.5, 0.05, 0.16, tubeMat, tx, ROOM.h - 0.09, tz);
  tube.castShadow = false;
  scene.add(tube);
}

// ---------- Desks, chairs, paper ----------
const deskRand = rng(101);
function makeDesk(x: number, z: number, opts: { papers?: number; overturnedChair?: boolean } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = (deskRand() - 0.5) * 0.07;
  const top = box(1.18, 0.05, 0.58, MAT.deskTop, 0, 0.74, 0);
  const modesty = box(1.1, 0.34, 0.04, MAT.deskTop, 0, 0.52, -0.24);
  g.add(top, modesty);
  for (const [lx, lz] of [[-0.53, -0.23], [0.53, -0.23], [-0.53, 0.23], [0.53, 0.23]] as const) {
    g.add(box(0.05, 0.72, 0.05, MAT.deskLeg, lx, 0.36, lz));
  }
  // Chair behind the desk (toward the back of the room).
  const chair = new THREE.Group();
  chair.position.set((deskRand() - 0.5) * 0.16, 0, 0.55);
  chair.rotation.y = (deskRand() - 0.5) * 0.5;
  if (opts.overturnedChair) {
    chair.rotation.z = Math.PI / 2.15;
    chair.position.y = 0.24;
    chair.position.x += 0.35;
  }
  chair.add(box(0.44, 0.04, 0.42, MAT.chair, 0, 0.45, 0));
  chair.add(box(0.44, 0.4, 0.04, MAT.chair, 0, 0.78, 0.2));
  for (const [lx, lz] of [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]] as const) {
    chair.add(box(0.04, 0.45, 0.04, MAT.deskLeg, lx, 0.22, lz));
  }
  g.add(chair);
  // Stacks of exam papers, exercise books, a pencil case.
  const stacks = opts.papers ?? (deskRand() > 0.35 ? 1 : 2);
  for (let i = 0; i < stacks; i += 1) {
    const px = -0.36 + deskRand() * 0.72;
    const pz = (deskRand() - 0.5) * 0.3;
    const height = 0.03 + deskRand() * 0.11;
    const stack = box(0.3, height, 0.42, MAT.paper, px, 0.765 + height / 2, pz);
    stack.rotation.y = (deskRand() - 0.5) * 0.35;
    g.add(stack);
    const sheet = new THREE.Mesh(
      new THREE.PlaneGeometry(0.29, 0.41),
      new THREE.MeshStandardMaterial({ map: paperTexture('姓名：＿＿＿＿', 200 + Math.floor(deskRand() * 500), deskRand() > 0.6), roughness: 0.95 }),
    );
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = stack.rotation.y;
    sheet.position.set(px, 0.77 + height, pz);
    g.add(sheet);
  }
  if (deskRand() > 0.45) {
    const caseMesh = box(0.22, 0.045, 0.08, MAT.uniformBlueDark, 0.34, 0.79, 0.14);
    caseMesh.rotation.y = deskRand() * 0.8;
    g.add(caseMesh);
  }
  scene.add(g);
  return g;
}

const COLS = [-3.3, -1.65, 0, 1.65, 3.3];
const ROWS = [-3.4, -1.75, -0.1, 1.55];
const PLAYER_DESK = { x: 1.65, z: 1.55 };
for (const x of COLS) {
  for (const z of ROWS) {
    if (x === PLAYER_DESK.x && z === PLAYER_DESK.z) continue;
    makeDesk(x, z, { overturnedChair: deskRand() > 0.86 });
  }
}
// One extra desk at the back that belongs to nobody. Its chair faces the wall.
makeDesk(-3.3, 3.6, { papers: 2 });

// Scattered paper on the floor, drifted against the walls.
{
  const rand = rng(113);
  const geo = new THREE.PlaneGeometry(0.29, 0.41);
  for (let i = 0; i < 130; i += 1) {
    const sheet = new THREE.Mesh(geo, MAT.paper);
    sheet.rotation.x = -Math.PI / 2;
    sheet.rotation.z = rand() * Math.PI * 2;
    sheet.position.set(-4.7 + rand() * 9.4, 0.006 + rand() * 0.012, ROOM.front + 0.4 + rand() * 10.2);
    sheet.receiveShadow = true;
    scene.add(sheet);
  }
}

// ---------- Students ----------
// Low-poly figures in blue-and-white uniforms, standing beside their desks,
// heads bowed. The horror is in the stillness and the uniformity, so the
// models stay simple and the posture does the work.
interface Student {
  group: THREE.Group;
  head: THREE.Group;
  phase: number;
  homeYaw: number;
}
const students: Student[] = [];

function makeStudent(x: number, z: number, opts: { girl?: boolean; yaw?: number; scale?: number } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  const yaw = opts.yaw ?? 0; // facing the blackboard (-z)
  g.rotation.y = yaw;
  const s = opts.scale ?? (0.94 + deskRand() * 0.1);
  g.scale.setScalar(s);

  // Legs: blue track pants with a white stripe.
  for (const side of [-1, 1]) {
    const leg = box(0.15, 0.82, 0.17, MAT.uniformBlue, side * 0.1, 0.41, 0);
    const stripe = box(0.035, 0.8, 0.02, MAT.paper, side * 0.185, 0.41, 0);
    const shoe = box(0.14, 0.07, 0.27, MAT.paper, side * 0.1, 0.035, -0.04);
    g.add(leg, stripe, shoe);
  }
  // Torso: tapered dirty-white jacket with rounded shoulders, blue collar.
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.225, 0.62, 18), MAT.uniformTop);
  torso.scale.set(1.18, 1, 0.66);
  torso.position.set(0, 1.13, 0);
  torso.rotation.x = 0.14; // shoulders slumped forward
  torso.castShadow = true;
  const shoulders = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 12), MAT.uniformTop);
  shoulders.scale.set(1.25, 0.52, 0.72);
  shoulders.position.set(0, 1.42, 0.01);
  shoulders.castShadow = true;
  const collar = box(0.26, 0.08, 0.2, MAT.uniformBlue, 0, 1.46, 0.01);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.235, 0.09, 18), MAT.uniformBlue);
  hem.scale.set(1.18, 1, 0.66);
  hem.position.set(0, 0.85, 0);
  g.add(torso, shoulders, collar, hem);
  // Arms hanging straight down, blue sleeves, white cuff stripes.
  for (const side of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(side * 0.255, 1.4, 0);
    arm.rotation.z = side * 0.06;
    arm.rotation.x = 0.12;
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.062, 0.56, 12), MAT.uniformBlue);
    sleeve.position.set(0, -0.26, 0);
    sleeve.castShadow = true;
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.07, 12), MAT.paper);
    cuff.position.set(0, -0.5, 0);
    const hand = box(0.08, 0.15, 0.045, MAT.skin, 0, -0.62, 0);
    arm.add(sleeve, cuff, hand);
    g.add(arm);
  }
  // Head, bowed. Hair cap; girls get a ponytail.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 10), MAT.skin);
  neck.position.set(0, 1.5, -0.02);
  g.add(neck);
  const head = new THREE.Group();
  head.position.set(0, 1.54, -0.05);
  head.rotation.x = 0.66;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.112, 20, 16), MAT.skin);
  skull.position.y = 0.11;
  skull.scale.set(0.9, 1.1, 0.96);
  skull.castShadow = true;
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.118, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.52),
    MAT.hair,
  );
  hair.position.set(0, 0.125, 0.018);
  hair.rotation.x = -0.5;
  head.add(skull, hair);
  if (opts.girl) {
    const tail = box(0.09, 0.34, 0.07, MAT.hair, 0, 0.02, 0.15);
    tail.rotation.x = 0.3;
    head.add(tail);
  }
  g.add(head);
  scene.add(g);
  const student: Student = { group: g, head, phase: deskRand() * Math.PI * 2, homeYaw: yaw };
  students.push(student);
  return student;
}

// Stand them beside most desks; leave a few seats pointedly empty.
const emptySeats = new Set(['0,-0.1', '3.3,-1.75', '-1.65,1.55']);
for (const x of COLS) {
  for (const z of ROWS) {
    if (x === PLAYER_DESK.x && z === PLAYER_DESK.z) continue;
    if (emptySeats.has(`${x},${z}`)) continue;
    makeStudent(x + 0.52, z + 0.18, { girl: deskRand() > 0.5 });
  }
}
// The deskmate: closer than anyone, facing slightly toward you.
makeStudent(PLAYER_DESK.x - 1.18, PLAYER_DESK.z + 0.1, { girl: true, yaw: 0.85 });
// One student at the window, forehead nearly on the glass.
makeStudent(-4.45, 0.6, { yaw: -Math.PI / 2 });
// The teacher, back to the class, facing the blackboard for twenty years.
const teacher = makeStudent(-0.4, ROOM.front + 1.75, { scale: 1.04 });
teacher.group.traverse((obj) => {
  if (obj instanceof THREE.Mesh && (obj.material === MAT.uniformTop || obj.material === MAT.uniformBlue)) {
    obj.material = MAT.dark;
  }
});

// ---------- Your desk, your hands, your paper ----------
{
  const desk = makeDesk(PLAYER_DESK.x, PLAYER_DESK.z, { papers: 1 });
  desk.rotation.y = 0;
  // The exam paper directly in front of you.
  const exam = new THREE.Mesh(
    new THREE.PlaneGeometry(0.42, 0.58),
    new THREE.MeshStandardMaterial({
      map: paperTexture('姓名：沈 归　班级：初二（3）班', 7, false),
      roughness: 0.92,
    }),
  );
  exam.rotation.x = -Math.PI / 2;
  exam.rotation.z = 0.05;
  exam.position.set(PLAYER_DESK.x + 0.02, 0.772, PLAYER_DESK.z + 0.02);
  scene.add(exam);
  // A tall stack of papers to your left, like the reference frame.
  for (let i = 0; i < 3; i += 1) {
    const stack = box(0.34, 0.09 + i * 0.035, 0.46, MAT.paper, PLAYER_DESK.x - 0.62 + i * 0.05, 0.82 + i * 0.05, PLAYER_DESK.z - 0.05);
    stack.rotation.y = (i - 1) * 0.14;
    scene.add(stack);
  }
  // Your sleeves and hands resting on the desk edge.
  for (const side of [-1, 1]) {
    const sleeve = box(0.15, 0.13, 0.52, MAT.uniformBlue, PLAYER_DESK.x + side * 0.34, 0.8, PLAYER_DESK.z + 0.42);
    sleeve.rotation.x = 0.1;
    const cuff = box(0.16, 0.14, 0.07, MAT.paper, PLAYER_DESK.x + side * 0.34, 0.8, PLAYER_DESK.z + 0.2);
    const hand = box(0.11, 0.045, 0.19, MAT.skin, PLAYER_DESK.x + side * 0.33, 0.79, PLAYER_DESK.z + 0.08);
    hand.rotation.y = side * -0.18;
    scene.add(sleeve, cuff, hand);
  }
  // The pen, stopped mid-stroke.
  const pen = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.013, 0.17, 10),
    new THREE.MeshStandardMaterial({ color: '#1d1f24', roughness: 0.4 }),
  );
  pen.rotation.set(Math.PI / 2, 0, 0.7);
  pen.position.set(PLAYER_DESK.x + 0.16, 0.79, PLAYER_DESK.z + 0.05);
  scene.add(pen);
}

// Dust hanging in the window light.
let dust: THREE.Points;
{
  const rand = rng(127);
  const count = 900;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = -4.8 + rand() * 9.2;
    positions[i * 3 + 1] = 0.3 + rand() * 3.0;
    positions[i * 3 + 2] = ROOM.front + 0.5 + rand() * 10;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  dust = new THREE.Points(geo, new THREE.PointsMaterial({
    color: '#f4f2df', size: 0.011, transparent: true, opacity: 0.34, depthWrite: false,
  }));
  scene.add(dust);
}

// ---------- Look controls (seated: you may turn your head, not leave) ----------
let yaw = 0.2;
let pitch = -0.12;
let targetYaw = yaw;
let lastDragAt = performance.now();
let targetPitch = pitch;
let dragging = false;
let lastX = 0;
let lastY = 0;
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

host.addEventListener('pointerdown', (e) => {
  dragging = true; lastX = e.clientX; lastY = e.clientY;
  host.setPointerCapture(e.pointerId);
  $('hint').classList.add('faded');
});
host.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  targetYaw = THREE.MathUtils.clamp(targetYaw - (e.clientX - lastX) * 0.0032, -1.15, 1.25); lastDragAt = performance.now();
  targetPitch = THREE.MathUtils.clamp(targetPitch - (e.clientY - lastY) * 0.0026, -0.62, 0.5);
  lastX = e.clientX; lastY = e.clientY;
});
const endDrag = () => { dragging = false; };
host.addEventListener('pointerup', endDrag);
host.addEventListener('pointercancel', endDrag);
window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft') targetYaw = Math.min(1.25, targetYaw + 0.18); lastDragAt = performance.now();
  if (e.key === 'ArrowRight') targetYaw = Math.max(-1.15, targetYaw - 0.18); lastDragAt = performance.now();
  if (e.key === 'ArrowUp') targetPitch = Math.min(0.5, targetPitch + 0.12);
  if (e.key === 'ArrowDown') targetPitch = Math.max(-0.62, targetPitch - 0.12);
});

function resize() {
  const w = host.clientWidth || window.innerWidth;
  const h = host.clientHeight || window.innerHeight;
  camera.aspect = w / h;
  // Portrait phones need a wider vertical field to keep the class in frame.
  camera.fov = camera.aspect < 0.8 ? 74 : 62;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
window.addEventListener('resize', resize);
resize();

// ---------- Procedural audio (fan hum, paper, a distant bell) ----------
class RoomAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  on = false;

  toggle() {
    if (!this.ctx) this.build();
    if (!this.ctx || !this.master) return false;
    this.on = !this.on;
    void this.ctx.resume();
    this.master.gain.linearRampToValueAtTime(this.on ? 0.5 : 0, this.ctx.currentTime + 0.6);
    return this.on;
  }
  private build() {
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(this.ctx.destination);
    // Fan hum.
    const hum = this.ctx.createOscillator();
    hum.type = 'sine'; hum.frequency.value = 96;
    const humGain = this.ctx.createGain(); humGain.gain.value = 0.035;
    hum.connect(humGain).connect(this.master);
    hum.start();
    // Room tone: filtered noise.
    const len = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer; noise.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    const noiseGain = this.ctx.createGain(); noiseGain.gain.value = 0.05;
    noise.connect(filter).connect(noiseGain).connect(this.master);
    noise.start();
  }
  rustle() {
    if (!this.ctx || !this.master || !this.on) return;
    const len = this.ctx.sampleRate * 0.35;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 2400;
    const gain = this.ctx.createGain(); gain.gain.value = 0.16;
    src.connect(filter).connect(gain).connect(this.master);
    src.start();
  }
  bell() {
    if (!this.ctx || !this.master || !this.on) return;
    const t = this.ctx.currentTime;
    [1180, 1770].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine'; osc.frequency.value = freq;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.05 / (i + 1), t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.6);
      osc.connect(gain).connect(this.master!);
      osc.start(t); osc.stop(t + 2.7);
    });
  }
}
const roomAudio = new RoomAudio();
$('soundBtn').addEventListener('click', () => {
  const on = roomAudio.toggle();
  $('soundBtn').textContent = on ? '声音：开' : '声音：关';
});

// ---------- Gameplay ----------
interface Hotspot { id: string; label: string; speaker: string; text: string; clue?: boolean; look?: [number, number] }
const HOTSPOTS: Hotspot[] = [
  {
    id: 'exam', label: '试卷姓名栏', speaker: '你的试卷', clue: true, look: [0.02, -0.52],
    text: '姓名栏里写着“沈 归”，笔迹是你的，墨却洇开了一圈，像被水泡过。\n你盯着那两个字看久了，忽然不确定：这是你的名字，还是谁把“沈｜归家”挤成了一个人？',
  },
  {
    id: 'board', label: '黑板', speaker: '黑板', clue: true, look: [0.28, 0.08],
    text: '黑板上列着点名名单，“沈 归”被红粉笔圈了起来。旁边两行字，粉笔灰落了一地：\n“不在座位上的人，不要替他答到。姓名写错的人，不要认。”',
  },
  {
    id: 'roll', label: '讲台点名册', speaker: '点名册', clue: true, look: [0.3, -0.05],
    text: '讲台上的册子摊开着，栏头不是“学号／姓名”，是“姓名／去处”。\n陈小满——（空）；陆守成——无名；沈映禾——带沈归归家；沈 归——？\n这不是点名册。这是客簿，抄进了教室。',
  },
  {
    id: 'drawer', label: '抽屉号牌', speaker: '课桌抽屉', clue: true, look: [0.05, -0.6],
    text: '抽屉里有一块旧木牌，正面刻着一个“玄”字，背面是朱笔写的座位号。\n旧时考棚号舍按《千字文》天地玄黄编号，一人一间，唱名、搜检、领卷、各归号舍。\n这间教室的座位，是按号舍排的。',
  },
  {
    id: 'deskmate', label: '同桌', speaker: '同桌', look: [0.62, -0.12],
    text: '同桌站着，头低得下巴几乎贴到领口，校服袖口的白条沾着灰。\n你想问她站了多久了。她没有动。只有呼吸声，一下，又一下，慢得不像活人，也不像死人。',
  },
  {
    id: 'window', label: '窗外', speaker: '窗外', look: [1.05, 0.02],
    text: '窗外白得刺眼，什么都看不见，只有雨声——可玻璃是干的。\n靠窗的同学把额头抵在玻璃上，站得笔直。裂纹从他额头的位置，一圈一圈扩散开。',
  },
  {
    id: 'fan', label: '吊扇与天花板', speaker: '天花板', look: [0.15, 0.45],
    text: '吊扇转得极慢，慢到能数清扇叶。几块天花板不见了，黑洞洞的，往下飘灰。\n灰落在全班人的肩上、试卷上，没有一个人抬手掸。',
  },
  {
    id: 'slogan', label: '标语', speaker: '黑板上方', look: [0.28, 0.3],
    text: '“好好学习”还红着，“天天向上”已经褪得只剩影子。\n像有人把后半句，一天一天，慢慢擦掉了。',
  },
];

const foundClues = new Set<string>();
let phase: 'intro' | 'explore' | 'rollcall' | 'ending' = 'intro';
let mistakes = 0;

function say(speaker: string, text: string) {
  speakerEl.textContent = speaker;
  narrativeEl.textContent = text;
}
function setActions(actions: Array<{ label: string; primary?: boolean; disabled?: boolean; onClick?: () => void; href?: string }>) {
  actionsEl.innerHTML = '';
  for (const action of actions) {
    if (action.href) {
      const a = document.createElement('a');
      a.className = `btn${action.primary ? ' primary' : ''}`;
      a.href = action.href;
      a.textContent = action.label;
      actionsEl.appendChild(a);
      continue;
    }
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `btn${action.primary ? ' primary' : ''}`;
    btn.textContent = action.label;
    btn.disabled = !!action.disabled;
    btn.addEventListener('click', () => action.onClick?.());
    actionsEl.appendChild(btn);
  }
}
function renderHotspots() {
  hotspotsEl.innerHTML = '';
  if (phase !== 'explore') return;
  for (const spot of HOTSPOTS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hotspot${foundClues.has(spot.id) ? ' done' : ''}`;
    btn.textContent = spot.label;
    btn.addEventListener('click', () => inspect(spot));
    hotspotsEl.appendChild(btn);
  }
}
function updateClueCount() {
  const total = HOTSPOTS.filter((s) => s.clue).length;
  const found = HOTSPOTS.filter((s) => s.clue && foundClues.has(s.id)).length;
  clueCountEl.textContent = `线索 ${found} / ${total}`;
  return { found, total };
}
function inspect(spot: Hotspot) {
  if (spot.look) { targetYaw = spot.look[0]; lastDragAt = performance.now(); targetPitch = spot.look[1]; }
  roomAudio.rustle();
  say(spot.speaker, spot.text);
  if (spot.clue) foundClues.add(spot.id);
  const { found, total } = updateClueCount();
  renderHotspots();
  if (found >= 3) {
    setActions([{
      label: '老师开始点名了', primary: true,
      onClick: () => startRollCall(),
    }]);
  } else {
    setActions([{
      label: `继续看教室（关键线索 ${found} / ${total}，集齐 3 条开始点名）`,
      disabled: true, onClick: () => undefined,
    }]);
  }
}

// The class turns toward you. This is the punishment, and it is enough.
let alarmUntil = 0;
function classTurns() {
  alarmUntil = performance.now() + 2600;
  document.body.classList.add('alarm');
  window.setTimeout(() => document.body.classList.remove('alarm'), 2600);
}

interface RollCallStep {
  name: string;
  prompt: string;
  correct: 'answer' | 'silent';
  onCorrect: string;
  onWrong: string;
}
const ROLL_CALL: RollCallStep[] = [
  {
    name: '陈小满',
    prompt: '讲台方向传来翻页声。老师没有回头，声音却清清楚楚：\n“陈小满。”\n陈小满的座位是空的。教室后排，好像有人极轻地应了一声，又像没有。',
    correct: 'silent',
    onCorrect: '你没有出声。那声极轻的“到”在后排散了，像粉笔灰。\n老师在册子上划了一笔，继续往下念。',
    onWrong: '你替她答了“到”。\n全班的头，整整齐齐地，朝你的方向偏了一寸。\n老师停了停，把那一笔划掉：“不在座位上的人，不要替他答到。”',
  },
  {
    name: '陆守成',
    prompt: '“陆守成。”\n这个名字念出来的时候，吊扇慢了半拍。陆守成是 2006 年港口捞起的无名尸，客簿上从来没有他的去处。',
    correct: 'silent',
    onCorrect: '没有人答。雨声从干玻璃外面漫进来，又退下去。\n老师在“无名”两个字旁边，停了很久。',
    onWrong: '你答了“到”。\n靠窗的同学，额头离开了玻璃。\n老师说：“他没有名字。你替他答，答的是谁？”',
  },
  {
    name: '沈映禾',
    prompt: '“沈映禾。”\n你的喉咙一下子紧了。这是母亲的名字。她在客簿上登记的是自己的姓名，去处写的是“带沈归归家”。',
    correct: 'silent',
    onCorrect: '你咬住牙，没有出声。\n册子那一页被风掀起来，又落回去。“带沈归归家”几个字，墨色比刚才深了一点。',
    onWrong: '“到”字差点出口的瞬间，全班一起抬起了头——只有一瞬，又全低了回去。\n老师说：“她登记的是去处，不是座位。你答了，她就回不去了。”',
  },
  {
    name: '沈 归',
    prompt: '“沈——归。”\n老师念得很慢，慢得像在念两个被挤在一起的字。\n你的试卷姓名栏里，墨迹正一圈一圈往外洇。',
    correct: 'silent',
    onCorrect: '你没有认这个名字。\n教室里第一次有了别的声音：纸页翻动，是全班人手里的试卷，同时翻了一页。',
    onWrong: '你答了“到”。\n同桌的头转了过来，脸还是低着，眼睛却在看你。\n老师把红圈描深了一遍：“姓名写错的人，不要认。”',
  },
];

let rollIndex = 0;
function startRollCall() {
  phase = 'rollcall';
  rollIndex = 0;
  renderHotspots();
  targetYaw = 0.28; lastDragAt = performance.now(); targetPitch = 0.02;
  roomAudio.bell();
  say('点名', '上课铃在很远的地方响了一声，又像没有响。\n老师站在黑板前，背对全班，翻开了册子。\n记住黑板上的两行字。');
  setActions([{ label: '听 他 点 名', primary: true, onClick: () => showRollCallStep() }]);
}
function showRollCallStep() {
  const step = ROLL_CALL[rollIndex];
  say(`点名 · ${step.name}`, step.prompt);
  setActions([
    { label: '答：“到”', onClick: () => answerRollCall('answer') },
    { label: '不出声', primary: true, onClick: () => answerRollCall('silent') },
  ]);
}
function answerRollCall(choice: 'answer' | 'silent') {
  const step = ROLL_CALL[rollIndex];
  if (choice !== step.correct) {
    mistakes += 1;
    classTurns();
    roomAudio.rustle();
    say('点名', step.onWrong);
    setActions([{ label: '重新听这一声', primary: true, onClick: () => showRollCallStep() }]);
    return;
  }
  say('点名', step.onCorrect);
  rollIndex += 1;
  if (rollIndex < ROLL_CALL.length) {
    setActions([{ label: '下一声', primary: true, onClick: () => showRollCallStep() }]);
  } else {
    setActions([{ label: '拿起朱笔', primary: true, onClick: () => finale() }]);
  }
}

let endingLift = 0; // 0 = bowed, 1 = seated upright, morning restored
function finale() {
  phase = 'ending';
  targetYaw = 0.02; lastDragAt = performance.now(); targetPitch = -0.45;
  say('试卷', '册子翻到了最后一页，只剩一行空栏。\n你拿起桌角的朱笔——魁星点斗，朱笔点头，定的是名次，也是名字。\n在“沈”和“归”之间，你慢慢划下一道竖线。');
  setActions([{
    label: '划 开：沈 ｜ 归家', primary: true,
    onClick: () => {
      roomAudio.bell();
      const start = performance.now();
      const lift = () => {
        endingLift = Math.min(1, (performance.now() - start) / 4200);
        if (endingLift < 1) requestAnimationFrame(lift);
      };
      lift();
      say('早自习', mistakes === 0
        ? '竖线落下的一刻，雨声停了。\n全班人慢慢坐回座位，翻开课本。晨读声从第一排漫到最后一排，含含糊糊，全是活人的声音。\n你的试卷姓名栏里，墨迹干了：“沈，归家。”\n同桌把一块橡皮推过来，小声说：“你刚才站着睡着了？”'
        : `竖线落下的一刻，雨声停了。你答错过 ${mistakes} 次，每一次全班都朝你偏一寸——好在最后这一笔，是你自己划的。\n全班人慢慢坐回座位，晨读声漫过来。试卷姓名栏里，墨迹干了：“沈，归家。”`);
      setActions([
        { label: '查看史料来源', onClick: () => { $('sourceOverlay').classList.remove('hidden'); } },
        { label: '再坐一节课', onClick: () => window.location.reload() },
        { label: '回连云老街', primary: true, href: '/' },
      ]);
    },
  }]);
}

$('startBtn').addEventListener('click', () => {
  $('startOverlay').classList.add('hidden');
  phase = 'explore';
  say('早自习', '你坐在自己的座位上，手边是试卷和一支停在半途的笔。\n全班都站着，低着头。老师背对着你们，站在黑板前。\n先看清这间教室——尤其是写着名字的地方。');
  setActions([{
    label: '先看试卷姓名栏', primary: true,
    onClick: () => inspect(HOTSPOTS[0]),
  }]);
  renderHotspots();
  updateClueCount();
});
$('sourceBtn').addEventListener('click', () => $('sourceOverlay').classList.remove('hidden'));
$('sourceClose').addEventListener('click', () => $('sourceOverlay').classList.add('hidden'));
say('上课铃', '铃响过很久了。');

// ---------- Render loop ----------
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const t = clock.getElapsedTime();
  const now = performance.now();
  const alarmed = now < alarmUntil;

  // Head movement with a faint breathing sway.
  yaw += (targetYaw - yaw) * 0.06;
  pitch += (targetPitch - pitch) * 0.06;
  const sway = reduceMotion ? 0 : Math.sin(t * 0.55) * 0.006;
  // Idle drift: when you stop dragging, the head slowly pans the room
  // on its own, like a held video shot. Dragging takes over instantly.
  const idleDrift = reduceMotion || now - lastDragAt < 4000 ? 0 : Math.sin(t * 0.09) * 0.13;
  camera.position.set(CAMERA_POS.x, CAMERA_POS.y + sway, CAMERA_POS.z);
  const lookTarget = new THREE.Vector3(
    CAMERA_POS.x - Math.sin(yaw + idleDrift) * Math.cos(pitch) * 6,
    CAMERA_POS.y + Math.sin(pitch) * 6,
    CAMERA_POS.z - Math.cos(yaw + idleDrift) * Math.cos(pitch) * 6,
  );
  camera.lookAt(lookTarget);

  // Fans crawl; dust drifts; the tube light stutters now and then.
  for (const fan of fans) fan.rotation.y += reduceMotion ? 0 : 0.008;
  dust.rotation.y = Math.sin(t * 0.02) * 0.01;
  dust.position.y = Math.sin(t * 0.11) * 0.05;
  const flicker = Math.sin(t * 47) > 0.96 || Math.sin(t * 13.7) > 0.985 ? 0.35 : 1;
  tubeLight.intensity = 7 * flicker;
  tubeMat.color.setScalar(0.75 + 0.25 * flicker);

  // Students: near-still sway. On a wrong answer they turn toward you;
  // at the ending they sit down and lift their heads.
  for (const student of students) {
    const breathe = reduceMotion ? 0 : Math.sin(t * 0.7 + student.phase) * 0.008;
    student.group.rotation.z = breathe;
    let desiredYaw = student.homeYaw;
    let desiredHead = 0.66 + breathe * 2;
    let desiredY = 0;
    if (alarmed) {
      const dx = CAMERA_POS.x - student.group.position.x;
      const dz = CAMERA_POS.z - student.group.position.z;
      desiredYaw = Math.atan2(-dx, -dz) + Math.PI;
      desiredHead = 0.34;
    }
    if (endingLift > 0) {
      desiredHead = THREE.MathUtils.lerp(0.66, 0.08, endingLift);
      desiredY = -0.34 * endingLift; // settling down into the chair
    }
    student.group.rotation.y += (desiredYaw - student.group.rotation.y) * 0.045;
    student.head.rotation.x += (desiredHead - student.head.rotation.x) * 0.04;
    student.group.position.y += (desiredY - student.group.position.y) * 0.03;
  }
  // The teacher never turns around. Not even at the end.
  teacher.head.rotation.x = 0.5;

  renderer.render(scene, camera);
}
animate();
