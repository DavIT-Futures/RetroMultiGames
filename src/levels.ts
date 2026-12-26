import { t } from './language';

/** Poziomy trudności w grach z komputerem. */
export const LEVELS = [
  { id: 'easy', name: { en: 'Easy', pl: 'Łatwy' } },
  { id: 'medium', name: { en: 'Medium', pl: 'Średni' } },
  { id: 'hard', name: { en: 'Hard', pl: 'Trudny' } },
  { id: 'master', name: { en: 'Master', pl: 'Mistrz' } },
] as const;

export type Level = (typeof LEVELS)[number]['id'];

export const levelName = (level: Level): string => t(LEVELS.find(({ id }) => id === level)!.name);
