import { useMemo, useState } from 'react';
import { Calendar, List, Star } from 'lucide-react';
import { FULL_REFUND_WINDOW_MS } from '../config';
import {
  getMemberById,
  getRatingForBooking,
  type AppState,
  type BookingStatus,
} from '../logic/store';
import { formatRelativeTime, formatTimeRange } from '../utils/format';
import { MemberAvatar } from './MemberAvatar';

interface MySessionsViewProps {
  state: AppState;
  onCancelBooking: (bookingId: string) => void;
  onRateBooking: (bookingId: string, score: number, comment: string) => { ok: boolean };
  onGoToMarketplace: () => void;
}

export function MySessionsView({
  state,
  onCancelBooking,
  onRateBooking,
  onGoToMarketplace,
}: MySessionsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'All' | BookingStatus>('All');
  const [viewMode, setViewMode] = useState<'list' | 'calendar'>('list');
  const [ratingTargetId, setRatingTargetId] = useState<string | null>(null);
  const [ratingScore, setRatingScore] = useState<number>(5);
  const [ratingComment, setRatingComment] = useState<string>('');

  const now = Date.now();
  const member = getMemberById(state, state.selectedMemberId);

  const myBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.learnerId === state.selectedMemberId)
      .sort((a, b) => {
        // Active Booked sessions first (soonest first), then historical (newest first)
        if (a.status === 'Booked' && b.status !== 'Booked') return -1;
        if (b.status === 'Booked' && a.status !== 'Booked') return 1;
        if (a.status === 'Booked' && b.status === 'Booked') {
          return a.startTime - b.startTime;
        }
        return b.startTime - a.startTime;
      });
  }, [state.bookings, state.selectedMemberId]);

  const filteredBookings = useMemo(() => {
    if (statusFilter === 'All') return myBookings;
    return myBookings.filter((b) => b.status === statusFilter);
  }, [myBookings, statusFilter]);

  const groupedUpcomingByDay = useMemo(() => {
    const booked = myBookings
      .filter((b) => b.status === 'Booked')
      .sort((a, b) => a.startTime - b.startTime);

    const groups = new Map<string, typeof booked>();
    for (const b of booked) {
      const key = new Date(b.startTime).toLocaleDateString(undefined, {
        weekday: 'long',
        month: 'short',
        day: 'numeric',
      });
      const existing = groups.get(key) ?? [];
      existing.push(b);
      groups.set(key, existing);
    }
    return Array.from(groups.entries());
  }, [myBookings]);

  const counts = useMemo(() => {
    return {
      All: myBookings.length,
      Booked: myBookings.filter((b) => b.status === 'Booked').length,
      Completed: myBookings.filter((b) => b.status === 'Completed').length,
      Cancelled: myBookings.filter((b) => b.status === 'Cancelled').length,
    };
  }, [myBookings]);

  const handleRatingSubmit = (bookingId: string) => {
    const res = onRateBooking(bookingId, ratingScore, ratingComment);
    if (res.ok) {
      setRatingTargetId(null);
      setRatingScore(5);
      setRatingComment('');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Learner Schedule · {member?.name}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            My Sessions
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Cancel ≥ 2 hours before start for a full refund, or within 2 hours for a 50% rounded-down refund. Rate completed sessions once.
          </p>
        </div>

        {/* View Toggle */}
        <div className="inline-flex items-center self-start rounded-lg bg-slate-200/70 p-1 sm:self-auto dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'list'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            All Sessions
          </button>
          <button
            type="button"
            onClick={() => setViewMode('calendar')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              viewMode === 'calendar'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
            }`}
          >
            <Calendar className="h-3.5 w-3.5" />
            Upcoming Schedule
          </button>
        </div>
      </div>

      {/* Status Filter Bar (List view) */}
      {viewMode === 'list' && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-200/60 p-1 w-fit dark:bg-slate-800/80">
          {(['All', 'Booked', 'Completed', 'Cancelled'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap tabular-nums ${
                statusFilter === tab
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab} ({counts[tab]})
            </button>
          ))}
        </div>
      )}

      {/* Calendar / Schedule View */}
      {viewMode === 'calendar' ? (
        groupedUpcomingByDay.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              No active upcoming sessions
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              When you book a session from the Marketplace, it will appear on your schedule grouped by day.
            </p>
            <button
              type="button"
              onClick={onGoToMarketplace}
              className="mt-5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Browse Marketplace
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {groupedUpcomingByDay.map(([dayLabel, bookings]) => (
              <div key={dayLabel}>
                <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {dayLabel}
                </h2>
                <div className="mt-2.5 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                  {bookings.map((b) => {
                    const mentor = getMemberById(state, b.mentorId);
                    return (
                      <div
                        key={b.id}
                        className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatTimeRange(b.startTime, b.durationMinutes)} · {b.id}
                          </p>
                          <p className="mt-0.5 text-base font-semibold text-slate-900 dark:text-slate-100">
                            {b.skillTitle}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            Mentor: {mentor?.name} · {b.creditCost} cr
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onCancelBooking(b.id)}
                          className="self-start rounded-lg border border-rose-300 px-3.5 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 sm:self-auto dark:border-rose-800 dark:text-rose-400 dark:hover:bg-rose-950/60 whitespace-nowrap"
                        >
                          Cancel Session
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )
      ) : filteredBookings.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {myBookings.length === 0
              ? 'You have not booked any sessions yet'
              : `No ${statusFilter.toLowerCase()} sessions`}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
            {myBookings.length === 0
              ? 'Explore peer-led sessions in Programming, Design, Music, Languages, and Academics to spend your time credits.'
              : 'Try switching the status filter above to see your other sessions.'}
          </p>
          {myBookings.length === 0 ? (
            <button
              type="button"
              onClick={onGoToMarketplace}
              className="mt-5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Explore Marketplace
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStatusFilter('All')}
              className="mt-5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Show All Sessions
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredBookings.map((booking) => {
            const mentor = getMemberById(state, booking.mentorId);
            const existingRating = getRatingForBooking(state, booking.id);
            const msUntilStart = booking.startTime - now;
            const isFullRefund = msUntilStart >= FULL_REFUND_WINDOW_MS;
            const previewRefund = isFullRefund
              ? booking.creditCost
              : Math.floor(booking.creditCost * 0.5);
            const isRatingOpen = ratingTargetId === booking.id;

            return (
              <article
                key={booking.id}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  {/* Left: Metadata + Title + Mentor */}
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span className="font-mono font-semibold text-indigo-700 dark:text-indigo-400">
                        {booking.id}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span
                        className={`font-semibold ${
                          booking.status === 'Completed'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : booking.status === 'Cancelled'
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {booking.status}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="font-mono text-slate-600 dark:text-slate-400 tabular-nums">
                        {booking.creditCost} {booking.creditCost === 1 ? 'credit' : 'credits'}
                      </span>
                      {booking.status === 'Cancelled' && typeof booking.refundAmount === 'number' && (
                        <>
                          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono text-emerald-700 dark:text-emerald-400 tabular-nums">
                            Refunded +{booking.refundAmount} cr
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                      {booking.skillTitle}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
                      {mentor && (
                        <span className="inline-flex items-center gap-2">
                          <MemberAvatar member={mentor} size="sm" />
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {mentor.name}
                          </span>
                        </span>
                      )}
                      <span className="font-mono text-xs tabular-nums">
                        {formatTimeRange(booking.startTime, booking.durationMinutes)} (
                        {formatRelativeTime(booking.startTime, now)})
                      </span>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  <div className="flex flex-col items-start gap-2 lg:items-end shrink-0">
                    {booking.status === 'Booked' && (
                      <>
                        <button
                          type="button"
                          onClick={() => onCancelBooking(booking.id)}
                          className="rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-400 dark:hover:bg-rose-950/60 whitespace-nowrap"
                        >
                          Cancel Session
                        </button>
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {isFullRefund
                            ? `≥ 2h left: full refund (${previewRefund} cr)`
                            : `< 2h left: 50% rounded-down refund (${previewRefund} cr)`}
                        </p>
                      </>
                    )}

                    {booking.status === 'Completed' && (
                      <div className="flex flex-wrap items-center gap-2">
                        {existingRating ? (
                          <>
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
                              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                              Rated {existingRating.score}/5
                            </span>
                            <button
                              type="button"
                              onClick={() => onRateBooking(booking.id, existingRating.score, '')}
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 whitespace-nowrap"
                              title="Already rated — clicking demonstrates duplicate-rating block"
                            >
                              Already Rated
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setRatingTargetId(isRatingOpen ? null : booking.id);
                              setRatingScore(5);
                              setRatingComment('');
                            }}
                            className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap"
                          >
                            {isRatingOpen ? 'Close Rating' : 'Rate Session'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onCancelBooking(booking.id)}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 whitespace-nowrap"
                          title="Completed sessions cannot be cancelled"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {booking.status === 'Cancelled' && (
                      <button
                        type="button"
                        onClick={() => onCancelBooking(booking.id)}
                        className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-500 dark:hover:bg-slate-800/50 whitespace-nowrap"
                      >
                        Already Cancelled
                      </button>
                    )}
                  </div>
                </div>

                {/* Submitted Rating Quote */}
                {existingRating && existingRating.comment && (
                  <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    Your review: “{existingRating.comment}”
                  </p>
                )}

                {/* Inline Rating Form */}
                {isRatingOpen && !existingRating && (
                  <div className="mt-4 border-t border-slate-200 pt-4 dark:border-slate-800">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                      <div className="space-y-2.5 flex-1">
                        <div>
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                            Select Rating (1–5)
                          </span>
                          <div className="mt-1.5 flex items-center gap-1.5">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setRatingScore(star)}
                                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                                  ratingScore >= star
                                    ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
                                    : 'border-slate-200 bg-white text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400'
                                }`}
                                aria-label={`Rate ${star} out of 5`}
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    ratingScore >= star
                                      ? 'fill-amber-400 text-amber-500'
                                      : 'text-slate-300 dark:text-slate-600'
                                  }`}
                                />
                                {star}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label
                            htmlFor={`rating-comment-${booking.id}`}
                            className="block text-xs font-medium text-slate-600 dark:text-slate-400"
                          >
                            Optional Note
                          </label>
                          <input
                            id={`rating-comment-${booking.id}`}
                            type="text"
                            value={ratingComment}
                            onChange={(e) => setRatingComment(e.target.value)}
                            placeholder="Share what helped most during the session..."
                            className="mt-1 w-full max-w-md rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setRatingTargetId(null)}
                          className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRatingSubmit(booking.id)}
                          className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap"
                        >
                          Submit {ratingScore}/5 Rating
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
