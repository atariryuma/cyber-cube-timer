import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as db from '../src/lib/db';
import { setScrambleGeneratorForTests } from '../src/lib/scramble';
import { updateSettings } from '../src/lib/settings';
import { addSolve, attachVideo, currentSessionId, init, solves, toasts } from '../src/state';

beforeEach(async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  updateSettings({ lang: 'ja', precision: 2 });
  setScrambleGeneratorForTests(() => Promise.resolve('R U'));
  toasts.value = [];
  await init();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const messages = () => toasts.value.map((x) => [x.kind, x.title, x.body]);

describe('記録の保存', () => {
  it('保存できたら一覧に加わり、知らせは出ない', async () => {
    const count = solves.value.length;
    expect((await addSolve(12_340, 'none', 'R'))?.solve.time).toBe(12_340);
    expect(solves.value).toHaveLength(count + 1);
    expect(messages()).toEqual([]);
  });

  it('保存できなかったら、タイムを添えて知らせる', async () => {
    vi.spyOn(db, 'addSolve').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    const before = solves.value;
    expect(await addSolve(12_340, '+2', 'R')).toBeNull();
    expect(solves.value).toBe(before);
    expect(messages()).toEqual([['error', '記録を保存できませんでした', '14.34+']]);
  });

  it('保存先が無いとき（保存領域を使えないとき）も知らせる', async () => {
    const id = currentSessionId.value;
    currentSessionId.value = null;
    expect(await addSolve(9_990, 'none', 'R')).toBeNull();
    currentSessionId.value = id;
    expect(messages()).toEqual([['error', '記録を保存できませんでした', '9.99']]);
  });

  it('動画だけ保存できなかったら、タイムは残っていると知らせる', async () => {
    const result = await addSolve(10_000, 'none', 'R');
    vi.spyOn(db, 'saveVideo').mockRejectedValue(new DOMException('full', 'QuotaExceededError'));
    await attachVideo(result!.solve.id, new Blob(['v']));
    expect(solves.value.at(-1)?.hasVideo).toBeUndefined();
    expect(messages()).toEqual([['error', '動画を保存できませんでした（タイムは保存しました）', undefined]]);
  });
});
