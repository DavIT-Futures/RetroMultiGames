/** Poziomy trudności w grach z komputerem. */
export const LEVELS = [
  { id: 'easy', name: 'Łatwy' },
  { id: 'medium', name: 'Średni' },
  { id: 'hard', name: 'Trudny' },
  { id: 'master', name: 'Mistrz' },
] as const;

export type Level = (typeof LEVELS)[number]['id'];

export const levelName = (level: Level): string => LEVELS.find(({ id }) => id === level)!.name;
