import { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Briefcase,
  CalendarCheck2,
  CheckCircle2,
  Moon,
  RotateCcw,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import { STUDENT_NAME } from './config';
import {
  bookSession,
  cancelBooking,
  completeBooking,
  createOffer,
  getMemberBalance,
  loadState,
  rateBooking,
  resetDemoState,
  selectMember,
  shiftBookingEarlierForDemo,
  updateRollNumber,
  verifyCreditIntegrity,
  type AppState,
  type Booking,
  type CreateOfferInput,
} from './logic/store';
import { MarketplaceView } from './components/MarketplaceView';
import { WalletView } from './components/WalletView';
import { MySessionsView } from './components/MySessionsView';
import { MentorDeskView } from './components/MentorDeskView';

type TabId = 'marketplace' | 'wallet' | 'sessions' | 'mentor';

interface ToastState {
  id: number;
  kind: 'success' | 'error';
  message: string;
}

const THEME_KEY = 'skillswap_theme_v1';

const NAV_ITEMS: Array<{ id: TabId; label: string; shortLabel: string }> = [
  { id: 'marketplace', label: 'Marketplace', shortLabel: 'Market' },
  { id: 'wallet', label: 'Wallet', shortLabel: 'Wallet' },
  { id: 'sessions', label: 'My Sessions', shortLabel: 'Sessions' },
  { id: 'mentor', label: 'Mentor Desk', shortLabel: 'Mentor' },
];

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('marketplace');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem(THEME_KEY) === 'dark';
    } catch {
      return false;
    }
  });
  // Periodic tick so relative times and real-time 2h/start checks refresh naturally
  const [, setClockTick] = useState(0);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      window.localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // Ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setClockTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const showToast = (kind: 'success' | 'error', message: string) => {
    setToast({ id: Date.now(), kind, message });
  };

  const currentBalance = getMemberBalance(state, state.selectedMemberId);
  const integrity = verifyCreditIntegrity(state);

  const handleMemberSwitch = (memberId: string) => {
    const res = selectMember(state, memberId);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setState(res.state);
    showToast('success', res.message);
  };

  const handleUpdateRollNumber = (roll: string) => {
    const res = updateRollNumber(state, roll);
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setState(res.state);
    showToast('success', res.message);
  };

  const handleAttemptBook = (
    offerId: string,
    slotId: string
  ): { ok: boolean; error?: string; booking?: Booking } => {
    const res = bookSession(state, {
      learnerId: state.selectedMemberId,
      offerId,
      slotId,
    });
    if (!res.ok) {
      showToast('error', res.error);
      return { ok: false, error: res.error };
    }
    setState(res.state);
    showToast('success', res.message);
    return { ok: true, booking: res.data };
  };

  const handleCancelBooking = (bookingId: string) => {
    const res = cancelBooking(state, {
      bookingId,
      actorId: state.selectedMemberId,
    });
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setState(res.state);
    showToast('success', res.message);
  };

  const handleRateBooking = (
    bookingId: string,
    score: number,
    comment: string
  ): { ok: boolean } => {
    const res = rateBooking(state, {
      bookingId,
      learnerId: state.selectedMemberId,
      score,
      comment,
    });
    if (!res.ok) {
      showToast('error', res.error);
      return { ok: false };
    }
    setState(res.state);
    showToast('success', res.message);
    return { ok: true };
  };

  const handleCreateOffer = (input: CreateOfferInput) => {
    const res = createOffer(state, input);
    if (!res.ok) {
      showToast('error', res.error);
      return { ok: false, error: res.error, fieldErrors: res.fieldErrors };
    }
    setState(res.state);
    showToast('success', res.message);
    return { ok: true };
  };

  const handleCompleteBooking = (bookingId: string) => {
    const res = completeBooking(state, {
      bookingId,
      mentorId: state.selectedMemberId,
    });
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setState(res.state);
    showToast('success', res.message);
  };

  const handleShiftBookingForDemo = (bookingId: string) => {
    const res = shiftBookingEarlierForDemo(state, {
      bookingId,
      mentorId: state.selectedMemberId,
    });
    if (!res.ok) {
      showToast('error', res.error);
      return;
    }
    setState(res.state);
    showToast('success', res.message);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoState(state.rollNumber);
    setState(fresh);
    setConfirmResetOpen(false);
    setActiveTab('marketplace');
    showToast('success', 'Demo data restored to initial starting state.');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('marketplace')}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
          >
            SkillSwap
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-indigo-700 dark:text-indigo-400'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 bottom-0 h-0.5 bg-indigo-700 dark:bg-indigo-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Member Switcher, Live Balance & Utility Controls */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <div className="flex items-center gap-2">
              <label htmlFor="member-switcher" className="sr-only">
                Switch active demo member
              </label>
              <select
                id="member-switcher"
                value={state.selectedMemberId}
                onChange={(e) => handleMemberSwitch(e.target.value)}
                className="max-w-[145px] sm:max-w-none truncate rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {state.members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({getMemberBalance(state, m.id)} cr)
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="hidden sm:inline-flex items-center font-mono text-xs font-semibold text-indigo-700 hover:underline dark:text-indigo-400 whitespace-nowrap shrink-0 tabular-nums"
                title="View Wallet & Ledger"
              >
                {currentBalance} cr
              </button>
            </div>

            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
              title="Reset demo data to starting state"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="hidden lg:inline">Reset Demo</span>
            </button>

            <button
              type="button"
              onClick={() => setDarkMode((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 shrink-0"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              title={darkMode ? 'Light mode' : 'Dark mode'}
            >
              {darkMode ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Toast Feedback Banner */}
      {toast && (
        <div
          role={toast.kind === 'error' ? 'alert' : 'status'}
          className="fixed right-4 bottom-20 z-50 w-[calc(100%-2rem)] max-w-md md:bottom-6"
        >
          <div
            className={`flex items-start gap-3 rounded-xl border px-4 py-3.5 text-sm shadow-lg ${
              toast.kind === 'error'
                ? 'border-rose-300 bg-rose-50 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100'
                : 'border-emerald-300 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-100'
            }`}
          >
            {toast.kind === 'error' ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700 dark:text-rose-400" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700 dark:text-emerald-400" />
            )}
            <p className="flex-1 font-medium leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="rounded p-0.5 opacity-70 hover:opacity-100"
              aria-label="Dismiss message"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 pb-24 sm:px-6 md:pb-12 lg:px-8">
        {activeTab === 'marketplace' && (
          <MarketplaceView
            state={state}
            onAttemptBook={handleAttemptBook}
            onUpdateRollNumber={handleUpdateRollNumber}
          />
        )}
        {activeTab === 'wallet' && (
          <WalletView
            state={state}
            onGoToMarketplace={() => setActiveTab('marketplace')}
          />
        )}
        {activeTab === 'sessions' && (
          <MySessionsView
            state={state}
            onCancelBooking={handleCancelBooking}
            onRateBooking={handleRateBooking}
            onGoToMarketplace={() => setActiveTab('marketplace')}
          />
        )}
        {activeTab === 'mentor' && (
          <MentorDeskView
            state={state}
            onCreateOffer={handleCreateOffer}
            onCompleteBooking={handleCompleteBooking}
            onShiftBookingForDemo={handleShiftBookingForDemo}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="hidden border-t border-slate-200 bg-white py-5 text-xs text-slate-500 md:block dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-semibold text-slate-700 dark:text-slate-300">SkillSwap</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">{STUDENT_NAME}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">Roll No: {state.rollNumber}</span>
            <span aria-hidden="true">·</span>
            <span>Client-side localStorage persistence (fictional student data)</span>
          </div>
          <div className="flex items-center gap-4 tabular-nums">
            <span className="font-mono">
              Ledger Pool: {integrity.totalMemberBalances} cr active + {integrity.activeEscrowCredits} cr booked
              {integrity.forfeitedLateCancelCredits > 0
                ? ` + ${integrity.forfeitedLateCancelCredits} cr late-cancel`
                : ''}{' '}
              = {integrity.totalInitialCredits} cr
            </span>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t border-slate-200 bg-white/95 backdrop-blur-xs md:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          const Icon =
            item.id === 'marketplace'
              ? BookOpen
              : item.id === 'wallet'
                ? Wallet
                : item.id === 'sessions'
                  ? CalendarCheck2
                  : Briefcase;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-2.5 text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-indigo-700 dark:text-indigo-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span className="whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Reset Demo Confirmation Modal */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reset-demo-title"
        >
          <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
            <h2
              id="reset-demo-title"
              className="text-lg font-bold text-slate-900 dark:text-slate-100"
            >
              Reset demo data?
            </h2>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              This will restore all 4 demo members, 14 seeded offers, starting balances, bookings, and ratings back to their initial test state.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleResetDemo}
                className="rounded-lg bg-rose-700 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-800 dark:bg-rose-600 dark:hover:bg-rose-500"
              >
                Reset Demo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
