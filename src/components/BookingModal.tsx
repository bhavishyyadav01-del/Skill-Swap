import { useMemo, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Clock, X } from 'lucide-react';
import { MAX_ACTIVE_BOOKINGS } from '../config';
import {
  getActiveBookingsForLearner,
  getMemberBalance,
  getMemberById,
  getOfferSlots,
  type AppState,
  type Booking,
  type Offer,
} from '../logic/store';
import { formatRelativeTime, formatTimeRange } from '../utils/format';
import { MemberAvatar } from './MemberAvatar';

interface BookingModalProps {
  state: AppState;
  offer: Offer;
  onClose: () => void;
  onAttemptBook: (offerId: string, slotId: string) => { ok: boolean; error?: string; booking?: Booking };
}

export function BookingModal({ state, offer, onClose, onAttemptBook }: BookingModalProps) {
  const now = Date.now();
  const mentor = getMemberById(state, offer.mentorId);
  const learner = getMemberById(state, state.selectedMemberId);
  const balance = getMemberBalance(state, state.selectedMemberId);
  const activeBookings = getActiveBookingsForLearner(state, state.selectedMemberId);
  const isOwnOffer = offer.mentorId === state.selectedMemberId;

  const relevantSlots = useMemo(() => {
    const all = getOfferSlots(state, offer.id);
    // Show upcoming slots + any slot taken recently (within last 2h) so testers can inspect/test slot-taken blocking
    return all.filter((s) => s.startTime > now - 2 * 60 * 60_000);
  }, [state, offer.id, now]);

  const firstOpenSlot = relevantSlots.find(
    (s) => s.bookedByBookingId === null && s.startTime > now
  );
  const [selectedSlotId, setSelectedSlotId] = useState<string>(
    firstOpenSlot?.id ?? relevantSlots[0]?.id ?? ''
  );
  const [inlineError, setInlineError] = useState<string | null>(null);
  const [confirmedBooking, setConfirmedBooking] = useState<Booking | null>(null);

  const handleConfirm = () => {
    setInlineError(null);
    if (!selectedSlotId) {
      setInlineError('Please select a time slot.');
      return;
    }
    const result = onAttemptBook(offer.id, selectedSlotId);
    if (!result.ok) {
      setInlineError(result.error ?? 'Could not complete booking.');
      return;
    }
    if (result.booking) {
      setConfirmedBooking(result.booking);
    }
  };

  if (confirmedBooking) {
    const newBalance = getMemberBalance(state, state.selectedMemberId);
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-confirmed-title"
      >
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-2.5 text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <span className="text-sm font-semibold">Booking Confirmed</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Close confirmation"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <h2
            id="booking-confirmed-title"
            className="mt-3 text-xl font-bold text-slate-900 dark:text-slate-100"
          >
            {confirmedBooking.skillTitle}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Credits were deducted immediately and recorded in your wallet ledger. Your mentor receives credits only after completion.
          </p>

          <dl className="mt-5 divide-y divide-slate-200 border-y border-slate-200 text-sm dark:divide-slate-800 dark:border-slate-800">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Booking ID</dt>
              <dd className="font-mono font-semibold text-indigo-700 dark:text-indigo-400 tabular-nums">
                {confirmedBooking.id}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Mentor</dt>
              <dd className="font-medium text-slate-900 dark:text-slate-100">
                {mentor?.name ?? 'Mentor'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5 gap-4">
              <dt className="text-slate-500 dark:text-slate-400 shrink-0">Scheduled Time</dt>
              <dd className="text-right font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                {formatTimeRange(confirmedBooking.startTime, confirmedBooking.durationMinutes)}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Credits Charged</dt>
              <dd className="font-mono font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
                -{confirmedBooking.creditCost} cr
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500 dark:text-slate-400">Updated Balance</dt>
              <dd className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {newBalance} cr
              </dd>
            </div>
          </dl>

          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="booking-modal-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5 dark:border-slate-800">
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {offer.category} · {offer.level} · {offer.durationMinutes} min
            </p>
            <h2
              id="booking-modal-title"
              className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100"
            >
              {offer.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto px-6 py-5 space-y-5">
          {/* Mentor + Cost Summary */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
            {mentor && (
              <div className="flex items-center gap-3">
                <MemberAvatar member={mentor} size="md" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {mentor.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {mentor.department} · {mentor.year}
                  </p>
                </div>
              </div>
            )}
            <div className="text-right">
              <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                {offer.creditCost} {offer.creditCost === 1 ? 'credit' : 'credits'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {learner?.name.split(' ')[0]}'s balance: <span className="font-mono font-medium">{balance} cr</span> ·{' '}
                {activeBookings.length}/{MAX_ACTIVE_BOOKINGS} active
              </p>
            </div>
          </div>

          {isOwnOffer && (
            <div className="flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/50 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                You are the mentor for this offer. Members cannot book their own sessions.
              </span>
            </div>
          )}

          {/* Slot Picker */}
          <div>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Select a Time Slot
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                1 learner per slot
              </span>
            </div>

            {relevantSlots.length === 0 ? (
              <p className="mt-3 rounded-lg border border-slate-200 p-4 text-sm text-slate-500 dark:border-slate-800 dark:text-slate-400">
                No upcoming time slots are available for this offer.
              </p>
            ) : (
              <div className="mt-3 space-y-2">
                {relevantSlots.map((slot) => {
                  const isTaken = slot.bookedByBookingId !== null;
                  const isPast = slot.startTime <= now;
                  const isSelected = selectedSlotId === slot.id;

                  // Check if overlaps any active booking for current learner
                  const slotEnd = slot.startTime + offer.durationMinutes * 60_000;
                  const conflict = activeBookings.find((b) => {
                    const bEnd = b.startTime + b.durationMinutes * 60_000;
                    return slot.startTime < bEnd && b.startTime < slotEnd;
                  });

                  return (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => {
                        setSelectedSlotId(slot.id);
                        setInlineError(null);
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left transition-colors ${
                        isSelected
                          ? 'border-indigo-600 bg-indigo-50/70 dark:border-indigo-500 dark:bg-indigo-950/40'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                          <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          <span className="truncate">
                            {formatTimeRange(slot.startTime, offer.durationMinutes)}
                          </span>
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="h-3 w-3" />
                            {formatRelativeTime(slot.startTime, now)}
                          </span>
                          {conflict && !isTaken && !isPast && (
                            <span className="text-amber-700 dark:text-amber-400 font-medium">
                              · Overlaps {conflict.id}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="shrink-0 text-xs font-semibold whitespace-nowrap">
                        {isTaken ? (
                          <span className="text-rose-700 dark:text-rose-400">Taken</span>
                        ) : isPast ? (
                          <span className="text-slate-400 dark:text-slate-500">Past</span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400">Open</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {inlineError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 rounded-lg border border-rose-300 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{inlineError}</span>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-6 py-4 dark:border-slate-800">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Free full refund if cancelled ≥ 2h before start.
          </p>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap"
            >
              Confirm Booking (-{offer.creditCost} cr)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
