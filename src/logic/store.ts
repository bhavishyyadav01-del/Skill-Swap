import {
  DEFAULT_ROLL_NUMBER,
  FULL_REFUND_WINDOW_MS,
  INITIAL_CREDITS,
  MAX_ACTIVE_BOOKINGS,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  VALID_DURATIONS,
  type SessionDuration,
  type SkillCategory,
  type SkillLevel,
} from '../config';

export interface Member {
  id: string;
  name: string;
  department: string;
  year: string;
  avatarUrl: string;
  initials: string;
}

export interface Offer {
  id: string;
  mentorId: string;
  title: string;
  description: string;
  category: SkillCategory;
  level: SkillLevel;
  durationMinutes: SessionDuration;
  creditCost: number; // integer 1..5
  createdAt: number;
}

export interface TimeSlot {
  id: string;
  offerId: string;
  startTime: number; // epoch ms
  bookedByBookingId: string | null;
}

export type BookingStatus = 'Booked' | 'Completed' | 'Cancelled';

export interface Booking {
  id: string; // e.g. BK-A1B2C3
  offerId: string;
  slotId: string;
  learnerId: string;
  mentorId: string;
  skillTitle: string;
  category: SkillCategory;
  startTime: number;
  durationMinutes: SessionDuration;
  creditCost: number;
  status: BookingStatus;
  createdAt: number;
  completedAt?: number;
  cancelledAt?: number;
  refundAmount?: number;
}

export type LedgerType = 'Booking' | 'Refund' | 'Earning';

export interface LedgerEntry {
  id: string;
  memberId: string;
  type: LedgerType;
  amount: number; // negative for Booking, positive/zero for Refund, positive for Earning
  bookingId: string;
  skillTitle: string;
  note: string;
  createdAt: number;
}

export interface LedgerRowWithBalance extends LedgerEntry {
  runningBalance: number;
}

export interface Rating {
  id: string;
  bookingId: string;
  offerId: string;
  learnerId: string;
  mentorId: string;
  score: number; // 1..5
  comment: string;
  createdAt: number;
}

export interface AppState {
  version: number;
  rollNumber: string;
  selectedMemberId: string;
  members: Member[];
  offers: Offer[];
  slots: TimeSlot[];
  bookings: Booking[];
  ledger: LedgerEntry[];
  ratings: Rating[];
}

export type ActionResult<T = undefined> =
  | {
      ok: true;
      state: AppState;
      message: string;
      data?: T;
    }
  | {
      ok: false;
      error: string;
      fieldErrors?: Record<string, string>;
    };

export interface OfferStats {
  openSlotCount: number;
  totalSlotCount: number;
  averageRating: number | null;
  ratingCount: number;
}

export interface CreateOfferInput {
  mentorId: string;
  title: string;
  description?: string;
  category: string;
  level: string;
  durationMinutes: number;
  creditCost: number;
  slotStartTimes: number[];
}

export interface CreditIntegrityReport {
  valid: boolean;
  totalInitialCredits: number;
  totalMemberBalances: number;
  activeEscrowCredits: number;
  forfeitedLateCancelCredits: number;
  discrepancy: number;
}

export const STORAGE_KEY = 'skillswap_state_v1';
const STATE_VERSION = 1;
const MIN_MS = 60 * 1000;
const HOUR_MS = 60 * MIN_MS;
const DAY_MS = 24 * HOUR_MS;

function futureDayAt(now: number, daysAhead: number, hour: number, minute = 0): number {
  const d = new Date(now + daysAhead * DAY_MS);
  d.setHours(hour, minute, 0, 0);
  // Safety: ensure strictly in the future even if local clock is past that hour on day 0
  if (d.getTime() <= now + 15 * MIN_MS) {
    d.setDate(d.getDate() + 1);
  }
  return d.getTime();
}

function generateUniqueBookingId(existingBookings: Booking[]): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const existing = new Set(existingBookings.map((b) => b.id));
  for (let attempt = 0; attempt < 200; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }
    const candidate = `BK-${code}`;
    if (!existing.has(candidate)) {
      return candidate;
    }
  }
  return `BK-${Date.now().toString(36).slice(-6).toUpperCase()}`;
}

