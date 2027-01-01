import { useEffect, useMemo, useRef, useState} from 'react';
import ExploreScene from './ExploreScene';
import InventoryPanel from './InventoryPanel';
import { DialPanel, DivinationPanel, LampsPanel} from './Puzzles';
import { hotspotsFor, itemDef, type HotspotDef} from '../data/exploration';
import { STATION_VIDEO, STATION_VIDEO_PORTRAIT, type StationFlow} from '../data/stationFlow';

interface ExploreOverlayProps {
stationId: string;
stationIndex: number;
title: string;
inventory: string[];
consumedHotspots: Set<string>;
solvedPuzzles: Set<string>;
divined: boolean;
onPickup: (itemId: string, hotspotId: string) => void;
onConsumeHotspot: (hotspotId: string) => void;
onCombine: (consumed: string[], gained: string, text: string) => void;
onUseItemOnHotspot: (itemId: string, hotspot: HotspotDef) => string | null;
onPuzzleSolved: (puzzleId: string, text: string) => void;
onDivined: () => void;
onOpenCodex: () => void;
onClose: () => void;
/** 副本流：入场字幕/规矩/过场与推进（第一期换骨架后为默认形态） */
flow?: StationFlow;
exploredHotspots?: Set<string>;
onExploredHotspot?: (hotspotId: string) => void;
onAdvance?: () => void;
isFinale?: boolean;
endings?: Array<{ id: string; label: string }>;
onChooseEnding?: (endingId: string) => void;
/** 跨站忌值（App 元进度持有） */
ji?: number;
onJiChange?: (ji: number) => void;
/** 守规矩/犯忌活下来/犯忌失败 —— 成就与连守计数 */
onTabooOutcome?: (outcome: 'kept' | 'survived' | 'failed') => void;
oilDrain?: number;
qteTimeScale?: number;
qteTapDelta?: number;
quality?: 'auto' | 'high' | 'low';
joySensitivity?: number;
subtitles?: boolean;
onCue?: (cue: 'heartbeat' | 'whisper' | 'sting') => void;
}

const PUZZLE_TITLES: Record<string, string> = {
'divination-kun': '问卦「困」',
'manuscript-dial': '残缺命书',
'seven-lamps': '七魄灯',
};

