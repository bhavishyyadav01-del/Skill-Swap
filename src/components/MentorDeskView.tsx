import { useMemo, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import {
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  VALID_DURATIONS,
} from '../config';
import {
  getMemberById,
  getOfferStats,
  type AppState,
  type CreateOfferInput,
} from '../logic/store';
import {
  formatDateInputDefault,
  formatDateTime,
  formatRelativeTime,
  formatTimeRange,
} from '../utils/format';
import { MemberAvatar } from './MemberAvatar';

interface MentorDeskViewProps {
  state: AppState;
  onCreateOffer: (
    input: CreateOfferInput
  ) => { ok: boolean; error?: string; fieldErrors?: Record<string, string> };
  onCompleteBooking: (bookingId: string) => void;
  onShiftBookingForDemo: (bookingId: string) => void;
}

export function MentorDeskView({
  state,
  onCreateOffer,
  onCompleteBooking,
  onShiftBookingForDemo,
}: MentorDeskViewProps) {
  const now = Date.now();
  const mentor = getMemberById(state, state.selectedMemberId);

  // Create Offer Form State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<string>(SKILL_CATEGORIES[0]);
  const [level, setLevel] = useState<string>(SKILL_LEVELS[0]);
  const [durationMinutes, setDurationMinutes] = useState<number>(60);
  const [creditCost, setCreditCost] = useState<string>('2');
  const [slotInput, setSlotInput] = useState<string>(() => formatDateInputDefault(24));
  const [pendingSlots, setPendingSlots] = useState<number[]>([]);
  const [slotAddError, setSlotAddError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const mentorBookings = useMemo(() => {
    return state.bookings
      .filter((b) => b.mentorId === state.selectedMemberId)
      .sort((a, b) => a.startTime - b.startTime);
  }, [state.bookings, state.selectedMemberId]);

  const myOffers = useMemo(() => {
    return state.offers
      .filter((o) => o.mentorId === state.selectedMemberId)
      .map((offer) => ({
        offer,
        stats: getOfferStats(state, offer.id, now),
      }));
  }, [state, now]);

  const handleAddSlot = () => {
    setSlotAddError(null);
    if (!slotInput) {
      setSlotAddError('Choose a date and time first.');
      return;
    }
    const parsed = new Date(slotInput).getTime();
    if (Number.isNaN(parsed)) {
      setSlotAddError('Invalid date/time format.');
      return;
    }
    if (parsed <= Date.now()) {
      setSlotAddError('Time slot must be in the future.');
      return;
    }
    if (pendingSlots.includes(parsed)) {
      setSlotAddError('This exact time slot is already added.');
      return;
    }
    setPendingSlots((prev) => [...prev, parsed].sort((a, b) => a - b));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.slots;
      return next;
    });
  };

  const handleQuickAddSlot = (hoursAhead: number) => {
    setSlotAddError(null);
    const d = new Date(Date.now() + hoursAhead * 60 * 60_000);
    d.setMinutes(0, 0, 0);
    const ts = d.getTime();
    if (ts <= Date.now()) return;
    if (pendingSlots.includes(ts)) {
      setSlotAddError('That preset slot is already in your list.');
      return;
    }
    setPendingSlots((prev) => [...prev, ts].sort((a, b) => a - b));
    setFieldErrors((prev) => {
      const next = { ...prev };
      delete next.slots;
      return next;
    });
  };

  const handleSubmitOffer = (e: FormEvent) => {
    e.preventDefault();
    const parsedCost = Number(creditCost);
    const result = onCreateOffer({
      mentorId: state.selectedMemberId,
      title,
      description,
      category,
      level,
      durationMinutes,
      creditCost: Number.isFinite(parsedCost) ? parsedCost : NaN,
      slotStartTimes: pendingSlots,
    });

    if (!result.ok) {
      setFieldErrors(result.fieldErrors ?? { form: result.error ?? 'Invalid offer details.' });
      return;
    }

    // Reset form on success
    setTitle('');
    setDescription('');
    setCategory(SKILL_CATEGORIES[0]);
    setLevel(SKILL_LEVELS[0]);
    setDurationMinutes(60);
    setCreditCost('2');
    setPendingSlots([]);
    setFieldErrors({});
    setSlotAddError(null);
  };

  return (
    <div className="space-y-10">
      {/* Header */}
      <div className="border-b border-slate-200 pb-6 dark:border-slate-800">
        <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
          Mentor Operations · {mentor?.name}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Mentor Desk
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600 dark:text-slate-400">
          Manage bookings on your offers, mark sessions completed after their start time to receive credit earnings, and publish new skill offers.
        </p>
      </div>

      {/* Section 1: Bookings on Mentor's Offers */}
      <section aria-label="Bookings on your offers" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Bookings on Your Offers
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Sorted by start time. Sessions can be marked Completed only after their scheduled start time.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {mentorBookings.length} total {mentorBookings.length === 1 ? 'booking' : 'bookings'}
          </span>
        </div>

        {mentorBookings.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-10 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
              No students have booked your offers yet.
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Switch to another demo member in the header and book one of {mentor?.name.split(' ')[0]}'s offers to see it appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-4 py-3">Booking ID</th>
                  <th className="px-4 py-3">Learner</th>
                  <th className="px-4 py-3">Skill &amp; Schedule</th>
                  <th className="px-4 py-3 text-right">Credits</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {mentorBookings.map((booking) => {
                  const learner = getMemberById(state, booking.learnerId);
                  const hasStarted = now >= booking.startTime;

                  return (
                    <tr
                      key={booking.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400 whitespace-nowrap">
                        {booking.id}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {learner && (
                          <div className="flex items-center gap-2.5">
                            <MemberAvatar member={learner} size="sm" />
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {learner.name}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {booking.skillTitle}
                        </p>
                        <p className="mt-0.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {formatTimeRange(booking.startTime, booking.durationMinutes)} ·{' '}
                          <span
                            className={
                              booking.status === 'Booked' && hasStarted
                                ? 'font-semibold text-emerald-700 dark:text-emerald-400'
                                : ''
                            }
                          >
                            {formatRelativeTime(booking.startTime, now)}
                          </span>
                        </p>
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        +{booking.creditCost} cr
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            booking.status === 'Completed'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : booking.status === 'Cancelled'
                                ? 'text-rose-700 dark:text-rose-400'
                                : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {booking.status}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        {booking.status === 'Booked' ? (
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            {!hasStarted && (
                              <button
                                type="button"
                                onClick={() => onShiftBookingForDemo(booking.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                                title="Demo helper: moves this session's start time to 30 minutes ago so you can test real-time completion"
                              >
                                <Clock className="h-3 w-3" />
                                Demo: Shift Earlier
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => onCompleteBooking(booking.id)}
                              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                                hasStarted
                                  ? 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600 dark:hover:bg-emerald-500'
                                  : 'border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                              }`}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Mark Completed
                            </button>
                          </div>
                        ) : booking.status === 'Completed' ? (
                          <button
                            type="button"
                            onClick={() => onCompleteBooking(booking.id)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-slate-50 dark:border-slate-800 dark:text-emerald-400 dark:hover:bg-slate-800/50"
                            title="Already paid — clicking verifies no double payment"
                          >
                            Earned +{booking.creditCost} cr
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onCompleteBooking(booking.id)}
                            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-400 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-500 dark:hover:bg-slate-800/50"
                            title="Cancelled sessions cannot be completed"
                          >
                            Cancelled
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Section 2 & 3: Create New Offer + Mentor's Published Offers */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        {/* Create Offer Form */}
        <section
          aria-label="Create a new skill offer"
          className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7 dark:border-slate-800 dark:bg-slate-900"
        >
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Create New Skill Offer
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Published offers appear immediately in the Marketplace and persist across refreshes.
          </p>

          <form onSubmit={handleSubmitOffer} noValidate className="mt-6 space-y-5">
            {/* Title */}
            <div>
              <label
                htmlFor="offer-title"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Skill Title <span className="text-rose-600">*</span>
              </label>
              <input
                id="offer-title"
                type="text"
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setFieldErrors((prev) => ({ ...prev, title: '' }));
                }}
                placeholder="e.g. Intro to SQL Queries & Joins"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
              {fieldErrors.title && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {fieldErrors.title}
                </p>
              )}
            </div>

            {/* Description */}
            <div>
              <label
                htmlFor="offer-description"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Short Description <span className="text-xs font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="offer-description"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will the learner walk away with after this session?"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* Category & Level */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="offer-category"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Category <span className="text-rose-600">*</span>
                </label>
                <select
                  id="offer-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {SKILL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
                {fieldErrors.category && (
                  <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                    {fieldErrors.category}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="offer-level"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Level <span className="text-rose-600">*</span>
                </label>
                <select
                  id="offer-level"
                  value={level}
                  onChange={(e) => setLevel(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                >
                  {SKILL_LEVELS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
                {fieldErrors.level && (
                  <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                    {fieldErrors.level}
                  </p>
                )}
              </div>
            </div>

            {/* Duration & Credit Cost */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <span className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                  Duration <span className="text-rose-600">*</span>
                </span>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {VALID_DURATIONS.map((dur) => (
                    <button
                      key={dur}
                      type="button"
                      onClick={() => setDurationMinutes(dur)}
                      className={`rounded-lg border px-3 py-2 text-sm font-semibold transition-colors ${
                        durationMinutes === dur
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-200'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-300'
                      }`}
                    >
                      {dur} min
                    </button>
                  ))}
                </div>
                {fieldErrors.durationMinutes && (
                  <p className="mt-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                    {fieldErrors.durationMinutes}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="offer-cost"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  Credit Cost (1–5) <span className="text-rose-600">*</span>
                </label>
                <input
                  id="offer-cost"
                  type="number"
                  min={1}
                  max={5}
                  step={1}
                  value={creditCost}
                  onChange={(e) => {
                    setCreditCost(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, creditCost: '' }));
                  }}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 font-mono text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 tabular-nums"
                />
                {fieldErrors.creditCost && (
                  <p className="mt-1 flex items-center gap-1 text-xs font-medium text-rose-700 dark:text-rose-400">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                    {fieldErrors.creditCost}
                  </p>
                )}
              </div>
            </div>

            {/* Future Time Slots */}
            <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
              <label
                htmlFor="slot-datetime"
                className="block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Available Time Slots <span className="text-rose-600">*</span>
              </label>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Add at least one future date and time. Each slot accepts 1 learner.
              </p>

              <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
                <input
                  id="slot-datetime"
                  type="datetime-local"
                  value={slotInput}
                  onChange={(e) => {
                    setSlotInput(e.target.value);
                    setSlotAddError(null);
                  }}
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddSlot}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-indigo-600 px-3.5 py-2 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 dark:border-indigo-500 dark:text-indigo-300 dark:hover:bg-indigo-950/60 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Slot
                </button>
              </div>

              {/* Quick Future Presets */}
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 dark:text-slate-400">Quick add:</span>
                {[
                  { label: '+24h', hours: 24 },
                  { label: '+48h', hours: 48 },
                  { label: '+72h', hours: 72 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleQuickAddSlot(preset.hours)}
                    className="rounded border border-slate-200 px-2 py-1 font-mono text-xs text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              {slotAddError && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {slotAddError}
                </p>
              )}

              {fieldErrors.slots && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-400">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                  {fieldErrors.slots}
                </p>
              )}

              {/* Pending Slot List */}
              {pendingSlots.length > 0 && (
                <ul className="mt-3 divide-y divide-slate-200 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {pendingSlots.map((ts) => (
                    <li
                      key={ts}
                      className="flex items-center justify-between px-3.5 py-2 text-xs"
                    >
                      <span className="font-mono text-slate-800 dark:text-slate-200 tabular-nums">
                        {formatDateTime(ts)} ({durationMinutes} min)
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingSlots((prev) => prev.filter((item) => item !== ts))
                        }
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-700 dark:hover:bg-rose-950/60 dark:hover:text-rose-400"
                        aria-label="Remove time slot"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="w-full rounded-lg bg-indigo-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 sm:w-auto dark:bg-indigo-600 dark:hover:bg-indigo-500"
              >
                Publish Offer to Marketplace
              </button>
            </div>
          </form>
        </section>

        {/* Mentor's Own Published Offers */}
        <section aria-label="Your published offers" className="space-y-4 lg:col-span-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
              Your Published Offers ({myOffers.length})
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Live slot availability and ratings across your skills.
            </p>
          </div>

          <div className="space-y-3">
            {myOffers.map(({ offer, stats }) => (
              <div
                key={offer.id}
                className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>
                    {offer.category} · {offer.level} · {offer.durationMinutes}m
                  </span>
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {offer.creditCost} cr
                  </span>
                </div>
                <h3 className="mt-1.5 text-base font-bold text-slate-900 dark:text-slate-100">
                  {offer.title}
                </h3>
                <div className="mt-3 flex items-center justify-between text-xs">
                  <span
                    className={`font-semibold tabular-nums ${
                      stats.openSlotCount === 0
                        ? 'text-rose-700 dark:text-rose-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    {stats.openSlotCount === 0
                      ? 'Fully Booked'
                      : `${stats.openSlotCount} open ${stats.openSlotCount === 1 ? 'slot' : 'slots'}`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-400 tabular-nums">
                    <Star
                      className={`h-3.5 w-3.5 ${
                        stats.averageRating !== null
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300 dark:text-slate-600'
                      }`}
                    />
                    {stats.averageRating !== null
                      ? `${stats.averageRating.toFixed(1)} (${stats.ratingCount})`
                      : 'No ratings yet'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