function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function createInitialState(now: number = Date.now(), customRollNumber?: string): AppState {
  const members: Member[] = [
    {
      id: 'm-aarav',
      name: 'Aarav Sharma',
      department: 'Computer Science',
      year: 'Year 3',
      avatarUrl: '/src/assets/images/avatar_aarav_student_1797324521819.jpg',
      initials: 'AS',
    },
    {
      id: 'm-meera',
      name: 'Meera Nair',
      department: 'Visual Design',
      year: 'Year 2',
      avatarUrl: '/src/assets/images/avatar_meera_student_1797324522110.jpg',
      initials: 'MN',
    },
    {
      id: 'm-rohan',
      name: 'Rohan Kulkarni',
      department: 'Music & Acoustics',
      year: 'Year 4',
      avatarUrl: '/src/assets/images/avatar_rohan_student_1797324521943.jpg',
      initials: 'RK',
    },
    {
      id: 'm-sana',
      name: 'Sana Siddiqui',
      department: 'Mathematics & Languages',
      year: 'Year 3',
      avatarUrl: '/src/assets/images/avatar_sana_student_1797324523098.jpg',
      initials: 'SS',
    },
  ];

  const offers: Offer[] = [
    // Aarav Sharma (4 offers)
    {
      id: 'off-py-dsa',
      mentorId: 'm-aarav',
      title: 'Python Data Structures & Algorithms',
      description: 'Hands-on walkthrough of trees, graphs, dynamic programming patterns, and dry-run interview techniques.',
      category: 'Programming',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 3,
      createdAt: now - 10 * DAY_MS,
    },
    {
      id: 'off-react-ts',
      mentorId: 'm-aarav',
      title: 'React & TypeScript Fundamentals',
      description: 'Build type-safe components, manage derived state cleanly, and structure small frontend projects.',
      category: 'Programming',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 3,
      createdAt: now - 9 * DAY_MS,
    },
    {
      id: 'off-sys-design',
      mentorId: 'm-aarav',
      title: 'System Design & API Architecture',
      description: 'Design resilient REST APIs, caching strategies, rate limiting, and database indexing trade-offs.',
      category: 'Programming',
      level: 'Advanced',
      durationMinutes: 60,
      creditCost: 5,
      createdAt: now - 8 * DAY_MS,
    },
    {
      id: 'off-git-flow',
      mentorId: 'm-aarav',
      title: 'Git, Branching & PR Workflows',
      description: 'Rebase without fear, resolve merge conflicts cleanly, and write clear pull requests for team labs.',
      category: 'Programming',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 2,
      createdAt: now - 7 * DAY_MS,
    },

    // Meera Nair (4 offers)
    {
      id: 'off-typo-grid',
      mentorId: 'm-meera',
      title: 'Typography & Editorial Grids',
      description: 'Pair display and body typefaces, establish rhythm with modular grids, and balance visual hierarchy.',
      category: 'Design',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 2,
      createdAt: now - 11 * DAY_MS,
    },
    {
      id: 'off-figma-wire',
      mentorId: 'm-meera',
      title: 'UI Wireframing in Figma',
      description: 'Translate rough project ideas into structured low-fidelity wireframes and clickable student prototypes.',
      category: 'Design',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 1,
      createdAt: now - 9 * DAY_MS,
    },
    {
      id: 'off-figma-auto',
      mentorId: 'm-meera',
      title: 'Figma Auto-Layout Clinic',
      description: 'Responsive component architecture, nested auto-layout constraints, and reusable design tokens.',
      category: 'Design',
      level: 'Advanced',
      durationMinutes: 60,
      creditCost: 2,
      createdAt: now - 8 * DAY_MS,
    },
    {
      id: 'off-brand-color',
      mentorId: 'm-meera',
      title: 'Brand Identity & Color Systems',
      description: 'Craft accessible contrast palettes, semantic color scales, and clean identity guidelines.',
      category: 'Design',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 4,
      createdAt: now - 6 * DAY_MS,
    },

    // Rohan Kulkarni (3 offers)
    {
      id: 'off-guitar-fp',
      mentorId: 'm-rohan',
      title: 'Acoustic Guitar Fingerpicking Basics',
      description: 'Right-hand Travis picking patterns, clean chord transitions, and rhythm control for beginners.',
      category: 'Music',
      level: 'Beginner',
      durationMinutes: 60,
      creditCost: 3,
      createdAt: now - 10 * DAY_MS,
    },
    {
      id: 'off-music-theory',
      mentorId: 'm-rohan',
      title: 'Music Theory & Chord Voicings',
      description: 'Understand modal interchange, seventh chord voicings, and ear training for songwriting.',
      category: 'Music',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 2,
      createdAt: now - 9 * DAY_MS,
    },
    {
      id: 'off-home-mix',
      mentorId: 'm-rohan',
      title: 'Home Studio Mixing & Mastering',
      description: 'EQ carving, vocal compression, bus routing, and loudness targets in any modern DAW.',
      category: 'Music',
      level: 'Advanced',
      durationMinutes: 60,
      creditCost: 5,
      createdAt: now - 7 * DAY_MS,
    },

    // Sana Siddiqui (3 offers)
    {
      id: 'off-french-conv',
      mentorId: 'm-sana',
      title: 'Conversational French for Travel',
      description: 'Practical pronunciation drills, everyday phrases, and role-played dialogues for real conversations.',
      category: 'Languages',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 3,
      createdAt: now - 8 * DAY_MS,
    },
    {
      id: 'off-lin-alg',
      mentorId: 'm-sana',
      title: 'Linear Algebra Exam Prep',
      description: 'Eigenvalues, orthogonality, vector spaces, and step-by-step past paper problem solving.',
      category: 'Academics',
      level: 'Intermediate',
      durationMinutes: 60,
      creditCost: 3,
      createdAt: now - 9 * DAY_MS,
    },
    {
      id: 'off-tech-write',
      mentorId: 'm-sana',
      title: 'Technical Writing & Lab Reports',
      description: 'Structure concise abstracts, clear methodology sections, and persuasive peer-reviewed lab writeups.',
      category: 'Academics',
      level: 'Beginner',
      durationMinutes: 30,
      creditCost: 1,
      createdAt: now - 6 * DAY_MS,
    },
  ];

  // Shared overlapping anchor times (tomorrow 10:00 AM & 10:30 AM) across 3 different offers
  // to make testing overlap blocking effortless!
  const overlapTomorrow1000 = futureDayAt(now, 1, 10, 0);
  const overlapTomorrow1030 = futureDayAt(now, 1, 10, 30);

  // Fixture timestamps for self-test scenarios
  const past45m = now - 45 * MIN_MS; // BK-DEMO01: started 45m ago -> ready for Rohan to mark Completed
  const in70m = now + 70 * MIN_MS; // BK-DEMO02: < 2 hours -> 50% rounded-down refund test (cost 3 -> refund 1)
  const in5h = now + 5 * HOUR_MS; // BK-DEMO03: >= 2 hours -> full refund test (cost 3 -> refund 3) & future completion block
  const in26h = now + 26 * HOUR_MS; // BK-DEMO04: fills sole slot on Figma Auto-Layout Clinic -> Fully Booked
  const in28h = now + 28 * HOUR_MS; // BK-DEMO05: Meera's 3rd active booking (gives Meera 4 cr + 3 active bookings)

  const hist1Time = now - 4 * DAY_MS;
  const hist2Time = now - 3 * DAY_MS;
  const hist3Time = now - 2 * DAY_MS;
  const hist4Time = now - 2 * DAY_MS + 3 * HOUR_MS;
  const hist5Time = now - 1 * DAY_MS - 4 * HOUR_MS;

  const slots: TimeSlot[] = [
    // off-py-dsa (Aarav)
    { id: 'sl-py-1', offerId: 'off-py-dsa', startTime: in5h, bookedByBookingId: 'BK-DEMO03' },
    { id: 'sl-py-2', offerId: 'off-py-dsa', startTime: futureDayAt(now, 1, 14, 0), bookedByBookingId: null },
    { id: 'sl-py-3', offerId: 'off-py-dsa', startTime: futureDayAt(now, 2, 16, 0), bookedByBookingId: null },
    { id: 'sl-py-4', offerId: 'off-py-dsa', startTime: futureDayAt(now, 4, 11, 0), bookedByBookingId: null },

    // off-react-ts (Aarav)
    { id: 'sl-react-1', offerId: 'off-react-ts', startTime: futureDayAt(now, 1, 16, 0), bookedByBookingId: null },
    { id: 'sl-react-2', offerId: 'off-react-ts', startTime: futureDayAt(now, 3, 10, 0), bookedByBookingId: null },
    { id: 'sl-react-3', offerId: 'off-react-ts', startTime: futureDayAt(now, 5, 15, 0), bookedByBookingId: null },

    // off-sys-design (Aarav) — 5 credits
    { id: 'sl-sys-1', offerId: 'off-sys-design', startTime: futureDayAt(now, 2, 11, 0), bookedByBookingId: null },
    { id: 'sl-sys-2', offerId: 'off-sys-design', startTime: futureDayAt(now, 3, 17, 0), bookedByBookingId: null },
    { id: 'sl-sys-3', offerId: 'off-sys-design', startTime: futureDayAt(now, 6, 14, 0), bookedByBookingId: null },

    // off-git-flow (Aarav)
    { id: 'sl-git-1', offerId: 'off-git-flow', startTime: in28h, bookedByBookingId: 'BK-DEMO05' },
    { id: 'sl-git-2', offerId: 'off-git-flow', startTime: futureDayAt(now, 2, 18, 0), bookedByBookingId: null },
    { id: 'sl-git-3', offerId: 'off-git-flow', startTime: futureDayAt(now, 4, 15, 30), bookedByBookingId: null },

    // off-typo-grid (Meera) — includes tomorrow 10:00 AM overlap slot!
    { id: 'sl-typo-hist', offerId: 'off-typo-grid', startTime: hist1Time, bookedByBookingId: 'BK-HIST01' },
    { id: 'sl-typo-1', offerId: 'off-typo-grid', startTime: overlapTomorrow1000, bookedByBookingId: null },
    { id: 'sl-typo-2', offerId: 'off-typo-grid', startTime: futureDayAt(now, 2, 14, 0), bookedByBookingId: null },
    { id: 'sl-typo-3', offerId: 'off-typo-grid', startTime: futureDayAt(now, 5, 11, 0), bookedByBookingId: null },

    // off-figma-wire (Meera)
    { id: 'sl-wire-hist', offerId: 'off-figma-wire', startTime: hist4Time, bookedByBookingId: 'BK-HIST04' },
    { id: 'sl-wire-1', offerId: 'off-figma-wire', startTime: futureDayAt(now, 1, 13, 0), bookedByBookingId: null },
    { id: 'sl-wire-2', offerId: 'off-figma-wire', startTime: futureDayAt(now, 3, 15, 0), bookedByBookingId: null },
    { id: 'sl-wire-3', offerId: 'off-figma-wire', startTime: futureDayAt(now, 4, 17, 0), bookedByBookingId: null },

    // off-figma-auto (Meera) — ONLY 1 slot, already booked by Sana -> 0 open slots (Fully Booked!)
    { id: 'sl-auto-1', offerId: 'off-figma-auto', startTime: in26h, bookedByBookingId: 'BK-DEMO04' },

    // off-brand-color (Meera)
    { id: 'sl-brand-1', offerId: 'off-brand-color', startTime: futureDayAt(now, 2, 10, 0), bookedByBookingId: null },
    { id: 'sl-brand-2', offerId: 'off-brand-color', startTime: futureDayAt(now, 4, 14, 0), bookedByBookingId: null },
    { id: 'sl-brand-3', offerId: 'off-brand-color', startTime: futureDayAt(now, 6, 11, 0), bookedByBookingId: null },

    // off-guitar-fp (Rohan) — includes past-start booking BK-DEMO01 AND tomorrow 10:00 AM overlap slot!
    { id: 'sl-guitar-demo', offerId: 'off-guitar-fp', startTime: past45m, bookedByBookingId: 'BK-DEMO01' },
    { id: 'sl-guitar-1', offerId: 'off-guitar-fp', startTime: overlapTomorrow1000, bookedByBookingId: null },
    { id: 'sl-guitar-2', offerId: 'off-guitar-fp', startTime: futureDayAt(now, 3, 18, 0), bookedByBookingId: null },
    { id: 'sl-guitar-3', offerId: 'off-guitar-fp', startTime: futureDayAt(now, 5, 16, 0), bookedByBookingId: null },

    // off-music-theory (Rohan)
    { id: 'sl-theory-hist', offerId: 'off-music-theory', startTime: hist2Time, bookedByBookingId: 'BK-HIST02' },
    { id: 'sl-theory-1', offerId: 'off-music-theory', startTime: futureDayAt(now, 1, 15, 0), bookedByBookingId: null },
    { id: 'sl-theory-2', offerId: 'off-music-theory', startTime: futureDayAt(now, 3, 12, 0), bookedByBookingId: null },
    { id: 'sl-theory-3', offerId: 'off-music-theory', startTime: futureDayAt(now, 6, 16, 0), bookedByBookingId: null },

    // off-home-mix (Rohan) — 5 credits
    { id: 'sl-mix-1', offerId: 'off-home-mix', startTime: futureDayAt(now, 2, 15, 0), bookedByBookingId: null },
    { id: 'sl-mix-2', offerId: 'off-home-mix', startTime: futureDayAt(now, 4, 18, 0), bookedByBookingId: null },
    { id: 'sl-mix-3', offerId: 'off-home-mix', startTime: futureDayAt(now, 5, 13, 0), bookedByBookingId: null },

    // off-french-conv (Sana) — includes <2h booking BK-DEMO02 AND tomorrow 10:30 AM partial-overlap slot!
    { id: 'sl-french-demo', offerId: 'off-french-conv', startTime: in70m, bookedByBookingId: 'BK-DEMO02' },
    { id: 'sl-french-1', offerId: 'off-french-conv', startTime: overlapTomorrow1030, bookedByBookingId: null },
    { id: 'sl-french-2', offerId: 'off-french-conv', startTime: futureDayAt(now, 2, 12, 0), bookedByBookingId: null },
    { id: 'sl-french-3', offerId: 'off-french-conv', startTime: futureDayAt(now, 4, 10, 30), bookedByBookingId: null },

    // off-lin-alg (Sana)
    { id: 'sl-linalg-hist', offerId: 'off-lin-alg', startTime: hist3Time, bookedByBookingId: 'BK-HIST03' },
    { id: 'sl-linalg-1', offerId: 'off-lin-alg', startTime: futureDayAt(now, 1, 17, 0), bookedByBookingId: null },
    { id: 'sl-linalg-2', offerId: 'off-lin-alg', startTime: futureDayAt(now, 3, 14, 0), bookedByBookingId: null },
    { id: 'sl-linalg-3', offerId: 'off-lin-alg', startTime: futureDayAt(now, 5, 10, 0), bookedByBookingId: null },

    // off-tech-write (Sana)
    { id: 'sl-write-hist', offerId: 'off-tech-write', startTime: hist5Time, bookedByBookingId: 'BK-HIST05' },
    { id: 'sl-write-1', offerId: 'off-tech-write', startTime: futureDayAt(now, 2, 17, 30), bookedByBookingId: null },
    { id: 'sl-write-2', offerId: 'off-tech-write', startTime: futureDayAt(now, 4, 16, 0), bookedByBookingId: null },
    { id: 'sl-write-3', offerId: 'off-tech-write', startTime: futureDayAt(now, 6, 10, 0), bookedByBookingId: null },
  ];

  const bookings: Booking[] = [
    // Historical Completed Sessions (provide real marketplace ratings & reconciled ledgers; Aarav remains clean at 10 cr / 0 tx)
    {
      id: 'BK-HIST01',
      offerId: 'off-typo-grid',
      slotId: 'sl-typo-hist',
      learnerId: 'm-rohan',
      mentorId: 'm-meera',
      skillTitle: 'Typography & Editorial Grids',
      category: 'Design',
      startTime: hist1Time,
      durationMinutes: 60,
      creditCost: 2,
      status: 'Completed',
      createdAt: hist1Time - DAY_MS,
      completedAt: hist1Time + HOUR_MS,
    },
    {
      id: 'BK-HIST02',
      offerId: 'off-music-theory',
      slotId: 'sl-theory-hist',
      learnerId: 'm-sana',
      mentorId: 'm-rohan',
      skillTitle: 'Music Theory & Chord Voicings',
      category: 'Music',
      startTime: hist2Time,
      durationMinutes: 60,
      creditCost: 2,
      status: 'Completed',
      createdAt: hist2Time - DAY_MS,
      completedAt: hist2Time + HOUR_MS,
    },
    {
      id: 'BK-HIST03',
      offerId: 'off-lin-alg',
      slotId: 'sl-linalg-hist',
      learnerId: 'm-rohan',
      mentorId: 'm-sana',
      skillTitle: 'Linear Algebra Exam Prep',
      category: 'Academics',
      startTime: hist3Time,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Completed',
      createdAt: hist3Time - DAY_MS,
      completedAt: hist3Time + HOUR_MS,
    },
    {
      id: 'BK-HIST04',
      offerId: 'off-figma-wire',
      slotId: 'sl-wire-hist',
      learnerId: 'm-sana',
      mentorId: 'm-meera',
      skillTitle: 'UI Wireframing in Figma',
      category: 'Design',
      startTime: hist4Time,
      durationMinutes: 30,
      creditCost: 1,
      status: 'Completed',
      createdAt: hist4Time - DAY_MS,
      completedAt: hist4Time + 35 * MIN_MS,
    },
    {
      id: 'BK-HIST05',
      offerId: 'off-tech-write',
      slotId: 'sl-write-hist',
      learnerId: 'm-meera',
      mentorId: 'm-sana',
      skillTitle: 'Technical Writing & Lab Reports',
      category: 'Academics',
      startTime: hist5Time,
      durationMinutes: 30,
      creditCost: 1,
      status: 'Completed',
      createdAt: hist5Time - DAY_MS,
      completedAt: hist5Time + 40 * MIN_MS,
    },

    // Active Booked Demo Fixtures
    {
      id: 'BK-DEMO01',
      offerId: 'off-guitar-fp',
      slotId: 'sl-guitar-demo',
      learnerId: 'm-meera',
      mentorId: 'm-rohan',
      skillTitle: 'Acoustic Guitar Fingerpicking Basics',
      category: 'Music',
      startTime: past45m,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: now - 16 * HOUR_MS,
    },
    {
      id: 'BK-DEMO02',
      offerId: 'off-french-conv',
      slotId: 'sl-french-demo',
      learnerId: 'm-meera',
      mentorId: 'm-sana',
      skillTitle: 'Conversational French for Travel',
      category: 'Languages',
      startTime: in70m,
      durationMinutes: 30,
      creditCost: 3,
      status: 'Booked',
      createdAt: now - 12 * HOUR_MS,
    },
    {
      id: 'BK-DEMO03',
      offerId: 'off-py-dsa',
      slotId: 'sl-py-1',
      learnerId: 'm-sana',
      mentorId: 'm-aarav',
      skillTitle: 'Python Data Structures & Algorithms',
      category: 'Programming',
      startTime: in5h,
      durationMinutes: 60,
      creditCost: 3,
      status: 'Booked',
      createdAt: now - 8 * HOUR_MS,
    },
    {
      id: 'BK-DEMO04',
      offerId: 'off-figma-auto',
      slotId: 'sl-auto-1',
      learnerId: 'm-sana',
      mentorId: 'm-meera',
      skillTitle: 'Figma Auto-Layout Clinic',
      category: 'Design',
      startTime: in26h,
      durationMinutes: 60,
      creditCost: 2,
      status: 'Booked',
      createdAt: now - 6 * HOUR_MS,
    },
    {
      id: 'BK-DEMO05',
      offerId: 'off-git-flow',
      slotId: 'sl-git-1',
      learnerId: 'm-meera',
      mentorId: 'm-aarav',
      skillTitle: 'Git, Branching & PR Workflows',
      category: 'Programming',
      startTime: in28h,
      durationMinutes: 30,
      creditCost: 2,
      status: 'Booked',
      createdAt: now - 4 * HOUR_MS,
    },
  ];

  // Every booking deduction & completed mentor earning recorded transparently
  // Aarav: 0 ledger rows -> 10 credits (shows empty ledger state & ready for Scenario 1)
  // Meera: 10 + 2 + 1 - 1 - 3 - 3 - 2 = 4 credits (3 active bookings; ready for Scenarios 2, 5, 8)
  // Sana:  10 - 2 + 3 - 1 + 1 - 3 - 2 = 6 credits (ready for Scenario 7)
  // Rohan: 10 - 2 + 2 - 3 = 7 credits (waiting to complete BK-DEMO01 for +3 -> 10 cr, Scenario 11)
  const ledger: LedgerEntry[] = [
    // BK-HIST01 (Rohan paid 2 -> Meera earned 2)
    {
      id: 'led-h1-b',
      memberId: 'm-rohan',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-HIST01',
      skillTitle: 'Typography & Editorial Grids',
      note: 'Booked session with Meera Nair',
      createdAt: hist1Time - DAY_MS,
    },
    {
      id: 'led-h1-e',
      memberId: 'm-meera',
      type: 'Earning',
      amount: 2,
      bookingId: 'BK-HIST01',
      skillTitle: 'Typography & Editorial Grids',
      note: 'Completed mentoring session for Rohan Kulkarni',
      createdAt: hist1Time + HOUR_MS,
    },

    // BK-HIST02 (Sana paid 2 -> Rohan earned 2)
    {
      id: 'led-h2-b',
      memberId: 'm-sana',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-HIST02',
      skillTitle: 'Music Theory & Chord Voicings',
      note: 'Booked session with Rohan Kulkarni',
      createdAt: hist2Time - DAY_MS,
    },
    {
      id: 'led-h2-e',
      memberId: 'm-rohan',
      type: 'Earning',
      amount: 2,
      bookingId: 'BK-HIST02',
      skillTitle: 'Music Theory & Chord Voicings',
      note: 'Completed mentoring session for Sana Siddiqui',
      createdAt: hist2Time + HOUR_MS,
    },

    // BK-HIST03 (Rohan paid 3 -> Sana earned 3)
    {
      id: 'led-h3-b',
      memberId: 'm-rohan',
      type: 'Booking',
      amount: -3,
      bookingId: 'BK-HIST03',
      skillTitle: 'Linear Algebra Exam Prep',
      note: 'Booked session with Sana Siddiqui',
      createdAt: hist3Time - DAY_MS,
    },
    {
      id: 'led-h3-e',
      memberId: 'm-sana',
      type: 'Earning',
      amount: 3,
      bookingId: 'BK-HIST03',
      skillTitle: 'Linear Algebra Exam Prep',
      note: 'Completed mentoring session for Rohan Kulkarni',
      createdAt: hist3Time + HOUR_MS,
    },

    // BK-HIST04 (Sana paid 1 -> Meera earned 1)
    {
      id: 'led-h4-b',
      memberId: 'm-sana',
      type: 'Booking',
      amount: -1,
      bookingId: 'BK-HIST04',
      skillTitle: 'UI Wireframing in Figma',
      note: 'Booked session with Meera Nair',
      createdAt: hist4Time - DAY_MS,
    },
    {
      id: 'led-h4-e',
      memberId: 'm-meera',
      type: 'Earning',
      amount: 1,
      bookingId: 'BK-HIST04',
      skillTitle: 'UI Wireframing in Figma',
      note: 'Completed mentoring session for Sana Siddiqui',
      createdAt: hist4Time + 35 * MIN_MS,
    },

    // BK-HIST05 (Meera paid 1 -> Sana earned 1)
    {
      id: 'led-h5-b',
      memberId: 'm-meera',
      type: 'Booking',
      amount: -1,
      bookingId: 'BK-HIST05',
      skillTitle: 'Technical Writing & Lab Reports',
      note: 'Booked session with Sana Siddiqui',
      createdAt: hist5Time - DAY_MS,
    },
    {
      id: 'led-h5-e',
      memberId: 'm-sana',
      type: 'Earning',
      amount: 1,
      bookingId: 'BK-HIST05',
      skillTitle: 'Technical Writing & Lab Reports',
      note: 'Completed mentoring session for Meera Nair',
      createdAt: hist5Time + 40 * MIN_MS,
    },

    // Active Booked Deductions (mentors have NOT received earnings yet)
    {
      id: 'led-d1-b',
      memberId: 'm-meera',
      type: 'Booking',
      amount: -3,
      bookingId: 'BK-DEMO01',
      skillTitle: 'Acoustic Guitar Fingerpicking Basics',
      note: 'Booked session with Rohan Kulkarni',
      createdAt: now - 16 * HOUR_MS,
    },
    {
      id: 'led-d2-b',
      memberId: 'm-meera',
      type: 'Booking',
      amount: -3,
      bookingId: 'BK-DEMO02',
      skillTitle: 'Conversational French for Travel',
      note: 'Booked session with Sana Siddiqui',
      createdAt: now - 12 * HOUR_MS,
    },
    {
      id: 'led-d3-b',
      memberId: 'm-sana',
      type: 'Booking',
      amount: -3,
      bookingId: 'BK-DEMO03',
      skillTitle: 'Python Data Structures & Algorithms',
      note: 'Booked session with Aarav Sharma',
      createdAt: now - 8 * HOUR_MS,
    },
    {
      id: 'led-d4-b',
      memberId: 'm-sana',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-DEMO04',
      skillTitle: 'Figma Auto-Layout Clinic',
      note: 'Booked session with Meera Nair',
      createdAt: now - 6 * HOUR_MS,
    },
    {
      id: 'led-d5-b',
      memberId: 'm-meera',
      type: 'Booking',
      amount: -2,
      bookingId: 'BK-DEMO05',
      skillTitle: 'Git, Branching & PR Workflows',
      note: 'Booked session with Aarav Sharma',
      createdAt: now - 4 * HOUR_MS,
    },
  ];

  const ratings: Rating[] = [
    {
      id: 'rat-h1',
      bookingId: 'BK-HIST01',
      offerId: 'off-typo-grid',
      learnerId: 'm-rohan',
      mentorId: 'm-meera',
      score: 5,
      comment: 'Super clear explanation of modular type scales and column grids.',
      createdAt: hist1Time + 2 * HOUR_MS,
    },
    {
      id: 'rat-h2',
      bookingId: 'BK-HIST02',
      offerId: 'off-music-theory',
      learnerId: 'm-sana',
      mentorId: 'm-rohan',
      score: 4,
      comment: 'Great chord voicing examples and practical exercises.',
      createdAt: hist2Time + 2 * HOUR_MS,
    },
    {
      id: 'rat-h3',
      bookingId: 'BK-HIST03',
      offerId: 'off-lin-alg',
      learnerId: 'm-rohan',
      mentorId: 'm-sana',
      score: 5,
      comment: 'Finally understood eigenvectors before my midterm quiz.',
      createdAt: hist3Time + 2 * HOUR_MS,
    },
    {
      id: 'rat-h4',
      bookingId: 'BK-HIST04',
      offerId: 'off-figma-wire',
      learnerId: 'm-sana',
      mentorId: 'm-meera',
      score: 3,
      comment: 'Helpful wireframe templates; 30 minutes went by fast.',
      createdAt: hist4Time + 2 * HOUR_MS,
    },
    {
      id: 'rat-h5',
      bookingId: 'BK-HIST05',
      offerId: 'off-tech-write',
      learnerId: 'm-meera',
      mentorId: 'm-sana',
      score: 4,
      comment: 'Actionable edits on my lab report structure.',
      createdAt: hist5Time + 2 * HOUR_MS,
    },
  ];

  return {
    version: STATE_VERSION,
    rollNumber: customRollNumber ?? DEFAULT_ROLL_NUMBER,
    selectedMemberId: 'm-aarav',
    members,
    offers,
    slots,
    bookings,
    ledger,
    ratings,
  };
}

