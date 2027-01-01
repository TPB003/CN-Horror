import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import VillageCanvas from './VillageCanvas';
import { Soundscape } from './audio';
import { StoryRuntime } from './storyRuntime';
import { JournalPanel, SourcesDialog } from './components/StoryPanels';
import ExploreOverlay from './components/ExploreOverlay';
import { itemDef } from './data/exploration';
import { ENDING_FLOW, STATION_FLOW } from './data/stationFlow';
import { InkChars, InkFade, InkTitle, screenVariants } from './components/InkReveal';
import type { SavedState, StoryData } from './types';
import { AchievementsPanel, CodexPanel, SettingsPanel } from './components/MetaPanels';
import {
  DIFFICULTY, JI_WORD, loadMeta, saveMeta, unlockAchievement, unlockCodexForStation,
  type MetaState,
} from './game/progress';
import { FOLKLORE_CODEX } from './data/folkloreCodex';

// Atmosphere layer is decorative and off the reading path; split it out of the
// initial bundle and let it fade in whenever the engine is ready.
const AtmosphereParticles = lazy(() => import('./components/AtmosphereParticles'));

const SAVE_KEY = 'guideng-lianyungang-save-v1';
const SCENE_FILES = [
  '01-hutong-entry', '02-alley-sign', '03-old-bookstall', '04-old-house',
  '05-red-white-procession-v2', '06-paper-shop', '07-pursuit-stone-alley-v2', '08-theatre',
  '09-old-cinema', '10-game-arcade', '11-huai-an-inn', '12-lantern-ending',
];

function loadSave(): SavedState | undefined {
  try {
    const value = localStorage.getItem(SAVE_KEY);
    return value ? JSON.parse(value) as SavedState : undefined;
  } catch {
    return undefined;
  }
}

