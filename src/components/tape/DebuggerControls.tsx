import { useTranslation } from '../../i18n/useTranslation';
import React, { useEffect, useId, useRef, useState } from 'react';
import { useTuringStore } from '../../store/useTuringStore';
import { ExecutionStepDetails } from './ExecutionStepDetails';
import {
  Play,
  Pause,
  SkipForward,
  SkipBack,
  RotateCcw,
  Gauge,
  Layers,
  Clock,
  HardDrive,
  Zap,
  Crosshair,
} from 'lucide-react';

export const DebuggerControls: React.FC<{
  onOpenExecutionView?: () => void;
  onGoToBreakpoint?: () => void;
  executionViewOpen?: boolean;
}> = ({ onOpenExecutionView, onGoToBreakpoint, executionViewOpen }) => {
  const { t, message } = useTranslation();
  const runtime = useTuringStore((s) => s.runtime);
  const tapeError = useTuringStore((s) => s.tapeError);
  const isRunning = useTuringStore((s) => s.isRunning);
  const isFastRunning = useTuringStore((s) => s.isFastRunning);
  const executionSpeedMs = useTuringStore((s) => s.executionSpeedMs);

  const resetExecution = useTuringStore((s) => s.resetExecution);
  const stepForward = useTuringStore((s) => s.stepForward);
  const stepRunning = useTuringStore((s) => s.stepRunning);
  const stepBack = useTuringStore((s) => s.stepBack);
  const fastRun = useTuringStore((s) => s.fastRun);
  const startRunning = useTuringStore((s) => s.startRunning);
  const pauseRunning = useTuringStore((s) => s.pauseRunning);
  const setExecutionSpeedMs = useTuringStore((s) => s.setExecutionSpeedMs);
  const [timelineOpen, setTimelineOpen] = useState(false);
  const timelineId = useId();

  const timerRef = useRef<number | null>(null);

  // Auto-runner interval effect
  useEffect(() => {
    if (isRunning) {
      if (runtime.status === 'halted' || runtime.status === 'error') {
        pauseRunning();
        return;
      }

      timerRef.current = window.setInterval(() => {
        stepRunning();
      }, executionSpeedMs);
    } else {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [isRunning, executionSpeedMs, runtime.status, stepRunning, pauseRunning]);

  const isHaltedOrError = runtime.status === 'halted' || runtime.status === 'error';
  const displayStatus = tapeError ? 'error' : runtime.status;
  const statusMessage = tapeError || runtime.statusMessage;
  const displayMessage = statusMessage ? message(statusMessage) : t('Готов к исполнению');
  const callPath = [
    t('Основная машина'),
    ...runtime.callStack.map((frame) => t(frame.subMachineName)),
  ].join(' → ');
  const isProblem =
    Boolean(tapeError) ||
    runtime.status === 'error' ||
    (runtime.status === 'halted' && runtime.statusMessage?.includes('нет перехода'));

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 px-3 py-2 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 text-xs">
      {/* Playback Controls & Shortcuts */}
      <div tabIndex={-1} className="flex items-center gap-1.5">
        {/* Reset Button */}
        <button
          type="button"
          onClick={(event) => {
            resetExecution();
            event.currentTarget.parentElement?.focus();
          }}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 transition-colors"
          title={t('Сброс в начальное состояние [Esc]')}
        >
          <RotateCcw className="w-3.5 h-3.5 text-zinc-500" />
          <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 hidden sm:inline">
            Esc
          </span>
        </button>

        {/* Step Back Button */}
        <button
          type="button"
          onClick={() => stepBack()}
          disabled={runtime.history.length === 0}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={t('Шаг назад [Q]')}
        >
          <SkipBack className="w-3.5 h-3.5" />
          <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 hidden sm:inline">
            Q
          </span>
        </button>

        {/* Run / Pause Toggle */}
        {isRunning || isFastRunning ? (
          <button
            type="button"
            onClick={pauseRunning}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-600 text-white font-medium shadow-sm transition-colors"
            title={t('Пауза [Enter]')}
          >
            <Pause className="w-3.5 h-3.5 fill-current" />
            <span>{t('Пауза')}</span>
            <span className="font-mono text-[10px] opacity-80">[Enter]</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={startRunning}
            disabled={isHaltedOrError}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-medium shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            title={t('Непрерывное выполнение [Enter]')}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>{t(runtime.breakpointHit ? 'Продолжить' : 'Запуск')}</span>
            <span className="font-mono text-[10px] opacity-80">[Enter]</span>
          </button>
        )}

        {/* Step Forward Button */}
        <button
          type="button"
          onClick={() => {
            pauseRunning();
            stepForward();
          }}
          disabled={isHaltedOrError}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-white dark:bg-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 border border-zinc-300 dark:border-zinc-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={t('Один такт вперед [E]')}
        >
          <SkipForward className="w-3.5 h-3.5" />
          <span>{t('Шаг')}</span>
          <span className="font-mono text-[10px] text-zinc-400 dark:text-zinc-500 hidden sm:inline">
            E
          </span>
        </button>

        <button
          type="button"
          onClick={fastRun}
          disabled={isHaltedOrError || isFastRunning}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded bg-sky-50 dark:bg-sky-950 hover:bg-sky-100 dark:hover:bg-sky-900 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 font-medium disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title={t('Выполнить до точки останова, завершения или ошибки (не более 10000 шагов)')}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>{t('Быстрый запуск')}</span>
        </button>

        {/* Speed Slider */}
        <div className="flex items-center gap-2 ml-2 px-2.5 py-1 rounded bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700">
          <Gauge className="w-3 h-3 text-zinc-400" />
          <input
            type="range"
            min={30}
            max={800}
            step={20}
            value={830 - executionSpeedMs}
            onChange={(e) => setExecutionSpeedMs(830 - Number(e.target.value))}
            className="w-16 accent-zinc-700 dark:accent-zinc-300 h-1 cursor-pointer"
            title={t('Интервал шага: {0} мс', executionSpeedMs)}
          />
          <span className="font-mono text-[10px] text-zinc-500 w-10 text-right">
            {executionSpeedMs}ms
          </span>
        </div>
      </div>

      {/* Center: Status Message / Readout */}
      <div
        role={isProblem ? 'alert' : undefined}
        className={`flex-1 max-w-lg min-w-0 truncate px-2.5 py-1 rounded border flex items-center gap-2 ${
          isProblem
            ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300'
            : 'bg-zinc-50 dark:bg-zinc-800/80 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full flex-shrink-0 ${
            isProblem
              ? 'bg-rose-500'
              : displayStatus === 'running'
                ? 'bg-sky-500 animate-pulse'
                : displayStatus === 'halted'
                  ? 'bg-emerald-500'
                  : 'bg-zinc-400'
          }`}
        />
        <span
          className={`font-mono text-[10px] font-bold uppercase ${
            isProblem ? 'text-rose-600 dark:text-rose-400' : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          [{displayStatus}]
        </span>
        <span className="truncate font-mono text-[11px]">{displayMessage}</span>
      </div>

      {runtime.breakpointHit && !isRunning && !isFastRunning && onGoToBreakpoint && (
        <button
          type="button"
          onClick={onGoToBreakpoint}
          className="flex items-center gap-1.5 rounded border border-rose-300 px-2 py-1 text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950"
        >
          <Crosshair aria-hidden="true" className="h-3.5 w-3.5" />
          {t('Перейти к точке останова')}
        </button>
      )}

      {/* Right: Technical Metrics */}
      <div className="flex items-center gap-2 font-mono text-[11px]">
        <button
          type="button"
          aria-expanded={timelineOpen}
          aria-controls={timelineId}
          onClick={() => setTimelineOpen(!timelineOpen)}
          className="flex items-center gap-1.5 px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
        >
          <Clock className="w-3 h-3" />
          {t('История выполнения')}
        </button>
        {runtime.callStack.length > 0 && (
          <button
            type="button"
            className="flex min-w-0 items-center gap-1 rounded border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
            onClick={onOpenExecutionView}
            disabled={!onOpenExecutionView}
            aria-expanded={executionViewOpen}
            aria-controls={executionViewOpen ? 'execution-view' : undefined}
            aria-label={t('Открыть ход выполнения: {0}', callPath)}
            title={callPath}
          >
            <Layers className="h-3 w-3 shrink-0" />
            <span className="max-w-[35vw] truncate sm:max-w-64">{callPath}</span>
          </button>
        )}

        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300">
          <Clock className="w-3 h-3 text-zinc-400" />
          <span>TICK:</span>
          <strong className="text-zinc-900 dark:text-zinc-100">{runtime.stepCount}</strong>
        </div>

        <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-zinc-50 dark:bg-zinc-800/80 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300">
          <HardDrive className="w-3 h-3 text-zinc-400" />
          <span>CELLS:</span>
          <strong className="text-zinc-900 dark:text-zinc-100">
            {runtime.visitedPositions.length}
          </strong>
        </div>
      </div>
      <div id={timelineId} hidden={!timelineOpen} className="w-full">
        {timelineOpen &&
          (runtime.history.length === 0 ? (
            <p className="text-zinc-500 dark:text-zinc-400">{t('История пока пуста.')}</p>
          ) : (
            <ol className="max-h-40 overflow-auto divide-y divide-zinc-200 dark:divide-zinc-800 rounded border border-zinc-200 dark:border-zinc-800">
              {[...runtime.history, runtime]
                .reverse()
                .map(({ stepCount, lastStep, callStack }, stepsBack) => (
                  <li
                    key={stepCount}
                    aria-current={stepsBack === 0 ? 'step' : undefined}
                    className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-2 py-1.5 text-zinc-700 dark:text-zinc-200"
                  >
                    {stepsBack === 0 ? (
                      <strong className="font-mono">{t('Такт {0}', stepCount)}</strong>
                    ) : (
                      <button
                        type="button"
                        aria-label={t('Вернуться к такту {0}', stepCount)}
                        onClick={() => stepBack(stepsBack)}
                        className="font-mono text-sky-700 dark:text-sky-300 underline underline-offset-2"
                      >
                        {t('Такт {0}', stepCount)}
                      </button>
                    )}
                    {callStack.length > 0 && (
                      <span className="font-semibold text-amber-700 dark:text-amber-300">
                        {[
                          t('Основная машина'),
                          ...callStack.map((frame) => t(frame.subMachineName)),
                        ].join(' → ')}
                      </span>
                    )}
                    {lastStep && <span>{message(lastStep.message)}</span>}
                    <ExecutionStepDetails step={lastStep} />
                  </li>
                ))}
            </ol>
          ))}
      </div>
    </div>
  );
};