// ============================================================================
// PERSISTENCE
// ============================================================================

export function loadState(): AppState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = createInitialState();
      saveState(fresh);
      return fresh;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      parsed.version !== STATE_VERSION ||
      !Array.isArray(parsed.members) ||
      !Array.isArray(parsed.offers) ||
      !Array.isArray(parsed.slots) ||
      !Array.isArray(parsed.bookings) ||
      !Array.isArray(parsed.ledger) ||
      !Array.isArray(parsed.ratings) ||
      typeof parsed.selectedMemberId !== 'string'
    ) {
      const fresh = createInitialState();
      saveState(fresh);
      return fresh;
    }
    return {
      ...parsed,
      rollNumber:
        typeof parsed.rollNumber === 'string' &&
        parsed.rollNumber.trim() &&
        parsed.rollNumber.trim() !== '[YOUR ROLL NUMBER]'
          ? parsed.rollNumber
          : DEFAULT_ROLL_NUMBER,
    } as AppState;
  } catch {
    const fresh = createInitialState();
    saveState(fresh);
    return fresh;
  }
}

export function saveState(state: AppState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in restricted private browsing modes
  }
}

export function resetDemoState(preserveRollNumber?: string): AppState {
  const fresh = createInitialState(Date.now(), preserveRollNumber);
  saveState(fresh);
  return fresh;
}

