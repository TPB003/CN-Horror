import { FOLKLORE_CODEX } from '../data/folkloreCodex';
import { ACHIEVEMENTS, CATEGORY_LABEL, DIFFICULTY, type Difficulty, type MetaState, type Quality } from '../game/progress';

/** 民俗异闻录图鉴：到访站点解锁，来源类别如实标注，未核实不作依据。 */
export function CodexPanel({ meta }: { meta: MetaState }) {
  const unlocked = new Set(meta.codexUnlocked);
  return (
    <div className="codex-panel">
      <p className="map-intro">
        已解锁 {meta.codexUnlocked.length}/{FOLKLORE_CODEX.length} 条。走进一站，解锁与该站有关的异闻。
        类别如实标注：文献／口头（注明流传地）／游戏虚构；「原文待核对」的不作解谜依据。
      </p>
      <div className="codex-list">
        {FOLKLORE_CODEX.map((entry) => unlocked.has(entry.id) ? (
          <article key={entry.id} className="codex-entry">
            <header>
              <b>{entry.name}</b>
              <span className={`codex-cat cat-${entry.category}`}>
                {CATEGORY_LABEL[entry.category]}{entry.category === 'oral' && entry.region ? ` · ${entry.region}` : ''}
              </span>
              {entry.status === 'pending' && <span className="codex-pending">原文待核对</span>}
            </header>
            <p className="codex-source">{entry.source}</p>
            <p className="codex-boundary">{entry.boundary}</p>
            <p className="codex-usage">游戏中：{entry.usage}</p>
          </article>
        ) : (
          <article key={entry.id} className="codex-entry is-locked" aria-label="未解锁条目">
            <header><b>？？？</b><span className="codex-cat">未解锁</span></header>
            <p className="codex-boundary">走进与它有关的那一站，它才会显形。</p>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AchievementsPanel({ meta }: { meta: MetaState }) {
  const got = new Set(meta.achievements);
  return (
    <div className="codex-panel">
      <p className="map-intro">已达成 {meta.achievements.length}/{ACHIEVEMENTS.length}。成就与异闻录跨周目保留，清存档也不会消失。</p>
      <div className="codex-list">
        {ACHIEVEMENTS.map((a) => (
          <article key={a.id} className={`codex-entry ${got.has(a.id) ? '' : 'is-locked'}`}>
            <header><b>{got.has(a.id) ? '🏮' : '○'} {a.name}</b><span className="codex-cat">{got.has(a.id) ? '已达成' : a.hint}</span></header>
            <p className="codex-boundary">{got.has(a.id) ? a.desc : '尚未达成。'}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

interface SettingsProps {
  meta: MetaState;
  volume: number;
  soundOn: boolean;
  onToggleSound: () => void;
  onVolume: (v: number) => void;
  onMeta: (patch: Partial<MetaState>) => void;
  onNewGame: () => void;
}

export function SettingsPanel({ meta, volume, soundOn, onToggleSound, onVolume, onMeta, onNewGame }: SettingsProps) {
  const { settings } = meta;
  const setSettings = (patch: Partial<MetaState['settings']>) => onMeta({ settings: { ...settings, ...patch } });
  return (
    <div className="settings-panel">
      <p>声音在你点击「举灯入巷」后才会播放。重要听声线索也会显示为文字提示。</p>
      <button className="primary-button" type="button" onClick={onToggleSound}>{soundOn ? '关闭环境声' : '开启环境声'}</button>
      <label>环境音量 <input type="range" min="0" max="1" step="0.01" value={volume} onChange={(e) => onVolume(Number(e.target.value))} /><b>{Math.round(volume * 100)}%</b></label>

      <fieldset className="settings-group">
        <legend>难度{meta.ngPlus ? '（二周目）' : ''}</legend>
        {(Object.keys(DIFFICULTY) as Difficulty[]).map((key) => (
          <label key={key} className="settings-radio">
            <input type="radio" name="difficulty" checked={meta.difficulty === key} onChange={() => onMeta({ difficulty: key })} />
            <span><b>{DIFFICULTY[key].label}</b> — {DIFFICULTY[key].desc}</span>
          </label>
        ))}
      </fieldset>

      <fieldset className="settings-group">
        <legend>画面与操作</legend>
        <label>画质
          <select value={settings.quality} onChange={(e) => setSettings({ quality: e.target.value as Quality })} aria-label="画质档位">
            <option value="auto">自动</option>
            <option value="high">高（更清晰，更耗电）</option>
            <option value="low">低（更流畅）</option>
          </select>
        </label>
        <label>摇杆灵敏度 <input type="range" min="0.5" max="1.8" step="0.1" value={settings.joySensitivity}
          onChange={(e) => setSettings({ joySensitivity: Number(e.target.value) })} /><b>{settings.joySensitivity.toFixed(1)}×</b></label>
        <label className="settings-radio">
          <input type="checkbox" checked={settings.subtitles} onChange={(e) => setSettings({ subtitles: e.target.checked })} />
          <span>字幕（入场/过场文字）</span>
        </label>
      </fieldset>

      <button className="quiet-button" type="button" onClick={onNewGame}>清除本局存档并重新开始（成就/异闻录保留）</button>
    </div>
  );
}
