'use strict';

/**
 * Central back-office progression configuration.
 *
 * This is the shared policy layer for MW Velocity, MW Evolve,
 * Coach Intelligence, and Coach Velocity. UI code should consume the
 * decisions produced here; it should not recreate these rules.
 */

const PHASES = {
  foundation: { code: 'foundation', label: 'Foundation', startWeek: 1, endWeek: 12, role: 'baseline', checkpoints: ['baseline', 'foundation_exit'] },
  pre_competition: { code: 'pre_competition', label: 'Pre-Competition', startWeek: 13, endWeek: 30, role: 'development', checkpoints: ['phase_entry', 'phase_exit'] },
  competition: { code: 'competition', label: 'Competition', startWeek: 31, endWeek: 35, role: 'verification', checkpoints: ['meet_or_controlled_test'] },
  peak: { code: 'peak', label: 'Peak / Championship', startWeek: 36, endWeek: 41, role: 'readiness', checkpoints: ['readiness', 'championship'] }
};

const PROGRESSION_MODES = Object.freeze({
  mw_program: 'mw_program',
  coach_defined: 'coach_defined',
  guided_setup: 'guided_setup',
  observation: 'observation',
  external_companion: 'external_companion'
});

const STATUS_CODES = Object.freeze({
  green: 'green',
  yellow: 'yellow',
  red: 'red',
  neutral: 'neutral'
});

const BENCHMARK_RULES = {
  sprint: {
    eligibleIntents: new Set(['competition', 'benchmark', 'time_trial', 'maximum_velocity', 'acceleration']),
    benchmarkDistances: new Set([100, 200, 400]),
    accelerationMaxDistance: 60,
    requiresPositiveTime: true,
    excludesVolume: true
  },
  strength: {
    eligibleIntents: new Set(['benchmark', 'competition', 'strength_benchmark']),
    requiresPositiveLoad: true,
    excludesVolume: true
  }
};

const WORKLOAD_DISTANCES = Object.freeze([90, 150, 250, 350, 450]);
const APPROVED_STATUSES = new Set(['approved', 'coach_approved', 'verified', 'official', 'confirmed']);
const SELF_REPORTED_STATUSES = new Set(['self_reported', 'athlete_recorded', 'athlete_reported']);
const MEET_SOURCES = new Set(['meet', 'track_meet', 'race', 'official_meet', 'competition']);

function phaseForWeek(week, phaseConfig = PHASES) {
  const n = Number(week);
  if (!Number.isFinite(n) || n < 1) return null;
  return Object.values(phaseConfig).find(p => n >= Number(p.startWeek) && n <= Number(p.endWeek)) || null;
}

function normalizedIntent(value) {
  return String(value || '').trim().toLowerCase().replace(/[ -]+/g, '_');
}

function normalizedSource(value) {
  return String(value || '').trim().toLowerCase().replace(/[ -]+/g, '_');
}

function isSprintCandidate(record) {
  const distance = Number(record?.distance_m ?? record?.distance);
  const time = Number(record?.time_seconds ?? record?.actual_seconds ?? record?.time);
  const intent = normalizedIntent(record?.intent || record?.mw_intent || record?.training_intent);
  if (!Number.isFinite(distance) || distance <= 0 || !Number.isFinite(time) || time <= 0) return false;
  if (!BENCHMARK_RULES.sprint.eligibleIntents.has(intent)) return false;
  if (intent === 'acceleration') return distance <= BENCHMARK_RULES.sprint.accelerationMaxDistance;
  return BENCHMARK_RULES.sprint.benchmarkDistances.has(distance);
}

function isSprintBenchmark(record) {
  return isSprintCandidate(record);
}

function isStrengthCandidate(record) {
  const load = Number(record?.weight ?? record?.actual_load ?? record?.estimated_1rm);
  const intent = normalizedIntent(record?.intent || record?.mw_intent || record?.training_intent);
  return Number.isFinite(load) && load > 0 && BENCHMARK_RULES.strength.eligibleIntents.has(intent);
}

function isStrengthBenchmark(record) {
  return isStrengthCandidate(record);
}

function independentAthleteRecord(record) {
  if (record?.coach_connected === true || record?.approval_required === true) return false;
  if (record?.coach_connected === false || record?.approval_required === false) return true;
  const source = normalizedSource(record?.source || record?.record_source || record?.entry_source);
  return source === 'athlete' || source === 'athlete_recorded' || source === 'athlete_reported' || source === 'coach_mus';
}

function approvedOrVerified(record) {
  const status = normalizedSource(record?.verification_status || record?.benchmark_status || record?.approval_status);
  const source = normalizedSource(record?.source || record?.record_source || record?.entry_source);
  return APPROVED_STATUSES.has(status) || Boolean(record?.verified === true) || (MEET_SOURCES.has(source) && record?.verified === true);
}