// ============================================================================
// DERIVED SELECTORS & CREDIT INTEGRITY
// ============================================================================

export function getMemberById(state: AppState, memberId: string): Member | undefined {
  return state.members.find((m) => m.id === memberId);
}

/**
 * INVARIANT: balance = 10 + sum(ledger entries for member)
 * Computed directly from the ledger so wallet and ledger can NEVER disagree.
 */
export function getMemberBalance(state: AppState, memberId: string): number {
  const sum = state.ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((acc, entry) => acc + entry.amount, 0);
  return INITIAL_CREDITS + sum;
}

export function getMemberLedgerWithRunningBalance(
  state: AppState,
  memberId: string
): LedgerRowWithBalance[] {
  const entries = state.ledger
    .map((entry, idx) => ({ entry, idx }))
    .filter(({ entry }) => entry.memberId === memberId)
    .sort((a, b) => a.entry.createdAt - b.entry.createdAt || a.idx - b.idx);

  let running = INITIAL_CREDITS;
  const chronological: LedgerRowWithBalance[] = entries.map(({ entry }) => {
    running += entry.amount;
    return { ...entry, runningBalance: running };
  });

  // Newest first for display
  return chronological.reverse();
}

export function getActiveBookingsForLearner(state: AppState, learnerId: string): Booking[] {
  return state.bookings.filter((b) => b.learnerId === learnerId && b.status === 'Booked');
}

