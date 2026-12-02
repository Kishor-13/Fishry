import React, { useState } from 'react';
import { Clock, Sun, Moon, ChevronDown, ChevronUp, Eye, CheckCircle2, Scale, Info } from 'lucide-react';
import { formatDisplayNumber } from '../../lib/ruleEngine';
import { OBSERVATION_METHODS } from '../../constants/speciesData';
import { getObservationOptionsForSpecies } from '../../services/calculationService';

/**
 * Step 3: Session-Wise Feeding Plan (Parts 2, 3, 6, 7, 8.4, 8.8)
 * - Strictly independent sessions (no automatic carryover from previous sessions/days).
 * - Mobile-first: stacked single-column expandable/collapsible cards.
 * - Tablet/Desktop: crisp 4-column crustacean or 2-column finfish comparison grid.
 * - Optional checkbox: "Apply the same observation to all sessions" (unchecked by default),
 *   retaining common observation selection while allowing & highlighting individual overrides.
 * - Check Tray calculated and displayed strictly beneath applicable Vannamei crustacean sessions only.
 */
export default function SessionFeedSection({
  lang,
  t,
  isCrustacean,
  isVannamei,
  isFreshwaterPrawn,
  isMagur,
  currentSpeciesObj,
  sessionDate,
  setSessionDate,
  selectedSession,
  setSelectedSession,
  observationMethod,
  setObservationMethod,
  applyObsToAllSessions,
  onToggleApplyObsToAll,
  commonObservationId,
  onCommonObservationChange,
  onSessionObservationChange,
  commonCarpMudObscured,
  setCommonCarpMudObscured,
  magurDelayedInspection,
  setMagurDelayedInspection,
  scheduleResult,
  selectedSessionData,
  isCalculationValid,
}) {
  const isMr = lang === 'mr';
  const [expandedCards, setExpandedCards] = useState({
    morning: true,
    '7_am': true,
  });

  const obsOptions = getObservationOptionsForSpecies({ isCrustacean, observationMethod });
  const sessions = scheduleResult?.sessions || [];

  const toggleExpand = (sessId) => {
    setExpandedCards((prev) => ({ ...prev, [sessId]: !prev[sessId] }));
  };

  const renderObsBadge = (sess) => {
    if (sess.envApplied && !sess.isEnvAdvisory) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
          {isMr ? 'पर्यावरणीय बदल' : 'Env Override'}
        </span>
      );
    }
    if (sess.isIndividualOverride) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 text-purple-900 border border-purple-300">
          {isMr ? 'स्वतंत्र बदल' : 'Individual Override'}
        </span>
      );
    }
    if (sess.isUsingCommonObs) {
      return (
        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-teal-100 text-teal-900 border border-teal-300">
          {isMr ? 'सर्वसामान्य निरीक्षण' : 'Common Observation'}
        </span>
      );
    }
    return null;
  };

  return (
    <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-card space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 flex-wrap border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
            3
          </span>
          <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-1.5 min-w-0">
            <Clock className="w-4 h-4 text-teal-600 shrink-0" />
            <span className="truncate">{isMr ? 'सत्र-आधारित खाद्य वेळापत्रक व निरीक्षण' : 'Session-Wise Feeding Plan'}</span>
          </h3>
        </div>
        <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
          {isCrustacean ? (isMr ? '४ सत्रे (२५% प्रत्येकी)' : '4 Sessions (25% each)') : (isMr ? '२ सत्रे (५०% प्रत्येकी)' : '2 Sessions (50% each)')}
        </span>
      </div>

      {/* Date & Monitoring Method Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label htmlFor="sessionDateInput" className="block text-xs font-bold text-slate-700 mb-1">
            {isMr ? 'खाद्य तारीख:' : 'Feeding Date:'}
          </label>
          <input
            id="sessionDateInput"
            type="date"
            value={sessionDate}
            onChange={(e) => setSessionDate(e.target.value)}
            className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>

        <div>
          <label htmlFor="obsMethodSelect" className="block text-xs font-bold text-slate-700 mb-1 flex items-center gap-1">
            <Eye className="w-3.5 h-3.5 text-teal-600" />
            <span>{isMr ? 'निरीक्षण पद्धत:' : 'Monitoring Method:'}</span>
          </label>
          <select
            id="obsMethodSelect"
            value={observationMethod}
            onChange={(e) => setObservationMethod(e.target.value)}
            className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
          >
            {OBSERVATION_METHODS.map((m) => (
              <option key={m.id} value={m.id}>
                {isMr ? m.name_mr : m.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Optional Checkbox: Apply the same observation to all sessions (Default: unchecked) */}
      <div className="p-3 bg-teal-50/80 border border-teal-200 rounded-2xl space-y-2.5">
        <label className="flex items-center gap-3 min-h-[44px] cursor-pointer text-xs sm:text-sm font-bold text-slate-900">
          <input
            type="checkbox"
            checked={applyObsToAllSessions}
            onChange={(e) => onToggleApplyObsToAll(e.target.checked)}
            className="h-5 w-5 rounded border-teal-400 text-teal-600 focus:ring-teal-500 shrink-0"
          />
          <span>
            {isMr ? 'सर्व सत्रांना हेच निरीक्षण लागू करा' : 'Apply the same observation to all sessions'}
          </span>
        </label>

        {applyObsToAllSessions && (
          <div className="space-y-1.5 pt-1 border-t border-teal-200/70">
            <label htmlFor="commonObservationSelect" className="block text-xs font-bold text-teal-950">
              {isMr ? 'सर्व सत्रांसाठी सामायिक निरीक्षण निवडा:' : 'Select Common Observation for All Sessions:'}
            </label>
            <select
              id="commonObservationSelect"
              value={commonObservationId}
              onChange={(e) => onCommonObservationChange(e.target.value)}
              className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-white border border-teal-300 text-slate-900 font-semibold text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
            >
              {obsOptions.map((o) => (
                <option key={o.id} value={o.id}>
                  {isMr ? o.label_mr : o.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-teal-800 leading-snug">
              {isMr
                ? 'प्रत्येक सत्र स्वतःच्या मूळ प्रमाणावरून मोजले जाते. तुम्ही खालील कोणत्याही सत्रात स्वतंत्र बदल करू शकता.'
                : 'Each session is calculated independently from its own original baseline. You may still override any individual session below.'}
            </p>
          </div>
        )}
      </div>

      {/* Species-specific tray notes (Common Carp mud / Magur sinking reminder) */}
      {currentSpeciesObj?.id === 'common_carp' && (
        <label className="flex items-center gap-2.5 min-h-[44px] p-2.5 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer text-xs font-bold text-amber-950">
          <input
            type="checkbox"
            checked={commonCarpMudObscured}
            onChange={(e) => setCommonCarpMudObscured(e.target.checked)}
            className="h-4 w-4 rounded border-amber-400 text-teal-600 shrink-0"
          />
          <span>{t.observation?.mudObscured || (isMr ? 'चिखलामुळे शिल्लक खाद्य अस्पष्ट दिसत आहे' : 'Mud/silt obscures uneaten feed')}</span>
        </label>
      )}
      {isMagur && (
        <label className="flex items-center gap-2.5 min-h-[44px] p-2.5 bg-amber-50 border border-amber-200 rounded-xl cursor-pointer text-xs font-bold text-amber-950">
          <input
            type="checkbox"
            checked={magurDelayedInspection}
            onChange={(e) => setMagurDelayedInspection(e.target.checked)}
            className="h-4 w-4 rounded border-amber-400 text-teal-600 shrink-0"
          />
          <span>{isMr ? 'मागूर रात्रकालीन ट्रे तपासणी नोंद (टीप: इतर सत्रांवर आपोआप परिणाम होत नाही)' : 'Note evening tray inspection (recorded strictly without cross-session carryover)'}</span>
        </label>
      )}

      {/* Wait for valid calculation OR display baseline/session cards */}
      {!isCalculationValid ? (
        <div className="p-6 text-center bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-xs sm:text-sm text-slate-600">
          <Info className="w-6 h-6 text-slate-400 mx-auto mb-1.5" />
          <p>{isMr ? 'सत्र-निहाय प्रमाण पाहण्यासाठी वरील तळे व दर माहिती पूर्ण करा.' : 'Complete farm, species, and rate details above to view session-wise feed allocations.'}</p>
        </div>
      ) : (
        <>
          {/* ============================================================== */}
          {/* MOBILE SESSION CARDS (< md): Single-column expandable cards     */}
          {/* ============================================================== */}
          <div className="md:hidden space-y-3">
            {sessions.map((sess) => {
              const isSelected = selectedSession === sess.id;
              const isExpanded = Boolean(expandedCards[sess.id] || isSelected);
              return (
                <div
                  key={sess.id}
                  className={`rounded-2xl border-2 transition-all overflow-hidden ${
                    isSelected
                      ? 'border-teal-600 bg-teal-50/40 shadow-sm'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  {/* Card Header / Summary Row */}
                  <div className="p-3.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedSession(sess.id)}
                      className="flex-1 min-w-0 text-left min-h-[44px] flex flex-col justify-center cursor-pointer"
                    >
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {!isCrustacean && (sess.id === 'morning' ? <Sun className="w-4 h-4 text-amber-500 shrink-0" /> : <Moon className="w-4 h-4 text-sky-500 shrink-0" />)}
                        <span className="font-extrabold text-sm text-slate-900">
                          {isCrustacean ? sess.time : sess.label}
                        </span>
                        {isSelected && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-600 text-white">
                            {isMr ? 'निवडलेले' : 'Selected'}
                          </span>
                        )}
                        {renderObsBadge(sess)}
                      </div>
                      <div className="flex items-baseline gap-2 mt-1 flex-wrap text-xs">
                        <span className="text-slate-500">
                          {isMr ? 'मूळ:' : 'Base:'} <strong>{formatDisplayNumber(sess.baseKgExact, 2)} kg</strong>
                        </span>
                        <span className="text-slate-400">→</span>
                        <span className={`font-black text-sm ${
                          sess.finalKgExact === 0 ? 'text-rose-700' : sess.isAdjusted ? 'text-teal-800' : 'text-slate-900'
                        }`}>
                          {isMr ? 'अंतिम:' : 'Final:'} {formatDisplayNumber(sess.finalKgExact, 2)} kg
                        </span>
                        {sess.effectiveAdjPercent !== 0 && (
                          <span className={`text-[11px] font-extrabold ${sess.effectiveAdjPercent > 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                            ({sess.effectiveAdjPercent > 0 ? '+' : ''}{sess.effectiveAdjPercent}%)
                          </span>
                        )}
                      </div>
                      {/* Check Tray directly under Vannamei session card */}
                      {isVannamei && sess.checkTray && sess.checkTray.isValid && (
                        <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-extrabold text-orange-800 bg-orange-50 px-2 py-0.5 rounded-md border border-orange-200 w-fit">
                          <Scale className="w-3 h-3 shrink-0" />
                          <span>{isMr ? 'चेक-ट्रे:' : 'Check Tray:'} {formatDisplayNumber(sess.checkTray.trayFeedG, 2)} g/tray</span>
                        </div>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => toggleExpand(sess.id)}
                      aria-label={isExpanded ? 'Collapse session' : 'Expand session'}
                      className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 shrink-0 cursor-pointer"
                    >
                      {isExpanded ? <ChevronUp className="w-5 h-5" /> : <ChevronDown className="w-5 h-5" />}
                    </button>
                  </div>

                  {/* Expanded Card Body */}
                  {isExpanded && (
                    <div className="px-3.5 pb-3.5 pt-2 border-t border-slate-200/80 bg-white space-y-2.5">
                      <div>
                        <label htmlFor={`mob-obs-${sess.id}`} className="block text-xs font-bold text-slate-700 mb-1">
                          {isMr ? 'या सत्राचे निरीक्षण:' : 'Session Observation:'}
                        </label>
                        <select
                          id={`mob-obs-${sess.id}`}
                          value={sess.obsId}
                          onChange={(e) => onSessionObservationChange(sess.id, e.target.value)}
                          className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                        >
                          {obsOptions.map((o) => (
                            <option key={o.id} value={o.id}>
                              {isMr ? o.label_mr : o.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                          <span className="block text-[10px] text-slate-500 font-semibold">{isMr ? 'मूळ सत्र खाद्य' : 'Original Baseline'}</span>
                          <span className="font-extrabold text-slate-900">{formatDisplayNumber(sess.baseKgExact, 2)} kg ({sess.splitPercent}%)</span>
                        </div>
                        <div className="p-2.5 rounded-xl bg-teal-50 border border-teal-200">
                          <span className="block text-[10px] text-teal-800 font-semibold">{isMr ? 'अंतिम सत्र खाद्य' : 'Final Session Feed'}</span>
                          <span className="font-black text-teal-950">{formatDisplayNumber(sess.finalKgExact, 2)} kg</span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-slate-500 font-semibold">{isMr ? 'प्रस्तावित कृती:' : 'Proposed Action:'}</span>
                          <span className="font-black text-slate-900 text-right">{sess.proposedAction}</span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-snug">
                          {sess.obsRuleText || sess.explanation}
                        </p>
                      </div>

                      {isVannamei && sess.checkTray && sess.checkTray.isValid && (
                        <div className="p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-xs space-y-0.5">
                          <div className="flex items-center justify-between font-bold text-orange-950">
                            <span>{isMr ? 'चेक-ट्रे नमुना (प्रत्येक ट्रे):' : 'Check Tray Feed:'}</span>
                            <span>{formatDisplayNumber(sess.checkTray.trayFeedG, 2)} g / tray</span>
                          </div>
                          <div className="flex items-center justify-between text-[11px] text-orange-800">
                            <span>{sess.checkTray.trayRatePerKg} g/kg × {formatDisplayNumber(sess.finalKgExact, 2)} kg</span>
                            <span>{sess.checkTray.checkingInterval}</span>
                          </div>
                        </div>
                      )}

                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => setSelectedSession(sess.id)}
                          className="w-full min-h-[44px] py-2 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-900 font-bold text-xs border border-teal-200 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          <span>{isMr ? 'हे सक्रिय सत्र म्हणून निवडा' : 'Select This Session'}</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ============================================================== */}
          {/* DESKTOP / TABLET GRID (>= md): 4-col Crustacean / 2-col Finfish*/}
          {/* ============================================================== */}
          <div className={`hidden md:grid gap-3 ${isCrustacean ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2'}`}>
            {sessions.map((sess) => {
              const isSelected = selectedSession === sess.id;
              return (
                <div
                  key={sess.id}
                  onClick={() => setSelectedSession(sess.id)}
                  className={`rounded-2xl border-2 p-3.5 transition-all flex flex-col justify-between space-y-2.5 cursor-pointer ${
                    isSelected
                      ? 'border-teal-600 bg-teal-50/50 shadow-sm'
                      : 'border-slate-200 bg-slate-50/40 hover:border-teal-300'
                  }`}
                >
                  <div className="space-y-2">
                    {/* Column Header */}
                    <div className="flex items-center justify-between gap-1 border-b border-slate-200/80 pb-2">
                      <span className="font-extrabold text-xs sm:text-sm text-slate-900 flex items-center gap-1">
                        {!isCrustacean && (sess.id === 'morning' ? <Sun className="w-4 h-4 text-amber-500" /> : <Moon className="w-4 h-4 text-sky-500" />)}
                        <span>{isCrustacean ? sess.time : sess.label}</span>
                      </span>
                      {isSelected && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-teal-600 text-white shrink-0">
                          {isMr ? 'सक्रिय' : 'Selected'}
                        </span>
                      )}
                    </div>

                    {renderObsBadge(sess)}

                    {/* Observation Selector */}
                    <div onClick={(e) => e.stopPropagation()}>
                      <label htmlFor={`desk-obs-${sess.id}`} className="block text-[11px] font-bold text-slate-600 mb-1">
                        {isMr ? 'निरीक्षण:' : 'Observation:'}
                      </label>
                      <select
                        id={`desk-obs-${sess.id}`}
                        value={sess.obsId}
                        onChange={(e) => onSessionObservationChange(sess.id, e.target.value)}
                        className="w-full min-h-[40px] px-2.5 py-1.5 rounded-xl bg-white border border-slate-300 text-slate-900 font-semibold text-xs focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
                      >
                        {obsOptions.map((o) => (
                          <option key={o.id} value={o.id}>
                            {isMr ? o.label_mr : o.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Rule & Adjustment % */}
                    <div className="text-[11px] space-y-1 bg-white p-2.5 rounded-xl border border-slate-200">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">{isMr ? 'मूळ:' : 'Baseline:'}</span>
                        <span className="font-bold text-slate-800">{formatDisplayNumber(sess.baseKgExact, 2)} kg</span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-500">{isMr ? 'बदल:' : 'Adjustment:'}</span>
                        <span className={`font-extrabold ${
                          sess.effectiveAdjPercent > 0 ? 'text-emerald-700' : sess.effectiveAdjPercent < 0 ? 'text-rose-700' : 'text-slate-600'
                        }`}>
                          {sess.effectiveAdjPercent !== 0 ? `${sess.effectiveAdjPercent > 0 ? '+' : ''}${sess.effectiveAdjPercent}%` : '0%'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-slate-100 pt-1">
                        <span className="font-bold text-slate-700">{isMr ? 'अंतिम:' : 'Final Feed:'}</span>
                        <span className="text-sm font-black text-teal-900">{formatDisplayNumber(sess.finalKgExact, 2)} kg</span>
                      </div>
                    </div>

                    {/* Proposed Action & Rule Note */}
                    <div className="text-[11px] bg-white p-2 rounded-xl border border-slate-200 space-y-0.5">
                      <span className="block text-[10px] font-bold text-slate-500 uppercase">{isMr ? 'प्रस्तावित कृती:' : 'Proposed Action'}</span>
                      <span className="block font-extrabold text-slate-900 break-words">{sess.proposedAction}</span>
                      {sess.obsRuleText && (
                        <span className="block text-[10px] text-slate-600 leading-snug">{sess.obsRuleText}</span>
                      )}
                    </div>
                  </div>

                  {/* Check Tray Directly Under Vannamei Crustacean Column (NEVER Finfish) */}
                  {isVannamei && (
                    <div className="p-2.5 rounded-xl bg-orange-50 border border-orange-200 text-xs">
                      <div className="flex items-center justify-between font-extrabold text-orange-950">
                        <span className="flex items-center gap-1">
                          <Scale className="w-3.5 h-3.5 text-orange-700" />
                          <span>{isMr ? 'चेक-ट्रे:' : 'Check Tray:'}</span>
                        </span>
                        <span>
                          {sess.checkTray && sess.checkTray.isValid
                            ? `${formatDisplayNumber(sess.checkTray.trayFeedG, 2)} g/tray`
                            : '—'}
                        </span>
                      </div>
                      {sess.checkTray && sess.checkTray.isValid && (
                        <span className="block text-[10px] text-orange-800 mt-0.5">
                          {sess.checkTray.trayRatePerKg} g/kg • {sess.checkTray.checkingInterval}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* ============================================================== */}
          {/* SELECTED SESSION PLAN (Directly below session comparison)      */}
          {/* ============================================================== */}
          {selectedSessionData && (
            <div className="p-3.5 sm:p-4 rounded-2xl bg-gradient-to-br from-teal-900 to-emerald-950 text-white space-y-2 shadow-sm">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-extrabold text-teal-200 flex items-center gap-1.5 uppercase tracking-wider">
                  <Clock className="w-4 h-4 text-amber-300" />
                  <span>{isMr ? 'निवडलेल्या सत्राचे वेळापत्रक:' : 'Selected Session Plan:'} {isCrustacean ? selectedSessionData.time : selectedSessionData.label}</span>
                </span>
                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-white/15 text-amber-200 border border-white/20">
                  {selectedSessionData.hierarchyName}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-1">
                <div className="bg-white/10 rounded-xl p-2.5">
                  <span className="block text-[10px] text-teal-200">{isMr ? 'सत्र मूळ प्रमाण:' : 'Allocated Baseline:'}</span>
                  <span className="text-base sm:text-lg font-extrabold text-white">
                    {formatDisplayNumber(selectedSessionData.baseKgExact, 2)} kg
                  </span>
                </div>
                <div className="bg-white/10 rounded-xl p-2.5">
                  <span className="block text-[10px] text-teal-200">{isMr ? 'अंतिम सत्र खाद्य:' : 'Final Session Feed:'}</span>
                  <span className="text-base sm:text-lg font-black text-amber-300">
                    {formatDisplayNumber(selectedSessionData.finalKgExact, 2)} kg
                  </span>
                </div>
                <div className="col-span-2 sm:col-span-1 bg-white/10 rounded-xl p-2.5">
                  <span className="block text-[10px] text-teal-200">{isMr ? 'प्रस्तावित कृती:' : 'Proposed Action:'}</span>
                  <span className="text-xs sm:text-sm font-extrabold text-white block truncate">
                    {selectedSessionData.proposedAction}
                  </span>
                </div>
              </div>

              {isVannamei && selectedSessionData.checkTray && selectedSessionData.checkTray.isValid && (
                <div className="text-[11px] text-orange-200 bg-black/20 rounded-xl px-3 py-2 flex items-center justify-between flex-wrap gap-1">
                  <span>
                    {isMr ? 'चेक-ट्रे नमुना (तळ्याच्या एकूण खाद्यात अतिरिक्त मोजले जात नाही):' : 'Check Tray Sample (not added to pond feed):'}
                  </span>
                  <strong className="text-orange-300">
                    {formatDisplayNumber(selectedSessionData.checkTray.trayFeedG, 2)} g/tray ({selectedSessionData.checkTray.trayRatePerKg} g/kg • {selectedSessionData.checkTray.checkingInterval})
                  </strong>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
