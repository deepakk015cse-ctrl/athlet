export interface SessionRowWithMetrics {
  id: number;
  athleteId: number;
  athleteName?: string;
  sportId: string;
  date: string;
  sessionType: string;
  title: string;
  durationMinutes: number;
  intensityRpe: number;
  heartRateAvg: number | null;
  heartRateMax: number | null;
  notes: string | null;
  status: string;
  coachFeedback: string | null;
  verifiedByDevice: string;
  metrics: Record<string, number>;
}

export interface SportMetricDef {
  metricKey: string;
  label: string;
  unit: string;
  higherIsBetter: boolean;
  benchmarkElite: number;
  benchmarkIntermediate: number;
  minValue: number;
  maxValue: number;
}

export interface DigitalTwinOutput {
  hasSufficientData: boolean;
  sessionCount: number;
  lastUpdated: string;
  staminaScore: number | null;
  powerScore: number | null;
  agilityScore: number | null;
  tacticalScore: number | null;
  recoveryReadiness: number | null;
  injuryRiskIndex: 'Low' | 'Moderate' | 'Elevated' | 'High' | 'Insufficient Data';
  acuteLoad7d: number;
  chronicLoad28dAvg: number;
  acuteChronicRatio: number | null;
  kineticZones: {
    cardiovascular: number;
    lowerKineticChain: number;
    upperBodyPower: number;
    neuromuscularReaction: number;
    coreStability: number;
  } | null;
  strengths: string[];
  improvementAreas: string[];
  modeledEstimates: {
    sprintPotentialNote: string;
    loadGuidance: string;
    projectedGainPct: number;
  };
  disclaimer: string;
}