export function getOfferSlots(state: AppState, offerId: string): TimeSlot[] {
  return state.slots
    .filter((s) => s.offerId === offerId)
    .sort((a, b) => a.startTime - b.startTime);
}

export function getOfferStats(
  state: AppState,
  offerId: string,
  now: number = Date.now()
): OfferStats {
  const offerSlots = state.slots.filter((s) => s.offerId === offerId);
  const openSlotCount = offerSlots.filter(
    (s) => s.bookedByBookingId === null && s.startTime > now
  ).length;
  const offerRatings = state.ratings.filter((r) => r.offerId === offerId);
  const ratingCount = offerRatings.length;
  const averageRating =
    ratingCount > 0
      ? Math.round(
          (offerRatings.reduce((acc, r) => acc + r.score, 0) / ratingCount) * 10
        ) / 10
      : null;

  return {
    openSlotCount,
    totalSlotCount: offerSlots.length,
    averageRating,
    ratingCount,
  };
}

export function getRatingForBooking(state: AppState, bookingId: string): Rating | undefined {
  return state.ratings.find((r) => r.bookingId === bookingId);
}

export function verifyCreditIntegrity(state: AppState): CreditIntegrityReport {
  const totalInitialCredits = state.members.length * INITIAL_CREDITS;
  const totalMemberBalances = state.members.reduce(
    (sum, m) => sum + getMemberBalance(state, m.id),
    0
  );
  const activeEscrowCredits = state.bookings
    .filter((b) => b.status === 'Booked')
    .reduce((sum, b) => sum + b.creditCost, 0);
  const forfeitedLateCancelCredits = state.bookings
    .filter((b) => b.status === 'Cancelled')
    .reduce((sum, b) => sum + (b.creditCost - (b.refundAmount ?? 0)), 0);

  const accounted =
    totalMemberBalances + activeEscrowCredits + forfeitedLateCancelCredits;
  const discrepancy = accounted - totalInitialCredits;

  return {
    valid: discrepancy === 0,
    totalInitialCredits,
    totalMemberBalances,
    activeEscrowCredits,
    forfeitedLateCancelCredits,
    discrepancy,
  };
}

