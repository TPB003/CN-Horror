import { describe, expect, it } from 'vitest';
import { ACHIEVEMENTS, DIFFICULTY, codexForStation, defaultMeta, unlockAchievement, unlockCodexForStation } from '../src/game/progress';
import { FOLKLORE_CODEX } from '../src/data/folkloreCodex';

describe('progress meta', () => {
  it('difficulty scales oil and qte monotonically', () => {
    expect(DIFFICULTY.story.oilDrain).toBeLessThan(DIFFICULTY.normal.oilDrain);
    expect(DIFFICULTY.nightmare.oilDrain).toBeGreaterThan(DIFFICULTY.normal.oilDrain);
    expect(DIFFICULTY.nightmare.qteTimeScale).toBeLessThan(1);
  });
  it('achievement unlocks once', () => {
    const a = unlockAchievement(defaultMeta(), 'first-lamp');
    expect(a.unlocked?.name).toBe('举灯入巷');
    expect(unlockAchievement(a.meta, 'first-lamp').unlocked).toBeNull();
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(8);
  });
  it('codex unlocks per station and dedupes', () => {
    const first = unlockCodexForStation(defaultMeta(), 0);
    expect(first.gained).toBe(codexForStation(0).length);
    expect(unlockCodexForStation(first.meta, 0).gained).toBe(0);
    const all = Array.from({ length: 12 }, (_, i) => i).reduce(
      (m, i) => unlockCodexForStation(m, i).meta, defaultMeta());
    expect(all.codexUnlocked.length).toBeLessThanOrEqual(FOLKLORE_CODEX.length);
    expect(all.codexUnlocked.length).toBeGreaterThan(10);
  });
});
