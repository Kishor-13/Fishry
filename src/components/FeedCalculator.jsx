import React, { useState, useEffect, useMemo } from 'react';
import {
  Calculator,
  Fish,
  Scale,
  Info,
  AlertTriangle,
  CheckCircle2,
  Save,
  RotateCcw,
  Waves,
  Home,
  ArrowRight,
  Calendar,
  Sliders,
  Clock,
  ChevronDown,
  ChevronUp,
  AlertCircle,
} from 'lucide-react';
import {
  SPECIES_LIST,
  CULTURE_STAGES,
  IMC_REARING_PERIODS,
  IMC_GROWOUT_PHASES,
  VANNAMEI_FEEDING_SCHEDULE,
  FRESHWATER_PRAWN_STAGES,
  getSpeciesDefaultObservationMethod,
} from '../constants/speciesData';
import {
  calculateFeed,
  evaluateEnvironmentalOverrides,
  computeSessionFeedSchedule,
} from '../services/calculationService';
import { calculateFeedDifference } from '../utils/calculations';
import { formatDisplayNumber } from '../lib/ruleEngine';
import { translations } from '../lib/translations';

import FeedingRateSection from './calculator/FeedingRateSection';
import SessionFeedSection from './calculator/SessionFeedSection';
import EnvironmentalOverrideSection from './calculator/EnvironmentalOverrideSection';
import DailyFeedSummaryCard from './calculator/DailyFeedSummaryCard';