export function getTopMentorsLeaderboard(state: AppState): Array<{
  member: Member;
  completedCount: number;
  averageRating: number | null;
  totalEarned: number;
}> {
  return state.members
    .map((member) => {
      const completed = state.bookings.filter(
        (b) => b.mentorId === member.id && b.status === 'Completed'
      );
      const mentorRatings = state.ratings.filter((r) => r.mentorId === member.id);
      const averageRating =
        mentorRatings.length > 0
          ? Math.round(
              (mentorRatings.reduce((acc, r) => acc + r.score, 0) /
                mentorRatings.length) *
                10
            ) / 10
          : null;
      const totalEarned = completed.reduce((acc, b) => acc + b.creditCost, 0);
      return {
        member,
        completedCount: completed.length,
        averageRating,
        totalEarned,
      };
    })
    .sort((a, b) => b.completedCount - a.completedCount || (b.averageRating ?? 0) - (a.averageRating ?? 0));
}

export function getRecommendedOffers(
  state: AppState,
  memberId: string,
  now: number = Date.now()
): Offer[] {
  const learnerBookings = state.bookings.filter((b) => b.learnerId === memberId);
  if (learnerBookings.length === 0) return [];

  const categoryFrequency = new Map<SkillCategory, number>();
  const bookedOfferIds = new Set<string>();
  for (const b of learnerBookings) {
    categoryFrequency.set(b.category, (categoryFrequency.get(b.category) ?? 0) + 1);
    bookedOfferIds.add(b.offerId);
  }

  return state.offers
    .filter((offer) => {
      if (offer.mentorId === memberId) return false;
      if (bookedOfferIds.has(offer.id)) return false;
      if (!categoryFrequency.has(offer.category)) return false;
      return getOfferStats(state, offer.id, now).openSlotCount > 0;
    })
    .sort((a, b) => {
      const freqDiff =
        (categoryFrequency.get(b.category) ?? 0) -
        (categoryFrequency.get(a.category) ?? 0);
      if (freqDiff !== 0) return freqDiff;
      return (
        (getOfferStats(state, b.id, now).averageRating ?? 0) -
        (getOfferStats(state, a.id, now).averageRating ?? 0)
      );
    })
    .slice(0, 3);
}

// ============================================================================
// CENTRALISED MUTATION RULES (ALL CREDIT & STATE CHANGES FLOW THROUGH HERE)
// ============================================================================

export function selectMember(state: AppState, memberId: string): ActionResult {
  const member = getMemberById(state, memberId);
  if (!member) {
    return { ok: false, error: 'Selected member was not found.' };
  }
  const nextState: AppState = { ...state, selectedMemberId: memberId };
  saveState(nextState);
  return {
    ok: true,
    state: nextState,
    message: `Switched active profile to ${member.name}.`,
  };
}

export function updateRollNumber(state: AppState, rollNumber: string): ActionResult {
  const trimmed = rollNumber.trim();
  if (!trimmed) {
    return { ok: false, error: 'Roll number cannot be blank.' };
  }
  const nextState: AppState = { ...state, rollNumber: trimmed };
  saveState(nextState);
  return {
    ok: true,
    state: nextState,
    message: `Roll number updated to ${trimmed}.`,
  };
}

/**
 * MODULE C — SESSION BOOKING
 * Enforces all 5 blocking rules and deducts credits immediately into the ledger.
 */