function selfReported(record) {
  const status = normalizedSource(record?.verification_status || record?.benchmark_status || record?.approval_status);
  return SELF_REPORTED_STATUSES.has(status) || (independentAthleteRecord(record) && record?.verified !== true);
}

function graphEligible(record) {
  const candidate = record?.kind === 'strength' || record?.type === 'strength' || record?.exercise || record?.exercise_name
    ? isStrengthCandidate(record)
    : isSprintCandidate(record);
  if (!candidate) return false;
  if (approvedOrVerified(record)) return true;
  return independentAthleteRecord(record) && selfReported(record);
}

function classifyRecord(record = {}) {
  const kind = record.kind || record.type || (record.exercise || record.exercise_name ? 'strength' : 'sprint');
  const candidate = kind === 'strength' ? isStrengthCandidate(record) : isSprintCandidate(record);
  const eligible = graphEligible({ ...record, kind });
  const status = approvedOrVerified(record) ? 'approved_or_verified'
    : selfReported(record) ? 'self_reported'
    : record?.coach_connected ? 'pending_coach_review'
    : 'unclassified';
  return {
    ...record,
    kind,
    record_type: eligible ? 'benchmark' : 'workload',
    benchmark_candidate: candidate,
    benchmark_eligible: candidate,
    graph_eligible: eligible,
    benchmark_status: status,
    exclusion_reason: eligible ? null :
      !candidate ? (kind === 'strength'
        ? 'Strength record is training load or lacks a valid benchmark intent.'
        : 'Sprint record is volume work, lacks a valid time, or is not a benchmark candidate.')
        : record?.coach_connected ? 'Coach approval or verification is required.'
        : 'Benchmark source or verification status is incomplete.'
  };
}

function graphKey(record) {
  if (record?.record_type === 'strength' || record?.exercise || record?.exercise_name) {
    return ['strength', String(record.exercise || record.exercise_name || '').trim().toLowerCase(), String(record.unit || record.weight_unit || '').toLowerCase(), Number(record.reps) || 0].join('|');
  }
  const distance = Number(record?.distance_m);
  const intent = normalizedIntent(record?.intent || record?.mw_intent);
  return ['sprint', Number.isFinite(distance) ? distance : '', intent].join('|');
}

function benchmarkStatus({ baseline, latest, targetMin = null, targetMax = null, regressionCount = 0, missing = false, configured = true, dataQuality = 'complete' } = {}) {
  if (!configured) return { code: STATUS_CODES.neutral, label: 'Observing', reason: 'Coach benchmarks have not been configured yet.' };
  if (missing) return { code: STATUS_CODES.yellow, label: 'Watch', reason: 'A required benchmark is missing.' };
  if (dataQuality !== 'complete') return { code: STATUS_CODES.yellow, label: 'Watch', reason: 'The available performance data needs review.' };
  const b = Number(baseline), l = Number(latest);
  if (!Number.isFinite(b) || !Number.isFinite(l)) return { code: STATUS_CODES.yellow, label: 'Watch', reason: 'There is not enough verified data yet.' };
  if (regressionCount >= 2) return { code: STATUS_CODES.red, label: 'Needs attention', reason: 'Repeated regression was detected.' };
  if (targetMin != null && Number.isFinite(Number(targetMin)) && l < Number(targetMin)) return { code: STATUS_CODES.yellow, label: 'Watch', reason: 'Progress is below the configured phase range.' };
  if (targetMax != null && Number.isFinite(Number(targetMax)) && l > Number(targetMax)) return { code: STATUS_CODES.yellow, label: 'Watch', reason: 'The result is outside the configured phase range and needs review.' };
  return { code: STATUS_CODES.green, label: 'On track', reason: 'Progress is within the configured phase range.' };
}

function explanation({ athleteName = 'The athlete', phase, metric, status, evidence = [], recommendation = 'Review the next training decision with the coach.' } = {}) {
  return {
    athlete: athleteName,
    phase: phase?.label || phase || 'Phase not available',
    metric: metric || 'Progression',
    status,
    evidence: Array.isArray(evidence) ? evidence : [],
    recommendation,
    finalAuthority: 'Coach has final authority.'
  };
}

module.exports = {
  PHASES,
  PROGRESSION_MODES,
  STATUS_CODES,
  BENCHMARK_RULES,
  WORKLOAD_DISTANCES,
  APPROVED_STATUSES,
  SELF_REPORTED_STATUSES,
  MEET_SOURCES,
  phaseForWeek,
  normalizedIntent,
  normalizedSource,
  isSprintCandidate,
  isSprintBenchmark,
  isStrengthCandidate,
  isStrengthBenchmark,
  independentAthleteRecord,
  approvedOrVerified,
  selfReported,
  graphEligible,
  classifyRecord,
  graphKey,
  benchmarkStatus,
  explanation
};
