import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  doublePrecision,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

// 1. Roles lookup table
export const roles = pgTable('roles', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(), // 'athlete' | 'coach' | 'academy_admin' | 'scout'
  description: text('description').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 2. Users table (linked to Firebase Auth UID)
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    name: text('name').notNull(),
    role: text('role')
      .notNull()
      .default('athlete')
      .references(() => roles.name),
    avatarUrl: text('avatar_url'),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    authProvider: text('auth_provider').notNull().default('google'), // 'google' | 'password' | 'both'
    requestedRole: text('requested_role'),
    roleApprovalStatus: text('role_approval_status').notNull().default('approved'), // 'approved' | 'pending' | 'rejected'
    termsAcceptedAt: timestamp('terms_accepted_at', { withTimezone: true }),
    verified: boolean('verified').notNull().default(false),
    status: text('status').notNull().default('active'), // 'active' | 'pending' | 'suspended'
    onboardingComplete: boolean('onboarding_complete').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('users_role_idx').on(table.role)]
);

// 3. Sports catalog
export const sports = pgTable('sports', {
  id: text('id').primaryKey(), // slug e.g. 'football', 'cricket'
  name: text('name').notNull(),
  category: text('category').notNull(), // 'Team Field' | 'Racket' | 'Athletics' | 'Court' | 'Water' | 'Combat'
  description: text('description').notNull(),
  iconName: text('icon_name').notNull().default('Activity'),
  positions: jsonb('positions').$type<string[]>().notNull().default([]),
  events: jsonb('events').$type<string[]>(),
  popularLeagues: jsonb('popular_leagues').$type<string[]>().notNull().default([]),
  isCustom: boolean('is_custom').notNull().default(false),
  createdById: integer('created_by_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

// 4. Sport metric definitions
export const sportMetrics = pgTable(
  'sport_metrics',
  {
    id: serial('id').primaryKey(),
    sportId: text('sport_id')
      .notNull()
      .references(() => sports.id, { onDelete: 'cascade' }),
    metricKey: text('metric_key').notNull(),
    label: text('label').notNull(),
    unit: text('unit').notNull(),
    type: text('type').notNull(), // 'number' | 'time' | 'distance' | 'percentage' | 'speed' | 'count'
    description: text('description').notNull(),
    higherIsBetter: boolean('higher_is_better').notNull().default(true),
    benchmarkElite: doublePrecision('benchmark_elite').notNull(),
    benchmarkIntermediate: doublePrecision('benchmark_intermediate').notNull(),
    minValue: doublePrecision('min_value').notNull(),
    maxValue: doublePrecision('max_value').notNull(),
  },
  (table) => [
    uniqueIndex('sport_metrics_sport_key_idx').on(table.sportId, table.metricKey),
    index('sport_metrics_sport_idx').on(table.sportId),
  ]
);

// 5. Athlete / member profiles
export const athleteProfiles = pgTable(
  'athlete_profiles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    sportId: text('sport_id')
      .notNull()
      .default('football')
      .references(() => sports.id),
    position: text('position'),
    club: text('club'),
    nationality: text('nationality'),
    age: integer('age'),
    heightCm: integer('height_cm'),
    weightKg: integer('weight_kg'),
    dominantSide: text('dominant_side'), // 'Left' | 'Right' | 'Ambidextrous'
    organization: text('organization'),
    certification: text('certification'),
    availabilityStatus: text('availability_status').notNull().default('Available'), // 'Available' | 'Under Contract' | 'Trial Invited' | 'Signed'
    bio: text('bio'),
    verified: boolean('verified').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('athlete_profiles_sport_idx').on(table.sportId)]
);

// 6. Teams / Squads
export const teams = pgTable(
  'teams',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    sportId: text('sport_id')
      .notNull()
      .references(() => sports.id),
    division: text('division').notNull().default('Development Division'),
    headCoachId: integer('head_coach_id').references(() => users.id, { onDelete: 'set null' }),
    upcomingEvent: text('upcoming_event'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('teams_sport_idx').on(table.sportId),
    index('teams_coach_idx').on(table.headCoachId),
  ]
);

// 7. Team Memberships
export const teamMemberships = pgTable(
  'team_memberships',
  {
    id: serial('id').primaryKey(),
    teamId: integer('team_id')
      .notNull()
      .references(() => teams.id, { onDelete: 'cascade' }),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    roleInTeam: text('role_in_team').notNull().default('Athlete'),
    status: text('status').notNull().default('Active'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('team_memberships_unique_idx').on(table.teamId, table.userId),
    index('team_memberships_user_idx').on(table.userId),
  ]
);

// 8. Training Sessions
export const trainingSessions = pgTable(
  'training_sessions',
  {
    id: serial('id').primaryKey(),
    athleteId: integer('athlete_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sportId: text('sport_id')
      .notNull()
      .references(() => sports.id),
    date: text('date').notNull(), // YYYY-MM-DD
    sessionType: text('session_type').notNull(),
    title: text('title').notNull(),
    durationMinutes: integer('duration_minutes').notNull(),
    intensityRpe: doublePrecision('intensity_rpe').notNull(),
    heartRateAvg: integer('heart_rate_avg'),
    heartRateMax: integer('heart_rate_max'),
    notes: text('notes'),
    status: text('status').notNull().default('Pending Review'), // 'Completed' | 'Pending Review' | 'Approved' | 'Flagged'
    coachFeedback: text('coach_feedback'),
    reviewedById: integer('reviewed_by_id').references(() => users.id, { onDelete: 'set null' }),
    verifiedByDevice: text('verified_by_device').notNull().default('Manual Log'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('training_sessions_athlete_date_idx').on(table.athleteId, table.date),
    index('training_sessions_sport_idx').on(table.sportId),
    index('training_sessions_status_idx').on(table.status),
  ]
);

// 9. Session Metrics (normalized key-value per session)
export const sessionMetrics = pgTable(
  'session_metrics',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .notNull()
      .references(() => trainingSessions.id, { onDelete: 'cascade' }),
    metricKey: text('metric_key').notNull(),
    value: doublePrecision('value').notNull(),
  },
  (table) => [
    uniqueIndex('session_metrics_unique_idx').on(table.sessionId, table.metricKey),
    index('session_metrics_session_idx').on(table.sessionId),
  ]
);

// 10. Match / Competition Results
export const matchResults = pgTable(
  'match_results',
  {
    id: serial('id').primaryKey(),
    athleteId: integer('athlete_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sportId: text('sport_id')
      .notNull()
      .references(() => sports.id),
    date: text('date').notNull(),
    tournament: text('tournament').notNull(),
    opponentOrDivision: text('opponent_or_division').notNull(),
    result: text('result').notNull(),
    scoreOrTime: text('score_or_time').notNull(),
    keyStats: jsonb('key_stats').$type<Record<string, string | number>>().notNull().default({}),
    notes: text('notes'),
    verified: boolean('verified').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('match_results_athlete_date_idx').on(table.athleteId, table.date),
    index('match_results_sport_idx').on(table.sportId),
  ]
);

// 11. Performance Records / Personal Bests
export const performanceRecords = pgTable(
  'performance_records',
  {
    id: serial('id').primaryKey(),
    athleteId: integer('athlete_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sportId: text('sport_id')
      .notNull()
      .references(() => sports.id),
    title: text('title').notNull(),
    metricLabel: text('metric_label').notNull(),
    valueText: text('value_text').notNull(),
    numericValue: doublePrecision('numeric_value'),
    unit: text('unit'),
    recordedDate: text('recorded_date').notNull(),
    verifiedMethod: text('verified_method').notNull().default('Self-Reported'),
    authority: text('authority'),
    verified: boolean('verified').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('performance_records_athlete_idx').on(table.athleteId),
    index('performance_records_sport_idx').on(table.sportId),
  ]
);

// 12. Performance Goals
export const goals = pgTable(
  'goals',
  {
    id: serial('id').primaryKey(),
    athleteId: integer('athlete_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    sportId: text('sport_id')
      .notNull()
      .references(() => sports.id),
    title: text('title').notNull(),
    metricKey: text('metric_key').notNull(),
    metricLabel: text('metric_label').notNull(),
    currentValue: doublePrecision('current_value').notNull(),
    targetValue: doublePrecision('target_value').notNull(),
    unit: text('unit').notNull(),
    startDate: text('start_date').notNull(),
    targetDate: text('target_date').notNull(),
    category: text('category').notNull(),
    status: text('status').notNull().default('In Progress'),
    assignedById: integer('assigned_by_id').references(() => users.id, { onDelete: 'set null' }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('goals_athlete_idx').on(table.athleteId),
    index('goals_status_idx').on(table.status),
  ]
);

// 13. Performance Passports
export const performancePassports = pgTable('performance_passports', {
  id: serial('id').primaryKey(),
  athleteId: integer('athlete_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  passportCode: text('passport_code').notNull().unique(),
  visibility: text('visibility').notNull().default('scout_only'), // 'public' | 'scout_only' | 'academy_only' | 'private'
  shareBiometrics: boolean('share_biometrics').notNull().default(true),
  shareRawGps: boolean('share_raw_gps').notNull().default(false),
  shareContact: boolean('share_contact').notNull().default(false),
  shareMedical: boolean('share_medical').notNull().default(false),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// 14. Granular Sharing Permissions on Passports
export const sharingPermissions = pgTable(
  'sharing_permissions',
  {
    id: serial('id').primaryKey(),
    passportId: integer('passport_id')
      .notNull()
      .references(() => performancePassports.id, { onDelete: 'cascade' }),
    granteeRole: text('grantee_role').notNull(), // 'scout' | 'coach' | 'academy_admin'
    granteeUserId: integer('grantee_user_id').references(() => users.id, { onDelete: 'cascade' }),
    accessLevel: text('access_level').notNull().default('verified_summary'), // 'verified_summary' | 'full_metrics'
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('sharing_permissions_passport_idx').on(table.passportId)]
);

// 15. Scout Watchlist & Private Notes
export const scoutWatchlist = pgTable(
  'scout_watchlist',
  {
    id: serial('id').primaryKey(),
    scoutId: integer('scout_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    athleteId: integer('athlete_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    bookmarked: boolean('bookmarked').notNull().default(false),
    notes: text('notes').notNull().default(''),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('scout_watchlist_unique_idx').on(table.scoutId, table.athleteId),
    index('scout_watchlist_scout_idx').on(table.scoutId),
  ]
);

// 16. Notifications
export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull().default('system'), // 'training' | 'goal' | 'review' | 'system' | 'passport'
    read: boolean('read').notNull().default(false),
    actionView: text('action_view'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('notifications_user_read_idx').on(table.userId, table.read)]
);

// 17. Server-side opaque session tokens (SHA-256 hashed)
export const authSessions = pgTable(
  'auth_sessions',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('auth_sessions_user_idx').on(table.userId)]
);

// 18. Single-use password reset tokens (SHA-256 hashed)
export const passwordResetTokens = pgTable(
  'password_reset_tokens',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('password_reset_tokens_user_idx').on(table.userId)]
);