export default function ExploreOverlay(props: ExploreOverlayProps) {
const { stationId, stationIndex, title, inventory, consumedHotspots, solvedPuzzles} = props;
const [activeHotspot, setActiveHotspot] = useState<HotspotDef | null>(null);
const [activePuzzle, setActivePuzzle] = useState<string | null>(null);
const [showInventory, setShowInventory] = useState(false);
const [message, setMessage] = useState('');
const [subtitleIndex, setSubtitleIndex] = useState(0);
const [phase, setPhase] = useState<'intro' | 'explore' | 'taboo' | 'outro'>('intro');
const [tabooResult, setTabooResult] = useState('');
const [qte, setQte] = useState(0);
const ji = props.ji ?? 0; // 忌值：跨站累积存元进度，焰色/心跳/追猎随之升级
const setJi = (next: number) => props.onJiChange?.(Math.max(0, Math.min(3, next)));
const panelRef = useRef<HTMLDivElement>(null);
const closeRef = useRef(props.onClose);
const advancedRef = useRef(false);
const outroStationRef = useRef<string | null>(null);
closeRef.current = props.onClose;

const hotspots = useMemo(() => hotspotsFor(stationId), [stationId]);

useEffect(() => {
setActiveHotspot(null);
setActivePuzzle(null);
setShowInventory(false);
setMessage('');
setSubtitleIndex(0);
advancedRef.current = false;
setPhase(props.flow ? 'intro' : 'explore');
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [stationId]);

// Cinematic subtitles advance on their own; tapping skips ahead.
useEffect(() => {
if (phase === 'explore' || phase === 'taboo' || !props.flow) return;
const lines = phase === 'intro' ? props.flow.intro : [props.flow.outro];
if (subtitleIndex >= lines.length) {
if (phase === 'intro') setPhase('explore');
else if (!advancedRef.current && outroStationRef.current === stationId) { advancedRef.current = true; props.onAdvance?.(); }
return;
}
const timer = window.setTimeout(() => setSubtitleIndex((i) => i + 1), 2600);
return () => window.clearTimeout(timer);
// eslint-disable-next-line react-hooks/exhaustive-deps
}, [phase, subtitleIndex, stationId]);

useEffect(() => {
const onKey = (event: KeyboardEvent) => {
if (event.key === 'Escape' && !activePuzzle && !showInventory) closeRef.current();
};
document.addEventListener('keydown', onKey);
return () => document.removeEventListener('keydown', onKey);
}, [activePuzzle, showInventory]);

useEffect(() => {
if (!message) return;
const timer = window.setTimeout(() => setMessage(''), 6000);
return () => window.clearTimeout(timer);
}, [message]);

const usableItems = useMemo(() => {
if (!activeHotspot) return [];
return inventory.filter((id) => {
const def = itemDef(id);
return def?.usableOn?.includes(activeHotspot.id) || activeHotspot.acceptsItem === id;
});
}, [activeHotspot, inventory]);

const handleHotspot = (hotspot: HotspotDef) => {
props.onExploredHotspot?.(hotspot.id);
if (hotspot.kind === 'pickup' &&!consumedHotspots.has(hotspot.id) && hotspot.itemId) {
props.onPickup(hotspot.itemId, hotspot.id);
const def = itemDef(hotspot.itemId);
setMessage(`拾取了【${def?.name ?? hotspot.label}】。`);
return;
}
if (hotspot.kind === 'puzzle' && hotspot.puzzleId) {
if (solvedPuzzles.has(hotspot.puzzleId)) {
setMessage(`「${PUZZLE_TITLES[hotspot.puzzleId]?? '谜题'}」已经解开了，痕迹还留在这里。`);
return;
}
setActivePuzzle(hotspot.puzzleId);
setActiveHotspot(null);
return;
}
setActiveHotspot(hotspot);
setActivePuzzle(null);
};

const handleUseItem = (itemId: string) => {
if (!activeHotspot) return;
const result = props.onUseItemOnHotspot(itemId, activeHotspot);
if (result) {
setMessage(result);
setActiveHotspot(null);
}
};

const handlePuzzleSolved = (puzzleId: string, text: string) => {
props.onPuzzleSolved(puzzleId, text);
setActivePuzzle(null);
setMessage(text);
};

return (
<div className="explore-overlay" role="dialog" aria-modal="true" aria-label={`${title}：现场探索`}>
<div className="explore-topbar">
<div className="explore-title">
<span className="panel-kicker">第 {String(stationIndex + 1).padStart(2, '0')} 站</span>
<h2>{title}</h2>
</div>
<div className="explore-actions">
<button
type="button"
className="icon-button"
onClick={() => setShowInventory((v) =>!v)}
aria-label={`打开行囊，${inventory.length} 件物品`}
aria-expanded={showInventory}
>
<span aria-hidden="true">🎒</span> 行囊 <b>{inventory.length}</b>
</button>
<button type="button" className="close-button" onClick={props.onClose} aria-label="打开街区路线">⌖</button>
</div>
</div>

<div className="explore-body">
<ExploreScene
stationId={stationId}
stationIndex={stationIndex}
title={title}
hotspots={hotspots}
consumed={consumedHotspots}
solvedPuzzles={solvedPuzzles}
onHotspot={handleHotspot}
onClose={props.onClose}
ji={ji}
oilDrain={props.oilDrain}
quality={props.quality}
joySensitivity={props.joySensitivity}
onReachNext={() => {
const exploredCount = hotspots.filter((h) => props.exploredHotspots?.has(h.id)).length;
const pickupLeft = hotspots.some((h) => h.kind === 'pickup' && !consumedHotspots.has(h.id));
if (phase === 'explore' && props.flow && exploredCount >= props.flow.requiredExplore && !pickupLeft && !props.isFinale) setPhase('taboo');
}}
/>

{activeHotspot &&!activePuzzle && (
<div className="hotspot-card" ref={panelRef} role="group" aria-label={activeHotspot.label}>
<div className="hotspot-card-head">
<span className={`hotspot-kind kind-${activeHotspot.kind}`}>
{activeHotspot.kind === 'pickup'? '可拾取': activeHotspot.kind === 'puzzle'? '谜题': '调查'}
</span>
<h3>{activeHotspot.label}</h3>
<button type="button" className="close-button small" onClick={() => setActiveHotspot(null)} aria-label="收起">×</button>
</div>
<p className="hotspot-desc">{activeHotspot.description}</p>
{usableItems.length > 0 && activeHotspot.acceptsItem && (
<div className="hotspot-use">
{usableItems.map((id) => (
<button key={id} type="button" className="primary-button small" onClick={() => handleUseItem(id)}>
使用【{itemDef(id)?.name ?? id}】
</button>
))}
</div>
)}
{activeHotspot.kind === 'puzzle' && activeHotspot.puzzleId &&!solvedPuzzles.has(activeHotspot.puzzleId) && (
<button type="button" className="primary-button small" onClick={() => handleHotspot(activeHotspot)}>
开始解谜
</button>
)}
</div>
)}

{activePuzzle === 'divination-kun' && (
<div className="puzzle-sheet" role="dialog" aria-label="问卦">
<DivinationPanel
onDone={() => { props.onDivined(); setActivePuzzle(null); setMessage('卦已成，签纸上圈着四个字：利用祭祀。去祭案前看看吧。');}}
onClose={() => setActivePuzzle(null)}
/>
</div>
)}
{activePuzzle === 'manuscript-dial' && (
<div className="puzzle-sheet" role="dialog" aria-label="转盘锁">
<DialPanel
onSolved={() => handlePuzzleSolved('manuscript-dial', '咔哒一声，锁开了。木盒底层，母亲的字迹躺在去向记录上——她不是失踪，是登记。')}
onClose={() => setActivePuzzle(null)}
/>
</div>
)}
{activePuzzle === 'seven-lamps' && (
<div className="puzzle-sheet" role="dialog" aria-label="七魄灯">
<LampsPanel
onSolved={() => handlePuzzleSolved('seven-lamps', '七盏灯次第亮起。门槛两侧的影子，一一有了去向。')}
onClose={() => setActivePuzzle(null)}
/>
</div>
)}

{showInventory && (
<div className="inventory-sheet" role="dialog" aria-label="行囊">
<InventoryPanel
items={inventory}
onCombine={(consumedIds, gained, text) => {
props.onCombine(consumedIds, gained, text);
setMessage(text);
}}
onOpenCodex={props.onOpenCodex}
/>
</div>
)}
</div>

{message && <div className="toast-message explore-toast" role="status">{message}</div>}

{props.flow && phase === 'intro' && STATION_VIDEO[stationId] && (
<video className="flow-video" src={(window.innerHeight > window.innerWidth && STATION_VIDEO_PORTRAIT[stationId]) || STATION_VIDEO[stationId]} autoPlay playsInline
onEnded={() => setPhase('explore')} aria-hidden="true" />
)}
{props.flow && props.subtitles !== false && (phase === 'intro' || phase === 'outro') && (
<button type="button" className="flow-subtitle" aria-live="polite"
onClick={() => setSubtitleIndex((i) => i + 1)}>
{(phase === 'intro' ? props.flow.intro : [props.flow.outro])[subtitleIndex] ?? ''}
</button>
)}
{props.flow && phase === 'explore' && (
<div className="flow-rule" role="note"><span>规矩</span>{props.flow.rule}</div>
)}
{props.flow && phase === 'explore' && (() => {
const exploredCount = hotspots.filter((h) => props.exploredHotspots?.has(h.id)).length;
const pickupLeft = hotspots.some((h) => h.kind === 'pickup' && !consumedHotspots.has(h.id));
const ready = exploredCount >= props.flow.requiredExplore && !pickupLeft;
if (props.isFinale && ready) {
return (
<div className="flow-endings" role="group" aria-label="选择这盏灯的去向">
{props.endings?.map((ending) => (
<button key={ending.id} type="button" className="primary-button"
onClick={() => props.onChooseEnding?.(ending.id)}>{ending.label}</button>
))}
</div>
);
}
return (
<div className="flow-advance">
<span className="flow-progress">已查 {Math.min(exploredCount, props.flow.requiredExplore)}/{props.flow.requiredExplore}</span>
<button type="button" className="primary-button" disabled={!ready}
onClick={() => setPhase('taboo')}>
{ready ? '沿街往前走 →'  : pickupLeft && exploredCount >= props.flow.requiredExplore ? '有东西没拿…' : exploredCount === props.flow.requiredExplore - 1 ? '还差一处…' : '再看看这里'}
</button>
</div>
);
})()}
{props.flow && phase === 'taboo' && (
<div className="taboo-event" role="dialog" aria-label="犯忌抉择">
<p className="taboo-silence">（全静。有什么，在等你犯规矩。{ji > 0 ? `忌值 ${ji}，它离你更近了。` : ''}）</p>
<p className="taboo-rule">{props.flow.rule}</p>
{tabooResult ? <><p className="taboo-result">{tabooResult}</p>{qte > 0 && <button type="button" className="qte-lamp" aria-label="捻灯芯" onClick={() => { const n = qte - 1; setQte(n); if (n === 0) { props.onTabooOutcome?.('survived'); setTabooResult('灯火稳住了。它停在三步外，慢慢退回黑暗。'); setTimeout(() => { outroStationRef.current = stationId; setSubtitleIndex(0); setPhase('outro'); }, 1500); } }}>🪔 {qte}</button>}</> : (
<div className="taboo-choices">
<button type="button" className="primary-button" onClick={() => { props.onTabooOutcome?.('kept'); setTabooResult('你守住了规矩。黑暗退了一步。'); setTimeout(() => { outroStationRef.current = stationId; setSubtitleIndex(0); setPhase('outro'); }, 1400); }}>守规矩</button>
<button type="button" className="primary-button taboo-break" onClick={() => { setTabooResult(ji > 0 ? `它又来了——忌值 ${ji}，这次更快！连点灯火！` : '它过来了——快捻灯芯！连点灯火！'); props.onCue?.('heartbeat'); props.onCue?.('whisper'); setQte(Math.max(2, 3 + ji + (props.qteTapDelta ?? 0))); setTimeout(() => { setQte((q) => { if (q > 0) { props.onTabooOutcome?.('failed'); setJi(ji + 1); setTabooResult('灯灭了。忌值 +1，它记住了你的味道。被推回巷口，重新查。'); setTimeout(() => { setTabooResult(''); setPhase('explore'); }, 1600); } return 0; }); }, Math.max(1100, (2600 - ji * 400) * (props.qteTimeScale ?? 1))); }}>犯一次试试</button>
</div>)}
</div>
)}

</div>
);
}
