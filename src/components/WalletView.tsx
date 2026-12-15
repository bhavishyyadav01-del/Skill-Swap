import { Download, ArrowUpRight, ArrowDownLeft, RotateCcw } from 'lucide-react';
import { INITIAL_CREDITS } from '../config';
import {
  exportMemberLedgerCsv,
  getMemberBalance,
  getMemberById,
  getMemberLedgerWithRunningBalance,
  type AppState,
} from '../logic/store';
import { formatDateTime } from '../utils/format';

interface WalletViewProps {
  state: AppState;
  onGoToMarketplace: () => void;
}

export function WalletView({ state, onGoToMarketplace }: WalletViewProps) {
  const member = getMemberById(state, state.selectedMemberId);
  const balance = getMemberBalance(state, state.selectedMemberId);
  const ledgerRows = getMemberLedgerWithRunningBalance(state, state.selectedMemberId);

  const ledgerSum = ledgerRows.reduce((acc, r) => acc + r.amount, 0);
  const totalBookings = ledgerRows
    .filter((r) => r.type === 'Booking')
    .reduce((acc, r) => acc + r.amount, 0);
  const totalRefunds = ledgerRows
    .filter((r) => r.type === 'Refund')
    .reduce((acc, r) => acc + r.amount, 0);
  const totalEarnings = ledgerRows
    .filter((r) => r.type === 'Earning')
    .reduce((acc, r) => acc + r.amount, 0);

  const handleExportCsv = () => {
    const csv = exportMemberLedgerCsv(state, state.selectedMemberId);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (member?.name ?? 'member').toLowerCase().replace(/\s+/g, '-');
    a.download = `skillswap-ledger-${slug}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between dark:border-slate-800">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Time-Credit Wallet · {member?.name}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Credit Wallet &amp; Ledger
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-400">
            Every booking, refund, and mentor earning is recorded below. Balance always reconciles to{' '}
            <span className="font-mono text-xs font-medium text-slate-800 dark:text-slate-200">
              {INITIAL_CREDITS} + sum(ledger) = {balance}
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 self-start rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 sm:self-auto dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Export Ledger CSV
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Current Balance</p>
          <p className="mt-2 font-mono text-3xl font-bold text-indigo-700 dark:text-indigo-400 tabular-nums">
            {balance} <span className="text-base font-medium text-slate-500">cr</span>
          </p>
          <p className="mt-1.5 font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {INITIAL_CREDITS} start {ledgerSum >= 0 ? `+ ${ledgerSum}` : `- ${Math.abs(ledgerSum)}`} net
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Spent on Bookings</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-rose-700 dark:text-rose-400 tabular-nums">
            {totalBookings} cr
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Deducted at booking
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Refunds Received</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-amber-700 dark:text-amber-400 tabular-nums">
            +{totalRefunds} cr
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Full ≥2h · 50% floor &lt;2h
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Mentor Earnings</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums">
            +{totalEarnings} cr
          </p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            Paid on completion only
          </p>
        </div>
      </div>

      {/* Ledger Table or Empty State */}
      <section aria-label="Transaction ledger">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Transaction History
          </h2>
          <span className="font-mono text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {ledgerRows.length} {ledgerRows.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {ledgerRows.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
            <p className="font-mono text-2xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
              {INITIAL_CREDITS} credits
            </p>
            <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-slate-100">
              No transactions yet
            </h3>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Every member starts with {INITIAL_CREDITS} initial time credits. Book a peer session from the Marketplace or complete a mentoring session to record your first ledger entry.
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
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Related Session</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3 text-right">Running Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {ledgerRows.map((row) => {
                  const isNegative = row.amount < 0;
                  const isEarning = row.type === 'Earning';
                  const isRefund = row.type === 'Refund';

                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            isEarning
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : isRefund
                                ? 'text-amber-700 dark:text-amber-400'
                                : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {isEarning ? (
                            <ArrowDownLeft className="h-3.5 w-3.5" />
                          ) : isRefund ? (
                            <RotateCcw className="h-3.5 w-3.5" />
                          ) : (
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          )}
                          {row.type}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap tabular-nums">
                        {formatDateTime(row.createdAt)}
                      </td>

                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-400">
                            {row.bookingId}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-slate-100">
                            {row.skillTitle}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          {row.note}
                        </p>
                      </td>

                      <td
                        className={`px-4 py-3.5 text-right font-mono font-semibold whitespace-nowrap tabular-nums ${
                          isNegative
                            ? 'text-rose-700 dark:text-rose-400'
                            : isEarning
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {row.amount > 0 ? `+${row.amount}` : row.amount} cr
                      </td>

                      <td className="px-4 py-3.5 text-right font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap tabular-nums">
                        {row.runningBalance} cr
                      </td>
                    </tr>
                  );
                })}

                {/* Opening Balance Baseline Row */}
                <tr className="bg-slate-50/80 dark:bg-slate-800/30">
                  <td className="px-4 py-3 text-xs font-semibold text-slate-600 dark:text-slate-400 whitespace-nowrap">
                    Opening Balance
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">—</td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400">
                    Starting allocation for every new member
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
                    +{INITIAL_CREDITS} cr
                  </td>
                  <td className="px-4 py-3 text-right font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                    {INITIAL_CREDITS} cr
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
