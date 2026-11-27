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
console.log('FISHRY — TARGETED BUG FIXES & SESSION-WISE ACCEPTANCE TESTS');
console.log('================================================================\n');

// -----------------------------------------------------------------------------
// TEST A: Finfish observations
// -----------------------------------------------------------------------------
console.log('▶ TEST A: Finfish Observations (Morning & Evening Sessions)');

const rohuInput = {
  species: 'Rohu',
  cultureStage: 'Rearing',
  rearingPeriod: 'month_2',
  stocked: '10000',
  survivalPercent: '85',
  averageWeight: '50',
  feedPrice: '40',
  manualRate: '7',
};
const rohuResult = calculateFeed(rohuInput);
assert(rohuResult.isValid, 'Rohu calculation is valid');
const rohuDaily = rohuResult.dailyFeed; // 29.75 kg
const rohuMorningBase = Number((rohuDaily * 0.5).toFixed(3)); // 14.875 kg
const rohuEveningBase = Number((rohuDaily * 0.5).toFixed(3)); // 14.875 kg
assert(rohuDaily === 29.75, `Rohu daily feed is 29.75 kg (got ${rohuDaily})`);
assert(rohuMorningBase === 14.875, `Rohu morning baseline is 14.875 kg (got ${rohuMorningBase})`);

// 1. Morning observation affects morning session only
// Observation: cleared_under_10min (+10%)
const fastObs = FLOATING_FEED_OBSERVATIONS.find(o => o.id === 'cleared_under_10min');
const morningPlan = calculateSessionFeedPlan({
  dailyBaseFeed: rohuDaily,
  speciesId: 'rohu',
  session: 'morning',
  sessionSplitPercent: 50,
  currentObservation: fastObs,
});
assert(morningPlan.baseSessionFeed === 14.875, `Morning baseline is 14.875 kg (got ${morningPlan.baseSessionFeed})`);
// 14.875 * 1.10 = 16.363 kg
assert(morningPlan.proposedQuantity === 16.363, `Morning session feed adjusted by +10% -> 16.363 kg (got ${morningPlan.proposedQuantity})`);
assert(morningPlan.activeAdjustmentPercent === 10, 'Morning active adjustment percent is +10%');

// Evening session remains unchanged baseline
const eveningPlanUnchanged = calculateSessionFeedPlan({
  dailyBaseFeed: rohuDaily,
  speciesId: 'rohu',
  session: 'evening',
  sessionSplitPercent: 50,
  currentObservation: null,
});
assert(eveningPlanUnchanged.baseSessionFeed === 14.875, `Evening baseline unchanged at 14.875 kg (got ${eveningPlanUnchanged.baseSessionFeed})`);
assert(eveningPlanUnchanged.proposedQuantity === 14.875, `Evening proposed feed unchanged at 14.875 kg (got ${eveningPlanUnchanged.proposedQuantity})`);
assert(eveningPlanUnchanged.activeAdjustmentPercent === 0, 'Evening has 0% adjustment');

// 2. Evening observation affects evening session only
// Observation: remains_5_10pct_30min (-12.5%)
const slowObs = FLOATING_FEED_OBSERVATIONS.find(o => o.id === 'remains_5_10pct_30min');
const eveningPlanAdjusted = calculateSessionFeedPlan({
  dailyBaseFeed: rohuDaily,
  speciesId: 'rohu',
  session: 'evening',
  sessionSplitPercent: 50,
  currentObservation: slowObs,
});
// 14.875 * (1 - 0.125) = 13.016 kg
assert(eveningPlanAdjusted.proposedQuantity === 13.016, `Evening session feed adjusted by -12.5% -> 13.016 kg (got ${eveningPlanAdjusted.proposedQuantity})`);

// 3. Changing observation recalculates from baseline (no duplicate / compound adjustments)
const heavyObs = FLOATING_FEED_OBSERVATIONS.find(o => o.id === 'remains_over_20pct_30min'); // -40%
const morningPlanChanged = calculateSessionFeedPlan({
  dailyBaseFeed: rohuDaily,
  speciesId: 'rohu',
  session: 'morning',
  sessionSplitPercent: 50,
  currentObservation: heavyObs,
});
// 14.875 * 0.60 = 8.925 kg (calculated from 14.875 baseline, NOT from 16.363 previously adjusted value)
assert(morningPlanChanged.proposedQuantity === 8.925, `Recalculated from baseline: 14.875 * 0.60 = 8.925 kg (got ${morningPlanChanged.proposedQuantity})`);