export default function FeedCalculator({
  lang,
  rulesList,
  ponds = [],
  initialPondId = null,
  onSaveRecord,
  onNavigateToDashboard,
  onNavigateToHistory,
}) {
  const t = translations[lang] || translations.en;
  const isMr = lang === 'mr';

  // Step 1: Farm & Species Inputs
  const [selectedPondId, setSelectedPondId] = useState(initialPondId || '');
  const [selectedSpeciesId, setSelectedSpeciesId] = useState('rohu');
  const [cultureStage, setCultureStage] = useState('Rearing');
  const [rearingPeriod, setRearingPeriod] = useState('month_1');
  const [growoutPhase, setGrowoutPhase] = useState('initial');
  const [stocked, setStocked] = useState('');
  const [survivalPercent, setSurvivalPercent] = useState('85');
  const [averageWeight, setAverageWeight] = useState('');
  const [feedPrice, setFeedPrice] = useState('40');
  const [cultureMonth, setCultureMonth] = useState('1');
  const [cultureAge, setCultureAge] = useState('30');
  const [feedType, setFeedType] = useState('pellet');
  const [showBiomassDetails, setShowBiomassDetails] = useState(false);

  // Step 2: Explicit Feeding Rate Control (Part 1: Draft vs Applied Manual Rate)
  const [rateDraft, setRateDraft] = useState('');
  const [appliedManualRate, setAppliedManualRate] = useState('');

  // Step 3: Strictly Independent Session-Wise Observation State (Parts 2 & 3)
  const [selectedSession, setSelectedSession] = useState('morning');
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [observationMethod, setObservationMethod] = useState(() => getSpeciesDefaultObservationMethod('rohu'));
  const [sessionObservations, setSessionObservations] = useState({});
  const [applyObsToAllSessions, setApplyObsToAllSessions] = useState(false);
  const [commonObservationId, setCommonObservationId] = useState('none');
  const [commonCarpMudObscured, setCommonCarpMudObscured] = useState(false);
  const [magurDelayedInspection, setMagurDelayedInspection] = useState(false);

  // Vannamei Check-Tray biological indicators (optional notes)
  const [vannameiFaecalLength, setVannameiFaecalLength] = useState('short');
  const [vannameiFaecalColour, setVannameiFaecalColour] = useState('feed_coloured');
  const [vannameiSandPresent, setVannameiSandPresent] = useState(false);

  // Step 4: Environmental Overrides State (Part 4: Pending inputs vs Confirmed Applied Override)
  const [dissolvedOxygen, setDissolvedOxygen] = useState('');
  const [isFishPiping, setIsFishPiping] = useState(false);
  const [waterTemperature, setWaterTemperature] = useState('');
  const [weatherCondition, setWeatherCondition] = useState('normal');
  const [handlingCondition, setHandlingCondition] = useState('none');
  const [isChemicalTreatment, setIsChemicalTreatment] = useState(false);
  const [criticalConditions, setCriticalConditions] = useState([]);
  const [envScope, setEnvScope] = useState('all'); // 'all' or specific sessionId
  const [appliedEnvOverride, setAppliedEnvOverride] = useState(null); // { active: true, scope, evalResult }

  // Step 6: Feed Accountability State (Part 6 & 9)
  const [confirmedFeed, setConfirmedFeed] = useState('');
  const [isConfirmedManuallySet, setIsConfirmedManuallySet] = useState(false);
  const [actualFeed, setActualFeed] = useState('');
  const [differenceReason, setDifferenceReason] = useState('');

  // Save & modal state
  const [isSaved, setIsSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedModalInfo, setSavedModalInfo] = useState(null);

  // Species flags
  const currentSpeciesObj = useMemo(() => {
    return SPECIES_LIST.find((s) => s.id === selectedSpeciesId) || SPECIES_LIST[0];
  }, [selectedSpeciesId]);

  const isIMC = currentSpeciesObj.category === 'IMC';
  const isNursery = cultureStage === 'Nursery';
  const isIMCNursery = isIMC && isNursery;
  const isIMCRearing = isIMC && cultureStage === 'Rearing';
  const isIMCGrowout = isIMC && cultureStage === 'Grow-out';
  const isMagur = currentSpeciesObj.id === 'magur';
  const isGrassCarp = currentSpeciesObj.id === 'grass_carp';
  const isCustomSpecies = currentSpeciesObj.id === 'custom';
  const isVannamei = currentSpeciesObj.id === 'vannamei';
  const isFreshwaterPrawn = currentSpeciesObj.id === 'freshwater_prawn';
  const isCrustacean = Boolean(currentSpeciesObj.isCrustacean || isVannamei || isFreshwaterPrawn);

  // Auto-load initial pond if passed from Pond Management
  useEffect(() => {
    if (initialPondId && ponds && ponds.length > 0) {
      handlePondSelect(initialPondId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPondId, ponds]);

  const clearSessionAndOverrideState = (defaultSess) => {
    setSelectedSession(defaultSess);
    setSessionObservations({});
    setApplyObsToAllSessions(false);
    setCommonObservationId('none');
    setAppliedEnvOverride(null);
    setEnvScope('all');
    setCriticalConditions([]);
    setCommonCarpMudObscured(false);
    setMagurDelayedInspection(false);
    setIsConfirmedManuallySet(false);
    setConfirmedFeed('');
    setActualFeed('');
    setDifferenceReason('');
    setIsSaved(false);
  };

  // Handle Pond Selection
  const handlePondSelect = (pondId) => {
    setSelectedPondId(pondId);
    setIsSaved(false);
    if (!pondId) return;

    const p = ponds.find((item) => String(item.id) === String(pondId));
    if (p) {
      const matchedSpecies = SPECIES_LIST.find(
        (s) => s.name.toLowerCase() === (p.species || '').toLowerCase() || s.id === (p.species || '').toLowerCase()
      );
      if (matchedSpecies) {
        setSelectedSpeciesId(matchedSpecies.id);
        setObservationMethod(getSpeciesDefaultObservationMethod(matchedSpecies.id));
        const isCrust = Boolean(matchedSpecies.isCrustacean || matchedSpecies.id === 'vannamei' || matchedSpecies.id === 'freshwater_prawn');
        clearSessionAndOverrideState(isCrust ? '7_am' : 'morning');
      } else if (p.species) {
        setSelectedSpeciesId('custom');
        clearSessionAndOverrideState('morning');
      }

      if (p.culture_stage) setCultureStage(p.culture_stage);
      if (p.stocking_count) setStocked(String(p.stocking_count));
      if (p.survival_percent) setSurvivalPercent(String(p.survival_percent));
      if (p.average_weight_g) setAverageWeight(String(p.average_weight_g));
      setAppliedManualRate('');
      setRateDraft('');
    }
  };

  // Handle Species Change
  const handleSpeciesChange = (newSpeciesId) => {
    setSelectedSpeciesId(newSpeciesId);
    setAppliedManualRate('');
    setRateDraft('');
    setObservationMethod(getSpeciesDefaultObservationMethod(newSpeciesId));

    const newObj = SPECIES_LIST.find((s) => s.id === newSpeciesId);
    const isCrust = Boolean(newObj?.isCrustacean || newObj?.id === 'vannamei' || newObj?.id === 'freshwater_prawn');
    clearSessionAndOverrideState(isCrust ? '7_am' : 'morning');

    if (newObj?.id === 'vannamei') {
      setCultureStage('Grow-out');
      setCultureAge('30');
      setAverageWeight('3.1');
      setFeedPrice('65');
    } else if (newObj?.id === 'freshwater_prawn') {
      setCultureStage('Grow-out');
      setFeedType('pellet');
      setAverageWeight('25');
      setFeedPrice('55');
      setAppliedManualRate('3.5');
      setRateDraft('3.5');
    } else {
      if (newObj?.category === 'IMC' && cultureStage === 'Hatchery (Larvae)') {
        setCultureStage('Rearing');
      }
    }
  };

  // Handle Culture Stage Change
  const handleStageChange = (newStage) => {
    setCultureStage(newStage);
    setIsSaved(false);
    setIsConfirmedManuallySet(false);
    setConfirmedFeed('');
    setAppliedManualRate('');
    setRateDraft('');

    if (newStage === 'Nursery' && isIMC) {
      setAverageWeight('');
    } else if (newStage === 'Rearing' && isIMC) {
      setRearingPeriod('month_1');
    } else if (newStage === 'Grow-out' && isIMC) {
      setGrowoutPhase('initial');
    } else if (isFreshwaterPrawn) {
      if (newStage === 'Nursery (PL/Juveniles)') {
        setAppliedManualRate('15');
        setRateDraft('15');
      } else if (newStage === 'Broodstock') {
        setAppliedManualRate('2.0');
        setRateDraft('2.0');
      } else if (newStage === 'Grow-out') {
        setAppliedManualRate('3.5');
        setRateDraft('3.5');
      }
    }
  };

  // Handle Vannamei Culture Age Change
  const handleCultureAgeChange = (val) => {
    setCultureAge(val);
    const ageNum = Number(val);
    if (!isNaN(ageNum) && ageNum >= 1 && ageNum <= 120) {
      const scheduleItem = VANNAMEI_FEEDING_SCHEDULE.find((s) => ageNum >= s.min_day && ageNum <= s.max_day);
      if (scheduleItem && !scheduleItem.is_range && scheduleItem.ref_weight) {
        if (!averageWeight || averageWeight === '0.2' || averageWeight === '0.7' || averageWeight === '3.1' || averageWeight === '14.5') {
          setAverageWeight(String(scheduleItem.ref_weight));
        }
      }
    }
  };

  // Toggle Critical Pond Condition
  const toggleCriticalCondition = (conditionId) => {
    setCriticalConditions((prev) =>
      prev.includes(conditionId) ? prev.filter((id) => id !== conditionId) : [...prev, conditionId]
    );
  };

  // Baseline Calculation (Pure calculated daily feed without carryover or unconfirmed overrides)
  const calculationResult = useMemo(() => {
    return calculateFeed({
      species: currentSpeciesObj.name,
      isCustom: isCustomSpecies,
      cultureStage,
      rearingPeriod,
      growoutPhase,
      stocked,
      survivalPercent,
      averageWeight: isIMCNursery ? null : averageWeight,
      feedPrice,
      cultureMonth: currentSpeciesObj.needsMonth ? cultureMonth : null,
      manualRate: appliedManualRate,
      rulesList,
      cultureAge: isVannamei ? cultureAge : null,
      feedType,
      trayObservation: 'none',
      criticalConditions: [],
    });
  }, [
    currentSpeciesObj,
    isCustomSpecies,
    cultureStage,
    rearingPeriod,
    growoutPhase,
    stocked,
    survivalPercent,
    averageWeight,
    isIMCNursery,
    feedPrice,
    cultureMonth,
    appliedManualRate,
    rulesList,
    isVannamei,
    cultureAge,
    feedType,
  ]);

  // Keep draft feeding rate synced with recommended rate when no manual override is active
  useEffect(() => {
    if (!appliedManualRate && calculationResult?.recommendedRate !== null && calculationResult?.recommendedRate !== undefined) {
      setRateDraft(String(calculationResult.recommendedRate));
    }
  }, [calculationResult?.recommendedRate, appliedManualRate]);

  // Step 2 Handlers: Apply / Reset Rate
  const handleApplyRate = (newRateVal) => {
    const cleaned = String(newRateVal).trim();
    const num = Number(cleaned);
    if (!cleaned || isNaN(num) || num <= 0) return;
    setAppliedManualRate(cleaned);
    setRateDraft(cleaned);
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  const handleResetToAutoRate = () => {
    setAppliedManualRate('');
    if (calculationResult?.recommendedRate !== null && calculationResult?.recommendedRate !== undefined) {
      setRateDraft(String(calculationResult.recommendedRate));
    } else {
      setRateDraft('');
    }
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  // Step 3 Handlers: Strictly Independent Session Observations
  const handleToggleApplyObsToAll = (checked) => {
    setApplyObsToAllSessions(checked);
    const activeIds = (isCrustacean ? ['7_am', '11_am', '4_pm', '8_pm'] : ['morning', 'evening']);
    if (checked) {
      const initialCommon = (commonObservationId && commonObservationId !== 'none')
        ? commonObservationId
        : (sessionObservations[selectedSession] || 'none');
      setCommonObservationId(initialCommon);
      if (initialCommon !== 'none') {
        const nextMap = {};
        activeIds.forEach((id) => {
          nextMap[id] = initialCommon;
        });
        setSessionObservations(nextMap);
      }
    } else {
      setCommonObservationId('none');
    }
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  const handleCommonObservationChange = (obsId) => {
    setCommonObservationId(obsId);
    const activeIds = isCrustacean ? ['7_am', '11_am', '4_pm', '8_pm'] : ['morning', 'evening'];
    const nextMap = {};
    activeIds.forEach((id) => {
      nextMap[id] = obsId;
    });
    setSessionObservations(nextMap);
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  const handleSessionObservationChange = (sessId, obsId) => {
    setSessionObservations((prev) => ({
      ...prev,
      [sessId]: obsId,
    }));
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  // Step 4: Environmental Evaluation Preview (Explicit confirmation required before applying!)
  const pendingEnvEval = useMemo(() => {
    return evaluateEnvironmentalOverrides({
      species: currentSpeciesObj.name,
      speciesId: currentSpeciesObj.id,
      averageWeight: Number(averageWeight) || 0,
      biomass: calculationResult.biomass || 0,
      dissolvedOxygen,
      isFishPiping,
      waterTemperature,
      weatherCondition,
      handlingCondition,
      isChemicalTreatment,
      criticalConditions: isVannamei ? criticalConditions : [],
    });
  }, [
    currentSpeciesObj,
    averageWeight,
    calculationResult.biomass,
    dissolvedOxygen,
    isFishPiping,
    waterTemperature,
    weatherCondition,
    handlingCondition,
    isChemicalTreatment,
    isVannamei,
    criticalConditions,
  ]);

  const handleApplyEnvOverride = () => {
    if (!pendingEnvEval?.hasOverride) return;
    setAppliedEnvOverride({
      active: true,
      scope: envScope,
      evalResult: pendingEnvEval,
    });
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  const handleClearEnvOverride = () => {
    setAppliedEnvOverride(null);
    setDissolvedOxygen('');
    setIsFishPiping(false);
    setWaterTemperature('');
    setWeatherCondition('normal');
    setHandlingCondition('none');
    setIsChemicalTreatment(false);
    setCriticalConditions([]);
    setEnvScope('all');
    setIsConfirmedManuallySet(false);
    setIsSaved(false);
  };

  // Complete Session-Wise Schedule & Final Daily Summary (Parts 2–7)
  const scheduleResult = useMemo(() => {
    return computeSessionFeedSchedule({
      dailyBaseFeed: calculationResult.dailyFeed || 0,
      speciesId: currentSpeciesObj.id,
      isCrustacean,
      isVannamei,
      isFreshwaterPrawn,
      averageWeightG: Number(averageWeight) || 0,
      observationMethod,
      sessionObservations,
      applyObsToAllSessions,
      commonObservationId,
      appliedEnvOverride,
      lang,
    });
  }, [
    calculationResult.dailyFeed,
    currentSpeciesObj.id,
    isCrustacean,
    isVannamei,
    isFreshwaterPrawn,
    averageWeight,
    observationMethod,
    sessionObservations,
    applyObsToAllSessions,
    commonObservationId,
    appliedEnvOverride,
    lang,
  ]);

  const selectedSessionData = useMemo(() => {
    return scheduleResult.sessions.find((s) => s.id === selectedSession) || scheduleResult.sessions[0] || null;
  }, [scheduleResult.sessions, selectedSession]);

  // Synchronize Confirmed Feeding Quantity with Selected Session Final Feed unless manually overridden
  useEffect(() => {
    if (!isConfirmedManuallySet && calculationResult.isValid && selectedSessionData) {
      const roundedVal = Number(selectedSessionData.finalKgExact.toFixed(3));
      setConfirmedFeed(String(roundedVal));
    }
  }, [calculationResult.isValid, selectedSessionData, isConfirmedManuallySet]);

  // Reset saved toast when inputs change
  useEffect(() => {
    setIsSaved(false);
  }, [
    selectedSpeciesId,
    cultureStage,
    rearingPeriod,
    growoutPhase,
    stocked,
    survivalPercent,
    averageWeight,
    feedPrice,
    cultureMonth,
    appliedManualRate,
    cultureAge,
    selectedSession,
    sessionDate,
    observationMethod,
    sessionObservations,
    applyObsToAllSessions,
    appliedEnvOverride,
  ]);

  // Feed Accountability (strictly using selected session's allocated baseline, NOT daily total)
  const feedAccountability = useMemo(() => {
    const plannedSessionKg = selectedSessionData ? selectedSessionData.baseKgExact : 0;
    const actualFeedKg = actualFeed !== '' && !isNaN(Number(actualFeed)) && Number(actualFeed) >= 0
      ? Number(actualFeed)
      : null;
    const price = Number(feedPrice) || 0;

    if (actualFeedKg === null) {
      return {
        hasActual: false,
        actualFeedKg: null,
        calculatedFeedKg: plannedSessionKg,
        differenceKg: null,
        differencePercent: null,
        actualFeedCost: null,
      };
    }

    const diff = calculateFeedDifference(actualFeedKg, plannedSessionKg, price);
    return {
      hasActual: true,
      actualFeedKg,
      calculatedFeedKg: plannedSessionKg,
      ...diff,
    };
  }, [selectedSessionData, actualFeed, feedPrice]);

  // Quick Sample Preset Loaders
  const loadRohuRearingPreset = () => {
    setSelectedPondId('');
    setSelectedSpeciesId('rohu');
    setCultureStage('Rearing');
    setRearingPeriod('month_2');
    setStocked('10000');
    setSurvivalPercent('85');
    setAverageWeight('50');
    setFeedPrice('40');
    setAppliedManualRate('');
    setRateDraft('7');
    setObservationMethod('submerged_tray');
    handleClearEnvOverride();
    clearSessionAndOverrideState('morning');
  };

  const loadImcNurseryPreset = () => {
    setSelectedPondId('');
    setSelectedSpeciesId('rohu');
    setCultureStage('Nursery');
    setStocked('1200000');
    setSurvivalPercent('100');
    setAverageWeight('');
    setFeedPrice('40');
    setAppliedManualRate('400');
    setRateDraft('400');
    setObservationMethod('floating_feed');
    handleClearEnvOverride();
    clearSessionAndOverrideState('morning');
  };

  const loadVannameiPreset = () => {
    setSelectedPondId('');
    setSelectedSpeciesId('vannamei');
    setCultureStage('Grow-out');
    setCultureAge('30');
    setStocked('50000');
    setSurvivalPercent('85');
    setAverageWeight('3.1');
    setFeedPrice('65');
    setAppliedManualRate('');
    setRateDraft('5');
    setObservationMethod('vannamei_check_tray');
    handleClearEnvOverride();
    clearSessionAndOverrideState('7_am');
  };

  const loadFreshwaterPrawnPreset = () => {
    setSelectedPondId('');
    setSelectedSpeciesId('freshwater_prawn');
    setCultureStage('Grow-out');
    setStocked('10000');
    setSurvivalPercent('80');
    setAverageWeight('25');
    setFeedPrice('55');
    setFeedType('pellet');
    setAppliedManualRate('3.5');
    setRateDraft('3.5');
    setObservationMethod('prawn_feed_tray');
    handleClearEnvOverride();
    clearSessionAndOverrideState('7_am');
  };

  const loadCustomPreset = () => {
    setSelectedPondId('');
    setSelectedSpeciesId('custom');
    setCultureStage('Grow-out');
    setStocked('5000');
    setSurvivalPercent('90');
    setAverageWeight('100');
    setFeedPrice('40');
    setAppliedManualRate('3');
    setRateDraft('3');
    setObservationMethod('submerged_tray');
    handleClearEnvOverride();
    clearSessionAndOverrideState('morning');
  };

  const handleReset = () => {
    setSelectedPondId('');
    setSelectedSpeciesId('rohu');
    setCultureStage('Rearing');
    setRearingPeriod('month_1');
    setGrowoutPhase('initial');
    setStocked('');
    setSurvivalPercent('85');
    setAverageWeight('');
    setFeedPrice('40');
    setCultureMonth('1');
    setCultureAge('30');
    setFeedType('pellet');
    setAppliedManualRate('');
    setRateDraft('');
    setObservationMethod('submerged_tray');
    setVannameiFaecalLength('short');
    setVannameiFaecalColour('feed_coloured');
    setVannameiSandPresent(false);
    handleClearEnvOverride();
    clearSessionAndOverrideState('morning');
  };

  // Save Calculation Record
  const handleSave = async () => {
    if (!calculationResult.isValid || isSaving || !selectedSessionData) return;

    const selectedPondObj = ponds.find((p) => String(p.id) === String(selectedPondId));
    const plannedSessionKg = Number(selectedSessionData.baseKgExact.toFixed(3));
    const proposedSessionKg = Number(selectedSessionData.finalKgExact.toFixed(3));

    const finalConfirmedFeed = confirmedFeed !== '' && !isNaN(Number(confirmedFeed))
      ? Number(confirmedFeed)
      : proposedSessionKg;

    const finalActualFeed = (actualFeed !== '' && !isNaN(Number(actualFeed)) && Number(actualFeed) >= 0)
      ? Number(actualFeed)
      : null;

    const diffKg = finalActualFeed !== null
      ? Number((finalActualFeed - plannedSessionKg).toFixed(3))
      : null;

    const diffPercent = (finalActualFeed !== null && plannedSessionKg > 0)
      ? Number((((finalActualFeed - plannedSessionKg) / plannedSessionKg) * 100).toFixed(2))
      : null;

    const actualCost = finalActualFeed !== null
      ? Number((finalActualFeed * (Number(feedPrice) || 0)).toFixed(2))
      : null;

    setIsSaving(true);
    try {
      await onSaveRecord({
        species: currentSpeciesObj.name,
        scientific_name: currentSpeciesObj.scientific_name,
        culture_stage: cultureStage,
        culture_month: currentSpeciesObj.needsMonth ? Number(cultureMonth) : null,
        culture_age_days: isVannamei ? Number(cultureAge) : null,
        feed_type: isFreshwaterPrawn ? feedType : 'pellet',
        tray_observation: selectedSessionData.obsId || 'none',
        critical_conditions: isVannamei && appliedEnvOverride?.active ? criticalConditions : [],
        stocked: Number(stocked),
        survival_percent: Number(survivalPercent),
        average_weight: Number(averageWeight || 0),
        surviving_fish: calculationResult.survivingFish,
        feeding_rate: calculationResult.feedingRate,
        feeding_method: calculationResult.selectedRule?.feeding_method || calculationResult.feedingMethod || 'BIOMASS_PERCENT',
        rate_source: calculationResult.rateSource,
        rule_explanation: calculationResult.ruleExplanation,
        rule_explanation_mr: calculationResult.ruleExplanation_mr,
        biomass: calculationResult.biomass,
        daily_feed: calculationResult.dailyFeed,
        final_daily_feed: Number(scheduleResult.finalDailyFeedExact.toFixed(3)),
        morning_feed: calculationResult.morningFeed,
        evening_feed: calculationResult.eveningFeed,
        feed_price: Number(feedPrice) || 0,
        feed_cost: calculationResult.dailyFeedCost,
        rule_id: calculationResult.selectedRule?.id || null,
        pond_id: selectedPondId || null,
        pond_name: selectedPondObj ? selectedPondObj.name : '',

        // Session-wise details
        session: selectedSession,
        session_date: sessionDate,
        session_baseline_feed: plannedSessionKg,
        proposed_feed: proposedSessionKg,

        // Session observation & guidance
        observation_method: observationMethod,
        observation: selectedSessionData.obsId !== 'none' ? (selectedSessionData.obsRecord?.label || selectedSessionData.obsId) : '',
        proposed_adjustment_percent: selectedSessionData.effectiveAdjPercent || 0,
        observation_guidance: selectedSessionData.obsRuleText || '',
        observation_guidance_mr: selectedSessionData.obsRecord?.guidance_mr || '',
        mud_obscured: currentSpeciesObj.id === 'common_carp' ? commonCarpMudObscured : false,
        is_magur_delayed_inspection: currentSpeciesObj.id === 'magur' ? magurDelayedInspection : false,

        // Check-tray sample (strictly Vannamei only)
        check_tray_feed_g: isVannamei && selectedSessionData.checkTray?.isValid ? selectedSessionData.checkTray.trayFeedG : null,
        check_tray_rate_g_per_kg: isVannamei && selectedSessionData.checkTray?.isValid ? selectedSessionData.checkTray.trayRatePerKg : null,
        checking_interval_str: isVannamei && selectedSessionData.checkTray?.isValid ? selectedSessionData.checkTray.checkingInterval : '',
        faecal_length: isVannamei ? vannameiFaecalLength : '',
        faecal_colour: isVannamei ? vannameiFaecalColour : '',
        sand_present: isVannamei ? vannameiSandPresent : false,

        // Applied Environmental Override details
        dissolved_oxygen: dissolvedOxygen ? Number(dissolvedOxygen) : null,
        is_fish_piping: isFishPiping,
        water_temperature: waterTemperature ? Number(waterTemperature) : null,
        weather_condition: weatherCondition,
        handling_condition: handlingCondition,
        is_chemical_treatment: isChemicalTreatment,
        environmental_override_reason: selectedSessionData.envApplied
          ? (appliedEnvOverride?.evalResult?.reason || '')
          : '',

        // 3-Tier Feed Accountability
        calculated_feed: plannedSessionKg,
        confirmed_feed: finalConfirmedFeed,
        actual_feed: finalActualFeed,
        difference_kg: diffKg,
        difference_percent: diffPercent,
        actual_feed_cost: actualCost,
        difference_reason: differenceReason || '',
      });

      setIsSaved(true);
      setSavedModalInfo({
        pondName: selectedPondObj ? selectedPondObj.name : currentSpeciesObj.name,
        session: selectedSession,
        sessionLabel: isCrustacean ? selectedSessionData.time : selectedSessionData.label,
        sessionDate,
        dailyFeed: scheduleResult.finalDailyFeedExact,
        originalDailyFeed: scheduleResult.originalDailyFeedExact,
        sessionBaseFeed: plannedSessionKg,
        proposedFeed: proposedSessionKg,
        confirmedFeed: finalConfirmedFeed,
        actualFeed: finalActualFeed,
        differenceKg: diffKg,
        differencePercent: diffPercent,
        dailyCost: actualCost ?? (scheduleResult.finalDailyFeedExact * (Number(feedPrice) || 0)),
        species: currentSpeciesObj.name,
      });
      setTimeout(() => setIsSaved(false), 4000);
    } catch (err) {
      console.error('Error saving record:', err);
    } finally {
      setIsSaving(false);
    }
  };

  // Feeding Mode Badge Helper
  const renderFeedingModeBadge = (mode) => {
    if (mode === 'AUTOMATIC') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-300">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>{t.calculator.modeAutomatic || (isMr ? 'स्वयंचलित' : 'Automatic')}</span>
        </span>
      );
    }
    if (mode === 'REFERENCE_ASSUMPTION') {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-sky-50 text-sky-800 border border-sky-300">
          <span className="w-2 h-2 rounded-full bg-sky-500" />
          <span>{t.calculator.modeReference || (isMr ? 'संदर्भ / गृहीतक' : 'Reference')}</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
        <span className="w-2 h-2 rounded-full bg-amber-500" />
        <span>{t.calculator.modeManual || (isMr ? 'मॅन्युअल' : 'Manual')}</span>
      </span>
    );
  };

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-6 py-3 sm:py-6 space-y-4 sm:space-y-5 pb-32 md:pb-10 overflow-x-hidden">
      {/* Header & Quick Presets */}
      <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 flex items-center gap-2">
              <Calculator className="w-5 h-5 sm:w-6 sm:h-6 text-teal-600 shrink-0" />
              <span className="truncate">{t.calculator.title}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {t.tagline}
            </p>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="min-h-[40px] self-start sm:self-auto px-3 py-1.5 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{t.calculator.resetBtn}</span>
          </button>
        </div>

        {/* Example Presets Strip */}
        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-slate-100">
          <span className="text-[11px] font-bold text-slate-400 mr-1">
            {isMr ? 'उदाहरणे:' : 'Examples:'}
          </span>
          {[
            { label: isMr ? 'रोहू' : 'Rohu', fn: loadRohuRearingPreset, cls: 'bg-teal-50 text-teal-800 border-teal-200' },
            { label: isMr ? 'नर्सरी' : 'Nursery', fn: loadImcNurseryPreset, cls: 'bg-sky-50 text-sky-800 border-sky-200' },
            { label: isMr ? 'व्हॅनामेई' : 'Vannamei', fn: loadVannameiPreset, cls: 'bg-orange-50 text-orange-900 border-orange-200' },
            { label: isMr ? 'महा-कोळंबी' : 'Prawn (FAO)', fn: loadFreshwaterPrawnPreset, cls: 'bg-emerald-50 text-emerald-900 border-emerald-200' },
            { label: isMr ? 'सानुकूल' : 'Custom', fn: loadCustomPreset, cls: 'bg-amber-50 text-amber-900 border-amber-200' },
          ].map((btn) => (
            <button
              key={btn.label}
              type="button"
              onClick={btn.fn}
              className={`min-h-[36px] px-3 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${btn.cls}`}
            >
              {btn.label}
            </button>
          ))}
        </div>
      </div>

      {/* =================================================================== */}
      {/* STEP 1 & STEP 2 ROW (Stacked on Mobile, Balanced 2-col on Desktop)  */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* STEP 1: FARM AND SPECIES DETAILS */}
        <section className="lg:col-span-7 bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-5 border border-slate-200/90 shadow-card space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                1
              </span>
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-1.5 min-w-0">
                <Fish className="w-4 h-4 text-teal-600 shrink-0" />
                <span className="truncate">{isMr ? 'तळे व प्रजाती माहिती' : 'Farm & Species Details'}</span>
              </h3>
            </div>
            {currentSpeciesObj.scientific_name && (
              <span className="text-[11px] font-semibold italic text-teal-700 hidden sm:inline">
                {currentSpeciesObj.scientific_name}
              </span>
            )}
          </div>

          {/* Saved Pond Selector */}
          {ponds && ponds.length > 0 && (
            <div className="p-3 bg-sky-50/70 border border-sky-200 rounded-xl space-y-1.5">
              <label htmlFor="pondSelect" className="block text-xs font-extrabold text-sky-950 flex items-center gap-1.5">
                <Waves className="w-4 h-4 text-sky-600" />
                <span>{isMr ? 'नोंदवलेले तळे निवडा:' : 'Select Saved Pond (Optional):'}</span>
              </label>
              <select
                id="pondSelect"
                value={selectedPondId}
                onChange={(e) => handlePondSelect(e.target.value)}
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-white border border-sky-300 text-slate-900 font-bold text-xs sm:text-sm cursor-pointer"
              >
                <option value="">{isMr ? '-- तळे निवडा किंवा खाली माहिती भरा --' : '-- Choose Saved Pond or Enter Below --'}</option>
                {ponds.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.species || 'Fish'} • {formatDisplayNumber(p.stocking_count, 0)} • {p.average_weight_g || 0}g)
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Species & Stage */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="speciesSelect" className="block text-xs font-bold text-slate-800 mb-1">
                {t.calculator.speciesLabel} <span className="text-red-500">*</span>
              </label>
              <select
                id="speciesSelect"
                value={selectedSpeciesId}
                onChange={(e) => handleSpeciesChange(e.target.value)}
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                {SPECIES_LIST.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {isMr ? sp.name_mr : sp.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="cultureStageSelect" className="block text-xs font-bold text-slate-800 mb-1">
                {t.calculator.cultureStageLabel} <span className="text-red-500">*</span>
              </label>
              <select
                id="cultureStageSelect"
                value={cultureStage}
                onChange={(e) => handleStageChange(e.target.value)}
                className="w-full min-h-[44px] h-11 px-3 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-semibold text-xs sm:text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500 cursor-pointer"
              >
                {(isFreshwaterPrawn ? FRESHWATER_PRAWN_STAGES : CULTURE_STAGES).map((st) => (
                  <option key={st.id} value={st.id}>
                    {isMr ? st.name_mr : st.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Vannamei Culture Days (1–120+ with no blocking on >120) */}
          {isVannamei && (
            <div className="p-3 bg-orange-50/70 border border-orange-200 rounded-2xl space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label htmlFor="cultureAgeInput" className="text-xs font-bold text-orange-950 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-orange-600" />
                  <span>{isMr ? 'संवर्धन दिवस (DOC):' : 'Culture Age in Days (DOC):'} <span className="text-red-500">*</span></span>
                </label>
                <span className="text-[11px] font-semibold text-orange-800">
                  {isMr ? 'संदर्भ: १–१२० दिवस' : 'Schedule: 1–120 days'}
                </span>
              </div>
              <div className="relative">
                <input
                  id="cultureAgeInput"
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={cultureAge}
                  onChange={(e) => handleCultureAgeChange(e.target.value)}
                  placeholder="e.g. 30"
                  className="w-full min-h-[44px] h-11 px-3.5 pr-14 rounded-xl bg-white border border-orange-300 text-slate-900 font-bold text-base focus:outline-none focus:ring-2 focus:ring-orange-500"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-orange-700 pointer-events-none">
                  {isMr ? 'दिवस' : 'days'}
                </span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {['5', '14', '30', '60', '90', '120', '130'].map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => handleCultureAgeChange(val)}
                    className={`min-h-[34px] px-2.5 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      String(cultureAge) === val
                        ? 'bg-orange-600 text-white border-orange-700'
                        : 'bg-white text-orange-900 border-orange-200 hover:bg-orange-100'
                    }`}
                  >
                    D{val}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Freshwater Prawn Feed Type */}
          {isFreshwaterPrawn && (
            <div className="grid grid-cols-2 gap-2">
              {[
                { id: 'pellet', label: isMr ? 'गोळी खाद्य (Dry)' : 'Pellet Feed (Dry)' },
                { id: 'fresh', label: isMr ? 'ताजे खाद्य (Fresh)' : 'Fresh Feed (Moist)' },
              ].map((ft) => (
                <button
                  key={ft.id}
                  type="button"
                  onClick={() => setFeedType(ft.id)}
                  className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                    feedType === ft.id
                      ? 'bg-sky-600 text-white border-sky-700'
                      : 'bg-slate-50 text-slate-800 border-slate-300'
                  }`}
                >
                  {ft.label}
                </button>
              ))}
            </div>
          )}

          {/* IMC Rearing Period */}
          {isIMCRearing && (
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-700">{t.calculator.rearingPeriodLabel || (isMr ? 'रिअरिंग कालावधी:' : 'Rearing Period:')}</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {IMC_REARING_PERIODS.map((period) => (
                  <button
                    key={period.id}
                    type="button"
                    onClick={() => setRearingPeriod(period.id)}
                    className={`min-h-[44px] p-2.5 rounded-xl text-left border cursor-pointer ${
                      rearingPeriod === period.id
                        ? 'bg-sky-600 text-white border-sky-700'
                        : 'bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <span className="block text-xs font-extrabold">{isMr ? period.label_mr : period.label}</span>
                    <span className={`block text-[11px] ${rearingPeriod === period.id ? 'text-sky-100' : 'text-sky-700 font-bold'}`}>
                      {period.rate_min}–{period.rate_max}% BW
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* IMC Grow-out Phase */}
          {isIMCGrowout && (
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-700">{t.calculator.growoutPhaseLabel || (isMr ? 'ग्रो-आऊट टप्पा:' : 'Grow-out Phase:')}</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {IMC_GROWOUT_PHASES.map((phase) => (
                  <button
                    key={phase.id}
                    type="button"
                    onClick={() => setGrowoutPhase(phase.id)}
                    className={`min-h-[44px] p-2.5 rounded-xl text-left border cursor-pointer ${
                      growoutPhase === phase.id
                        ? 'bg-emerald-600 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    <span className="block text-xs font-extrabold">{isMr ? phase.label_mr : phase.label}</span>
                    <span className={`block text-[11px] ${growoutPhase === phase.id ? 'text-emerald-100' : 'text-emerald-700 font-bold'}`}>
                      {phase.rate_min}–{phase.rate_max}% BW
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Pangasius Culture Month */}
          {currentSpeciesObj.needsMonth && (
            <div className="space-y-1.5">
              <span className="block text-xs font-bold text-slate-700">{t.calculator.cultureMonthLabel}:</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { val: '1', label: isMr ? '१–२ महिने (५%)' : 'M 1–2 (5%)' },
                  { val: '3', label: isMr ? '३–५ महिने (३%)' : 'M 3–5 (3%)' },
                  { val: '6', label: isMr ? '६+ महिने (२%)' : 'M 6+ (2%)' },
                ].map((btn) => (
                  <button
                    key={btn.val}
                    type="button"
                    onClick={() => setCultureMonth(btn.val)}
                    className={`min-h-[44px] px-2 py-2 rounded-xl text-xs font-bold border cursor-pointer ${
                      cultureMonth === btn.val ? 'bg-sky-600 text-white border-sky-700' : 'bg-slate-50 text-slate-800 border-slate-200'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Stocked, Survival, Avg Weight, Feed Price */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="stockedInput" className="block text-xs font-bold text-slate-800 mb-1">
                {isIMCNursery
                  ? (isMr ? 'साठवणूक स्पॉन संख्या' : 'Spawn Stocked')
                  : isCrustacean
                  ? (isMr ? 'साठवणूक कोळंबी (PL)' : 'Shrimp/Prawn Stocked')
                  : t.calculator.stockedLabel} <span className="text-red-500">*</span>
              </label>
              <input
                id="stockedInput"
                type="number"
                inputMode="numeric"
                min="1"
                value={stocked}
                onChange={(e) => setStocked(e.target.value)}
                placeholder={isIMCNursery ? '1200000' : isVannamei ? '50000' : '10000'}
                className="w-full min-h-[44px] h-11 px-3.5 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            <div>
              <label htmlFor="survivalPercentInput" className="block text-xs font-bold text-slate-800 mb-1">
                {t.calculator.survivalLabel} <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <input
                  id="survivalPercentInput"
                  type="number"
                  inputMode="decimal"
                  min="1"
                  max="100"
                  step="0.5"
                  value={survivalPercent}
                  onChange={(e) => setSurvivalPercent(e.target.value)}
                  className="w-full min-h-[44px] h-11 px-3.5 pr-9 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 pointer-events-none">%</span>
              </div>
            </div>

            {!isIMCNursery && (
              <div>
                <label htmlFor="averageWeightInput" className="block text-xs font-bold text-slate-800 mb-1">
                  {isCrustacean ? (isMr ? 'सरासरी वजन (ग्रॅम)' : 'Avg Shrimp/Prawn Weight (g)') : t.calculator.weightLabel} <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <input
                    id="averageWeightInput"
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="0.1"
                    value={averageWeight}
                    onChange={(e) => setAverageWeight(e.target.value)}
                    placeholder={isVannamei ? '3.1' : '50'}
                    className="w-full min-h-[44px] h-11 px-3.5 pr-10 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500 pointer-events-none">g</span>
                </div>
              </div>
            )}

            <div>
              <label htmlFor="feedPriceInput" className="block text-xs font-bold text-slate-800 mb-1">
                {t.calculator.feedPriceLabel}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-slate-400 pointer-events-none">₹</span>
                <input
                  id="feedPriceInput"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.5"
                  value={feedPrice}
                  onChange={(e) => setFeedPrice(e.target.value)}
                  className="w-full min-h-[44px] h-11 pl-7 pr-12 rounded-xl bg-slate-50 border border-slate-300 text-slate-900 font-bold text-base focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 pointer-events-none">/kg</span>
              </div>
            </div>
          </div>

          {/* Compact Live Biomass Summary & Expandable Formula */}
          {calculationResult.biomass > 0 && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <span className="text-slate-500">{isMr ? 'जिवंत संख्या:' : 'Surviving:'} </span>
                  <strong className="text-slate-900">{formatDisplayNumber(calculationResult.survivingFish, 0)}</strong>
                  <span className="mx-2 text-slate-300">|</span>
                  <span className="text-slate-500">{isMr ? 'एकूण बायोमास:' : 'Biomass:'} </span>
                  <strong className="text-teal-900">{formatDisplayNumber(calculationResult.biomass, 2)} kg</strong>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBiomassDetails(!showBiomassDetails)}
                  className="text-teal-700 font-bold flex items-center gap-1 cursor-pointer min-h-[32px]"
                >
                  <span>{isMr ? 'तपशील' : 'Details'}</span>
                  {showBiomassDetails ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                </button>
              </div>
              {showBiomassDetails && (
                <p className="text-[11px] text-slate-600 mt-2 pt-2 border-t border-slate-200">
                  {isMr ? calculationResult.biomassFormulaStr_mr || calculationResult.biomassConsideration_mr : calculationResult.biomassFormulaStr || calculationResult.biomassConsideration}
                </p>
              )}
            </div>
          )}
        </section>

        {/* STEP 2: FEEDING RATE & MANUAL ADJUSTMENT */}
        <div className="lg:col-span-5">
          <FeedingRateSection
            lang={lang}
            t={t}
            calculationResult={calculationResult}
            rateDraft={rateDraft}
            setRateDraft={setRateDraft}
            appliedManualRate={appliedManualRate}
            onApplyRate={handleApplyRate}
            onResetToAuto={handleResetToAutoRate}
            isVannamei={isVannamei}
            cultureAge={cultureAge}
            isFreshwaterPrawn={isFreshwaterPrawn}
            cultureStage={cultureStage}
            isIMCNursery={isIMCNursery}
            renderFeedingModeBadge={renderFeedingModeBadge}
          />
        </div>
      </div>

      {/* =================================================================== */}
      {/* STEP 3: SESSION-WISE FEEDING PLAN (Full width for 4-col readability) */}
      {/* =================================================================== */}
      <SessionFeedSection
        lang={lang}
        t={t}
        isCrustacean={isCrustacean}
        isVannamei={isVannamei}
        isFreshwaterPrawn={isFreshwaterPrawn}
        isMagur={isMagur}
        currentSpeciesObj={currentSpeciesObj}
        sessionDate={sessionDate}
        setSessionDate={setSessionDate}
        selectedSession={selectedSession}
        setSelectedSession={setSelectedSession}
        observationMethod={observationMethod}
        setObservationMethod={setObservationMethod}
        applyObsToAllSessions={applyObsToAllSessions}
        onToggleApplyObsToAll={handleToggleApplyObsToAll}
        commonObservationId={commonObservationId}
        onCommonObservationChange={handleCommonObservationChange}
        onSessionObservationChange={handleSessionObservationChange}
        commonCarpMudObscured={commonCarpMudObscured}
        setCommonCarpMudObscured={setCommonCarpMudObscured}
        magurDelayedInspection={magurDelayedInspection}
        setMagurDelayedInspection={setMagurDelayedInspection}
        scheduleResult={scheduleResult}
        selectedSessionData={selectedSessionData}
        isCalculationValid={calculationResult.isValid}
      />

      {/* =================================================================== */}
      {/* STEP 4 & STEP 5: ENVIRONMENTAL OVERRIDES + DAILY SUMMARY            */}
      {/* =================================================================== */}
      <EnvironmentalOverrideSection
        lang={lang}
        t={t}
        isVannamei={isVannamei}
        isCrustacean={isCrustacean}
        dissolvedOxygen={dissolvedOxygen}
        setDissolvedOxygen={setDissolvedOxygen}
        isFishPiping={isFishPiping}
        setIsFishPiping={setIsFishPiping}
        waterTemperature={waterTemperature}
        setWaterTemperature={setWaterTemperature}
        weatherCondition={weatherCondition}
        setWeatherCondition={setWeatherCondition}
        handlingCondition={handlingCondition}
        setHandlingCondition={setHandlingCondition}
        isChemicalTreatment={isChemicalTreatment}
        setIsChemicalTreatment={setIsChemicalTreatment}
        criticalConditions={criticalConditions}
        toggleCriticalCondition={toggleCriticalCondition}
        envScope={envScope}
        setEnvScope={setEnvScope}
        pendingEnvEval={pendingEnvEval}
        appliedEnvOverride={appliedEnvOverride}
        onApplyEnvOverride={handleApplyEnvOverride}
        onClearEnvOverride={handleClearEnvOverride}
        scheduleResult={scheduleResult}
        vannameiFaecalLength={vannameiFaecalLength}
        setVannameiFaecalLength={setVannameiFaecalLength}
        vannameiFaecalColour={vannameiFaecalColour}
        setVannameiFaecalColour={setVannameiFaecalColour}
        vannameiSandPresent={vannameiSandPresent}
        setVannameiSandPresent={setVannameiSandPresent}
      />

      <DailyFeedSummaryCard
        lang={lang}
        t={t}
        scheduleResult={scheduleResult}
        feedPrice={feedPrice}
        isCalculationValid={calculationResult.isValid}
        isVannamei={isVannamei}
      />

      {/* =================================================================== */}
      {/* STEP 6: SAVE FEEDING PLAN & FEED ACCOUNTABILITY                     */}
      {/* =================================================================== */}
      {calculationResult.isValid && selectedSessionData && (
        <section className="bg-white rounded-2xl sm:rounded-3xl p-4 sm:p-6 border-2 border-teal-600/30 shadow-card space-y-4">
          <div className="border-b border-slate-100 pb-3 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                6
              </span>
              <h3 className="font-extrabold text-slate-900 text-sm sm:text-base flex items-center gap-1.5">
                <Scale className="w-4 h-4 text-teal-700 shrink-0" />
                <span>{t.feedTracking?.title || (isMr ? 'खाद्य जबाबदारी व योजना जतन करा' : 'Feed Accountability & Save Plan')}</span>
              </h3>
            </div>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 border border-teal-200">
              {isCrustacean ? selectedSessionData.time : selectedSessionData.label}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {/* Tier 1: Calculated Session Baseline */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
              <span className="block text-xs font-bold text-slate-700">
                1. {isMr ? 'सत्र मूळ प्रमाण (गणना):' : 'Session Baseline Required:'}
              </span>
              <div className="text-2xl font-black text-slate-900">
                {formatDisplayNumber(selectedSessionData.baseKgExact, 2)} <span className="text-xs font-normal text-slate-500">kg</span>
              </div>
              <span className="block text-[11px] text-slate-500">
                {isMr ? 'समायोजित दैनिक एकूण:' : 'Adjusted Daily Total:'} {formatDisplayNumber(scheduleResult.finalDailyFeedExact, 2)} kg
              </span>
            </div>

            {/* Tier 2: Farmer Confirmed Quantity */}
            <div className="p-3.5 bg-teal-50/60 rounded-2xl border border-teal-200 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="confirmedFeedInput" className="font-bold text-teal-950">
                  2. {t.feedTracking?.confirmedQuantity || (isMr ? 'निश्चित केलेले प्रमाण:' : 'Confirmed Quantity:')}
                </label>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-white text-teal-700 border border-teal-200">
                  {isConfirmedManuallySet ? (isMr ? 'बदललेले' : 'Custom') : (isMr ? 'शिफारस' : 'Recommended')}
                </span>
              </div>
              <div className="relative">
                <input
                  id="confirmedFeedInput"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={confirmedFeed}
                  onChange={(e) => {
                    setConfirmedFeed(e.target.value);
                    setIsConfirmedManuallySet(true);
                  }}
                  className="w-full min-h-[44px] h-11 px-3 pr-10 rounded-xl bg-white border border-teal-300 text-slate-900 font-bold text-base focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-teal-700 pointer-events-none">kg</span>
              </div>
            </div>

            {/* Tier 3: Actual Feed Given */}
            <div className="p-3.5 bg-amber-50/70 rounded-2xl border border-amber-300 space-y-1.5">
              <label htmlFor="actualFeedInput" className="block text-xs font-extrabold text-amber-950">
                3. {t.feedTracking?.actualGiven || (isMr ? 'प्रत्यक्ष दिलेले खाद्य:' : 'Actual Feed Given (Post-feeding):')}
              </label>
              <div className="relative">
                <input
                  id="actualFeedInput"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  value={actualFeed}
                  onChange={(e) => setActualFeed(e.target.value)}
                  placeholder={`e.g. ${formatDisplayNumber(selectedSessionData.finalKgExact, 2)}`}
                  className="w-full min-h-[44px] h-11 px-3 pr-10 rounded-xl bg-white border-2 border-amber-400 text-slate-900 font-black text-base focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-amber-800 pointer-events-none">kg</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
                <button
                  type="button"
                  onClick={() => setActualFeed(String(confirmedFeed || Number(selectedSessionData.finalKgExact.toFixed(2))))}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer"
                >
                  = {isMr ? 'निश्चित' : 'Confirmed'} ({confirmedFeed || formatDisplayNumber(selectedSessionData.finalKgExact, 2)} kg)
                </button>
                <button
                  type="button"
                  onClick={() => setActualFeed(String(Number(selectedSessionData.baseKgExact.toFixed(3))))}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 cursor-pointer"
                >
                  = {isMr ? 'सत्र मूळ' : 'Session Base'} ({formatDisplayNumber(selectedSessionData.baseKgExact, 2)} kg)
                </button>
              </div>
            </div>
          </div>

          {/* Live Difference & Actual Cost */}
          {feedAccountability.hasActual && (
            <div className="p-3.5 bg-slate-900 text-white rounded-2xl grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
              <div>
                <span className="text-[11px] text-slate-400 block">{t.feedTracking?.difference || (isMr ? 'फरक:' : 'Difference:')}</span>
                <span className="text-lg font-black text-amber-300">
                  {feedAccountability.differenceKg >= 0 ? `+${feedAccountability.differenceKg}` : feedAccountability.differenceKg} kg
                  {feedAccountability.differencePercent !== null ? ` (${feedAccountability.differencePercent >= 0 ? '+' : ''}${feedAccountability.differencePercent}%)` : ''}
                </span>
              </div>
              <div>
                <span className="text-[11px] text-slate-400 block">{t.feedTracking?.actualCost || (isMr ? 'प्रत्यक्ष खर्च:' : 'Actual Feed Cost:')}</span>
                <span className="text-lg font-black text-emerald-400">
                  ₹{formatDisplayNumber(feedAccountability.actualFeedCost, 0)}
                </span>
              </div>
              <div>
                <input
                  type="text"
                  value={differenceReason}
                  onChange={(e) => setDifferenceReason(e.target.value)}
                  placeholder={isMr ? 'फरकाचे कारण (पर्यायी)' : 'Reason for difference (optional)'}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-white/10 border border-white/20 text-white placeholder-slate-400 text-xs"
                />
              </div>
            </div>
          )}

          {/* Save Button */}
          <button
            type="button"
            onClick={handleSave}
            disabled={!calculationResult.isValid || isSaving}
            className="w-full min-h-[48px] py-3.5 px-6 rounded-2xl font-extrabold text-sm sm:text-base bg-teal-600 hover:bg-teal-700 active:scale-99 text-white flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <Save className="w-5 h-5" />
            <span>{isSaving ? t.calculator.saving : t.calculator.saveToHistory}</span>
          </button>

          {isSaved && (
            <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-emerald-900 text-xs font-bold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t.calculator.savedSuccess}</span>
            </div>
          )}

          {/* Disclaimer */}
          <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl text-[11px] text-sky-900 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-sky-600 shrink-0 mt-0.5" />
            <p>{isMr ? calculationResult.generalWarning_mr : calculationResult.generalWarning}</p>
          </div>
        </section>
      )}

      {/* Incomplete Form Hint (when Step 1–2 isn't ready yet) */}
      {!calculationResult.isValid && calculationResult.message && (
        <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <p className="font-semibold">{isMr ? calculationResult.message_mr || calculationResult.message : calculationResult.message}</p>
        </div>
      )}

      {/* MOBILE STICKY SUMMARY BAR */}
      {calculationResult.isValid && selectedSessionData && (
        <div className="md:hidden fixed bottom-[57px] left-0 right-0 z-30 px-3 py-2 bg-gradient-to-r from-teal-950 via-teal-900 to-emerald-950 text-white shadow-2xl border-t border-teal-500/40 backdrop-blur-md">
          <div className="max-w-md mx-auto flex items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-[10px] uppercase font-bold text-teal-300 shrink-0">
                  {isMr ? 'दैनिक:' : 'Daily:'}
                </span>
                <span className="text-sm font-black text-amber-300 truncate">
                  {formatDisplayNumber(scheduleResult.finalDailyFeedExact, 2)} kg
                </span>
                <span className="text-teal-400">•</span>
                <span className="text-xs font-bold text-white truncate">
                  {isCrustacean ? selectedSessionData.time : (selectedSession === 'morning' ? (isMr ? 'सकाळ' : 'AM') : (isMr ? 'संध्याकाळ' : 'PM'))}: {formatDisplayNumber(selectedSessionData.finalKgExact, 2)} kg
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={isSaving}
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-extrabold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSaved ? (isMr ? 'जतन!' : 'Saved!') : (isMr ? 'जतन करा' : 'Save')}</span>
            </button>
          </div>
        </div>
      )}

      {/* SAVE SUCCESS MODAL */}
      {savedModalInfo && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4 text-center">
            <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <h3 className="text-lg font-extrabold text-slate-900">
                {isMr ? 'सत्र नोंद यशस्वीरित्या जतन झाली!' : 'Feed Plan Logged Successfully!'}
              </h3>
              <p className="text-xs text-slate-500 font-medium">
                {savedModalInfo.pondName} • {savedModalInfo.species} • <strong className="text-teal-700">{savedModalInfo.sessionLabel}</strong> ({savedModalInfo.sessionDate})
              </p>
            </div>
            <div className="bg-emerald-50/80 border border-emerald-200 rounded-2xl p-3.5 space-y-2 text-left text-xs">
              <div className="flex items-center justify-between border-b border-emerald-200/60 pb-1.5">
                <span className="text-slate-600">{isMr ? 'सत्र मूळ / अंतिम:' : 'Session Base / Proposed:'}</span>
                <span className="font-bold text-slate-900">
                  {formatDisplayNumber(savedModalInfo.sessionBaseFeed, 2)} kg → {formatDisplayNumber(savedModalInfo.proposedFeed, 2)} kg
                </span>
              </div>
              <div className="flex items-center justify-between border-b border-emerald-200/60 pb-1.5">
                <span className="text-slate-600">{isMr ? 'निश्चित प्रमाण:' : 'Confirmed:'}</span>
                <span className="font-extrabold text-teal-900">{formatDisplayNumber(savedModalInfo.confirmedFeed, 2)} kg</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-600">{isMr ? 'अंतिम दैनिक एकूण:' : 'Final Daily Total:'}</span>
                <span className="font-black text-emerald-900">{formatDisplayNumber(savedModalInfo.dailyFeed, 2)} kg</span>
              </div>
            </div>
            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => {
                  setSavedModalInfo(null);
                  if (onNavigateToDashboard) onNavigateToDashboard();
                }}
                className="w-full min-h-[44px] py-3 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>{isMr ? 'डॅशबोर्डवर जा' : 'Go to Dashboard'}</span>
                <ArrowRight className="w-4 h-4 ml-auto" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedModalInfo(null);
                  if (onNavigateToHistory) onNavigateToHistory();
                }}
                className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs flex items-center justify-center cursor-pointer"
              >
                <span>{isMr ? 'खाद्य इतिहास पहा' : 'View Feed History'}</span>
              </button>
              <button
                type="button"
                onClick={() => setSavedModalInfo(null)}
                className="min-h-[36px] py-1 text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                {isMr ? 'येथेच राहा' : 'Stay on Calculator'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
