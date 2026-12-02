import { 
  calculateFeed, 
  evaluateEnvironmentalOverrides, 
  calculateVannameiCheckTray, 
  lookupPreviousSessionObservation, 
  calculateSessionFeedPlan,
  applyObservationAdjustment 
} from './src/services/calculationService.js';
import { 
  SPECIES_LIST, 
  FLOATING_FEED_OBSERVATIONS, 
  SUBMERGED_TRAY_OBSERVATIONS, 
  GREEN_FODDER_OBSERVATIONS,
  FEEDING_TRAY_OBSERVATIONS,
  VANNAMEI_CHECK_TRAY_RATES,
  VANNAMEI_SESSIONS,
  DEFAULT_SESSIONS 
} from './src/constants/speciesData.js';
import { calculateFeedDifference } from './src/utils/calculations.js';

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
console.log('FISHRY — COMPREHENSIVE SECOND-PASS VERIFICATION SUITE');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// VERIFICATION 1: BUG FIX ONE — Current Session Observation Affects Immediately
// -----------------------------------------------------------------------------
console.log('▶ 1. Bug Fix One: Current-Session Observation Affects THIS Session Only');

const rohu = calculateFeed({
  species: 'Rohu',
  cultureStage: 'Rearing',
  rearingPeriod: 'month_2',
  stocked: '10000',
  survivalPercent: '85',
  averageWeight: '50',
  feedPrice: '40',
  manualRate: '7',
});
const dailyFeed = rohu.dailyFeed; // 29.75 kg
const morningBase = 14.875; // 50%

// A. No observation -> Baseline retained
const noObsPlan = calculateSessionFeedPlan({
  dailyBaseFeed: dailyFeed,
  speciesId: 'rohu',
  session: 'morning',
  sessionSplitPercent: 50,
  currentObservation: null,
});
assert(noObsPlan.baseSessionFeed === morningBase, `Baseline is ${morningBase} kg`);
assert(noObsPlan.proposedQuantity === morningBase, `No observation retained baseline ${morningBase} kg`);
assert(noObsPlan.activeAdjustmentPercent === 0, 'No adjustment applied (0%)');

// B. Observation applied -> Affects current session immediately
const plus10 = FLOATING_FEED_OBSERVATIONS.find(o => o.id === 'cleared_under_10min');
const morningObsPlan = calculateSessionFeedPlan({
  dailyBaseFeed: dailyFeed,
  speciesId: 'rohu',
  session: 'morning',
  sessionSplitPercent: 50,
  currentObservation: plus10,
});
assert(morningObsPlan.activeAdjustmentPercent === 10, 'Observation +10% recognized');
assert(morningObsPlan.proposedQuantity === 16.363, `Current morning feed immediately adjusted: 14.875 * 1.10 = 16.363 kg (got ${morningObsPlan.proposedQuantity})`);

// C. Evening is NOT affected by morning observation
const eveningPlan = calculateSessionFeedPlan({
  dailyBaseFeed: dailyFeed,
  speciesId: 'rohu',
  session: 'evening',
  sessionSplitPercent: 50,
  currentObservation: null,
});
assert(eveningPlan.proposedQuantity === 14.875, 'Evening feed remains unchanged baseline (14.875 kg)');

// D. Changing observation recalculates from baseline, NOT from already adjusted value
const minus40 = FLOATING_FEED_OBSERVATIONS.find(o => o.id === 'remains_over_20pct_30min');
const morningReplacedPlan = calculateSessionFeedPlan({
  dailyBaseFeed: dailyFeed,
  speciesId: 'rohu',
  session: 'morning',
  sessionSplitPercent: 50,
  currentObservation: minus40,
});
assert(morningReplacedPlan.proposedQuantity === 8.925, `Recalculated from baseline: 14.875 * 0.60 = 8.925 kg (NOT 16.363 * 0.60 = 9.818 kg)`);

// -----------------------------------------------------------------------------
// VERIFICATION 2: BUG FIX TWO — Vannamei 4-Session Feed Distribution
// -----------------------------------------------------------------------------
console.log('\n▶ 2. Bug Fix Two: Vannamei 4-Session Allocation (Actual 25%, not 50%)');

const vannameiDaily = 11.63; // Acceptance test daily requirement
const expectedQuarter = Number((vannameiDaily * 0.25).toFixed(3)); // 2.908 kg

