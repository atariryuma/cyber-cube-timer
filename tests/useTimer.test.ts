import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTimer, type TimerController } from '../src/components/useTimer';
import { updateSettings } from '../src/lib/settings';

let timer: TimerController;
let results: number[];
let host: HTMLElement;

function Probe() {
  timer = useTimer({ enabled: true, inspection: false, onStop: (r) => results.push(r.time) });
  return null;
}

const touch = (isPrimary: boolean) => ({ button: 0, isPrimary, preventDefault: () => undefined }) as unknown as PointerEvent;
const down = (isPrimary: boolean) => act(() => timer.pointerHandlers.onPointerDown(touch(isPrimary)));
const up = (isPrimary: boolean) => act(() => timer.pointerHandlers.onPointerUp(touch(isPrimary)));
const wait = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(async () => {
  vi.useFakeTimers();
  updateSettings({ holdMs: 300, sound: false });
  results = [];
  host = document.createElement('div');
  await act(() => render(h(Probe, null), host));
});

afterEach(() => {
  render(null, host);
  vi.useRealTimers();
});

/** 1 本指で開始し、5 秒計測した状態にする */
async function startSolve() {
  await down(true);
  await wait(400);
  await up(true);
  await wait(5000);
  expect(timer.phase).toBe('running');
}

describe('タッチ操作', () => {
  it('両手で止めて手を置いたままにしても、次の計測は始まらない', async () => {
    await startSolve();
    await down(true);
    await wait(20);
    await down(false);
    await wait(1000);
    expect(timer.phase).toBe('stopped');
    await up(true);
    await up(false);
    await wait(1000);
    expect(timer.phase).toBe('idle');
    expect(results).toEqual([5000]);
  });

  it('計測中はどの指でも止められる', async () => {
    await startSolve();
    await down(false);
    expect(timer.phase).toBe('stopped');
    expect(results).toEqual([5000]);
  });

  it('両手で構えて離すと計測が始まる', async () => {
    await down(true);
    await down(false);
    await wait(400);
    expect(timer.phase).toBe('ready');
    await up(false);
    expect(timer.phase).toBe('running');
    await up(true);
    expect(timer.phase).toBe('running');
  });
});