// Removing observation restores baseline
const morningPlanRemoved = calculateSessionFeedPlan({
  dailyBaseFeed: rohuDaily,
  speciesId: 'rohu',
  session: 'morning',
  sessionSplitPercent: 50,
  currentObservation: null,
});
assert(morningPlanRemoved.proposedQuantity === 14.875, `Removing observation returns to baseline 14.875 kg (got ${morningPlanRemoved.proposedQuantity})`);

// 4. Finfish Check Tray check: Check Tray must NOT be computed for finfish
const finfishTray = calculateVannameiCheckTray(morningPlan.proposedQuantity, 50);
// Even if called directly, it's never displayed for finfish species (category IMC / Finfish)
const rohuObj = SPECIES_LIST.find(s => s.id === 'rohu');
assert(!rohuObj.isCrustacean, 'Rohu is not marked as isCrustacean');
assert(!rohuObj.isVannamei, 'Rohu is not marked as isVannamei');

console.log('\n----------------------------------------------------------------');
// -----------------------------------------------------------------------------
// TEST B & C: Crustacean observations & Vannamei 4-Session Allocation
// -----------------------------------------------------------------------------
console.log('▶ TEST B & C: Crustacean Observations & Vannamei 4-Session Allocation');

const vannameiObj = SPECIES_LIST.find(s => s.id === 'vannamei');
assert(vannameiObj.isCrustacean, 'Vannamei has isCrustacean: true');

// Acceptance Test C: Test case with 11.63 kg daily requirement
const testDailyFeed = 11.63;
const expectedSessionBase = Number((testDailyFeed * 0.25).toFixed(3)); // 2.908 or ~2.91 kg
assert(Math.abs(expectedSessionBase - 2.91) < 0.01, `25% of 11.63 kg is approximately 2.91 kg (got ${expectedSessionBase})`);

// Test four sessions independent calculation
const sessions = ['7_am', '11_am', '4_pm', '8_pm'];
const sessionPlans = {};

sessions.forEach(sess => {
  sessionPlans[sess] = calculateSessionFeedPlan({
    dailyBaseFeed: testDailyFeed,
    speciesId: 'vannamei',
    session: sess,
    sessionSplitPercent: 25,
    currentObservation: null,
  });
});

// Verify Bug Fix 2: Each session plan displays ~2.91 kg, NOT 5.81 kg (half-daily)
sessions.forEach(sess => {
  assert(
    Math.abs(sessionPlans[sess].baseSessionFeed - 2.91) < 0.01,
    `Session ${sess} baseline is ~2.91 kg (got ${sessionPlans[sess].baseSessionFeed}), NOT 5.81 kg`
  );
  assert(
    Math.abs(sessionPlans[sess].proposedQuantity - 2.91) < 0.01,
    `Session ${sess} proposed is ~2.91 kg (got ${sessionPlans[sess].proposedQuantity})`
  );
});

// Also test automatic 25% default even without passing sessionSplitPercent
const auto25Plan = calculateSessionFeedPlan({
  dailyBaseFeed: testDailyFeed,
  speciesId: 'vannamei',
  session: '7_am',
});
assert(
  Math.abs(auto25Plan.baseSessionFeed - 2.91) < 0.01,
  `Bug Fix 2 auto-default: calculateSessionFeedPlan defaults to 25% for vannamei session 7_am -> ${auto25Plan.baseSessionFeed} kg`
);

// Bug Fix 1 on Crustaceans: Selected observation affects CURRENT session immediately
const consumedObs = FEEDING_TRAY_OBSERVATIONS.find(o => o.id === 'consumed'); // +7.5%
const sess7amAdjusted = calculateSessionFeedPlan({
  dailyBaseFeed: testDailyFeed,
  speciesId: 'vannamei',
  session: '7_am',
  sessionSplitPercent: 25,
  currentObservation: { adjustmentPercent: consumedObs.vannamei_adjustment, action: consumedObs.vannamei_action },
});
// 2.908 * 1.075 = 3.126 kg (~3.13 kg)
assert(sess7amAdjusted.activeAdjustmentPercent === 7.5, '7:00 AM adjustment is +7.5%');
assert(Math.abs(sess7amAdjusted.proposedQuantity - 3.13) < 0.01, `7:00 AM adjusted feed = ~3.13 kg (got ${sess7amAdjusted.proposedQuantity})`);

// 11:00 AM remains unchanged baseline
const sess11amUnchanged = calculateSessionFeedPlan({
  dailyBaseFeed: testDailyFeed,
  speciesId: 'vannamei',
  session: '11_am',
  sessionSplitPercent: 25,
  currentObservation: null,
});
assert(sess11amUnchanged.activeAdjustmentPercent === 0, '11:00 AM has 0% adjustment');
assert(Math.abs(sess11amUnchanged.proposedQuantity - 2.91) < 0.01, `11:00 AM remains baseline ~2.91 kg (got ${sess11amUnchanged.proposedQuantity})`);

