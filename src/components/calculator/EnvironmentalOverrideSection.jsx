import React, { useState } from 'react';
import { Activity, AlertTriangle, CheckCircle2, Trash2, ChevronDown, ChevronUp, CheckSquare, Square } from 'lucide-react';
import { VANNAMEI_CRITICAL_CONDITIONS, VANNAMEI_SESSIONS, DEFAULT_SESSIONS } from '../../constants/speciesData';
import { formatDisplayNumber } from '../../lib/ruleEngine';

/**
 * Step 4: Environmental & Condition Overrides Section (Part 4 & 8.6)
 * - Displays preview of selected environmental condition & existing rule.
 * - Requires explicit farmer confirmation ("Apply Environmental Override") before modifying feed plan.
 * - Supports targeting All Sessions or a specific feeding session.
 * - Provides clear "Remove / Clear Override" action to restore exact baseline calculations.
 * - Preserves distinction between numerical reductions and advisory guidance.
 */
export default function EnvironmentalOverrideSection({
  lang,
  t,
  isVannamei,
  isCrustacean,
  dissolvedOxygen,
  setDissolvedOxygen,
  isFishPiping,
  setIsFishPiping,
  waterTemperature,
  setWaterTemperature,
  weatherCondition,
  setWeatherCondition,
  handlingCondition,
  setHandlingCondition,
  isChemicalTreatment,
  setIsChemicalTreatment,
  criticalConditions,
  toggleCriticalCondition,
  envScope,
  setEnvScope,
  pendingEnvEval,
  appliedEnvOverride,
  onApplyEnvOverride,
  onClearEnvOverride,
  scheduleResult,
  // Vannamei biological indicators (optional, kept neatly collapsible)
  vannameiFaecalLength,
  setVannameiFaecalLength,
  vannameiFaecalColour,
  setVannameiFaecalColour,
  vannameiSandPresent,
  setVannameiSandPresent,
}) {
  const isMr = lang === 'mr';
  const [isOpen, setIsOpen] = useState(false);
  const [showBioIndicators, setShowBioIndicators] = useState(false);

  const scopeOptions = isCrustacean ? VANNAMEI_SESSIONS : DEFAULT_SESSIONS;
  const hasPendingOverride = Boolean(pendingEnvEval?.hasOverride);
  const isApplied = Boolean(appliedEnvOverride?.active && appliedEnvOverride?.evalResult?.hasOverride);

  const isAppliedInSync = isApplied &&
    appliedEnvOverride.scope === envScope &&
    JSON.stringify(appliedEnvOverride.evalResult?.activeConditions?.map(c => c.id)) ===
      JSON.stringify(pendingEnvEval?.activeConditions?.map(c => c.id)) &&
    appliedEnvOverride.evalResult?.adjustmentPercent === pendingEnvEval?.adjustmentPercent;

  const isGuidanceOnly = hasPendingOverride &&
    !pendingEnvEval.isCritical &&
    pendingEnvEval.reductionPercent === 0 &&
    (pendingEnvEval.isCarpMaintenance ||
      pendingEnvEval.code === 'HANDLING_FASTING_GUIDANCE' ||
      pendingEnvEval.code === 'TREATMENT_FASTING_GUIDANCE');

  const getScopeLabel = (scopeVal) => {
    if (scopeVal === 'all') return isMr ? 'सर्व सत्रे' : 'All Sessions';
    const found = scopeOptions.find((s) => s.id === scopeVal);
    return found ? (isMr ? found.label_mr : found.label) : scopeVal;
  };

  return (
    <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-card space-y-3">
      {/* Header / Expand Toggle */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full min-h-[44px] flex items-center justify-between gap-2 text-left cursor-pointer"
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
            4
          </span>
          <div className="min-w-0">
            <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-1.5">
              <Activity className="w-4 h-4 text-teal-600 shrink-0" />
              <span className="truncate">{isMr ? 'पर्यावरणीय बदल (Overrides)' : 'Environmental Overrides'}</span>
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {isApplied ? (
            <span className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full border ${
              appliedEnvOverride.evalResult.isCritical
                ? 'bg-rose-100 text-rose-900 border-rose-300'
                : appliedEnvOverride.evalResult.reductionPercent > 0
                ? 'bg-amber-100 text-amber-900 border-amber-300'
                : 'bg-sky-100 text-sky-900 border-sky-300'
            }`}>
              {appliedEnvOverride.evalResult.isCritical
                ? (isMr ? 'लागू: थांबवा (-100%)' : 'Applied: STOP (-100%)')
                : appliedEnvOverride.evalResult.reductionPercent > 0
                ? `${isMr ? 'लागू:' : 'Applied:'} -${appliedEnvOverride.evalResult.reductionPercent}%`
                : (isMr ? 'लागू: सल्ला' : 'Applied: Advisory')}
            </span>
          ) : hasPendingOverride ? (
            <span className="text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300">
              {isMr ? 'पुष्टी प्रतीक्षेत' : 'Needs Confirm'}
            </span>
          ) : (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
              {isMr ? 'सामान्य' : 'Normal'}
            </span>
          )}
          {isOpen ? <ChevronUp className="w-5 h-5 text-slate-500" /> : <ChevronDown className="w-5 h-5 text-slate-500" />}
        </div>
      </button>

      {/* Applied Override Summary Banner (Always visible whenever active, even when collapsed) */}
      {isApplied && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border-2 border-amber-300 text-xs space-y-2">
          <div className="flex items-start justify-between gap-2 flex-wrap">
            <div className="space-y-0.5 min-w-0 flex-1">
              <span className="font-black text-amber-950 uppercase tracking-wider text-[11px] block">
                {isMr ? 'सक्रिय पर्यावरणीय बदल (पुष्टी झालेला)' : 'Active Confirmed Environmental Override'}
              </span>
              <p className="font-bold text-slate-900">
                {isMr ? appliedEnvOverride.evalResult.reason_mr : appliedEnvOverride.evalResult.reason}
              </p>
              <div className="flex items-center gap-3 flex-wrap text-[11px] text-amber-950 pt-1">
                <span><strong>{isMr ? 'लागू क्षेत्र:' : 'Target:'}</strong> {getScopeLabel(appliedEnvOverride.scope)}</span>
                <span><strong>{isMr ? 'नियम:' : 'Rule:'}</strong> {appliedEnvOverride.evalResult.action}</span>
                <span><strong>{isMr ? 'अंतिम दैनिक:' : 'Daily Total:'}</strong> {formatDisplayNumber(scheduleResult?.finalDailyFeedExact, 2)} kg</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClearEnvOverride}
              className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-rose-50 text-rose-700 font-bold text-xs border border-rose-300 flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{isMr ? 'बदल काढा' : 'Remove Override'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Expandable Inputs & Preview */}
      {isOpen && (
        <div className="space-y-3.5 pt-2 border-t border-slate-100">
          {/* Scope Selector */}
          <div>
            <label htmlFor="envScopeSelect" className="block text-xs font-bold text-slate-800 mb-1">
              {isMr ? 'कोणत्या सत्रावर लागू करायचे:' : 'Apply Override To:'}
            </label>
            <select
              id="envScopeSelect"
              value={envScope}
              onChange={(e) => setEnvScope(e.target.value)}
              className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              <option value="all">{isMr ? 'सर्व सत्रे (पूर्ण दिवस)' : 'All Sessions (Full Day)'}</option>
              {scopeOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {isMr ? s.label_mr : (s.time ? `${s.time} — ${s.label}` : s.label)}
                </option>
              ))}
            </select>
          </div>

          {/* DO & Fish Piping */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="doInput" className="block text-xs font-bold text-slate-700 mb-1">
                {t.environmental?.dissolvedOxygen || (isMr ? 'विद्राव्य प्राणवायू (DO mg/L):' : 'Dissolved Oxygen (DO mg/L):')}
              </label>
              <input
                id="doInput"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0"
                value={dissolvedOxygen}
                onChange={(e) => setDissolvedOxygen(e.target.value)}
                placeholder="e.g. 5.5"
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div className="flex items-end">
              <label className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl bg-rose-50/60 border border-rose-200 cursor-pointer font-bold text-rose-950 text-xs">
                <input
                  type="checkbox"
                  checked={isFishPiping}
                  onChange={(e) => setIsFishPiping(e.target.checked)}
                  className="h-5 w-5 rounded border-rose-400 text-rose-600 focus:ring-rose-500 shrink-0"
                />
                <span>{t.environmental?.fishPiping || (isMr ? 'मासे पृष्ठभागावर धापा टाकत आहेत' : 'Fish piping / gasping at surface')}</span>
              </label>
            </div>
          </div>

          {/* Water Temp & Weather */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tempInput" className="block text-xs font-bold text-slate-700 mb-1">
                {t.environmental?.waterTemp || (isMr ? 'पाण्याचे तापमान (°C):' : 'Water Temperature (°C):')}
              </label>
              <input
                id="tempInput"
                type="number"
                inputMode="decimal"
                step="0.5"
                value={waterTemperature}
                onChange={(e) => setWaterTemperature(e.target.value)}
                placeholder="e.g. 28.0"
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label htmlFor="weatherSelect" className="block text-xs font-bold text-slate-700 mb-1">
                {t.environmental?.weather || (isMr ? 'हवामान स्थिती:' : 'Weather Condition:')}
              </label>
              <select
                id="weatherSelect"
                value={weatherCondition}
                onChange={(e) => setWeatherCondition(e.target.value)}
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs sm:text-sm font-semibold focus:bg-white cursor-pointer"
              >
                <option value="normal">{isMr ? 'सामान्य सूर्यप्रकाश / स्वच्छ' : 'Normal / Clear Weather'}</option>
                <option value="overcast_heavy_rain">{isMr ? 'सतत ढगाळ किंवा मुसळधार पाऊस' : 'Continuous Overcast / Heavy Rain'}</option>
              </select>
            </div>
          </div>

          {/* Handling & Chemical Treatment */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="handlingSelect" className="block text-xs font-bold text-slate-700 mb-1">
                {t.environmental?.handling || (isMr ? 'जाळे ओढणे / हाताळणी:' : 'Netting / Handling:')}
              </label>
              <select
                id="handlingSelect"
                value={handlingCondition}
                onChange={(e) => setHandlingCondition(e.target.value)}
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-xs sm:text-sm font-semibold focus:bg-white cursor-pointer"
              >
                <option value="none">{isMr ? 'काहीही नाही' : 'None'}</option>
                <option value="recently_netted">{isMr ? 'आज जाळे ओढले / नमुना घेतला' : 'Recently netted / sampled / harvested'}</option>
              </select>
            </div>

            <div className="flex items-end">
              <label className="w-full min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-xl bg-slate-50 border border-slate-300 cursor-pointer text-xs font-bold text-slate-800">
                <input
                  type="checkbox"
                  checked={isChemicalTreatment}
                  onChange={(e) => setIsChemicalTreatment(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-400 text-teal-600 focus:ring-teal-500 shrink-0"
                />
                <span>{t.environmental?.chemicalTreatment || (isMr ? 'रासायनिक / औषध उपचार चालू आहेत' : 'Chemical / therapeutic treatment active')}</span>
              </label>
            </div>
          </div>

          {/* Vannamei Critical Pond Conditions */}
          {isVannamei && (
            <div className="space-y-2 pt-1">
              <span className="block text-xs font-bold text-slate-800">
                {isMr ? 'व्हॅनामेई तळ्यातील गंभीर परिस्थिती:' : 'Vannamei Critical Pond Conditions:'}
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-60 overflow-y-auto pr-1">
                {VANNAMEI_CRITICAL_CONDITIONS.map((cond) => {
                  const isChecked = criticalConditions.includes(cond.id);
                  return (
                    <button
                      key={cond.id}
                      type="button"
                      onClick={() => toggleCriticalCondition(cond.id)}
                      className={`min-h-[44px] p-2.5 rounded-xl border flex items-start gap-2.5 text-left cursor-pointer transition-all ${
                        isChecked
                          ? 'bg-amber-50 border-amber-400 text-amber-950 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <div className="mt-0.5 shrink-0">
                        {isChecked ? <CheckSquare className="w-4 h-4 text-amber-600" /> : <Square className="w-4 h-4 text-slate-400" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-bold leading-tight">{isMr ? cond.label_mr : cond.label}</span>
                        <span className="block text-[10px] text-slate-500 mt-0.5">
                          {cond.reduction_percent >= 100 ? 'STOP (-100%)' : `-${cond.reduction_percent}%`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Optional Vannamei Faecal & Sand Indicators (Collapsed by default to keep screen uncluttered) */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={() => setShowBioIndicators(!showBioIndicators)}
                  className="text-xs font-bold text-teal-700 hover:underline flex items-center gap-1 cursor-pointer min-h-[36px]"
                >
                  <span>{isMr ? 'पर्यायी: विष्ठा व वाळू तपासणी नोंदी' : 'Optional: Faecal & Sand Tray Indicators'}</span>
                  {showBioIndicators ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                </button>
                {showBioIndicators && (
                  <div className="mt-2 p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5 text-xs">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="faecalLenSelect" className="block text-[11px] font-bold text-slate-700 mb-1">
                          {isMr ? 'विष्ठा लांबी:' : 'Faecal Length:'}
                        </label>
                        <select
                          id="faecalLenSelect"
                          value={vannameiFaecalLength}
                          onChange={(e) => setVannameiFaecalLength(e.target.value)}
                          className="w-full min-h-[44px] h-11 px-2.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold"
                        >
                          <option value="short">{isMr ? 'लहान (योग्य आहार)' : 'Short (Proper feeding)'}</option>
                          <option value="long">{isMr ? 'लांब/पूर्ण (अतिखाद्य)' : 'Long/Full (Possible overfeeding)'}</option>
                          <option value="normal">{isMr ? 'सामान्य' : 'Normal'}</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="faecalColSelect" className="block text-[11px] font-bold text-slate-700 mb-1">
                          {isMr ? 'विष्ठा रंग:' : 'Faecal Colour:'}
                        </label>
                        <select
                          id="faecalColSelect"
                          value={vannameiFaecalColour}
                          onChange={(e) => setVannameiFaecalColour(e.target.value)}
                          className="w-full min-h-[44px] h-11 px-2.5 rounded-lg bg-white border border-slate-300 text-xs font-semibold"
                        >
                          <option value="feed_coloured">{isMr ? 'खाद्यासारखा (योग्य)' : 'Feed-coloured (Proper)'}</option>
                          <option value="dark_brown">{isMr ? 'गडद तपकिरी/काळा (कमी)' : 'Dark-brown/black (Underfeed)'}</option>
                          <option value="normal">{isMr ? 'सामान्य' : 'Normal'}</option>
                        </select>
                      </div>
                    </div>
                    <label className="flex items-center gap-2 min-h-[40px] cursor-pointer text-xs font-bold text-slate-800">
                      <input
                        type="checkbox"
                        checked={vannameiSandPresent}
                        onChange={(e) => setVannameiSandPresent(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-teal-600"
                      />
                      <span>{isMr ? 'ट्रेमध्ये वाळू / लहान खडे आढळले' : 'Sand or small pebbles present in tray'}</span>
                    </label>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Live Rule Preview + Explicit Apply / Confirm Buttons */}
          {hasPendingOverride ? (
            <div className="p-3.5 rounded-2xl bg-slate-50 border-2 border-teal-500/40 space-y-2.5">
              <div className="flex items-start justify-between gap-2 flex-wrap">
                <div className="space-y-1 flex-1 min-w-0">
                  <span className="text-[11px] font-black text-teal-900 uppercase tracking-wider block">
                    {isGuidanceOnly
                      ? (isMr ? 'पर्यावरणीय सल्ला (संदर्भ मार्गदर्शन)' : 'Advisory Environmental Guidance')
                      : (isMr ? 'पर्यावरणीय नियम पूर्वावलोकन (लागू करण्यासाठी पुष्टी करा)' : 'Environmental Rule Preview (Confirm to Apply)')}
                  </span>
                  <p className="text-xs font-bold text-slate-900">
                    {isMr ? pendingEnvEval.reason_mr : pendingEnvEval.reason}
                  </p>
                  {pendingEnvEval.warnings && pendingEnvEval.warnings.length > 0 && (
                    <p className="text-[11px] text-amber-900">
                      {isMr ? pendingEnvEval.warnings_mr?.[0] : pendingEnvEval.warnings[0]}
                    </p>
                  )}
                </div>
                <span className={`text-xs font-black px-2.5 py-1 rounded-lg shrink-0 ${
                  pendingEnvEval.isCritical
                    ? 'bg-rose-100 text-rose-900 border border-rose-300'
                    : pendingEnvEval.reductionPercent > 0
                    ? 'bg-amber-100 text-amber-900 border border-amber-300'
                    : 'bg-sky-100 text-sky-900 border border-sky-300'
                }`}>
                  {pendingEnvEval.isCritical
                    ? 'STOP (-100%)'
                    : pendingEnvEval.reductionPercent > 0
                    ? `-${pendingEnvEval.reductionPercent}%`
                    : (isMr ? 'सल्ला' : 'Advisory')}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-1">
                <button
                  type="button"
                  onClick={onApplyEnvOverride}
                  className={`min-h-[44px] flex-1 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    isAppliedInSync
                      ? 'bg-emerald-600 text-white'
                      : 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    {isAppliedInSync
                      ? (isMr ? 'पर्यावरणीय बदल लागू आहे' : 'Environmental Override Applied')
                      : isApplied
                      ? (isMr ? 'बदल अद्ययावत करा' : 'Confirm & Update Override')
                      : (isMr ? 'पर्यावरणीय बदल लागू करा' : 'Apply Environmental Override')}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onClearEnvOverride}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-white hover:bg-rose-50 text-rose-700 font-bold text-xs sm:text-sm border border-rose-300 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>{isMr ? 'सामान्य स्थिती / रद्द करा' : 'Clear Override'}</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-slate-400 shrink-0" />
              <span>
                {isMr
                  ? 'सध्या कोणतीही प्रतिकूल पर्यावरणीय स्थिती निवडलेली नाही. वरील माहिती भरल्यास नियम येथे दिसेल.'
                  : 'No environmental override triggered. Enter DO, temperature, weather, or pond conditions above to preview and apply.'}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
