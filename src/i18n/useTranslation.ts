import { useTuringStore } from '../store/useTuringStore';
import type { Language } from '../store/types';
import english from './english';
import { messages } from './messages';

function interpolate(template: string, values: readonly unknown[]): string {
  return template.replace(/\{(\d+)\}/g, (placeholder, index) =>
    Number(index) < values.length ? String(values[Number(index)]) : placeholder
  );
}

function makeTranslator(language: Language) {
  return (source: string, ...values: unknown[]): string =>
    interpolate(
      language === 'en' && Object.prototype.hasOwnProperty.call(english, source)
        ? english[source]
        : source,
      values
    );
}

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const messagePatterns = Object.entries(messages)
  .sort(([a], [b]) => b.length - a.length)
  .map(([source, translation]) => {
    const parts = source.split(/\{\d+\}/g).map(escapeRegExp);
    const ending = parts[parts.length - 1] ? '' : '$';
    return {
      pattern: new RegExp(parts.join('(.*?)') + ending, 'g'),
      translation,
      argumentsCount: parts.length - 1,
    };
  });

function translateMessageEnglish(message: string): string {
  if (Object.prototype.hasOwnProperty.call(messages, message)) return messages[message];
  return messagePatterns.reduce(
    (text, { pattern, translation, argumentsCount }) =>
      text.replace(pattern, (...args) =>
        interpolate(translation, args.slice(1, argumentsCount + 1))
      ),
    message
  );
}

const translators = {
  ru: { language: 'ru' as const, t: makeTranslator('ru'), message: (value: string) => value },
  en: { language: 'en' as const, t: makeTranslator('en'), message: translateMessageEnglish },
};

export function useTranslation() {
  const language = useTuringStore((state) => state.language);
  return translators[language];
}