// Optional Checkbox simulation: "Apply the same observation to all sessions"
// When checked, all 4 sessions receive the observation and calculate independently
const smallRemainingObs = FEEDING_TRAY_OBSERVATIONS.find(o => o.id === 'small_remaining'); // -15%
const allSessionsAdjusted = {};
sessions.forEach(sess => {
  allSessionsAdjusted[sess] = calculateSessionFeedPlan({
    dailyBaseFeed: testDailyFeed,
    speciesId: 'vannamei',
    session: sess,
    sessionSplitPercent: 25,
    currentObservation: { adjustmentPercent: smallRemainingObs.vannamei_adjustment, action: smallRemainingObs.vannamei_action },
  });
});
sessions.forEach(sess => {
  // 2.908 * (1 - 0.15) = 2.472 kg
  assert(
    Math.abs(allSessionsAdjusted[sess].proposedQuantity - 2.47) < 0.02,
    `Checkbox 'apply to all': session ${sess} reduced by 15% -> ${allSessionsAdjusted[sess].proposedQuantity} kg`
  );
});

// Individual override simulation: Farmer subsequently changes 11_am to large_remaining (-100%)
const largeRemainingObs = FEEDING_TRAY_OBSERVATIONS.find(o => o.id === 'large_remaining'); // -100%
const sess11amOverride = calculateSessionFeedPlan({
  dailyBaseFeed: testDailyFeed,
  speciesId: 'vannamei',
  session: '11_am',
  sessionSplitPercent: 25,
  currentObservation: { adjustmentPercent: largeRemainingObs.vannamei_adjustment, action: largeRemainingObs.vannamei_action },
});
assert(sess11amOverride.proposedQuantity === 0, `11:00 AM individually overridden to stop meal (0 kg, got ${sess11amOverride.proposedQuantity})`);
assert(Math.abs(allSessionsAdjusted['7_am'].proposedQuantity - 2.47) < 0.02, '7:00 AM remains unaffected at 2.47 kg (no silent overwrite)');

// Feed Accountability consistency
const plannedSessionKg = sess7amAdjusted.baseSessionFeed; // 2.908 kg
const actualFeedGiven = 3.0; // farmer entered 3.0 kg
const diff = calculateFeedDifference(actualFeedGiven, plannedSessionKg, 65);
assert(diff.differenceKg === 0.092, `Feed accountability diff kg = +0.092 kg (got ${diff.differenceKg})`);

console.log('\n----------------------------------------------------------------');
// -----------------------------------------------------------------------------
// TEST D: Check Tray calculations (Crustaceans Only)
// -----------------------------------------------------------------------------
console.log('▶ TEST D: Check Tray Calculations (Crustaceans Only)');

// Acceptance test case: 2.91 kg session feed at 3 g/kg rate = 8.73 g per tray
// In calculationService, 9.0–13.0g weight gives 3.0 g/kg
const checkTrayResult10g = calculateVannameiCheckTray(2.91, 10.0);
assert(checkTrayResult10g.isValid, 'Check Tray calculation is valid');
assert(checkTrayResult10g.trayRatePerKg === 3.0, `Tray rate for 10g shrimp is 3.0 g/kg (got ${checkTrayResult10g.trayRatePerKg})`);
// 2.91 * 3.0 = 8.73 -> rounded to 8.7g
assert(Math.abs(checkTrayResult10g.trayFeedG - 8.7) < 0.1, `Check tray feed for 2.91 kg @ 3 g/kg = ~8.7g per tray (got ${checkTrayResult10g.trayFeedG}g)`);

// Check weight-based rates:
// 1.5 - 4.0g -> 1.0 g/kg
const checkTray3g = calculateVannameiCheckTray(2.91, 3.1);
assert(checkTray3g.trayRatePerKg === 1.0, `Tray rate for 3.1g shrimp is 1.0 g/kg (got ${checkTray3g.trayRatePerKg})`);
assert(checkTray3g.trayFeedG === 2.9, `Check tray feed for 2.91 kg @ 1.0 g/kg = 2.9g (got ${checkTray3g.trayFeedG}g)`);
assert(checkTray3g.checkingInterval === '2 hours 30 minutes', `Checking interval for 3.1g is 2h 30m (got ${checkTray3g.checkingInterval})`);

// 5.0 - 8.0g -> 2.0 g/kg
const checkTray6g = calculateVannameiCheckTray(2.91, 6.0);
assert(checkTray6g.trayRatePerKg === 2.0, `Tray rate for 6g shrimp is 2.0 g/kg (got ${checkTray6g.trayRatePerKg})`);
assert(checkTray6g.trayFeedG === 5.8, `Check tray feed for 2.91 kg @ 2.0 g/kg = 5.8g (got ${checkTray6g.trayFeedG}g)`);

