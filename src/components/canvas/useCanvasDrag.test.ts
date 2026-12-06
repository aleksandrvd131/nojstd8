import { act, renderHook } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useCanvasDrag } from './useCanvasDrag';

afterEach(() => {
  vi.restoreAllMocks();
});

it('previews the latest group positions once per frame and commits only on release', () => {
  let runFrame: FrameRequestCallback | undefined;
  const request = vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
    runFrame = callback;
    return 1;
  });
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  const commit = vi.fn();
  const { result } = renderHook(() => useCanvasDrag('project', commit));

  act(() => {
    result.current.onNodesChange([
      { type: 'position', id: 'a', position: { x: 10, y: 0 }, dragging: true },
      { type: 'position', id: 'b', position: { x: 20, y: 0 }, dragging: true },
    ]);
    result.current.onNodesChange([
      { type: 'position', id: 'a', position: { x: 30, y: 0 }, dragging: true },
    ]);
  });
  expect(request).toHaveBeenCalledOnce();
  expect(commit).not.toHaveBeenCalled();
  act(() => runFrame?.(0));
  expect(result.current.preview?.changes.get('a')?.position).toEqual({ x: 30, y: 0 });
  expect(result.current.preview?.ids).toEqual(new Set(['a', 'b']));

  act(() => {
    result.current.onNodesChange([
      { type: 'position', id: 'a', position: { x: 35, y: 0 }, dragging: true },
    ]);
    result.current.onNodesChange([
      { type: 'position', id: 'a', position: { x: 40, y: 0 }, dragging: false },
    ]);
  });
  expect(cancel).toHaveBeenCalledWith(1);
  expect(result.current.preview).toBeUndefined();
  expect(commit).toHaveBeenCalledOnce();
  expect(commit).toHaveBeenCalledWith(
    [
      { type: 'position', id: 'a', position: { x: 40, y: 0 }, dragging: false },
      { type: 'position', id: 'b', position: { x: 20, y: 0 }, dragging: false },
    ],
    true
  );
});

it('cancels a queued drag on project switch and ignores its late release', () => {
  vi.spyOn(window, 'requestAnimationFrame').mockReturnValue(42);
  const cancel = vi.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  const commit = vi.fn();
  const { result, rerender } = renderHook(({ id }) => useCanvasDrag(id, commit), {
    initialProps: { id: 'first' },
  });
  act(() =>
    result.current.onNodesChange([
      { type: 'position', id: 'shared', dragging: true, position: { x: 17, y: 0 } },
    ])
  );
  rerender({ id: 'second' });
  act(() =>
    result.current.onNodesChange([
      { type: 'position', id: 'shared', dragging: false, position: { x: 17, y: 0 } },
    ])
  );
  expect(cancel).toHaveBeenCalledWith(42);
  expect(commit).not.toHaveBeenCalled();
});
