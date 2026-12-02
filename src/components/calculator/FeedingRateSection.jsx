import React, { useState } from 'react';
import { Sliders, CheckCircle2, RotateCcw, ChevronDown, ChevronUp, AlertTriangle, Info } from 'lucide-react';
import { formatDisplayNumber } from '../../lib/ruleEngine';

/**
 * Step 2: Feeding Rate & Manual Adjustment Section (Part 1 & 8.5)
 * Displays system-recommended feeding rate, editable feeding-rate input,
 * Apply Rate CTA, Reset to Auto CTA (when overridden), current applied rate,
 * and automatic vs manual indicator.
 */
export default function FeedingRateSection({
  lang,
  t,
  calculationResult,
  rateDraft,
  setRateDraft,
  appliedManualRate,
  onApplyRate,
  onResetToAuto,
  isVannamei,
  cultureAge,
  isFreshwaterPrawn,
  cultureStage,
  isIMCNursery,
  renderFeedingModeBadge,
}) {
  const [showRuleDetails, setShowRuleDetails] = useState(false);

  const isMr = lang === 'mr';
  const hasManualOverride = appliedManualRate !== '' && !isNaN(Number(appliedManualRate)) && Number(appliedManualRate) > 0;
  const recommendedRate = calculationResult?.recommendedRate;
  const appliedRate = calculationResult?.feedingRate;
  const applicableRange = calculationResult?.applicableRange;
  const isVannameiOver120 = isVannamei && Number(cultureAge) > 120;
  const isManualOnlyProtocol =
    recommendedRate === null ||
    recommendedRate === undefined ||
    isVannameiOver120 ||
    isFreshwaterPrawn ||
    isIMCNursery ||
    calculationResult?.specialStatus === 'NO_RULE' ||
    calculationResult?.requiresManualRate;

  const parsedDraft = Number(rateDraft);
  const isDraftValid = rateDraft !== '' && !isNaN(parsedDraft) && parsedDraft > 0 && parsedDraft <= 1000;
  const isPendingChange = isDraftValid && String(rateDraft).trim() !== String(appliedManualRate).trim();

  // Quick presets only where existing species rules define them
  let quickPresets = [];
  if (isVannamei && Number(cultureAge) >= 1 && Number(cultureAge) <= 7) {
    quickPresets = ['60', '50', '40', '35'];
  } else if (isIMCNursery) {
    quickPresets = ['400', '800'];
  } else if (isFreshwaterPrawn && cultureStage !== 'Hatchery (Larvae)') {
    quickPresets = cultureStage === 'Broodstock'
      ? ['1.0', '1.5', '2.0', '2.5', '3.0']
      : cultureStage === 'Nursery (PL/Juveniles)'
      ? ['10.0', '12.0', '15.0', '18.0', '20.0']
      : ['2.0', '3.0', '3.5', '5.0', '8.0', '12.0'];
  }

  return (
    <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-card space-y-3.5">
      {/* Section Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
            2
          </span>
          <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-1.5 min-w-0">
            <Sliders className="w-4 h-4 text-teal-600 shrink-0" />
            <span className="truncate">{isMr ? 'खाद्य दर व मॅन्युअल बदल' : 'Feeding Rate & Manual Adjustment'}</span>
          </h3>
        </div>
        {renderFeedingModeBadge(calculationResult?.feedingMode)}
      </div>

      {/* Special Notice: Vannamei > 120 Days or Unavailable Automatic Rate */}
      {(isVannameiOver120 || calculationResult?.requiresManualRate) && !hasManualOverride && (
        <div className="p-3 bg-amber-50 border border-amber-300 rounded-xl text-xs text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-0.5 min-w-0">
            <p className="font-bold">
              {isVannameiOver120
                ? (isMr
                    ? 'या संवर्धन वयासाठी स्वयंचलित खाद्य दर उपलब्ध नाही. कृपया खाद्य दर स्वतः भरा.'
                    : 'Automatic feeding rate unavailable for this culture age. Please enter a feeding rate manually.')
                : (isMr ? calculationResult?.message_mr || calculationResult?.message : calculationResult?.message)}
            </p>
          </div>
        </div>
      )}

      {/* System Recommended vs Current Applied Summary Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 min-w-0">
          <span className="block text-[11px] font-semibold text-slate-500">
            {isMr ? 'प्रणालीने सुचवलेला दर:' : 'System Recommended Rate:'}
          </span>
          {recommendedRate !== null && recommendedRate !== undefined ? (
            <div className="flex items-baseline gap-2 mt-0.5 flex-wrap">
              <span className="text-lg font-black text-slate-900">
                {formatDisplayNumber(recommendedRate, 2)}%
              </span>
              {applicableRange && applicableRange.min !== applicableRange.max && (
                <span className="text-[11px] font-semibold text-sky-700 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                  {isMr ? 'श्रेणी:' : 'Range:'} {applicableRange.min}–{applicableRange.max}%
                </span>
              )}
            </div>
          ) : (
            <div className="mt-0.5">
              <span className="text-xs font-bold text-amber-800 block">
                {applicableRange
                  ? `${applicableRange.min}–${applicableRange.max}% (${isMr ? 'मॅन्युअल निवडा' : 'Manual Selection'})`
                  : (isMr ? 'उपलब्ध नाही — मॅन्युअल दर भरा' : 'Unavailable — Enter Manually')}
              </span>
            </div>
          )}
        </div>

        <div className={`p-3 rounded-xl border min-w-0 ${
          hasManualOverride
            ? 'bg-amber-50 border-amber-300'
            : 'bg-teal-50 border-teal-200'
        }`}>
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-slate-600">
              {isMr ? 'सध्या लागू केलेला दर:' : 'Current Applied Rate:'}
            </span>
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase ${
              hasManualOverride
                ? 'bg-amber-200 text-amber-950'
                : 'bg-emerald-200 text-emerald-950'
            }`}>
              {hasManualOverride
                ? (isMr ? 'मॅन्युअल' : 'Manual')
                : (isMr ? 'स्वयंचलित / संदर्भ' : 'Automatic')}
            </span>
          </div>
          <div className="text-xl font-black text-slate-950 mt-0.5">
            {appliedRate !== null && appliedRate !== undefined
              ? `${formatDisplayNumber(appliedRate, 2)}% BW/day`
              : '—'}
          </div>
        </div>
      </div>

      {/* Editable Rate Input + Apply Rate Button (Touch-friendly >= 44px) */}
      {!(isFreshwaterPrawn && cultureStage === 'Hatchery (Larvae)') && (
        <div className="space-y-2">
          <label htmlFor="feedingRateDraftInput" className="block text-xs font-bold text-slate-800">
            {isMr ? 'खाद्य दर बदला किंवा स्वतः भरा (% बायोमास/दिवस):' : 'Modify or Enter Feeding Rate (% Body Weight / Day):'}
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1 min-w-0">
              <input
                id="feedingRateDraftInput"
                name="feedingRateDraftInput"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0.1"
                value={rateDraft}
                onChange={(e) => setRateDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && isDraftValid) {
                    e.preventDefault();
                    onApplyRate(rateDraft);
                  }
                }}
                placeholder={
                  recommendedRate !== null && recommendedRate !== undefined
                    ? `e.g. ${recommendedRate}`
                    : (isIMCNursery ? 'e.g. 400' : 'e.g. 2.2')
                }
                className="w-full min-h-[44px] h-11 px-3.5 pr-10 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-extrabold text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 shadow-xs"
              />
              <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-extrabold text-slate-500 pointer-events-none">
                %
              </span>
            </div>

            <div className="flex gap-2 shrink-0">
              <button
                type="button"
                onClick={() => isDraftValid && onApplyRate(rateDraft)}
                disabled={!isDraftValid}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all flex-1 sm:flex-initial ${
                  isDraftValid
                    ? 'bg-teal-600 hover:bg-teal-700 active:scale-98 text-white shadow-sm cursor-pointer'
                    : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{isMr ? 'दर लागू करा' : 'Apply Rate'}</span>
              </button>

              {hasManualOverride && !isManualOnlyProtocol && (
                <button
                  type="button"
                  onClick={onResetToAuto}
                  className="min-h-[44px] px-3 py-2.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  title={isMr ? 'मूळ स्वयंचलित दरावर परत जा' : 'Reset to system recommended rate'}
                >
                  <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                  <span>{isMr ? 'मूळ दर' : 'Auto'}</span>
                </button>
              )}
            </div>
          </div>

          {isPendingChange && (
            <p className="text-[11px] font-bold text-teal-800 flex items-center gap-1">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>
                {isMr
                  ? `नवीन ${rateDraft}% दर लागू करण्यासाठी "दर लागू करा" बटण दाबा.`
                  : `Tap "Apply Rate" to update calculations to ${rateDraft}%.`}
              </span>
            </p>
          )}

          {/* Contextual Presets for manual-only / range protocols */}
          {quickPresets.length > 0 && (
            <div className="flex items-center gap-1.5 pt-1 flex-wrap">
              <span className="text-[11px] text-slate-500 font-semibold">
                {isMr ? 'संदर्भ पर्याय:' : 'Reference presets:'}
              </span>
              {quickPresets.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => {
                    setRateDraft(val);
                    onApplyRate(val);
                  }}
                  className={`min-h-[36px] px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                    String(appliedRate) === val
                      ? 'bg-teal-600 text-white border-teal-700'
                      : 'bg-white text-slate-800 border-slate-300 hover:bg-teal-50'
                  }`}
                >
                  {val}%
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Expandable Rule Details (Keeps main screen decluttered) */}
      {(calculationResult?.ruleExplanation || calculationResult?.warningText) && (
        <div className="border-t border-slate-100 pt-2">
          <button
            type="button"
            onClick={() => setShowRuleDetails(!showRuleDetails)}
            className="w-full min-h-[40px] flex items-center justify-between text-xs font-bold text-slate-600 hover:text-teal-700 cursor-pointer py-1"
          >
            <span>{t.calculator?.whyRuleSelected || (isMr ? 'नियम व शास्त्रीय आधार पहा' : 'Rule Explanation & Guidance')}</span>
            {showRuleDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {showRuleDetails && (
            <div className="mt-2 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-2 text-slate-700">
              {calculationResult?.ruleExplanation && (
                <p className="font-semibold text-slate-900 leading-snug">
                  {isMr ? calculationResult.ruleExplanation_mr : calculationResult.ruleExplanation}
                </p>
              )}
              {calculationResult?.warningText && (
                <p className="text-[11px] text-amber-900 bg-amber-50 p-2.5 rounded-lg border border-amber-200 whitespace-pre-line">
                  {isMr ? calculationResult.warningText_mr : calculationResult.warningText}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