export function bookSession(
  state: AppState,
  params: { learnerId: string; offerId: string; slotId: string },
  now: number = Date.now()
): ActionResult<Booking> {
  const { learnerId, offerId, slotId } = params;

  const learner = getMemberById(state, learnerId);
  if (!learner) {
    return { ok: false, error: 'Learner account not found.' };
  }

  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, error: 'Skill offer not found.' };
  }

  // Rule 5: Learner cannot book their own offer
  if (offer.mentorId === learnerId) {
    return {
      ok: false,
      error: 'You cannot book your own offer. Switch to another member to test booking this session.',
    };
  }

  const slot = state.slots.find((s) => s.id === slotId && s.offerId === offerId);
  if (!slot) {
    return { ok: false, error: 'Selected time slot does not exist for this offer.' };
  }

  // Rule 2: Slot already taken or in the past
  if (slot.bookedByBookingId !== null) {
    return {
      ok: false,
      error: 'Slot unavailable: this time slot is already booked by another member.',
    };
  }

  if (slot.startTime <= now) {
    return {
      ok: false,
      error: 'Slot unavailable: this time slot is already in the past.',
    };
  }

  // Rule 1: Learner does not have enough credits
  const currentBalance = getMemberBalance(state, learnerId);
  if (currentBalance < offer.creditCost) {
    return {
      ok: false,
      error: `Not enough credits: this session costs ${offer.creditCost} credit${offer.creditCost === 1 ? '' : 's'}, but you only have ${currentBalance}.`,
    };
  }

  // Rule 3: Learner already has 3 active bookings (status Booked)
  const activeBookings = getActiveBookingsForLearner(state, learnerId);
  if (activeBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      error: `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active bookings. Complete or cancel one before booking another.`,
    };
  }

  // Rule 4: Learner already has another Booked session overlapping the same time
  const candidateStart = slot.startTime;
  const candidateEnd = candidateStart + offer.durationMinutes * MIN_MS;
  const conflicting = activeBookings.find((b) => {
    const existingStart = b.startTime;
    const existingEnd = existingStart + b.durationMinutes * MIN_MS;
    return candidateStart < existingEnd && existingStart < candidateEnd;
  });

  if (conflicting) {
    return {
      ok: false,
      error: `Time overlap detected: this slot conflicts with your booked session "${conflicting.skillTitle}" (${conflicting.id}).`,
    };
  }

  // All checks passed — create booking and record negative Booking ledger entry immediately
  const mentor = getMemberById(state, offer.mentorId);
  const bookingId = generateUniqueBookingId(state.bookings);

  const newBooking: Booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    learnerId,
    mentorId: offer.mentorId,
    skillTitle: offer.title,
    category: offer.category,
    startTime: slot.startTime,
    durationMinutes: offer.durationMinutes,
    creditCost: offer.creditCost,
    status: 'Booked',
    createdAt: now,
  };

  const newLedgerEntry: LedgerEntry = {
    id: generateId('led'),
    memberId: learnerId,
    type: 'Booking',
    amount: -offer.creditCost,
    bookingId,
    skillTitle: offer.title,
    note: `Booked session with ${mentor?.name ?? 'Mentor'}`,
    createdAt: now,
  };

  const nextState: AppState = {
    ...state,
    slots: state.slots.map((s) =>
      s.id === slot.id ? { ...s, bookedByBookingId: bookingId } : s
    ),
    bookings: [newBooking, ...state.bookings],
    ledger: [...state.ledger, newLedgerEntry],
  };

  saveState(nextState);

  return {
    ok: true,
    state: nextState,
    data: newBooking,
    message: `Booking confirmed (${bookingId}). ${offer.creditCost} credit${offer.creditCost === 1 ? '' : 's'} deducted.`,
  };
}

/**
 * MODULE D — SESSION CANCELLATION
 * >= 2h before start: full refund.
 * < 2h before start: 50% refund rounded down.
 * Frees slot and records Refund ledger entry.
 */
export function cancelBooking(
  state: AppState,
  params: { bookingId: string; actorId: string },
  now: number = Date.now()
): ActionResult<{ refundAmount: number; isFullRefund: boolean; booking: Booking }> {
  const { bookingId, actorId } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking record not found.' };
  }
  if (booking.learnerId !== actorId) {
    return { ok: false, error: 'Only the learner who made this booking can cancel it.' };
  }
  if (booking.status === 'Completed') {
    return {
      ok: false,
      error: 'Cancellation not allowed: completed sessions cannot be cancelled.',
    };
  }
  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      error: 'Cancellation not allowed: this session is already cancelled.',
    };
  }

  const msUntilStart = booking.startTime - now;
  const isFullRefund = msUntilStart >= FULL_REFUND_WINDOW_MS;
  const refundAmount = isFullRefund
    ? booking.creditCost
    : Math.floor(booking.creditCost * 0.5);

  const updatedBooking: Booking = {
    ...booking,
    status: 'Cancelled',
    cancelledAt: now,
    refundAmount,
  };

  const refundLedgerEntry: LedgerEntry = {
    id: generateId('led'),
    memberId: booking.learnerId,
    type: 'Refund',
    amount: refundAmount,
    bookingId: booking.id,
    skillTitle: booking.skillTitle,
    note: isFullRefund
      ? `Full refund (cancelled ≥ 2h before start)`
      : `50% refund rounded down (cancelled < 2h before start)`,
    createdAt: now,
  };

  const nextState: AppState = {
    ...state,
    slots: state.slots.map((s) =>
      s.id === booking.slotId ? { ...s, bookedByBookingId: null } : s
    ),
    bookings: state.bookings.map((b) =>
      b.id === booking.id ? updatedBooking : b
    ),
    ledger: [...state.ledger, refundLedgerEntry],
  };

  saveState(nextState);

  return {
    ok: true,
    state: nextState,
    data: { refundAmount, isFullRefund, booking: updatedBooking },
    message: isFullRefund
      ? `Session ${booking.id} cancelled. Full refund of ${refundAmount} credit${refundAmount === 1 ? '' : 's'} returned and time slot reopened.`
      : `Session ${booking.id} cancelled within 2 hours of start. 50% rounded-down refund of ${refundAmount} credit${refundAmount === 1 ? '' : 's'} returned and time slot reopened.`,
  };
}

/**
 * MODULE E — MENTOR COMPLETION
 * Allowed ONLY for Booked sessions strictly AFTER startTime (real Date.now()).
 * Awards Earning ledger entry to mentor. Blocks Cancelled or already Completed sessions.
 */
export function completeBooking(
  state: AppState,
  params: { bookingId: string; mentorId: string },
  now: number = Date.now()
): ActionResult<Booking> {
  const { bookingId, mentorId } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking record not found.' };
  }
  if (booking.mentorId !== mentorId) {
    return { ok: false, error: 'Only the assigned mentor can mark this session completed.' };
  }
  if (booking.status === 'Cancelled') {
    return {
      ok: false,
      error: 'Cannot complete a cancelled session.',
    };
  }
  if (booking.status === 'Completed') {
    return {
      ok: false,
      error: 'This session is already marked completed. Double payment is not allowed.',
    };
  }
  if (now < booking.startTime) {
    return {
      ok: false,
      error: 'Cannot mark session completed before its scheduled start time.',
    };
  }

  const learner = getMemberById(state, booking.learnerId);
  const updatedBooking: Booking = {
    ...booking,
    status: 'Completed',
    completedAt: now,
  };

  const earningEntry: LedgerEntry = {
    id: generateId('led'),
    memberId: mentorId,
    type: 'Earning',
    amount: booking.creditCost,
    bookingId: booking.id,
    skillTitle: booking.skillTitle,
    note: `Completed mentoring session for ${learner?.name ?? 'Learner'}`,
    createdAt: now,
  };

  const nextState: AppState = {
    ...state,
    bookings: state.bookings.map((b) =>
      b.id === booking.id ? updatedBooking : b
    ),
    ledger: [...state.ledger, earningEntry],
  };

  saveState(nextState);

  return {
    ok: true,
    state: nextState,
    data: updatedBooking,
    message: `Session ${booking.id} marked Completed. +${booking.creditCost} credit${booking.creditCost === 1 ? '' : 's'} added to your wallet.`,
  };
}

/**
 * MODULE D — ONE-TIME RATING
 * Only after Completed. Blocks duplicate ratings. Immediately updates marketplace average.
 */