function App() {
  const [story, setStory] = useState<StoryData>();
  const [loadError, setLoadError] = useState('');
  const [currentId, setCurrentId] = useState(loadSave()?.currentId ?? 'intro');
  const [visited, setVisited] = useState<string[]>(loadSave()?.visited ?? []);
  const [clues, setClues] = useState<string[]>(loadSave()?.collected ?? []);
  const [choiceMemory, setChoiceMemory] = useState<Record<string, string>>(loadSave()?.choices ?? {});
  const [solvedPuzzles, setSolvedPuzzles] = useState<string[]>(loadSave()?.puzzles ?? []);
  const [endingId, setEndingId] = useState(loadSave()?.endingId);
  const [inventory, setInventory] = useState<string[]>(loadSave()?.inventory ?? []);
  const [consumedHotspots, setConsumedHotspots] = useState<string[]>(loadSave()?.consumedHotspots ?? []);
  const [exploredHotspots, setExploredHotspots] = useState<string[]>(loadSave()?.exploredHotspots ?? []);
  const [endingLine, setEndingLine] = useState(0);
  const [exploreOpen, setExploreOpen] = useState(() => (loadSave()?.currentId ?? 'intro').startsWith('station-'));
  const [divined, setDivined] = useState(false);
  const [started, setStarted] = useState(loadSave()?.currentId !== undefined && loadSave()?.currentId !== 'intro');
  const [explored, setExplored] = useState<string[]>(loadSave()?.explored ?? []);
  const [dialog, setDialog] = useState<'map' | 'journal' | 'sources' | 'settings' | 'codex' | 'achievements' | null>(null);
  const [meta, setMeta] = useState<MetaState>(() => loadMeta());
  const [achievementToast, setAchievementToast] = useState('');
  const [pendingSkipId, setPendingSkipId] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [soundOn, setSoundOn] = useState(false);
  const [volume, setVolume] = useState(0.55);
  useEffect(() => { saveMeta(meta); }, [meta]);
  const award = useCallback((id: string) => {
    setMeta((old) => {
      const { meta: next, unlocked } = unlockAchievement(old, id);
      if (unlocked) setAchievementToast(`🏮 成就达成：${unlocked.name}`);
      return next;
    });
  }, []);
  useEffect(() => {
    if (!achievementToast) return;
    const timer = window.setTimeout(() => setAchievementToast(''), 4200);
    return () => window.clearTimeout(timer);
  }, [achievementToast]);
  const runtime = useRef<StoryRuntime | undefined>(undefined);
  const sound = useRef(new Soundscape());
  const dialogPanel = useRef<HTMLElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  const locations = useMemo(() => story ? story.chapters : [], [story]);
  const pageIndex = locations.findIndex((chapter) => chapter.id === currentId);
  const chapter = pageIndex >= 0 ? locations[pageIndex] : undefined;
  const ending = story?.endings?.find((item) => item.id === endingId || item.knot === endingId);
  const intro = !started || currentId === 'intro';
  const collected = useMemo(() => new Set(clues), [clues]);
  const consumedHotspotSet = useMemo(() => new Set(consumedHotspots), [consumedHotspots]);
  const solvedPuzzleSet = useMemo(() => new Set(solvedPuzzles), [solvedPuzzles]);
  const puzzleSolved = chapter ? solvedPuzzles.includes(chapter.id) : false;

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetch('/story/chapters.json').then((response) => {
        if (!response.ok) throw new Error('剧情章节数据不可用');
        return response.json() as Promise<StoryData>;
      }),
      fetch('/story/story.json').then((response) => {
        if (!response.ok) throw new Error('Ink 故事运行文件不可用');
        return response.text();
      }),
    ]).then(([data, ink]) => {
      if (cancelled) return;
      setStory(data);
      runtime.current = new StoryRuntime(ink);
      const saved = loadSave();
      const validIds = new Set(data.chapters.map((item) => item.id));
      const validEndings = new Set((data.endings ?? []).map((item) => item.id));
      if (saved?.currentId && (validIds.has(saved.currentId) || validEndings.has(saved.currentId))) {
        setCurrentId(saved.currentId);
        setStarted(true);
        setVisited((saved.visited ?? []).filter((id) => validIds.has(id)));
        const clueIds = new Set(data.chapters.map((item) => item.clue.id));
        setClues((saved.collected ?? []).filter((id) => clueIds.has(id)));
        const exploredIds = saved.explored ?? data.chapters.filter((item) => saved.collected?.includes(item.clue.id)).map((item) => item.id);
        setExplored(exploredIds.filter((id) => validIds.has(id)));
        setChoiceMemory(saved.choices ?? {});
        setSolvedPuzzles(saved.puzzles ?? []);
        setInventory(saved.inventory ?? []);
        setConsumedHotspots(saved.consumedHotspots ?? []);
        setExploredHotspots(saved.exploredHotspots ?? []);
        setEndingId(saved.endingId);
      } else {
        setCurrentId('intro');
        setStarted(false);
        setEndingId(undefined);
      }
    }).catch((error: unknown) => {
      if (!cancelled) setLoadError(error instanceof Error ? error.message : '无法载入故事资料');
    });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!chapter) return;
    setMessage('');
    sound.current.setScene(Math.max(0, pageIndex));
    setMeta((old) => {
      const { meta: next, gained } = unlockCodexForStation(old, pageIndex);
      if (gained > 0) setAchievementToast(`异闻录 +${gained} 条（共 ${next.codexUnlocked.length}/${FOLKLORE_CODEX.length}）`);
      return next;
    });
  }, [chapter, pageIndex]);
  useEffect(() => {
    if (meta.codexUnlocked.length >= 10) award('codex-10');
    if (meta.codexUnlocked.length >= FOLKLORE_CODEX.length) award('codex-all');
    if (meta.ji >= 3) award('ji-3');
    if (meta.keptStreak >= 3) award('keep-3');
  }, [meta.codexUnlocked.length, meta.ji, meta.keptStreak, award]);

  useEffect(() => {
    if (!dialog) {
      returnFocus.current?.focus();
      returnFocus.current = null;
      return;
    }

    if (!returnFocus.current && document.activeElement instanceof HTMLElement) {
      returnFocus.current = document.activeElement;
    }
    const panel = dialogPanel.current;
    if (!panel) return;
    const getFocusable = () => Array.from(panel.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])',
    )).filter((element) => element.getClientRects().length > 0);
    const initialFocus = requestAnimationFrame(() => getFocusable()[0]?.focus());
    const containTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (!focusable.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || !panel.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !panel.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', containTab);
    return () => {
      cancelAnimationFrame(initialFocus);
      document.removeEventListener('keydown', containTab);
    };
  }, [dialog]);

  useEffect(() => {
    if (!story || intro) return;
    const data: SavedState = { currentId, collected: clues, visited, choices: choiceMemory, explored, puzzles: solvedPuzzles, endingId, inventory, consumedHotspots, exploredHotspots };
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch { /* The story remains playable if storage is unavailable. */ }
  }, [story, intro, currentId, clues, visited, choiceMemory, explored, solvedPuzzles, endingId, inventory, consumedHotspots, exploredHotspots]);

  useEffect(() => {
    if (!ending) return;
    setEndingLine(0);
    const lines = ENDING_FLOW[ending.id]?.lines ?? [];
    const timer = window.setInterval(() => {
      setEndingLine((old) => Math.min(old + 1, lines.length));
    }, 2800);
    return () => window.clearInterval(timer);
  }, [ending]);

  useEffect(() => {
    if (!message) return;
    const timer = window.setTimeout(() => setMessage(''), 5000);
    return () => window.clearTimeout(timer);
  }, [message]);

  const goTo = useCallback((id: string) => {
    setCurrentId(id);
    setStarted(true);
    setExploreOpen(true);
    setEndingId(undefined);
    setDialog(null);
    setPendingSkipId(null);
    setVisited((old) => old.includes(id) ? old : [...old, id]);
    setMessage('');
  }, []);

  // Soft gate for the station-11 name-check puzzle: jumping forward past the
  // unsolved puzzle (via map, rail dots, nav buttons or keyboard) shows a
  // non-blocking confirmation instead of hard-locking the route.
  const guardedGoTo = useCallback((id: string) => {
    const targetIndex = locations.findIndex((item) => item.id === id);
    if (pageIndex === 10 && !puzzleSolved && targetIndex > pageIndex) {
      setDialog(null);
      setPendingSkipId(id);
      return;
    }
    goTo(id);
  }, [goTo, locations, pageIndex, puzzleSolved]);

  const startJourney = useCallback(async () => {
    if (!story?.chapters.length) return;
    if (!soundOn) {
      try {
        await sound.current.start();
        sound.current.setVolume(volume * 0.3);
        setSoundOn(sound.current.isEnabled);
      } catch { setMessage('浏览器没有开放声音；你仍可以继续阅读，声音提示也会显示在画面上。'); }
    }
    award('first-lamp');
    goTo(story.chapters[0].id);
  }, [story, soundOn, volume, goTo, award]);

  const toggleSound = async () => {
    if (soundOn) {
      sound.current.stop();
      setSoundOn(false);
      return;
    }
    try {
      await sound.current.start();
      sound.current.setVolume(volume * 0.3);
      sound.current.setScene(Math.max(0, pageIndex));
      setSoundOn(sound.current.isEnabled);
    } catch { setMessage('浏览器没有开放声音。'); }
  };

  const updateVolume = (next: number) => {
    setVolume(next);
    sound.current.setVolume(next * 0.3);
  };

  const moveNext = useCallback(async () => {
    if (!chapter) return;
    if (pageIndex === locations.length - 1) {
      setDialog('sources');
      setMessage('终章的选择已写进客簿。请从结局卡选择这盏灯的去向。');
      return;
    }
    const next = locations[pageIndex + 1];
    setVisited((old) => old.includes(next.id) ? old : [...old, next.id]);
    guardedGoTo(next.id);
  }, [chapter, pageIndex, locations, guardedGoTo]);

  const chooseEnding = (id: string) => {
    const picked = story?.endings?.find((item) => item.id === id || item.knot === id)
      ?? story?.endings?.[0];
    if (!picked) return;
    setMeta((old) => ({ ...old, cleared: true }));
    award('clear-1');
    if (meta.difficulty === 'nightmare') award('nightmare-clear');
    setEndingId(picked.id);
    setCurrentId(picked.id);
    setDialog(null);
    setMessage('');
    sound.current.cue('sting');
  };

  const newGame = () => {
    localStorage.removeItem(SAVE_KEY);
    sound.current.stop();
    setSoundOn(false);
    setStarted(false);
    setCurrentId('intro');
    setVisited([]);
    setClues([]);
    setChoiceMemory({});
    setSolvedPuzzles([]);
    setExplored([]);
    setInventory([]);
    setConsumedHotspots([]);
    setExploredHotspots([]);
    setDivined(false);
    setMeta((old) => ({ ...old, ji: 0, keptStreak: 0, ngPlus: false }));
    setExploreOpen(false);
    setEndingId(undefined);
    setDialog(null);
  };

  const startNgPlus = () => {
    if (!story?.chapters.length) return;
    localStorage.removeItem(SAVE_KEY);
    setVisited([]); setClues([]); setChoiceMemory({}); setSolvedPuzzles([]);
    setExplored([]); setInventory([]); setConsumedHotspots([]); setExploredHotspots([]);
    setDivined(false); setEndingId(undefined);
    setMeta((old) => ({ ...old, ngPlus: true, ji: Math.max(1, old.ji), keptStreak: 0 }));
    award('ngplus');
    goTo(story.chapters[0].id);
  };

  // ---- Phase 3: exploration + inventory + puzzles ----

  const handlePickup = useCallback((itemId: string, hotspotId: string) => {
    setInventory((old) => old.includes(itemId) ? old : [...old, itemId]);
    setConsumedHotspots((old) => old.includes(hotspotId) ? old : [...old, hotspotId]);
    sound.current.cue('paper');
  }, []);

  const handleCombine = useCallback((consumedIds: string[], gained: string, _text: string) => {
    setInventory((old) => [...old.filter((id) => !consumedIds.includes(id)), gained]);
    sound.current.cue('paper');
  }, []);

  const handleUseItemOnHotspot = useCallback((itemId: string, hotspot: { id: string; acceptsItem?: string; useItemText?: string; wrongItemText?: string }) => {
    const accepted = hotspot.acceptsItem === itemId || itemDef(itemId)?.usableOn?.includes(hotspot.id);
    if (accepted) {
      // S5: offering wine at the altar solves the divination puzzle.
      if (hotspot.id === 's05-altar') {
        setSolvedPuzzles((old) => old.includes('divination-kun') ? old : [...old, 'divination-kun']);
        setConsumedHotspots((old) => old.includes(hotspot.id) ? old : [...old, hotspot.id]);
        // The wine is poured out; the vessel stays as a used offering.
        setInventory((old) => old.filter((id) => id !== itemId));
        sound.current.cue('sting');
        return hotspot.useItemText ?? '酒入盏中。';
      }
      setConsumedHotspots((old) => old.includes(hotspot.id) ? old : [...old, hotspot.id]);
      return hotspot.useItemText ?? '用上了。';
    }
    sound.current.cue('knock');
    return hotspot.wrongItemText ?? '这东西用在这里不合适。';
  }, []);

  const handlePuzzleSolved = useCallback((puzzleId: string, _text: string) => {
    setSolvedPuzzles((old) => old.includes(puzzleId) ? old : [...old, puzzleId]);
    sound.current.cue('sting');
  }, []);

  const handleDivined = useCallback(() => setDivined(true), []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setDialog(null); return; }
      // The exploration overlay has its own keyboard model (Tab/Enter/arrows
      // move between hotspots); don't hijack keys while it's open.
      if (dialog || intro || ending || !chapter || exploreOpen) return;
      // Never hijack typing inside form fields (e.g. the station-11 puzzle input).
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      if (event.key === 'ArrowRight' && pageIndex < locations.length - 1) void moveNext();
      if (event.key === 'ArrowLeft' && pageIndex > 0) guardedGoTo(locations[pageIndex - 1].id);
      if (event.key.toLowerCase() === 'j') setDialog('journal');
      if (event.key.toLowerCase() === 'm') setDialog('map');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, intro, ending, chapter, pageIndex, locations, goTo, moveNext, guardedGoTo, exploreOpen]);

  // Hooks must stay above the early returns below: on the first render the
  // story has not loaded yet, and changing the hook count between renders
  // crashes React (minified error #310) leaving a black screen.
  const chapterLabels = useMemo(() => locations.map((item, index) => `第 ${String(index + 1).padStart(2, '0')} 站：${item.title.replace(/^\d+[｜|.、]\s*/, '')}`), [locations]);

  // Preload the current and next chapter's scene images so switching chapters
  // does not flash an empty backdrop.
  useEffect(() => {
    [pageIndex, pageIndex + 1].forEach((index) => {
      const file = SCENE_FILES[index];
      if (!file) return;
      const image = new Image();
      image.src = `/assets/scenes/${file}.webp`;
    });
  }, [pageIndex]);

  if (loadError) return <main className="fatal-state"><div className="seal">归</div><p>故事暂时没有接上。</p><small>{loadError} · 请重新构建项目</small></main>;
  if (!story) return <main className="loading-state"><span className="loading-lamp" /><p>灯还没有亮</p><small>正在翻开客簿……</small></main>;

  const sceneImage = ending ? SCENE_FILES[11] : SCENE_FILES[Math.max(0, pageIndex)];

  return (
    <MotionConfig reducedMotion="user">
    <main className={`app-shell ${intro ? 'is-intro' : ''} ${ending ? 'is-ending' : ''}`}>
      <div className="grain" aria-hidden="true" />
      <div className="scene-backdrop" style={{ backgroundImage: `url(/assets/scenes/${sceneImage}.webp)` }} />
      <div className="scene-vignette" />
      <Suspense fallback={null}>
        <AtmosphereParticles />
      </Suspense>
      <header className="topbar">
        <button className="brand-lockup" type="button" onClick={() => intro ? undefined : setDialog('map')} aria-label="打开连云老街路线图">
          <span className="brand-seal">归</span><span><b>归灯</b><i>连云老街异闻录</i></span>
        </button>
        <div className="top-center"><span className="live-dot" />沿海旧街 · 雾夜 01:17</div>
        <div className="top-actions">
          <button className="icon-button sound-button" type="button" onClick={() => void toggleSound()} aria-label={soundOn ? '关闭环境声' : '开启环境声'} title={soundOn ? '关闭环境声' : '开启环境声'}>
            <span className={`sound-glyph ${soundOn ? 'is-playing' : ''}`}>{soundOn ? '♫' : '◖'}</span><span className="sound-label">{soundOn ? '声场开启' : '声音关闭'}</span>
          </button>
          <button className="icon-button settings-button" type="button" onClick={() => setDialog('settings')} aria-label="声音与无障碍设置" title="声音与无障碍设置">⚙</button>
          <button className="icon-button journal-button" type="button" onClick={() => setDialog('journal')} aria-label={`打开线索手记，已有 ${clues.length} 条`}>
            <span className="book-icon">▤</span><span className="sound-label">手记 <b>{String(clues.length).padStart(2, '0')}</b></span>
          </button>
          <button className="icon-button" type="button" onClick={() => setDialog('codex')} aria-label={`打开民俗异闻录，已解锁 ${meta.codexUnlocked.length} 条`}>异闻 <b>{meta.codexUnlocked.length}</b></button>
          <button className="icon-button" type="button" onClick={() => setDialog('achievements')} aria-label="打开成就">成就 <b>{meta.achievements.length}</b></button>
          <button className="icon-button map-button" type="button" onClick={() => setDialog('map')} aria-label="打开街区模型与路线">街区 <span>⌖</span></button>
        </div>
      </header>

      {achievementToast && <div className="achievement-toast" role="status">{achievementToast}</div>}
      <motion.div key={intro ? 'intro' : ending ? `ending-${ending.id}` : chapter?.id ?? 'none'} className="transition-veil" aria-hidden="true" initial={{ opacity: 0.8 }} animate={{ opacity: 0 }} transition={{ duration: 1.6, ease: 'easeOut' }} />
      <AnimatePresence mode="wait">
      {intro ? (
        <motion.section key="intro" className="intro-screen" aria-labelledby="intro-title" variants={screenVariants} initial="hidden" animate="show" exit="exit">
          <div className="intro-model">{dialog !== 'map' && <VillageCanvas selectedId="01" chapterTitles={chapterLabels} onSelect={(id) => { const target = locations.find((item) => item.id.endsWith(id) || item.id === id); if (target) guardedGoTo(target.id); }} />}</div>
          <div className="intro-copy">
            <p className="eyebrow"><span className="eyebrow-dash" /><InkFade delay={0.2}>二十年前，旧客簿上多出一个名字</InkFade></p>
            <h1 id="intro-title" aria-label="归灯，先看灯下的影子。"><InkChars text="归灯" /><span className="intro-title-comma" aria-hidden="true">，</span><br /><em><InkFade delay={0.9}>先看灯下的影子。</InkFade></em></h1>
            <p className="intro-lead">一封没有邮戳的信，把沈归带回连云老街。<br />天亮以前，他要从一册被水泡开的客簿里，<br />分清谁的名字被写错，谁又在巷口等他回家。</p>
            <div className="intro-meta"><span>单人场景体验</span><i />12 个副本 · 一夜走完<i /><span>建议戴耳机</span></div>
            {story.chapters[0]?.introQuote && <p className="letter-quote">{story.chapters[0].introQuote}</p>}
            <div className="intro-actions">
              <button className="primary-button" type="button" onClick={() => void startJourney()}><span className="button-lamp" />{visited.length > 0 ? '继续夜行' : '举灯入巷'} <span className="button-arrow">↗</span></button>
              {meta.cleared && <button className="quiet-button" type="button" onClick={startNgPlus}>二周目 · 阴街（忌值继承）<span>↺</span></button>}
              <button className="quiet-button" type="button" onClick={() => setDialog('map')}>先看街区模型 <span>⌁</span></button>
              <a className="quiet-button" href="/kaopeng.html" style={{ textDecoration: 'none' }}>番外副本 · 考棚教室 <span>✎</span></a>
            </div>
            <div className="disclaimer">故事为虚构创作；现实地理与资料来源可随时查阅。难度「{DIFFICULTY[meta.difficulty].label}」· 忌值 {meta.ji}（{JI_WORD[meta.ji]}）{meta.ngPlus ? ' · 二周目' : ''}，可在 ⚙ 设置里改。</div>
          </div>
          <div className="model-hint"><span>拖动旋转</span><i /><span>滚轮缩放模型</span></div>
          <div className="intro-index"><span>夜行档案</span><b>01</b><i>/</i><b>12</b></div>
        </motion.section>
      ) : ending ? (
        <motion.section key="ending" className="ending-screen" variants={screenVariants} initial="hidden" animate="show" exit="exit">
          <div className="ending-copy">
            <p className="eyebrow">天亮了 · 客簿最后一页</p>
            <InkTitle text={ending.title} />
            <p className="ending-subtitle" aria-live="polite">
              {(ENDING_FLOW[ending.id]?.lines ?? []).slice(0, endingLine + 1).map((line) => (
                <span key={line} style={{ display: 'block' }}>{line}</span>
              ))}
            </p>
            {endingLine >= (ENDING_FLOW[ending.id]?.lines.length ?? 1) - 1 && (
              <div className="ending-actions"><button className="primary-button" type="button" onClick={startNgPlus}>二周目 · 阴街 <span className="button-arrow">↺</span></button><button className="quiet-button" type="button" onClick={newGame}>重新走一遍</button><button className="quiet-button" type="button" onClick={() => setDialog('journal')}>查看手记 <span>▤</span></button></div>
            )}
          </div>
        </motion.section>
      ) : chapter ? (
        <motion.section key={chapter.id} className="chapter-screen" aria-label={chapter.title} variants={screenVariants} initial="hidden" animate="show" exit="exit">
          {message && <div className="toast-message" role="status">{message}</div>}
          {pendingSkipId && (
            <div className="skip-confirm" role="alertdialog" aria-labelledby="skip-confirm-title" aria-describedby="skip-confirm-desc">
              <h2 id="skip-confirm-title">核名尚未完成</h2>
              <p id="skip-confirm-desc">第 11 站「旅社账簿」的核名还没有完成。继续前进就会跳过它，账簿合上便不再打开。</p>
              <div className="skip-confirm-actions">
                <button type="button" className="primary-button" onClick={() => setPendingSkipId(null)}>返回账房 <span className="button-arrow">↩</span></button>
                <button type="button" className="quiet-button" onClick={() => { const target = pendingSkipId; if (target) goTo(target); }}>仍要跳过</button>
              </div>
            </div>
          )}
        </motion.section>
      ) : null}
      </AnimatePresence>

      {dialog && <div className="overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialog(null); }}>
        <section ref={dialogPanel} className={`overlay-panel ${dialog === 'map' ? 'map-panel' : ''}`} role="dialog" aria-modal="true" aria-label={dialog === 'map' ? '连云老街街区模型' : dialog === 'journal' ? '线索手记' : dialog === 'sources' ? '史料来源与民俗志' : dialog === 'codex' ? '民俗异闻录' : dialog === 'achievements' ? '成就' : '设置'} tabIndex={-1}>
          <header className="panel-header"><div><span className="panel-kicker">{dialog === 'map' ? '街区沙盘' : dialog === 'journal' ? '随身记录' : dialog === 'sources' ? '资料簿' : dialog === 'codex' ? '异闻录' : dialog === 'achievements' ? '灯下功名' : '设置'}</span><h2>{dialog === 'map' ? '沿石街往里走（章节回溯）' : dialog === 'journal' ? '沈归的手记' : dialog === 'sources' ? '史料与民俗志' : dialog === 'codex' ? '民俗异闻录' : dialog === 'achievements' ? '成就' : '把声音留在巷里'}</h2></div><button type="button" className="close-button" onClick={() => setDialog(null)} aria-label="关闭">×</button></header>
          {dialog === 'map' ? <>
            <p className="map-intro">拖动旋转、滚轮缩放。点亮的灯火可直接进入对应章节；地图为叙事路线模型，非实测测绘图。</p>
            <div className="map-canvas"><VillageCanvas selectedId={String(Math.max(1, pageIndex + 1)).padStart(2, '0')} chapterTitles={chapterLabels} onSelect={(id) => { const target = locations.find((item, index) => item.id.endsWith(id) || String(index + 1).padStart(2, '0') === id); if (target) guardedGoTo(target.id); }} /></div>
            <div className="map-legend"><span><i className="legend-gold" />当前所在</span><span><i className="legend-ash" />已到访</span><span><i className="legend-red" />异象线索</span></div>
            <div className="map-locations">{locations.map((item, index) => <button type="button" key={item.id} className={`${currentId === item.id ? 'selected' : ''} ${visited.includes(item.id) ? 'arrived' : ''}`} onClick={() => guardedGoTo(item.id)} aria-label={`第 ${String(index + 1).padStart(2, '0')} 站：${item.title.replace(/^\d+[｜|.、]\s*/, '')}`}><small>{String(index + 1).padStart(2, '0')}</small><span>{item.title.replace(/^\d+[｜|.、]\s*/, '')}</span><i>{visited.includes(item.id) ? '●' : '○'}</i></button>)}</div>
          </> : dialog === 'journal' ? <JournalPanel chapters={locations} collected={collected} /> : dialog === 'sources' ? <SourcesDialog chapter={chapter} /> : dialog === 'codex' ? <CodexPanel meta={meta} /> : dialog === 'achievements' ? <AchievementsPanel meta={meta} /> : <SettingsPanel meta={meta} volume={volume} soundOn={soundOn} onToggleSound={() => void toggleSound()} onVolume={updateVolume} onMeta={(patch) => setMeta((old) => ({ ...old, ...patch }))} onNewGame={newGame} />}
        </section>
      </div>}
      {exploreOpen && chapter && !ending && (
        <ExploreOverlay
          stationId={chapter.id}
          stationIndex={pageIndex}
          title={chapter.title.replace(/^\d+[｜|.、]\s*/, '')}
          inventory={inventory}
          consumedHotspots={consumedHotspotSet}
          solvedPuzzles={solvedPuzzleSet}
          divined={divined}
          onPickup={handlePickup}
          onConsumeHotspot={(id) => setConsumedHotspots((old) => old.includes(id) ? old : [...old, id])}
          onCombine={handleCombine}
          onUseItemOnHotspot={handleUseItemOnHotspot}
          onPuzzleSolved={handlePuzzleSolved}
          onDivined={handleDivined}
          onOpenCodex={() => setDialog('sources')}
          onClose={() => setDialog('map')}
          flow={STATION_FLOW[chapter.id]}
          exploredHotspots={new Set(exploredHotspots)}
          onExploredHotspot={(id) => setExploredHotspots((old) => old.includes(id) ? old : [...old, id])}
          isFinale={pageIndex === locations.length - 1}
          endings={(story.endings ?? []).map((item) => ({ id: item.id, label: ENDING_FLOW[item.id]?.label ?? item.title }))}
          onChooseEnding={(id) => { setExploreOpen(false); chooseEnding(id); }}
          ji={meta.ji}
          onJiChange={(ji) => setMeta((old) => ({ ...old, ji }))}
          onTabooOutcome={(outcome) => {
            if (outcome === 'kept') setMeta((old) => ({ ...old, keptStreak: old.keptStreak + 1 }));
            if (outcome === 'survived') { award('break-survive'); setMeta((old) => ({ ...old, keptStreak: 0 })); }
            if (outcome === 'failed') setMeta((old) => ({ ...old, keptStreak: 0 }));
          }}
          oilDrain={DIFFICULTY[meta.difficulty].oilDrain}
          qteTimeScale={DIFFICULTY[meta.difficulty].qteTimeScale}
          qteTapDelta={DIFFICULTY[meta.difficulty].qteTapDelta}
          quality={meta.settings.quality}
          joySensitivity={meta.settings.joySensitivity}
          subtitles={meta.settings.subtitles}
          onCue={(cue) => sound.current.cue(cue)}
          onAdvance={() => {
            if (!explored.includes(chapter.id)) {
              setClues((old) => old.includes(chapter.clue.id) ? old : [...old, chapter.clue.id]);
              setExplored((old) => [...old, chapter.id]);
            }
            void moveNext();
          }}
        />
      )}
      <footer className="footer-mark"><span>归灯</span><i />基于真实地点考据的虚构故事</footer>
    </main>
    </MotionConfig>
  );
}

export default App;
