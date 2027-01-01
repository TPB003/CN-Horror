// 独立游戏骨架：跨周目元进度（成就/图鉴/难度/设置/忌值）。
// 与单周目存档（App 的 SAVE_KEY）分开存：清存档重开不清成就与设置，
// 二周目继承忌值。纯数据层，可单测。
import { FOLKLORE_CODEX, type FolkloreCodexEntry } from '../data/folkloreCodex';

export type Difficulty = 'story' | 'normal' | 'nightmare';
export type Quality = 'auto' | 'high' | 'low';

export interface GameSettings {
  quality: Quality;
  /** 虚拟摇杆灵敏度 0.5–1.8 */
  joySensitivity: number;
  subtitles: boolean;
}

export interface MetaState {
  /** 忌值 0–3，跨站累积，二周目继承 */
  ji: number;
  achievements: string[];
  /** 已解锁的异闻录条目 id */
  codexUnlocked: string[];
  difficulty: Difficulty;
  /** 是否已通关（解锁二周目） */
  cleared: boolean;
  /** 当前是否在二周目 */
  ngPlus: boolean;
  /** 连守规矩次数 */
  keptStreak: number;
  settings: GameSettings;
}

export const DIFFICULTY: Record<Difficulty, {
  label: string; desc: string; oilDrain: number; qteTimeScale: number; qteTapDelta: number;
}> = {
  story: { label: '守灯', desc: '灯油烧得慢，捻灯芯更从容。看故事的人选它。', oilDrain: 0.55, qteTimeScale: 1.45, qteTapDelta: -1 },
  normal: { label: '夜行', desc: '老街本来的样子。', oilDrain: 1, qteTimeScale: 1, qteTapDelta: 0 },
  nightmare: { label: '犯忌', desc: '灯油如漏，追猎更快。它一直贴在你背后。', oilDrain: 1.65, qteTimeScale: 0.72, qteTapDelta: 1 },
};

export interface AchievementDef { id: string; name: string; desc: string; hint: string }
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first-lamp', name: '举灯入巷', desc: '第一次走进连云老街。', hint: '开始游戏' },
  { id: 'keep-3', name: '夜半勿语', desc: '连守三次规矩，一次没犯。', hint: '连守规矩 ×3' },
  { id: 'break-survive', name: '犯忌而生', desc: '犯了规矩，捻稳灯芯活了下来。', hint: '犯忌后 QTE 成功' },
  { id: 'ji-3', name: '它记住了你', desc: '忌值攒满三层。', hint: '忌值达到 3' },
  { id: 'codex-10', name: '异闻录十页', desc: '解锁十条民俗异闻。', hint: '异闻录解锁 ×10' },
  { id: 'codex-all', name: '客簿全册', desc: '异闻录全部解锁。', hint: '异闻录全解锁' },
  { id: 'clear-1', name: '归灯', desc: '走完十二站，替这盏灯定了去向。', hint: '通关一次' },
  { id: 'ngplus', name: '再入阴街', desc: '带着忌值，开始二周目。', hint: '开启二周目' },
  { id: 'nightmare-clear', name: '犯忌者', desc: '以「犯忌」难度通关。', hint: '犯忌难度通关' },
];

export const META_KEY = 'guideng-meta-v1';

export function defaultMeta(): MetaState {
  return {
    ji: 0, achievements: [], codexUnlocked: [], difficulty: 'normal',
    cleared: false, ngPlus: false, keptStreak: 0,
    settings: { quality: 'auto', joySensitivity: 1, subtitles: true },
  };
}

export function loadMeta(): MetaState {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw) as Partial<MetaState>;
    const base = defaultMeta();
    return {
      ...base, ...parsed,
      ji: Math.max(0, Math.min(3, parsed.ji ?? 0)),
      settings: { ...base.settings, ...(parsed.settings ?? {}) },
    };
  } catch { return defaultMeta(); }
}

export function saveMeta(meta: MetaState) {
  try { localStorage.setItem(META_KEY, JSON.stringify(meta)); } catch { /* storage unavailable */ }
}

/** 解锁成就，返回新解锁的定义（已解锁返回 null） */
export function unlockAchievement(meta: MetaState, id: string): { meta: MetaState; unlocked: AchievementDef | null } {
  if (meta.achievements.includes(id)) return { meta, unlocked: null };
  const def = ACHIEVEMENTS.find((a) => a.id === id) ?? null;
  return { meta: { ...meta, achievements: [...meta.achievements, id] }, unlocked: def };
}

/** 某站关联的异闻条目（usage 里登记了「第N站」） */
export function codexForStation(stationIndex: number): FolkloreCodexEntry[] {
  const tag = `第${stationIndex + 1}站`;
  return FOLKLORE_CODEX.filter((e) => e.usage.includes(tag));
}

/** 到访一站：解锁该站异闻，返回新 meta 与新解锁条数 */
export function unlockCodexForStation(meta: MetaState, stationIndex: number): { meta: MetaState; gained: number } {
  const fresh = codexForStation(stationIndex).map((e) => e.id).filter((id) => !meta.codexUnlocked.includes(id));
  if (!fresh.length) return { meta, gained: 0 };
  return { meta: { ...meta, codexUnlocked: [...meta.codexUnlocked, ...fresh] }, gained: fresh.length };
}

export const CATEGORY_LABEL: Record<FolkloreCodexEntry['category'], string> = {
  doc: '文献', oral: '口头', fiction: '游戏虚构',
};

/** 灯语：忌值 → 灯焰颜色（暖黄→青→幽绿），场景与 UI 共用 */
export const JI_FLAME = ['#c98a3e', '#b8a04a', '#7fae7a', '#4fd8a8'] as const;
export const JI_WORD = ['灯火如常', '焰心发青', '火苗偏绿', '幽绿欲滴'] as const;