export function rateBooking(
  state: AppState,
  params: { bookingId: string; learnerId: string; score: number; comment?: string },
  now: number = Date.now()
): ActionResult<Rating> {
  const { bookingId, learnerId, score, comment = '' } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking record not found.' };
  }
  if (booking.learnerId !== learnerId) {
    return { ok: false, error: 'Only the learner who attended this session can rate it.' };
  }
  if (booking.status !== 'Completed') {
    return {
      ok: false,
      error: 'You can only rate a session after the mentor marks it Completed.',
    };
  }
  if (state.ratings.some((r) => r.bookingId === bookingId)) {
    return {
      ok: false,
      error: 'Rating blocked: you have already submitted a rating for this session.',
    };
  }
  if (!Number.isInteger(score) || score < 1 || score > 5) {
    return { ok: false, error: 'Rating must be a whole number from 1 to 5.' };
  }

  const newRating: Rating = {
    id: generateId('rat'),
    bookingId: booking.id,
    offerId: booking.offerId,
    learnerId,
    mentorId: booking.mentorId,
    score,
    comment: comment.trim(),
    createdAt: now,
  };

  const nextState: AppState = {
    ...state,
    ratings: [...state.ratings, newRating],
  };

  saveState(nextState);

  return {
    ok: true,
    state: nextState,
    data: newRating,
    message: `Thank you! Your ${score}/5 rating for "${booking.skillTitle}" has been saved.`,
  };
}

/**
 * MODULE E — CREATE MENTOR OFFER
 * Strictly validates all fields and requires at least one future time slot.
 */
export function createOffer(
  state: AppState,
  input: CreateOfferInput,
  now: number = Date.now()
): ActionResult<Offer> {
  const fieldErrors: Record<string, string> = {};

  const mentor = getMemberById(state, input.mentorId);
  if (!mentor) {
    return { ok: false, error: 'Mentor profile not found.' };
  }

  const trimmedTitle = input.title.trim();
  if (!trimmedTitle) {
    fieldErrors.title = 'Offer title is required.';
  } else if (trimmedTitle.length < 3) {
    fieldErrors.title = 'Offer title must be at least 3 characters.';
  }

  if (!SKILL_CATEGORIES.includes(input.category as SkillCategory)) {
    fieldErrors.category = 'Select a valid skill category.';
  }

  if (!SKILL_LEVELS.includes(input.level as SkillLevel)) {
    fieldErrors.level = 'Select a valid difficulty level.';
  }

  if (!VALID_DURATIONS.includes(input.durationMinutes as SessionDuration)) {
    fieldErrors.durationMinutes = 'Duration must be either 30 or 60 minutes.';
  }

  if (
    !Number.isInteger(input.creditCost) ||
    input.creditCost < 1 ||
    input.creditCost > 5
  ) {
    fieldErrors.creditCost = 'Credit cost must be a whole number between 1 and 5.';
  }

  if (!Array.isArray(input.slotStartTimes) || input.slotStartTimes.length === 0) {
    fieldErrors.slots = 'Add at least one future time slot before publishing.';
  } else {
    const hasInvalid = input.slotStartTimes.some(
      (t) => typeof t !== 'number' || Number.isNaN(t)
    );
    const hasPast = input.slotStartTimes.some((t) => t <= now);
    const uniqueCount = new Set(input.slotStartTimes).size;

    if (hasInvalid) {
      fieldErrors.slots = 'One or more time slots have an invalid date/time.';
    } else if (hasPast) {
      fieldErrors.slots = 'All time slots must be scheduled in the future.';
    } else if (uniqueCount !== input.slotStartTimes.length) {
      fieldErrors.slots = 'Remove duplicate time slots before publishing.';
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    const firstError = Object.values(fieldErrors)[0];
    return { ok: false, error: firstError, fieldErrors };
  }

  const offerId = generateId('off');
  const newOffer: Offer = {
    id: offerId,
    mentorId: input.mentorId,
    title: trimmedTitle,
    description:
      input.description?.trim() ||
      `Peer-led ${input.level.toLowerCase()} ${input.category.toLowerCase()} session with ${mentor.name}.`,
    category: input.category as SkillCategory,
    level: input.level as SkillLevel,
    durationMinutes: input.durationMinutes as SessionDuration,
    creditCost: input.creditCost,
    createdAt: now,
  };

  const newSlots: TimeSlot[] = [...input.slotStartTimes]
    .sort((a, b) => a - b)
    .map((startTime, idx) => ({
      id: `${offerId}-sl-${idx + 1}`,
      offerId,
      startTime,
      bookedByBookingId: null,
    }));

  const nextState: AppState = {
    ...state,
    offers: [newOffer, ...state.offers],
    slots: [...state.slots, ...newSlots],
  };

  saveState(nextState);

  return {
    ok: true,
    state: nextState,
    data: newOffer,
    message: `Published "${newOffer.title}" with ${newSlots.length} open slot${newSlots.length === 1 ? '' : 's'}.`,
  };
}

/**
 * DEMO HELPER — Shift a future Booked session's start time to 30 minutes ago
 * so testers can verify real-time Mentor Completion without breaking the Date.now() rule.
 */
export function shiftBookingEarlierForDemo(
  state: AppState,
  params: { bookingId: string; mentorId: string },
  now: number = Date.now()
): ActionResult<Booking> {
  const { bookingId, mentorId } = params;
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }
  if (booking.mentorId !== mentorId) {
    return { ok: false, error: 'Only the mentor can use this demo helper on their session.' };
  }
  if (booking.status !== 'Booked') {
    return { ok: false, error: 'Only active Booked sessions can be shifted.' };
  }

  const shiftedStart = now - 30 * MIN_MS;
  const updatedBooking: Booking = { ...booking, startTime: shiftedStart };

  const nextState: AppState = {
    ...state,
    bookings: state.bookings.map((b) => (b.id === bookingId ? updatedBooking : b)),
    slots: state.slots.map((s) =>
      s.id === booking.slotId ? { ...s, startTime: shiftedStart } : s
    ),
  };

  saveState(nextState);

  return {
    ok: true,
    state: nextState,
    data: updatedBooking,
    message: `Demo helper: shifted ${booking.id} start time to 30 minutes ago. You can now mark it Completed.`,
  };
}

/**
 * Utility: Export a member's ledger as RFC-4180 CSV
 */
export function exportMemberLedgerCsv(state: AppState, memberId: string): string {
  const member = getMemberById(state, memberId);
  const rows = getMemberLedgerWithRunningBalance(state, memberId).slice().reverse();
  const escape = (val: string | number) => {
    const str = String(val);
    return /[",\n]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
  };
  const header = [
    'Member',
    'Type',
    'Date/Time',
    'Amount',
    'Running Balance',
    'Booking ID',
    'Skill',
    'Note',
  ];
  const lines = [
    header.join(','),
    [
      escape(member?.name ?? memberId),
      'Opening Balance',
      '-',
      INITIAL_CREDITS,
      INITIAL_CREDITS,
      '-',
      'Initial Time-Credit Grant',
      'Starting member allocation',
    ].join(','),
    ...rows.map((r) =>
      [
        escape(member?.name ?? memberId),
        escape(r.type),
        escape(new Date(r.createdAt).toISOString()),
        r.amount,
        r.runningBalance,
        escape(r.bookingId),
        escape(r.skillTitle),
        escape(r.note),
      ].join(',')
    ),
  ];
  return lines.join('\n');
}
