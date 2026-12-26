export type UserRole = 'athlete' | 'coach' | 'academy_admin' | 'scout';

export type PassportVisibility = 'public' | 'scout_only' | 'academy_only' | 'private';

export type SessionType =
  | 'Training'
  | 'Match / Competition'
  | 'Recovery / Rehab'
  | 'Fitness Assessment'
  | 'Tactical Drill';

export type SessionStatus = 'Completed' | 'Pending Review' | 'Approved' | 'Flagged';

export interface UserProfile {
  id: number;
  uid: string;
  name: string;
  role: UserRole;
  requestedRole?: string | null;
  roleApprovalStatus?: string;
  email: string;
  phone?: string;
  authProvider?: string;
  avatar: string | null;
  verified: boolean;
  onboardingComplete: boolean;
  sport: string;
  position: string;
  club: string;
  organization?: string;
  certification?: string;
  nationality: string;
  age?: number;
  heightCm?: number;
  weightKg?: number;
  dominantSide?: 'Left' | 'Right' | 'Ambidextrous';
  availabilityStatus?: 'Available' | 'Under Contract' | 'Trial Invited' | 'Signed';
  bio: string;
  passportVisibility: PassportVisibility;
  passportCode: string;
}

export interface MetricDefinition {
  id: string;
  label: string;
  unit: string;
  type: string;
  description: string;
  higherIsBetter: boolean;
  benchmarkElite: number;
  benchmarkIntermediate: number;
  min: number;
  max: number;
}

export interface SportDefinition {
  id: string;
  name: string;
  category: 'Team Field' | 'Racket' | 'Athletics' | 'Court' | 'Water' | 'Combat';
  iconName: string;
  positions: string[];
  events?: string[];
  metrics: MetricDefinition[];
  description: string;
  popularLeagues: string[];
  isCustom?: boolean;
}

export interface TrainingSession {
  id: number;
  athleteId: number;
  athleteName?: string;
  sportId: string;
  date: string;
  sessionType: SessionType;
  title: string;
  durationMinutes: number;
  intensityRpe: number;
  heartRateAvg: number | null;
  heartRateMax: number | null;
  notes: string | null;
  status: SessionStatus;
  coachFeedback: string | null;
  verifiedByDevice: string;
  metrics: Record<string, number>;
}

export interface CompetitionResult {
  id: number;
  athleteId: number;
  sportId: string;
  date: string;
  tournament: string;
  opponentOrDivision: string;
  result:
    | 'Won'
    | 'Lost'
    | 'Draw'
    | 'Podium (1st)'
    | 'Podium (2nd)'
    | 'Podium (3rd)'
    | 'Completed';
  scoreOrTime: string;
  keyStats: Record<string, string | number>;
  notes: string | null;
  verified: boolean;
}

export interface PerformanceRecord {
  id: number;
  athleteId: number;
  sportId: string;
  title: string;
  metricLabel: string;
  valueText: string;
  numericValue: number | null;
  unit: string | null;
  recordedDate: string;
  verifiedMethod: 'Laser Gate' | 'GPS Tracker' | 'Official Referee Log' | 'Lab Spirometry' | 'Self-Reported';
  authority: string | null;
  verified: boolean;
}

export interface PerformanceGoal {
  id: number;
  athleteId: number;
  sportId: string;
  title: string;
  metricKey: string;
  metricLabel: string;
  currentValue: number;
  targetValue: number;
  unit: string;
  startDate: string;
  targetDate: string;
  category: 'Speed' | 'Endurance' | 'Power' | 'Technique' | 'Match Impact';
  status: 'In Progress' | 'Completed' | 'Overdue';
  assignedById: number | null;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: 'training' | 'goal' | 'review' | 'system' | 'passport';
  read: boolean;
  actionView: string | null;
  createdAt: string;
}

export interface DashboardPayload {
  sportId: string;
  hasData: boolean;
  summary: {
    sessionsLogged: number;
    totalMinutes: number;
    acuteLoad7d: number;
    chronicLoad28dAvg: number;
    acwr: number | null;
    injuryRisk: string;
    readinessScore: number | null;
    avgHeartRate: number | null;
    activeGoalsCount: number;
    completedGoalsCount: number;
    recordsCount: number;
    primaryMetricLabel: string;
    primaryMetricUnit: string;
    bestPrimaryValue: number | null;
  };
  trendSeries: Array<{ date: string; value: number; secondaryValue?: number }>;
  weeklyBuckets: Array<{ label: string; load: number }>;
  radarData: Array<{ label: string; value: number; benchmark: number }>;
  recentSessions: TrainingSession[];
  recentResults: CompetitionResult[];
  activeGoals: PerformanceGoal[];
  records: PerformanceRecord[];
}

export interface DigitalTwinData {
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

export interface ScoutProspect {
  id: number;
  name: string;
  age: number | null;
  sportId: string;
  position: string;
  club: string;
  nationality: string;
  verified: boolean;
  avatar: string | null;
  passportCode: string;
  email: string | null;
  availabilityStatus: string;
  keyStats: Record<string, string | number>;
  isBookmarked: boolean;
  scoutNotes: string;
  sessionCount: number;
}

export interface SimulationParams {
  weeklyVolumeHours: number;
  strengthSessionsPerWeek: number;
  sprintDrillIntensity: number;
  recoverySleepHours: number;
  nutritionAdherence: number;
  taperingDays: number;
}

export interface SimulationResult {
  modeledSprintDelta: number;
  modeledVo2MaxDelta: number;
  modeledFatigueIndex: number;
  injuryRiskChange: string;
  modeledMatchOutputDelta: number;
  summaryRecommendation: string;
  isModeledEstimate: boolean;
  disclaimer: string;
}

export interface TeamItem {
  id: number;
  name: string;
  sportId: string;
  division: string;
  headCoachId?: number | null;
  headCoachName?: string;
  athleteCount?: number;
  memberCount?: number;
  upcomingEvent: string;
}