function daysBetween(dateStr: string, refDate: Date): number {
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 9999;
  const diffMs = refDate.getTime() - parsed.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function normalizeScore(value: number, def: SportMetricDef): number {
  const range = def.maxValue - def.minValue || 1;
  let pct = ((value - def.minValue) / range) * 100;
  if (!def.higherIsBetter) {
    pct = 100 - pct;
  }
  return Math.max(0, Math.min(100, Math.round(pct)));
}

export function computeWorkloadMetrics(sessions: SessionRowWithMetrics[], referenceDate?: Date) {
  const now = referenceDate ?? new Date();
  let acute7d = 0;
  let chronic28dTotal = 0;

  for (const s of sessions) {
    const load = s.durationMinutes * s.intensityRpe;
    const ageDays = daysBetween(s.date, now);
    if (ageDays >= 0 && ageDays <= 7) {
      acute7d += load;
    }
    if (ageDays >= 0 && ageDays <= 28) {
      chronic28dTotal += load;
    }
  }

  const chronicWeeklyAvg = chronic28dTotal / 4;
  const acwr = chronicWeeklyAvg > 50 ? Number((acute7d / chronicWeeklyAvg).toFixed(2)) : null;

  let injuryRisk: DigitalTwinOutput['injuryRiskIndex'] = 'Insufficient Data';
  if (acwr !== null) {
    if (acwr < 0.8 || (acwr >= 0.8 && acwr <= 1.3)) injuryRisk = 'Low';
    else if (acwr <= 1.5) injuryRisk = 'Moderate';
    else if (acwr <= 1.75) injuryRisk = 'Elevated';
    else injuryRisk = 'High';
  }

  // Build 4-week rolling load buckets
  const weeklyBuckets = [
    { label: 'Wk -3', load: 0 },
    { label: 'Wk -2', load: 0 },
    { label: 'Wk -1', load: 0 },
    { label: 'Current', load: 0 },
  ];
  for (const s of sessions) {
    const ageDays = daysBetween(s.date, now);
    const load = Math.round(s.durationMinutes * s.intensityRpe);
    if (ageDays >= 0 && ageDays < 7) weeklyBuckets[3].load += load;
    else if (ageDays >= 7 && ageDays < 14) weeklyBuckets[2].load += load;
    else if (ageDays >= 14 && ageDays < 21) weeklyBuckets[1].load += load;
    else if (ageDays >= 21 && ageDays < 28) weeklyBuckets[0].load += load;
  }

  return {
    acuteLoad7d: Math.round(acute7d),
    chronicLoad28dAvg: Math.round(chronicWeeklyAvg),
    acuteChronicRatio: acwr,
    injuryRiskIndex: injuryRisk,
    weeklyBuckets,
  };
}

export function computeDigitalTwin(
  sessions: SessionRowWithMetrics[],
  metricDefs: SportMetricDef[]
): DigitalTwinOutput {
  const disclaimer =
    'Heuristic performance estimate computed locally from your logged training sessions. Not a clinical or medical diagnosis.';

  if (sessions.length === 0) {
    return {
      hasSufficientData: false,
      sessionCount: 0,
      lastUpdated: new Date().toISOString(),
      staminaScore: null,
      powerScore: null,
      agilityScore: null,
      tacticalScore: null,
      recoveryReadiness: null,
      injuryRiskIndex: 'Insufficient Data',
      acuteLoad7d: 0,
      chronicLoad28dAvg: 0,
      acuteChronicRatio: null,
      kineticZones: null,
      strengths: [],
      improvementAreas: [],
      modeledEstimates: {
        sprintPotentialNote: 'Log training sessions with sport metrics to unlock estimates.',
        loadGuidance: 'No recent load recorded in the last 28 days.',
        projectedGainPct: 0,
      },
      disclaimer,
    };
  }

  const workload = computeWorkloadMetrics(sessions);
  const metricScores: { def: SportMetricDef; score: number; avg: number }[] = [];

  for (const def of metricDefs) {
    const vals = sessions
      .map((s) => s.metrics[def.metricKey])
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (vals.length > 0) {
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      metricScores.push({ def, avg, score: normalizeScore(avg, def) });
    }
  }

  const meanMetricScore =
    metricScores.length > 0
      ? Math.round(metricScores.reduce((a, b) => a + b.score, 0) / metricScores.length)
      : 68;

  const avgRpe = sessions.reduce((a, s) => a + s.intensityRpe, 0) / sessions.length;
  const avgDuration = sessions.reduce((a, s) => a + s.durationMinutes, 0) / sessions.length;

  const staminaScore = Math.max(35, Math.min(99, Math.round(meanMetricScore * 0.65 + Math.min(100, avgDuration) * 0.35)));
  const powerScore = Math.max(35, Math.min(99, Math.round(meanMetricScore * 0.75 + avgRpe * 2.5)));
  const agilityScore = Math.max(35, Math.min(99, Math.round(meanMetricScore * 0.8 + 14)));
  const tacticalScore = Math.max(35, Math.min(99, Math.round(Math.min(100, sessions.length * 6 + 52))));

  const acwrPenalty =
    workload.acuteChronicRatio === null
      ? 0
      : workload.acuteChronicRatio > 1.35
      ? Math.round((workload.acuteChronicRatio - 1.35) * 38)
      : workload.acuteChronicRatio < 0.75
      ? 8
      : 0;
  const recoveryReadiness = Math.max(30, Math.min(98, Math.round(92 - acwrPenalty - Math.max(0, avgRpe - 7.5) * 4)));

  const sortedByScore = [...metricScores].sort((a, b) => b.score - a.score);
  const strengths = sortedByScore
    .slice(0, 3)
    .map((m) => `${m.def.label}: avg ${m.avg.toFixed(1)} ${m.def.unit} (${m.score}/100 index)`);
  const improvementAreas = sortedByScore
    .slice(-3)
    .reverse()
    .filter((m) => m.score < 85)
    .map((m) => `${m.def.label}: target ${m.def.benchmarkElite} ${m.def.unit} (current ${m.avg.toFixed(1)})`);

  return {
    hasSufficientData: true,
    sessionCount: sessions.length,
    lastUpdated: new Date().toISOString(),
    staminaScore,
    powerScore,
    agilityScore,
    tacticalScore,
    recoveryReadiness,
    injuryRiskIndex: workload.injuryRiskIndex,
    acuteLoad7d: workload.acuteLoad7d,
    chronicLoad28dAvg: workload.chronicLoad28dAvg,
    acuteChronicRatio: workload.acuteChronicRatio,
    kineticZones: {
      cardiovascular: staminaScore,
      lowerKineticChain: Math.min(99, Math.round((powerScore + agilityScore) / 2)),
      upperBodyPower: Math.max(35, powerScore - 5),
      neuromuscularReaction: agilityScore,
      coreStability: Math.round((staminaScore + tacticalScore) / 2),
    },
    strengths:
      strengths.length > 0
        ? strengths
        : ['Consistent training session logging established'],
    improvementAreas:
      improvementAreas.length > 0
        ? improvementAreas
        : ['Record more sport-specific metrics to surface benchmark gaps'],
    modeledEstimates: {
      sprintPotentialNote:
        workload.acuteChronicRatio && workload.acuteChronicRatio > 1.35
          ? 'High acute load detected — prioritize tapering before peak testing.'
          : 'Workload balance supports progressive intensity adaptation.',
      loadGuidance:
        workload.acuteChronicRatio === null
          ? 'Log sessions across 4 weeks to establish a rolling ACWR baseline.'
          : `Current 7d/28d ratio is ${workload.acuteChronicRatio} (${workload.injuryRiskIndex} risk band).`,
      projectedGainPct: Number(Math.max(1.2, Math.min(9.5, (100 - meanMetricScore) * 0.14)).toFixed(1)),
    },
    disclaimer,
  };
}

export interface SimulationInput {
  weeklyVolumeHours: number;
  strengthSessionsPerWeek: number;
  sprintDrillIntensity: number;
  recoverySleepHours: number;
  nutritionAdherence: number;
  taperingDays: number;
}

export function runImpulseResponseSimulation(input: SimulationInput) {
  const sleepFactor = Math.max(0.4, Math.min(1.2, (input.recoverySleepHours - 4.5) / 4));
  const nutritionFactor = Math.max(0.5, Math.min(1.15, input.nutritionAdherence / 88));
  const taperBoost = Math.min(1.2, input.taperingDays * 0.16);

  const rawLoad = input.weeklyVolumeHours * 10 + input.strengthSessionsPerWeek * 16 + input.sprintDrillIntensity * 8;
  const fatigueIndex = Math.max(
    10,
    Math.min(100, Math.round(rawLoad / (sleepFactor * nutritionFactor * 2.2) - taperBoost * 18))
  );

  const speedGain =
    (input.sprintDrillIntensity * 0.015 + input.strengthSessionsPerWeek * 0.022) *
      sleepFactor *
      nutritionFactor -
    Math.max(0, fatigueIndex - 72) * 0.004;

  const vo2Gain =
    (input.weeklyVolumeHours * 0.34 - Math.max(0, fatigueIndex - 78) * 0.08) *
    sleepFactor *
    nutritionFactor;

  const outputDelta =
    speedGain * 14 + vo2Gain * 1.45 + taperBoost * 1.8 - Math.max(0, fatigueIndex - 70) * 0.25;

  let injuryRiskChange = 'Neutral load profile';
  if (fatigueIndex > 78) injuryRiskChange = '+24% Elevated Risk';
  else if (fatigueIndex > 62) injuryRiskChange = '+8% Moderate Load';
  else if (fatigueIndex < 42) injuryRiskChange = '-16% Lower Risk';
  else injuryRiskChange = '-6% Optimal Zone';

  let summaryRecommendation =
    'Balanced microcycle stimulus. Maintain sleep consistency and monitor morning readiness.';
  if (fatigueIndex > 78) {
    summaryRecommendation =
      'Acute fatigue exceeds optimal adaptation thresholds. Add 2 tapering days or reduce sprint intensity.';
  } else if (input.recoverySleepHours < 7) {
    summaryRecommendation =
      'Sleep duration limits neuromuscular recovery. Increasing to 8+ hours yields stronger modelled gains.';
  } else if (outputDelta > 5) {
    summaryRecommendation =
      'Strong modelled adaptation window combining progressive load with sufficient recovery.';
  }

  return {
    modeledSprintDelta: Number((-Math.max(-0.15, Math.min(0.45, speedGain))).toFixed(2)),
    modeledVo2MaxDelta: Number(Math.max(-2.5, Math.min(6.5, vo2Gain)).toFixed(1)),
    modeledFatigueIndex: fatigueIndex,
    injuryRiskChange,
    modeledMatchOutputDelta: Number(Math.max(-8, Math.min(14, outputDelta)).toFixed(1)),
    summaryRecommendation,
    isModeledEstimate: true,
    disclaimer: 'Modeled impulse-response simulation for planning only; not a guaranteed physiological outcome.',
  };
}