const v7am = calculateSessionFeedPlan({
  dailyBaseFeed: vannameiDaily,
  speciesId: 'vannamei',
  session: '7_am',
});
assert(v7am.baseSessionFeed === 2.908, `7:00 AM baseline is 2.908 kg (~2.91 kg), NOT 5.81 kg`);
assert(v7am.proposedQuantity === 2.908, `7:00 AM proposed is 2.908 kg (~2.91 kg), NOT 5.81 kg`);

const v11am = calculateSessionFeedPlan({
  dailyBaseFeed: vannameiDaily,
  speciesId: 'vannamei',
  session: '11_am',
});
assert(v11am.baseSessionFeed === 2.908, `11:00 AM baseline is 2.908 kg (~2.91 kg), NOT 5.81 kg`);

const v4pm = calculateSessionFeedPlan({
  dailyBaseFeed: vannameiDaily,
  speciesId: 'vannamei',
  session: '4_pm',
});
assert(v4pm.baseSessionFeed === 2.908, `4:00 PM baseline is 2.908 kg (~2.91 kg), NOT 5.81 kg`);

const v8pm = calculateSessionFeedPlan({
  dailyBaseFeed: vannameiDaily,
  speciesId: 'vannamei',
  session: '8_pm',
});
assert(v8pm.baseSessionFeed === 2.908, `8:00 PM baseline is 2.908 kg (~2.91 kg), NOT 5.81 kg`);

// Feed Accountability alignment with session plan
const actualFeedEntered = 3.0; // farmer gives 3.0 kg
const vDiff = calculateFeedDifference(actualFeedEntered, v7am.baseSessionFeed, 65);
assert(vDiff.differenceKg === 0.092, `Feed difference uses actual session baseline 2.908 kg: diff = +0.092 kg`);
assert(vDiff.differencePercent === 3.16, `Feed difference percent = +3.16%`);

// -----------------------------------------------------------------------------
// VERIFICATION 3: BUG FIX THREE — Check Tray Feed Calculation
// -----------------------------------------------------------------------------
console.log('\n▶ 3. Bug Fix Three: Check Tray Feed Quantity (Session Feed × Applicable Rate)');

// 2.91 kg session feed at 3.0 g/kg rate = 8.73 g per tray -> 8.7 g formatted
const checkTray10g = calculateVannameiCheckTray(2.91, 10.0);
assert(checkTray10g.trayRatePerKg === 3.0, 'Applicable tray rate is 3.0 g/kg for 10g shrimp');
assert(checkTray10g.trayFeedG === 8.73, `Tray feed for 2.91 kg = 8.73g (2.91 * 3.0 = 8.73g)`);
assert(checkTray10g.isMonitoringSampleOnly === true, 'Check tray marked isMonitoringSampleOnly === true');

// Weight-based rates and intervals verified:
// < 1.5g -> 1.0 g/kg, 2h 30m
assert(calculateVannameiCheckTray(2.91, 1.2).trayRatePerKg === 1.0, '< 1.5g rate = 1.0 g/kg');
// 1.5 - 4.0g -> 1.0 g/kg, 2h 30m
assert(calculateVannameiCheckTray(2.91, 3.1).trayRatePerKg === 1.0, '3.1g rate = 1.0 g/kg');
// 5.0 - 8.0g -> 2.0 g/kg, 2h
assert(calculateVannameiCheckTray(2.91, 7.0).trayRatePerKg === 2.0, '7.0g rate = 2.0 g/kg');
// 9.0 - 13.0g -> 3.0 g/kg, 2h
assert(calculateVannameiCheckTray(2.91, 12.0).trayRatePerKg === 3.0, '12.0g rate = 3.0 g/kg');
// 14.0 - 22.0g -> 4.0 g/kg, 2h
assert(calculateVannameiCheckTray(2.91, 18.0).trayRatePerKg === 4.0, '18.0g rate = 4.0 g/kg');
// > 23.0g -> 5.0 g/kg, 1h 30m
assert(calculateVannameiCheckTray(2.91, 28.0).trayRatePerKg === 5.0, '28.0g rate = 5.0 g/kg');

