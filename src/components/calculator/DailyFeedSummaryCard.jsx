import React from 'react';
import { Sparkles, IndianRupee } from 'lucide-react';
import { formatDisplayNumber } from '../../lib/ruleEngine';

/**
 * Step 5: Final Adjusted Daily Feed Summary Card (Part 5 & 8.7)
 * Visually prominent display showing:
 * - Final Adjusted Daily Feed = Sum of All Final Session Feed Quantities
 * - Original Calculated Daily Feed
 * - Difference (kg and %)
 * - Number of Sessions Affected
 */
export default function DailyFeedSummaryCard({
  lang,
  t,
  scheduleResult,
  feedPrice,
  isCalculationValid,
  isVannamei,
}) {
  const isMr = lang === 'mr';

  if (!isCalculationValid || !scheduleResult) {
    return null;
  }

  const {
    originalDailyFeedExact,
    finalDailyFeedExact,
    dailyDifferenceExact,
    dailyDifferencePercent,
    affectedSessionsCount,
    totalSessionsCount,
  } = scheduleResult;

  const priceNum = Number(feedPrice) || 0;
  const originalCost = originalDailyFeedExact * priceNum;
  const adjustedCost = finalDailyFeedExact * priceNum;

  return (
    <section className="bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-950 rounded-2xl sm:rounded-3xl p-4 sm:p-6 text-white shadow-card-hover border border-teal-700/50 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-teal-700/60 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 text-xs font-black flex items-center justify-center shrink-0">
            5
          </span>
          <h3 className="text-sm sm:text-base font-extrabold text-white flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
            <span>{isMr ? 'अंतिम समायोजित दैनिक खाद्य सारांश' : 'Final Adjusted Daily Feed Summary'}</span>
          </h3>
        </div>
        <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 text-teal-100 uppercase tracking-wider">
          {t.calculator?.perDay || '/day'}
        </span>
      </div>

      {/* Hero Quantity: Final Adjusted Daily Feed */}
      <div className="bg-white/10 backdrop-blur-md rounded-2xl p-4 sm:p-5 border border-white/20">
        <span className="text-xs font-bold text-teal-200 uppercase tracking-wider block">
          {isMr ? 'अंतिम समायोजित दैनिक खाद्य (सर्व सत्रांची बेरीज)' : 'Final Adjusted Daily Feed (Sum of Sessions)'}
        </span>
        <div className="text-3xl sm:text-4xl font-black text-amber-300 tracking-tight flex items-baseline gap-2 mt-1">
          <span>{formatDisplayNumber(finalDailyFeedExact, 2)}</span>
          <span className="text-base sm:text-lg font-bold text-white">kg / day</span>
        </div>
      </div>

      {/* 3 Breakdown Tiles: Original Daily, Difference, Sessions Affected */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="bg-black/20 rounded-2xl p-3 border border-white/10">
          <span className="text-[11px] text-teal-200 block">
            {isMr ? 'मूळ गणना केलेले दैनिक खाद्य:' : 'Original Calculated Daily Feed:'}
          </span>
          <span className="text-lg font-extrabold text-white mt-0.5 block">
            {formatDisplayNumber(originalDailyFeedExact, 2)} kg
          </span>
        </div>

        <div className="bg-black/20 rounded-2xl p-3 border border-white/10">
          <span className="text-[11px] text-teal-200 block">
            {isMr ? 'फरक (बदल):' : 'Difference:'}
          </span>
          <span className={`text-lg font-extrabold mt-0.5 block ${
            dailyDifferenceExact > 0.001
              ? 'text-emerald-300'
              : dailyDifferenceExact < -0.001
              ? 'text-sky-300'
              : 'text-white'
          }`}>
            {dailyDifferenceExact > 0.001 ? '+' : ''}
            {formatDisplayNumber(dailyDifferenceExact, 2)} kg
            <span className="text-xs font-semibold text-teal-200 ml-1">
              ({dailyDifferencePercent > 0 ? '+' : ''}{formatDisplayNumber(dailyDifferencePercent, 1)}%)
            </span>
          </span>
        </div>

        <div className="bg-black/20 rounded-2xl p-3 border border-white/10">
          <span className="text-[11px] text-teal-200 block">
            {isMr ? 'प्रभावित सत्रे:' : 'Sessions Affected:'}
          </span>
          <span className="text-lg font-extrabold text-amber-200 mt-0.5 block">
            {affectedSessionsCount} / {totalSessionsCount}
          </span>
        </div>
      </div>

      {/* Feed Cost Comparison (if price > 0) */}
      {priceNum > 0 && (
        <div className="pt-2 border-t border-white/10 flex items-center justify-between flex-wrap gap-2 text-xs sm:text-sm">
          <span className="text-teal-200 flex items-center gap-1">
            <IndianRupee className="w-3.5 h-3.5" />
            <span>{isMr ? 'अंदाजित दैनिक खाद्य खर्च:' : 'Estimated Adjusted Daily Cost:'}</span>
          </span>
          <div className="text-right">
            <span className="font-extrabold text-emerald-300 text-base sm:text-lg">
              ₹{formatDisplayNumber(adjustedCost, 0)}
            </span>
            {Math.abs(adjustedCost - originalCost) >= 1 && (
              <span className="text-xs text-teal-300 ml-2">
                ({isMr ? 'मूळ' : 'base'} ₹{formatDisplayNumber(originalCost, 0)})
              </span>
            )}
          </div>
        </div>
      )}

      {isVannamei && (
        <p className="text-[11px] text-teal-200/80 leading-snug">
          {isMr
            ? '* व्हॅनामेई चेक-ट्रे नमुना खाद्य केवळ तपासणीसाठी आहे आणि ते वरील दैनिक खाद्यात जोडलेले नाही.'
            : '* Vannamei Check Tray monitoring sample quantities are excluded from pond daily feed totals and cost.'}
        </p>
      )}
    </section>
  );
}
