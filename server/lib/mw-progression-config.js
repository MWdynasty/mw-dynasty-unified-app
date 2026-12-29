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

function blockedReview(record) {
  return [record?.approval_status,record?.verification_status,record?.benchmark_status,record?.record_status]
    .map(normalizedSource).find(s=>/pending|reject|disapproved/.test(s));
}

function approvedOrVerified(record) {
  if (blockedReview(record)) return false;
  const status = normalizedSource(record?.verification_status || record?.benchmark_status || record?.approval_status);
  const source = normalizedSource(record?.source || record?.record_source || record?.entry_source);
  return APPROVED_STATUSES.has(status) || Boolean(record?.verified === true) || (MEET_SOURCES.has(source) && record?.verified === true);
}

function selfReported(record) {
  if (blockedReview(record) || !independentAthleteRecord(record)) return false;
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
  const status = blockedReview(record) || (approvedOrVerified(record) ? 'approved_or_verified'
    : selfReported(record) ? 'self_reported'
    : record?.coach_connected ? 'pending_coach_review'
    : 'unclassified');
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

function defaultProgressionConfig({mode = PROGRESSION_MODES.observation} = {}) {
  return {
    mode,
    version: 1,
    phases: Object.values(mode===PROGRESSION_MODES.mw_program?VELOCITY_PHASES:PHASES).map(phase => ({
      code: phase.code,
      label: phase.label,
      start_week: phase.startWeek,
      end_week: phase.endWeek,
      checkpoints: phase.checkpoints
    })),
    approval_policy: {
      independent_athlete: 'self_reported_allowed',
      coach_connected_athlete: 'coach_review_required',
      verified_meet: 'official'
    },
    status_policy: mode === PROGRESSION_MODES.observation
      ? 'observe_only'
      : 'configured_targets_required',
    benchmark_windows: mode===PROGRESSION_MODES.mw_program ? [
      {phase:'foundation',checkpoint:'baseline',start_week:1,end_week:2,required:true},
      {phase:'foundation',checkpoint:'foundation_exit',start_week:10,end_week:10,required:true},
      {phase:'pre_competition',checkpoint:'phase_entry',start_week:11,end_week:11,required:true},
      {phase:'pre_competition',checkpoint:'phase_exit',start_week:20,end_week:20,required:true},
      {phase:'competition',checkpoint:'meet_or_controlled_test',cadence_weeks:3,required:false},
      {phase:'peak',checkpoint:'readiness',start_week:33,end_week:37,required:true},
      {phase:'peak',checkpoint:'championship',start_week:38,end_week:41,required:false}
    ] : [
      {phase: 'foundation', checkpoint: 'baseline', start_week: 1, end_week: 2, required: true},
      {phase: 'foundation', checkpoint: 'foundation_exit', start_week: 11, end_week: 12, required: true},
      {phase: 'pre_competition', checkpoint: 'phase_entry', start_week: 13, end_week: 14, required: true},
      {phase: 'pre_competition', checkpoint: 'phase_exit', start_week: 29, end_week: 30, required: true},
      {phase: 'competition', checkpoint: 'meet_or_controlled_test', cadence_weeks: 3, required: false},
      {phase: 'peak', checkpoint: 'readiness', start_week: 36, end_week: 38, required: true},
      {phase: 'peak', checkpoint: 'championship', start_week: 39, end_week: 41, required: false}
    ]
  };
}

function benchmarkPlanForEvent(event) {
  const distance = Number(String(event || '').match(/\d+/)?.[0]);
  if (distance === 100) return ['acceleration', 'maximum_velocity', '100m'];
  if (distance === 200) return ['acceleration', 'maximum_velocity', '150m_or_200m'];
  if (distance === 400) return ['acceleration', 'speed_endurance', '300m_or_400m'];
  return [];
}

// These are suggested windows, never automatic performance judgments. A coach can
// change, waive, or replace them in the back office. Competition windows remain
// conditional so a verified meet result is used instead of adding needless tests.
function suggestedBenchmarkCheckpoints({events = [], includeStrength = false} = {}) {
  const uniqueEvents = [...new Set(events.map(event => String(event || '').trim()).filter(Boolean))];
  const checkpoints = [];
  for (const event of uniqueEvents) {
    const kinds = benchmarkPlanForEvent(event);
    if (!kinds.length) continue;
    for (const window of defaultProgressionConfig({mode: PROGRESSION_MODES.mw_program}).benchmark_windows) {
      for (const benchmarkKind of kinds) {
        checkpoints.push({
          event,
          benchmark_kind: benchmarkKind,
          phase_code: window.phase,
          checkpoint_code: window.checkpoint,
          window_start_week: window.start_week || null,
          window_end_week: window.end_week || null,
          cadence_weeks: window.cadence_weeks || null,
          required: Boolean(window.required),
          conditional: window.phase === 'competition' ? 'only_if_no_valid_meet_result_in_window' : null
        });
      }
    }
  }
  if (includeStrength) {
    for (const window of defaultProgressionConfig({mode: PROGRESSION_MODES.mw_program}).benchmark_windows) {
      if (!['foundation', 'pre_competition', 'peak'].includes(window.phase)) continue;
      checkpoints.push({
        event: null,
        benchmark_kind: 'approved_strength_benchmark',
        phase_code: window.phase,
        checkpoint_code: window.checkpoint,
        window_start_week: window.start_week || null,
        window_end_week: window.end_week || null,
        cadence_weeks: null,
        required: Boolean(window.required),
        conditional: null
      });
    }
  }
  return checkpoints;
}

function validateProgressionConfig(config = {}) {
  const errors = [];
  const mode = config.mode || PROGRESSION_MODES.observation;
  if (!Object.values(PROGRESSION_MODES).includes(mode)) errors.push('Unsupported progression mode.');
  const phases = Array.isArray(config.phases) ? config.phases : [];
  const codes = new Set();
  for (const phase of phases) {
    const code = String(phase?.code || '');
    const start = Number(phase?.start_week), end = Number(phase?.end_week);
    if (!Object.prototype.hasOwnProperty.call(PHASES, code)) errors.push('Unsupported phase: ' + code);
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > 41 || start > end) errors.push('Invalid week range for phase: ' + code);
    if (codes.has(code)) errors.push('Duplicate phase: ' + code);
    codes.add(code);
  }
  const windows = Array.isArray(config.benchmark_windows) ? config.benchmark_windows : [];
  for (const checkpoint of windows) {
    const phase = String(checkpoint?.phase || '');
    if (!Object.prototype.hasOwnProperty.call(PHASES, phase)) errors.push('Checkpoint has an unsupported phase: ' + phase);
    const start = checkpoint?.start_week == null ? null : Number(checkpoint.start_week);
    const end = checkpoint?.end_week == null ? null : Number(checkpoint.end_week);
    if ((start != null || end != null) && (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > 41 || start > end)) errors.push('Checkpoint has an invalid week range.');
    if (checkpoint?.cadence_weeks != null && (!Number.isInteger(Number(checkpoint.cadence_weeks)) || Number(checkpoint.cadence_weeks) < 1)) errors.push('Checkpoint cadence must be a positive whole number.');
  }
  return {valid: errors.length === 0, errors};
}

const VELOCITY_PHASES=Object.fromEntries(Object.entries(PHASES).map(([key,p],i)=>[key,{...p,startWeek:[1,11,21,33][i],endWeek:[10,20,32,41][i]}]));
module.exports = {
  VELOCITY_PHASES,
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
  explanation,
  defaultProgressionConfig,
  benchmarkPlanForEvent,
  suggestedBenchmarkCheckpoints,
  validateProgressionConfig
};
