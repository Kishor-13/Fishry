import {
  calculateFeed,
  evaluateEnvironmentalOverrides,
  calculateVannameiCheckTray,
  calculateSessionFeedPlan,
  computeSessionFeedSchedule,
} from './src/services/calculationService.js';
import {
  FLOATING_FEED_OBSERVATIONS,
  FEEDING_TRAY_OBSERVATIONS,
} from './src/constants/speciesData.js';
import { calculateFeedDifference, calculateFcr } from './src/utils/calculations.js';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✓ [PASS] ${message}`);
    passed++;
  } else {
    console.error(`  ✗ [FAIL] ${message}`);
    failed++;
  }
}

console.log('================================================================');
console.log('FISHRY — PART 10 MASTER ACCEPTANCE SUITE (A–F + INVARIANTS)');
console.log('================================================================\n');

// =============================================================================
// PART 10.A — MANUAL FEEDING-RATE TESTS
// =============================================================================
console.log('▶ A. Manual Feeding-Rate Control & Vannamei > 120 Days');

// A1: Automatic rate vs Farmer Modified rate (2.5% -> 2.2%)
const ccAuto = calculateFeed({
  species: 'Common Carp',
  cultureStage: 'Grow-out',
  stocked: 10000,
  survivalPercent: 80,
  averageWeight: 500, // Biomass = 4000 kg
  feedPrice: 40,
});
assert(ccAuto.isValid === true, 'Common Carp Grow-out auto calculation valid');
assert(ccAuto.recommendedRate === 4.8, `System recommended rate exposed (${ccAuto.recommendedRate}%)`);
assert(ccAuto.rateSource === 'AUTOMATIC_RULE', 'Rate source is AUTOMATIC_RULE before override');

// Farmer changes rate to 2.2% and applies
const ccManual = calculateFeed({
  species: 'Common Carp',
  cultureStage: 'Grow-out',
  stocked: 10000,
  survivalPercent: 80,
  averageWeight: 500,
  feedPrice: 40,
  manualRate: 2.2,
});
assert(ccManual.isValid === true, 'Manual rate calculation valid');
assert(ccManual.feedingRate === 2.2, `Applied feeding rate updated to 2.2% (got ${ccManual.feedingRate}%)`);
assert(ccManual.recommendedRate === 4.8, 'System recommended rate remains preserved alongside manual override');
assert(ccManual.rateSource === 'FARMER_ENTERED' && ccManual.feedingMode === 'MANUAL', 'Rate clearly identified as FARMER_ENTERED / MANUAL');
assert(ccManual.dailyFeed === 88, `Daily feed recalculated using 2.2%: 4000 * 2.2% = 88 kg (got ${ccManual.dailyFeed})`);

const ccSchedule = computeSessionFeedSchedule({
  dailyBaseFeed: ccManual.dailyFeed,
  speciesId: 'common_carp',
  isCrustacean: false,
});
assert(ccSchedule.sessions[0].baseKg === 44 && ccSchedule.sessions[1].baseKg === 44, 'Session baselines recalculated to 44 kg each');

// A2: Vannamei beyond 120 days (e.g., DOC 125)
const van125NoManual = calculateFeed({
  species: 'Vannamei shrimp',
  cultureStage: 'Grow-out',
  cultureAge: 125,
  stocked: 50000,
  survivalPercent: 85,
  averageWeight: 26,
});
assert(van125NoManual.isValid === false && van125NoManual.requiresManualRate === true, 'Vannamei DOC 125 without manual rate prompts manual entry');
assert(van125NoManual.recommendedRate === null, 'No invented automatic rate for DOC > 120');
assert(van125NoManual.biomass === 1105, `Biomass still calculated at DOC 125: 1105 kg (got ${van125NoManual.biomass})`);
assert(van125NoManual.message.includes('Please enter a feeding rate manually'), 'Displays clear manual rate guidance message');

const van125WithManual = calculateFeed({
  species: 'Vannamei shrimp',
  cultureStage: 'Grow-out',
  cultureAge: 125,
  stocked: 50000,
  survivalPercent: 85,
  averageWeight: 26,
  manualRate: 1.8,
  feedPrice: 65,
});
assert(van125WithManual.isValid === true, 'Vannamei DOC 125 calculates when manual rate is entered');
assert(van125WithManual.feedingRate === 1.8 && van125WithManual.rateSource === 'FARMER_ENTERED', 'Uses farmer-entered 1.8% rate');
assert(van125WithManual.dailyFeed === 19.89, `DOC 125 daily feed = 1105 * 1.8% = 19.89 kg (got ${van125WithManual.dailyFeed})`);

// =============================================================================
// PART 10.B — SESSION INDEPENDENCE TESTS
// =============================================================================
console.log('\n▶ B. Strict Session Independence & No Carryover');

// B1: calculateSessionFeedPlan never automatically carries over previousObservation
const noCarryPlan = calculateSessionFeedPlan({
  dailyBaseFeed: 20,
  speciesId: 'rohu',
  session: 'morning',
  previousObservation: { proposed_adjustment_percent: -50, observation: 'Leftover' },
  currentObservation: null,
});
assert(noCarryPlan.proposedQuantity === 10 && noCarryPlan.activeAdjustmentPercent === 0, 'Previous observation NEVER carries over automatically');

// B2: Morning observation affects morning ONLY; evening stays at baseline
const finObsSched = computeSessionFeedSchedule({
  dailyBaseFeed: 20,
  speciesId: 'rohu',
  isCrustacean: false,
  observationMethod: 'floating_feed',
  sessionObservations: { morning: 'cleared_under_10min', evening: 'none' },
});
assert(finObsSched.sessions[0].finalKg === 11, `Morning +10% -> 11 kg (got ${finObsSched.sessions[0].finalKg})`);
assert(finObsSched.sessions[1].finalKg === 10, `Evening untouched baseline -> 10 kg (got ${finObsSched.sessions[1].finalKg})`);

// B3: Crustacean 4 independent observations on 10 kg daily feed (2.5 kg baseline each)
const crustSched = computeSessionFeedSchedule({
  dailyBaseFeed: 10,
  speciesId: 'vannamei',
  isCrustacean: true,
  isVannamei: true,
  averageWeightG: 10,
  sessionObservations: {
    '7_am': 'consumed',           // +7.5% -> 2.6875 kg
    '11_am': 'none',              // 0%    -> 2.5 kg
    '4_pm': 'small_remaining',    // -15%  -> 2.125 kg
    '8_pm': 'moderate_remaining', // -40%  -> 1.5 kg
  },
});
assert(Math.abs(crustSched.sessions[0].finalKgExact - 2.6875) < 1e-6, '7 AM calculated independently (+7.5%)');
assert(crustSched.sessions[1].finalKgExact === 2.5, '11 AM retains original 2.5 kg baseline');
assert(Math.abs(crustSched.sessions[2].finalKgExact - 2.125) < 1e-6, '4 PM calculated independently (-15%)');
assert(Math.abs(crustSched.sessions[3].finalKgExact - 1.5) < 1e-6, '8 PM calculated independently (-40%)');

// B4: Explicit Apply-to-all with individual override clearly flagged
const commonSched = computeSessionFeedSchedule({
  dailyBaseFeed: 10,
  speciesId: 'vannamei',
  isCrustacean: true,
  isVannamei: true,
  averageWeightG: 10,
  applyObsToAllSessions: true,
  commonObservationId: 'small_remaining',
  sessionObservations: {
    '7_am': 'small_remaining',
    '11_am': 'large_remaining', // individual override!
    '4_pm': 'small_remaining',
    '8_pm': 'small_remaining',
  },
});
assert(commonSched.sessions[0].isUsingCommonObs && !commonSched.sessions[0].isIndividualOverride, '7 AM flagged as Common Observation');
assert(commonSched.sessions[1].isIndividualOverride && commonSched.sessions[1].finalKgExact === 0, '11 AM flagged as Individual Override -> 0 kg');
assert(commonSched.sessions[2].finalKgExact === 2.125 && commonSched.sessions[3].finalKgExact === 2.125, '4 PM & 8 PM independently calculated from 2.5 kg baseline (-15% = 2.125 kg)');

// =============================================================================
// PART 10.C — ENVIRONMENTAL OVERRIDE TESTS
// =============================================================================
console.log('\n▶ C. Environmental Overrides & Restoration');

const envStressEval = evaluateEnvironmentalOverrides({
  speciesId: 'vannamei',
  dissolvedOxygen: '4.2', // 3.0–5.0 mg/L stress -> -35%
});
assert(envStressEval.hasOverride && envStressEval.reductionPercent === 35, 'DO 4.2 mg/L triggers existing 35% reduction rule');

// Apply to specific session ('7_am' only)
const envSingleSession = computeSessionFeedSchedule({
  dailyBaseFeed: 10,
  speciesId: 'vannamei',
  isCrustacean: true,
  isVannamei: true,
  averageWeightG: 10,
  appliedEnvOverride: { active: true, scope: '7_am', evalResult: envStressEval },
});
assert(envSingleSession.sessions[0].finalKgExact === 1.625, '7 AM reduced by 35%: 2.5 * 0.65 = 1.625 kg');
assert(envSingleSession.sessions[1].finalKgExact === 2.5, '11 AM unaffected when override scoped to 7 AM');
assert(envSingleSession.finalDailyFeedExact === 9.125, `Daily feed updates accurately: 1.625 + 2.5*3 = 9.125 kg (got ${envSingleSession.finalDailyFeedExact})`);

// Advisory-only guidance (post-handling) must NOT silently reduce numerical feed
const envAdvisoryEval = evaluateEnvironmentalOverrides({
  speciesId: 'rohu',
  handlingCondition: 'recently_netted',
});
const envAdvisorySched = computeSessionFeedSchedule({
  dailyBaseFeed: 20,
  speciesId: 'rohu',
  isCrustacean: false,
  appliedEnvOverride: { active: true, scope: 'all', evalResult: envAdvisoryEval },
});
assert(envAdvisorySched.sessions[0].isEnvAdvisory === true && envAdvisorySched.finalDailyFeedExact === 20, 'Post-handling advisory guidance preserved without distorting numeric daily total');

// Remove override -> restores exact baselines (no lingering or double adjustments)
const envRemovedSched = computeSessionFeedSchedule({
  dailyBaseFeed: 10,
  speciesId: 'vannamei',
  isCrustacean: true,
  isVannamei: true,
  averageWeightG: 10,
  appliedEnvOverride: null,
});
assert(envRemovedSched.finalDailyFeedExact === 10 && envRemovedSched.affectedSessionsCount === 0, 'Removing environmental override restores exact baseline total');

// =============================================================================
// PART 10.D — DAILY FEED RECALCULATION TESTS (Prompt Part 5 Examples)
// =============================================================================
console.log('\n▶ D. Final Adjusted Daily Feed = Sum of Final Sessions');

// Prompt Example 1: 10 kg daily -> 7 AM adjusted by -40% (moderate_remaining: 2.5 -> 1.5 kg)
const ex1 = computeSessionFeedSchedule({
  dailyBaseFeed: 10,
  speciesId: 'vannamei',
  isCrustacean: true,
  isVannamei: true,
  averageWeightG: 10,
  sessionObservations: { '7_am': 'moderate_remaining' }, // -40% on 2.5 = 1.5 kg
});
assert(ex1.originalDailyFeedExact === 10, 'Example 1 original daily feed = 10 kg');
assert(ex1.sessions[0].finalKgExact === 1.5, 'Example 1 7 AM = 1.5 kg');
assert(ex1.finalDailyFeedExact === 9, `Example 1 final daily feed = 1.5 + 2.5 + 2.5 + 2.5 = 9 kg (got ${ex1.finalDailyFeedExact})`);
assert(ex1.dailyDifferenceExact === -1, 'Example 1 difference = -1 kg');
assert(ex1.affectedSessionsCount === 1, 'Example 1 affected sessions count = 1');

// =============================================================================
// PART 10.E & F — VANNAMEI 11.63 KG & CHECK TRAY TESTS
// =============================================================================
console.log('\n▶ E & F. Vannamei 11.63 kg Allocation & Check Tray Precision');

const van1163 = computeSessionFeedSchedule({
  dailyBaseFeed: 11.63,
  speciesId: 'vannamei',
  isCrustacean: true,
  isVannamei: true,
  averageWeightG: 10, // 3.0 g/kg tray rate
});
assert(Math.abs(van1163.sessions[0].baseKgExact - 2.9075) < 1e-9, 'Internal precision preserved (11.63 / 4 = 2.9075 kg exact)');
assert(van1163.finalDailyFeedExact === 11.63, `Sum of 4 exact session baselines equals 11.63 kg with zero cumulative rounding drift (got ${van1163.finalDailyFeedExact})`);

const exactTrayExample = calculateVannameiCheckTray(2.91, 10.0);
assert(exactTrayExample.trayFeedG === 8.73, `Check Tray for 2.91 kg @ 3 g/kg = 8.73 g/tray (got ${exactTrayExample.trayFeedG})`);
assert(exactTrayExample.isMonitoringSampleOnly === true, 'Check Tray marked as monitoring sample only');

// Check Tray excluded for Freshwater Prawn and Finfish
const prawnSched = computeSessionFeedSchedule({
  dailyBaseFeed: 8,
  speciesId: 'freshwater_prawn',
  isCrustacean: true,
  isVannamei: false,
  isFreshwaterPrawn: true,
  averageWeightG: 25,
  sessionObservations: { '7_am': 'consumed' },
});
assert(prawnSched.sessions[0].checkTray === null, 'Freshwater Prawn does NOT calculate Check Tray');
assert(prawnSched.sessions[0].obsAdjPercent === 0, 'Freshwater Prawn does NOT reuse Vannamei percentage adjustment');

const finSched = computeSessionFeedSchedule({
  dailyBaseFeed: 20,
  speciesId: 'rohu',
  isCrustacean: false,
  isVannamei: false,
  averageWeightG: 50,
});
assert(finSched.sessions[0].checkTray === null && finSched.sessions[1].checkTray === null, 'Finfish sessions never compute Check Tray');

// FCR uses actual feed, never check tray or calculated
const fcrCheck = calculateFcr(1500, 100, 1100);
assert(fcrCheck.isValid && fcrCheck.fcr === 1.5, 'FCR uses actual feed input / net gain');

const acctCheck = calculateFeedDifference(3.0, van1163.sessions[0].baseKgExact, 65);
assert(Math.abs(acctCheck.differenceKg - 0.092) <= 0.001, `Accountability compares actual vs exact session allocation (${acctCheck.differenceKg})`);

console.log('\n================================================================');
console.log(`PART 10 MASTER SUITE: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');
if (failed > 0) process.exit(1);
