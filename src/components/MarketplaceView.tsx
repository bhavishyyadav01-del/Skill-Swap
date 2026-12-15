import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Check,
  Edit3,
  Search,
  Star,
  X,
} from 'lucide-react';
import {
  MAX_ACTIVE_BOOKINGS,
  SKILL_CATEGORIES,
  SKILL_LEVELS,
  STUDENT_NAME,
} from '../config';
import {
  getActiveBookingsForLearner,
  getMemberBalance,
  getMemberById,
  getOfferStats,
  getRecommendedOffers,
  getTopMentorsLeaderboard,
  type AppState,
  type Booking,
  type Offer,
} from '../logic/store';
import { BookingModal } from './BookingModal';
import { MemberAvatar } from './MemberAvatar';

type SortOption =
  | 'default'
  | 'cost_asc'
  | 'cost_desc'
  | 'rating_desc'
  | 'rating_asc';

interface MarketplaceViewProps {
  state: AppState;
  onAttemptBook: (
    offerId: string,
    slotId: string
  ) => { ok: boolean; error?: string; booking?: Booking };
  onUpdateRollNumber: (rollNumber: string) => void;
}

export function MarketplaceView({
  state,
  onAttemptBook,
  onUpdateRollNumber,
}: MarketplaceViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [levelFilter, setLevelFilter] = useState<string>('All');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [activeOffer, setActiveOffer] = useState<Offer | null>(null);

  const [editingRoll, setEditingRoll] = useState(false);
  const [rollDraft, setRollDraft] = useState(state.rollNumber);

  const now = Date.now();
  const currentMember = getMemberById(state, state.selectedMemberId);
  const currentBalance = getMemberBalance(state, state.selectedMemberId);
  const activeBookingsCount = getActiveBookingsForLearner(
    state,
    state.selectedMemberId
  ).length;

  const enrichedOffers = useMemo(() => {
    return state.offers.map((offer) => {
      const mentor = getMemberById(state, offer.mentorId);
      const stats = getOfferStats(state, offer.id, now);
      return { offer, mentor, stats };
    });
  }, [state, now]);

  const filteredAndSorted = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = enrichedOffers.filter(({ offer, mentor }) => {
      if (categoryFilter !== 'All' && offer.category !== categoryFilter) {
        return false;
      }
      if (levelFilter !== 'All' && offer.level !== levelFilter) {
        return false;
      }
      if (q) {
        const titleMatch = offer.title.toLowerCase().includes(q);
        const mentorMatch = (mentor?.name ?? '').toLowerCase().includes(q);
        if (!titleMatch && !mentorMatch) {
          return false;
        }
      }
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      switch (sortBy) {
        case 'cost_asc':
          return a.offer.creditCost - b.offer.creditCost || a.offer.title.localeCompare(b.offer.title);
        case 'cost_desc':
          return b.offer.creditCost - a.offer.creditCost || a.offer.title.localeCompare(b.offer.title);
        case 'rating_desc': {
          const ra = a.stats.averageRating ?? -1;
          const rb = b.stats.averageRating ?? -1;
          return rb - ra || b.stats.ratingCount - a.stats.ratingCount;
        }
        case 'rating_asc': {
          const ra = a.stats.averageRating ?? 999;
          const rb = b.stats.averageRating ?? 999;
          return ra - rb || a.stats.ratingCount - b.stats.ratingCount;
        }
        default:
          return b.offer.createdAt - a.offer.createdAt;
      }
    });

    return sorted;
  }, [enrichedOffers, searchQuery, categoryFilter, levelFilter, sortBy]);

  const recommendedOffers = useMemo(
    () => getRecommendedOffers(state, state.selectedMemberId, now),
    [state, now]
  );

  const topMentors = useMemo(() => getTopMentorsLeaderboard(state), [state]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    categoryFilter !== 'All' ||
    levelFilter !== 'All' ||
    sortBy !== 'default';

  const handleSaveRoll = () => {
    if (rollDraft.trim()) {
      onUpdateRollNumber(rollDraft.trim());
    }
    setEditingRoll(false);
  };

  return (
    <div className="space-y-10">
      {/* Landing Header & Roll Number Display */}
      <section className="border-b border-slate-200 pb-8 dark:border-slate-800">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-400">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{STUDENT_NAME}</span>
              <span aria-hidden="true">·</span>
              {editingRoll ? (
                <span className="inline-flex items-center gap-1.5">
                  <label htmlFor="roll-number-input" className="sr-only">
                    Roll Number
                  </label>
                  <input
                    id="roll-number-input"
                    type="text"
                    value={rollDraft}
                    onChange={(e) => setRollDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveRoll();
                      if (e.key === 'Escape') {
                        setRollDraft(state.rollNumber);
                        setEditingRoll(false);
                      }
                    }}
                    className="w-44 rounded border border-indigo-400 bg-white px-2 py-0.5 font-mono text-xs text-slate-900 dark:border-indigo-500 dark:bg-slate-900 dark:text-slate-100"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleSaveRoll}
                    className="rounded p-1 text-emerald-700 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950"
                    aria-label="Save roll number"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRollDraft(state.rollNumber);
                      setEditingRoll(false);
                    }}
                    className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Cancel edit"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                  <span>Roll No: {state.rollNumber}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setRollDraft(state.rollNumber);
                      setEditingRoll(true);
                    }}
                    className="rounded p-0.5 text-slate-400 transition-colors hover:text-indigo-700 dark:hover:text-indigo-300"
                    title="Edit Roll Number"
                    aria-label="Edit Roll Number"
                  >
                    <Edit3 className="h-3 w-3" />
                  </button>
                </span>
              )}
              <span aria-hidden="true">·</span>
              <span>Peer Skill Exchange &amp; Time-Credit Platform</span>
            </div>

            <h1 className="mt-2.5 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl dark:text-slate-50 [text-wrap:balance]">
              Teach what you know. Learn what you need.
            </h1>
            <p className="mt-2.5 text-base leading-relaxed text-slate-600 dark:text-slate-400">
              Book 30- or 60-minute peer tutoring sessions using time credits. Credits transfer to mentors only once a session is completed.
            </p>
          </div>

          {/* Active Member Quick Metrics */}
          {currentMember && (
            <div className="flex flex-wrap items-center gap-6 rounded-xl border border-slate-200 bg-white px-5 py-4 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center gap-3">
                <MemberAvatar member={currentMember} size="md" />
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Active Member</p>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {currentMember.name}
                  </p>
                </div>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Available Balance</p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {currentBalance} credits
                </p>
              </div>
              <div className="h-8 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block" />
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Active Bookings</p>
                <p className="font-mono text-lg font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                  {activeBookingsCount} / {MAX_ACTIVE_BOOKINGS}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Search, Filter & Sort Toolbar */}
      <section aria-label="Filter and sort offers" className="space-y-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          {/* Search Input */}
          <div className="relative md:col-span-5">
            <label htmlFor="marketplace-search" className="sr-only">
              Search by skill title or mentor name
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              id="marketplace-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by skill title or mentor name..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-indigo-500"
            />
          </div>

          {/* Category Filter */}
          <div className="md:col-span-2">
            <label htmlFor="category-filter" className="sr-only">
              Filter by category
            </label>
            <select
              id="category-filter"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="All">All Categories</option>
              {SKILL_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Level Filter */}
          <div className="md:col-span-2">
            <label htmlFor="level-filter" className="sr-only">
              Filter by level
            </label>
            <select
              id="level-filter"
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="All">All Levels</option>
              {SKILL_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Select */}
          <div className="relative md:col-span-3">
            <label htmlFor="sort-offers" className="sr-only">
              Sort offers
            </label>
            <ArrowUpDown className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <select
              id="sort-offers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="default">Sort: Featured</option>
              <option value="cost_asc">Credits: Low to High</option>
              <option value="cost_desc">Credits: High to Low</option>
              <option value="rating_desc">Rating: High to Low</option>
              <option value="rating_asc">Rating: Low to High</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="tabular-nums">
            Showing {filteredAndSorted.length} of {state.offers.length} skill offers
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('All');
                setLevelFilter('All');
                setSortBy('default');
              }}
              className="font-medium text-indigo-700 hover:underline dark:text-indigo-400"
            >
              Reset search &amp; filters
            </button>
          )}
        </div>
      </section>

      {/* Main Offer Grid */}
      <section aria-label="Skill offers">
        {filteredAndSorted.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
              No matching skill offers
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Try clearing your search query or switching category and level filters to explore all peer sessions.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('All');
                setLevelFilter('All');
                setSortBy('default');
              }}
              className="mt-5 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              Clear All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredAndSorted.map(({ offer, mentor, stats }) => {
              const isOwnOffer = offer.mentorId === state.selectedMemberId;
              const isFullyBooked = stats.openSlotCount === 0;

              return (
                <article
                  key={offer.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                >
                  <div>
                    {/* Quiet unboxed metadata kicker (zero pill clutter) */}
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="truncate">
                        {offer.category} · {offer.level} · {offer.durationMinutes} min
                      </span>
                      <span className="shrink-0 font-mono text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {offer.creditCost} cr
                      </span>
                    </div>

                    {/* Title */}
                    <h2 className="mt-2.5 text-lg font-bold leading-snug text-slate-900 dark:text-slate-100">
                      {offer.title}
                    </h2>

                    <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                      {offer.description}
                    </p>
                  </div>

                  <div className="mt-5 space-y-4 border-t border-slate-100 pt-4 dark:border-slate-800/80">
                    {/* Mentor + Rating + Open Slots */}
                    <div className="flex items-center justify-between gap-3">
                      {mentor && (
                        <div className="flex min-w-0 items-center gap-2.5">
                          <MemberAvatar member={mentor} size="sm" />
                          <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-200">
                            {mentor.name}
                          </span>
                        </div>
                      )}

                      <div className="flex shrink-0 items-center gap-1 text-xs font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        <Star
                          className={`h-3.5 w-3.5 ${
                            stats.averageRating !== null
                              ? 'fill-amber-400 text-amber-500'
                              : 'text-slate-300 dark:text-slate-600'
                          }`}
                        />
                        {stats.averageRating !== null ? (
                          <span>
                            {stats.averageRating.toFixed(1)}{' '}
                            <span className="text-slate-400">({stats.ratingCount})</span>
                          </span>
                        ) : (
                          <span className="text-slate-400 dark:text-slate-500">No ratings</span>
                        )}
                      </div>
                    </div>

                    {/* Slot status + Book CTA */}
                    <div className="flex items-center justify-between gap-3">
                      <span
                        className={`text-xs font-semibold tabular-nums ${
                          isFullyBooked
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {isFullyBooked
                          ? 'Fully Booked · 0 open slots'
                          : `${stats.openSlotCount} open ${stats.openSlotCount === 1 ? 'slot' : 'slots'}`}
                      </span>

                      {isFullyBooked ? (
                        <button
                          type="button"
                          disabled
                          className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs font-semibold text-slate-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 whitespace-nowrap"
                        >
                          Fully Booked
                        </button>
                      ) : isOwnOffer ? (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setActiveOffer(offer)}
                            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                            title="You cannot book your own offer"
                          >
                            Your own offer
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveOffer(offer)}
                          className="rounded-lg bg-indigo-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-800 dark:bg-indigo-600 dark:hover:bg-indigo-500 whitespace-nowrap"
                        >
                          Book Session
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Optional: Personalized Recommendations (shown when learner has prior booked categories) */}
      {recommendedOffers.length > 0 && (
        <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
          <div className="flex items-baseline justify-between gap-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                Recommended for {currentMember?.name.split(' ')[0]}
              </h2>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Based on skill categories you have booked before.
              </p>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {recommendedOffers.map((offer) => {
              const mentor = getMemberById(state, offer.mentorId);
              const stats = getOfferStats(state, offer.id, now);
              return (
                <div
                  key={offer.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 py-3.5 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="min-w-0">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {offer.category} · {offer.durationMinutes} min · {offer.creditCost} cr
                    </p>
                    <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {offer.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {mentor?.name} · {stats.openSlotCount} open
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveOffer(offer)}
                    className="shrink-0 rounded-lg border border-indigo-200 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 dark:border-indigo-800 dark:text-indigo-300 dark:hover:bg-indigo-950 whitespace-nowrap"
                  >
                    Book
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Optional: Top Mentors Leaderboard */}
      <section className="border-t border-slate-200 pt-8 dark:border-slate-800">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Top Peer Mentors
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Ranked by completed tutoring sessions and student ratings.
        </p>

        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                <th className="px-4 py-3">Rank</th>
                <th className="px-4 py-3">Mentor</th>
                <th className="px-4 py-3 text-right">Completed Sessions</th>
                <th className="px-4 py-3 text-right">Avg Rating</th>
                <th className="px-4 py-3 text-right">Credits Earned</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {topMentors.map((row, idx) => (
                <tr key={row.member.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                    #{idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <MemberAvatar member={row.member} size="sm" />
                      <div>
                        <p className="font-medium text-slate-900 dark:text-slate-100">
                          {row.member.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {row.member.department}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-slate-900 dark:text-slate-100 tabular-nums">
                    {row.completedCount}
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-slate-700 dark:text-slate-300 tabular-nums">
                    {row.averageRating !== null ? `${row.averageRating.toFixed(1)} / 5` : '—'}
                  </td>
                  <td className="px-4 py-3 text-right font-mono font-medium text-emerald-700 dark:text-emerald-400 tabular-nums">
                    +{row.totalEarned} cr
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Slot Selection & Confirmation Modal */}
      {activeOffer && (
        <BookingModal
          state={state}
          offer={activeOffer}
          onClose={() => setActiveOffer(null)}
          onAttemptBook={onAttemptBook}
        />
      )}
    </div>
  );
}