// >23g -> 5.0 g/kg
const checkTray25g = calculateVannameiCheckTray(2.91, 25.0);
assert(checkTray25g.trayRatePerKg === 5.0, `Tray rate for 25g shrimp is 5.0 g/kg (got ${checkTray25g.trayRatePerKg})`);
assert(checkTray25g.trayFeedG === 14.6, `Check tray feed for 2.91 kg @ 5.0 g/kg = 14.6g (got ${checkTray25g.trayFeedG}g)`);
assert(checkTray25g.checkingInterval === '1 hour 30 minutes', `Checking interval for 25g is 1h 30m (got ${checkTray25g.checkingInterval})`);

// Verification: Each session uses its own feed allocation
const traySession1 = calculateVannameiCheckTray(2.91, 10.0);
const traySession2Adjusted = calculateVannameiCheckTray(3.13, 10.0);
assert(traySession1.trayFeedG === 8.7, 'Session 1 (2.91 kg) check tray = 8.7g');
assert(traySession2Adjusted.trayFeedG === 9.4, 'Session 2 adjusted (3.13 kg) check tray = 9.4g');
assert(traySession1.trayFeedG !== traySession2Adjusted.trayFeedG, 'Each session has an independently calculated check tray quantity');

// Verification: Check tray is monitoring sample only, NEVER added to daily pond requirement
assert(checkTrayResult10g.isMonitoringSampleOnly === true, 'Check tray has isMonitoringSampleOnly === true');

console.log('\n----------------------------------------------------------------');
// -----------------------------------------------------------------------------
// TEST E: Regression testing
// -----------------------------------------------------------------------------
console.log('▶ TEST E: Regression Testing (IMC, Catfish, FCR, Feed Accountability)');

// IMC Nursery
const nurseryResult = calculateFeed({
  species: 'Rohu',
  cultureStage: 'Nursery',
  stocked: '1200000',
  survivalPercent: '100',
  feedPrice: '40',
  manualRate: '400',
});
assert(nurseryResult.isValid, 'IMC Nursery calculation is valid');
assert(nurseryResult.biomass === 1.8, `Spawn biomass is 1.8 kg (got ${nurseryResult.biomass})`);
assert(nurseryResult.dailyFeed === 7.2, `Spawn daily feed is 7.2 kg (got ${nurseryResult.dailyFeed})`);

// Giant Freshwater Prawn Grow-out
const prawnResult = calculateFeed({
  species: 'Giant Freshwater Prawn / Giant River Prawn',
  cultureStage: 'Grow-out',
  stocked: '10000',
  survivalPercent: '80',
  averageWeight: '25',
  feedPrice: '55',
  manualRate: '3.5',
});
assert(prawnResult.isValid, 'Freshwater prawn calculation is valid');
assert(prawnResult.biomass === 200, `Prawn biomass is 200 kg (got ${prawnResult.biomass})`);
assert(prawnResult.dailyFeed === 7.0, `Prawn daily feed is 7.0 kg (got ${prawnResult.dailyFeed})`);

// Giant Freshwater Prawn is Crustacean with 4 sessions
const prawnObj = SPECIES_LIST.find(s => s.id === 'freshwater_prawn');
assert(prawnObj.isCrustacean === true, 'Freshwater prawn has isCrustacean: true');

// Environmental override safety hierarchy
const envCritical = evaluateEnvironmentalOverrides({
  speciesId: 'vannamei',
  dissolvedOxygen: '2.5',
  waterTemperature: '28',
  isFishPiping: true,
});
assert(envCritical.hasOverride, 'Critical DO override detected');
assert(envCritical.isCritical, 'Critical condition marked isCritical: true');

const envSessionPlan = calculateSessionFeedPlan({
  dailyBaseFeed: 11.63,
  speciesId: 'vannamei',
  session: '7_am',
  sessionSplitPercent: 25,
  environmentalOverride: envCritical,
  currentObservation: { adjustmentPercent: 7.5, action: 'INCREASE_5_10' },
});
assert(envSessionPlan.proposedQuantity === 0, `Critical environmental override stops feeding (0 kg, got ${envSessionPlan.proposedQuantity}) even if observation suggests increase`);
assert(envSessionPlan.hierarchyApplied === 1, 'Critical stop takes Priority Hierarchy Level 1');

console.log('\n================================================================');
console.log(`RESULTS: ${passed} PASSED, ${failed} FAILED`);
console.log('================================================================');

if (failed > 0) {
  process.exit(1);
}
