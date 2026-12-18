import { useTranslation } from '../../i18n/useTranslation';
import type { ExecutionStep } from '../../types/turing';

export function ExecutionStepDetails({ step }: { step?: ExecutionStep }) {
  const { t } = useTranslation();
  return (
    <>
      {step?.branch && (
        <span className="font-mono">
          {t('Символ {0} → условие {1}', step.branch.symbol, step.branch.condition)}
        </span>
      )}
      {step?.tapeChange && (
        <span className="font-mono text-amber-700 dark:text-amber-300">
          {t(
            'Ячейка {0}: {1} → {2}',
            step.tapeChange.position,
            step.tapeChange.before,
            step.tapeChange.after
          )}
        </span>
      )}
    </>
  );
}
