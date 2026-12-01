import type { ProjectSession } from '../types/turing';

export function getProjectFunctionCodeError(project: ProjectSession, code: string): string {
  if (!/^[A-Z]$/.test(code)) return 'Введите одну латинскую букву.';
  if (code === 'L' || code === 'R') return 'L и R обозначают поиск и недоступны для функции.';
  if (project.alphabet.symbols.includes(code) || project.alphabet.blankSymbol === code) {
    return 'Эта буква уже используется в алфавите.';
  }
  if (project.subMachines.some((machine) => machine.code === code)) {
    return 'Эта буква уже занята другой функцией.';
  }
  return '';
}