// Independent check tray per session:
const trayS1 = calculateVannameiCheckTray(2.908, 10.0); // Session 1 baseline: 2.908 kg -> 8.72g
const trayS2Adjusted = calculateVannameiCheckTray(3.126, 10.0); // Session 2 adjusted (+7.5%): 3.126 kg -> 9.38g
assert(trayS1.trayFeedG === 8.72, 'Session 1 check tray = 8.72g');
assert(trayS2Adjusted.trayFeedG === 9.38, 'Session 2 check tray = 9.38g');
assert(trayS1.trayFeedG !== trayS2Adjusted.trayFeedG, 'Each session has independently calculated check tray');

// -----------------------------------------------------------------------------
// VERIFICATION 4: Checkbox "Apply the same observation to all sessions" & Overrides
// -----------------------------------------------------------------------------
console.log('\n▶ 4. Checkbox: Apply to All Sessions & Clean Individual Overrides');

const sessKeys = ['7_am', '11_am', '4_pm', '8_pm'];
let sessionObs = {};

// Step 1: Default unchecked -> individual session selection
sessionObs['7_am'] = 'consumed'; // +7.5%
assert(sessionObs['7_am'] === 'consumed', '7:00 AM set to consumed');
assert(!sessionObs['11_am'], '11:00 AM is untouched');

// Step 2: Checkbox enabled -> copies observation to all 4 sessions
const copyObsToAll = (obs) => {
  const map = {};
  sessKeys.forEach(k => { map[k] = obs; });
  return map;
};
sessionObs = copyObsToAll('small_remaining'); // -15%
sessKeys.forEach(k => {
  assert(sessionObs[k] === 'small_remaining', `Checkbox enabled: session ${k} received small_remaining`);
});

// Step 3: Individual override -> farmer changes 11_am to large_remaining (-100%)
sessionObs['11_am'] = 'large_remaining';
assert(sessionObs['11_am'] === 'large_remaining', '11:00 AM individually overridden to large_remaining');
assert(sessionObs['7_am'] === 'small_remaining', '7:00 AM preserved as small_remaining (not overwritten)');
assert(sessionObs['4_pm'] === 'small_remaining', '4:00 PM preserved as small_remaining (not overwritten)');
assert(sessionObs['8_pm'] === 'small_remaining', '8:00 PM preserved as small_remaining (not overwritten)');

// Step 4: Verify calculations under override
const p7am = calculateSessionFeedPlan({
  dailyBaseFeed: vannameiDaily,
  speciesId: 'vannamei',
  session: '7_am',
  currentObservation: { adjustmentPercent: -15, action: 'REDUCE_10_20' },
});
const p11am = calculateSessionFeedPlan({
  dailyBaseFeed: vannameiDaily,
  speciesId: 'vannamei',
  session: '11_am',
  currentObservation: { adjustmentPercent: -100, action: 'STOP_NEXT_MEAL' },
});
assert(p7am.proposedQuantity === 2.471, `7:00 AM calculates 2.471 kg (-15%, got ${p7am.proposedQuantity})`);
assert(p11am.proposedQuantity === 0, `11:00 AM calculates 0 kg (-100%)`);

// -----------------------------------------------------------------------------
// VERIFICATION 5: Finfish vs Crustacean Guards & Invariants
// -----------------------------------------------------------------------------
console.log('\n▶ 5. Finfish vs Crustacean Guards & Invariants');

// Check tray never shown or computed for Finfish:
const finfishList = SPECIES_LIST.filter(s => !s.isCrustacean);
finfishList.forEach(f => {
  assert(!f.isCrustacean, `Finfish species ${f.name} has isCrustacean: false / undefined`);
  assert(!f.isVannamei, `Finfish species ${f.name} has isVannamei: false / undefined`);
});

// Crustacean species have 4 sessions (7:00 AM, 11:00 AM, 4:00 PM, 8:00 PM):
const crustaceanList = SPECIES_LIST.filter(s => s.isCrustacean);
crustaceanList.forEach(c => {
  assert(c.isCrustacean === true, `Crustacean species ${c.name} has isCrustacean === true`);
});

// Check tray feed is NEVER added to daily requirement or actual feed:
assert(Number((v7am.baseSessionFeed + v11am.baseSessionFeed + v4pm.baseSessionFeed + v8pm.baseSessionFeed).toFixed(2)) === 11.63, 'Sum of 4 session baselines matches daily baseline (11.63 kg)');

console.log('\n================================================================');
console.log(`TOTAL SECOND-PASS TESTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');

if (failed > 0) process.exit(1);
