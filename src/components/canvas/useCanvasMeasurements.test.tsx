import { act, renderHook } from '@testing-library/react';
import { ReactFlowProvider, useStoreApi } from '@xyflow/react';
import { afterEach, expect, it, vi } from 'vitest';
import { useTuringStore } from '../../store/useTuringStore';
import { useCanvasMeasurements } from './useCanvasMeasurements';

afterEach(() => vi.useRealTimers());

it('waits for viewport motion to stop before publishing the latest measurements together', () => {
  vi.useFakeTimers();
  const apply = vi.fn();
  const projectId = useTuringStore.getState().activeProjectId;
  const { result } = renderHook(
    () => ({
      measurements: useCanvasMeasurements(projectId, true, apply),
      flow: useStoreApi(),
    }),
    { wrapper: ReactFlowProvider }
  );
  act(() => {
    result.current.measurements.onNodesChange([
      { id: 'a', type: 'dimensions', dimensions: { width: 100, height: 50 } },
    ]);
    vi.advanceTimersByTime(100);
    result.current.flow.setState({ transform: [25, 0, 1] });
    vi.advanceTimersByTime(100);
    result.current.measurements.onNodesChange([
      { id: 'a', type: 'dimensions', dimensions: { width: 120, height: 50 } },
      { id: 'b', type: 'dimensions', dimensions: { width: 90, height: 40 } },
    ]);
  });
  expect(apply).not.toHaveBeenCalled();
  act(() => vi.advanceTimersByTime(120));
  expect(apply).toHaveBeenCalledOnce();
  expect(apply).toHaveBeenCalledWith([
    { id: 'a', type: 'dimensions', dimensions: { width: 120, height: 50 } },
    { id: 'b', type: 'dimensions', dimensions: { width: 90, height: 40 } },
  ]);
});
