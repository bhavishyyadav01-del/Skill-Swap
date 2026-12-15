export const DEFAULT_ROLL_NUMBER = '2601030009';
export const STUDENT_NAME = 'Bhavishy Yadav';

export const SKILL_CATEGORIES = [
  'Programming',
  'Design',
  'Music',
  'Languages',
  'Academics',
] as const;

export type SkillCategory = (typeof SKILL_CATEGORIES)[number];

export const SKILL_LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;

export type SkillLevel = (typeof SKILL_LEVELS)[number];

export const VALID_DURATIONS = [30, 60] as const;

export type SessionDuration = (typeof VALID_DURATIONS)[number];

export const INITIAL_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const FULL_REFUND_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours
