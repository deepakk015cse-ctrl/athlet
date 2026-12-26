import { eq, sql } from 'drizzle-orm';
import { getDb, runDbQuery } from './index.ts';
import {
  roles,
  sports,
  sportMetrics,
  trainingSessions,
  sessionMetrics,
  matchResults,
  performanceRecords,
  goals,
  teams,
  teamMemberships,
  notifications,
} from './schema.ts';
import { SPORTS_CATALOG } from '../data/sportsCatalog.ts';

let catalogSeededInProcess = false;

const ROLE_DEFINITIONS = [
  { name: 'athlete', description: 'Tracks personal training, results, goals, and passport visibility' },
  { name: 'coach', description: 'Manages teams, reviews sessions, compares athletes, and assigns goals' },
  { name: 'academy_admin', description: 'Administers organization users, roles, squads, and compliance' },
  { name: 'scout', description: 'Discovers authorized athlete passports and manages watchlists' },
];

export async function ensureCatalogSeeded(): Promise<void> {
  if (catalogSeededInProcess) return;
  const db = getDb();

  await runDbQuery('ensureCatalogSeeded', async () => {
    for (const r of ROLE_DEFINITIONS) {
      await db.insert(roles).values(r).onConflictDoNothing();
    }

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(sports);

    if (count === 0) {
      for (const sport of SPORTS_CATALOG) {
        await db
          .insert(sports)
          .values({
            id: sport.id,
            name: sport.name,
            category: sport.category,
            description: sport.description,
            iconName: sport.iconName,
            positions: sport.positions,
            events: sport.events ?? null,
            popularLeagues: sport.popularLeagues,
            isCustom: false,
          })
          .onConflictDoNothing();

        for (const metric of sport.metrics) {
          await db
            .insert(sportMetrics)
            .values({
              sportId: sport.id,
              metricKey: metric.id,
              label: metric.label,
              unit: metric.unit,
              type: metric.type,
              description: metric.description,
              higherIsBetter: metric.higherIsBetter,
              benchmarkElite: metric.benchmarkElite,
              benchmarkIntermediate: metric.benchmarkIntermediate,
              minValue: metric.min,
              maxValue: metric.max,
            })
            .onConflictDoNothing();
        }
      }
    }
    catalogSeededInProcess = true;
  });
}

function isoDateDaysAgo(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

function isoDateDaysAhead(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

/**
 * Populates realistic starter training records for a signed-in user ONLY when explicitly requested.
 */
export async function seedStarterDataForUser(userId: number, sportId: string): Promise<void> {
  await ensureCatalogSeeded();
  const db = getDb();

  await runDbQuery('seedStarterDataForUser', async () => {
    const existingSessions = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(trainingSessions)
      .where(eq(trainingSessions.athleteId, userId));

    if ((existingSessions[0]?.count ?? 0) > 0) {
      return;
    }

    const sportRow = await db.select().from(sports).where(eq(sports.id, sportId)).limit(1);
    const activeSportId = sportRow.length > 0 ? sportRow[0].id : 'football';
    const sportMetricDefs = await db
      .select()
      .from(sportMetrics)
      .where(eq(sportMetrics.sportId, activeSportId));

    const buildMetrics = (factor: number): Record<string, number> => {
      const out: Record<string, number> = {};
      for (const m of sportMetricDefs) {
        const span = m.benchmarkElite - m.benchmarkIntermediate;
        const val = m.higherIsBetter
          ? m.benchmarkIntermediate + span * factor
          : m.benchmarkIntermediate + span * factor;
        out[m.metricKey] = Number(Math.max(m.minValue, Math.min(m.maxValue, val)).toFixed(2));
      }
      return out;
    };

    const sessionTemplates = [
      { daysAgo: 21, title: 'Aerobic Base Conditioning', type: 'Training', duration: 75, rpe: 7.0, hrAvg: 146, hrMax: 176, status: 'Approved', factor: 0.45 },
      { daysAgo: 17, title: 'High-Velocity Sprint Block', type: 'Training', duration: 70, rpe: 8.5, hrAvg: 152, hrMax: 186, status: 'Approved', factor: 0.62 },
      { daysAgo: 13, title: 'Competitive League Fixture', type: 'Match / Competition', duration: 90, rpe: 9.0, hrAvg: 162, hrMax: 192, status: 'Approved', factor: 0.78 },
      { daysAgo: 9, title: 'Tactical Press & Recovery Flow', type: 'Tactical Drill', duration: 60, rpe: 6.5, hrAvg: 138, hrMax: 168, status: 'Approved', factor: 0.58 },
      { daysAgo: 5, title: 'Threshold Repeat Intervals', type: 'Fitness Assessment', duration: 65, rpe: 8.2, hrAvg: 155, hrMax: 189, status: 'Approved', factor: 0.85 },
      { daysAgo: 2, title: 'Match Simulation & Finisher', type: 'Match / Competition', duration: 85, rpe: 8.8, hrAvg: 158, hrMax: 190, status: 'Pending Review', factor: 0.91 },
    ];

    for (const tpl of sessionTemplates) {
      const [inserted] = await db
        .insert(trainingSessions)
        .values({
          athleteId: userId,
          sportId: activeSportId,
          date: isoDateDaysAgo(tpl.daysAgo),
          sessionType: tpl.type,
          title: tpl.title,
          durationMinutes: tpl.duration,
          intensityRpe: tpl.rpe,
          heartRateAvg: tpl.hrAvg,
          heartRateMax: tpl.hrMax,
          notes: 'Sample starter session — edit or delete anytime.',
          status: tpl.status,
          verifiedByDevice: 'Manual Log',
        })
        .returning();

      const metricsObj = buildMetrics(tpl.factor);
      const metricRows = Object.entries(metricsObj).map(([metricKey, value]) => ({
        sessionId: inserted.id,
        metricKey,
        value,
      }));
      if (metricRows.length > 0) {
        await db.insert(sessionMetrics).values(metricRows).onConflictDoNothing();
      }
    }

    await db.insert(matchResults).values([
      {
        athleteId: userId,
        sportId: activeSportId,
        date: isoDateDaysAgo(13),
        tournament: 'Regional Development Cup',
        opponentOrDivision: 'Northside Athletic',
        result: 'Won',
        scoreOrTime: '3 - 1',
        keyStats: { Intensity: '9.0 RPE', Duration: '90 min' },
        notes: 'Starter competition entry. Replace with verified match data.',
        verified: false,
      },
      {
        athleteId: userId,
        sportId: activeSportId,
        date: isoDateDaysAgo(27),
        tournament: 'Pre-Season Invitational',
        opponentOrDivision: 'City United U-21',
        result: 'Draw',
        scoreOrTime: '2 - 2',
        keyStats: { Intensity: '8.4 RPE', Duration: '82 min' },
        notes: 'Consistent late-game output.',
        verified: false,
      },
    ]);

    const firstMetric = sportMetricDefs[0];
    const secondMetric = sportMetricDefs[1] ?? sportMetricDefs[0];

    if (firstMetric) {
      await db.insert(performanceRecords).values([
        {
          athleteId: userId,
          sportId: activeSportId,
          title: `Personal Best: ${firstMetric.label}`,
          metricLabel: firstMetric.label,
          valueText: `${firstMetric.benchmarkIntermediate.toFixed(1)} ${firstMetric.unit}`,
          numericValue: firstMetric.benchmarkIntermediate,
          unit: firstMetric.unit,
          recordedDate: isoDateDaysAgo(5),
          verifiedMethod: 'Self-Reported',
          authority: 'Sample Entry',
          verified: false,
        },
      ]);

      await db.insert(goals).values([
        {
          athleteId: userId,
          sportId: activeSportId,
          title: `Reach ${firstMetric.benchmarkElite} ${firstMetric.unit} in ${firstMetric.label}`,
          metricKey: firstMetric.metricKey,
          metricLabel: firstMetric.label,
          currentValue: Number(
            (firstMetric.benchmarkIntermediate + (firstMetric.benchmarkElite - firstMetric.benchmarkIntermediate) * 0.65).toFixed(2)
          ),
          targetValue: firstMetric.benchmarkElite,
          unit: firstMetric.unit,
          startDate: isoDateDaysAgo(21),
          targetDate: isoDateDaysAhead(35),
          category: 'Endurance',
          status: 'In Progress',
        },
        ...(secondMetric && secondMetric.metricKey !== firstMetric.metricKey
          ? [
              {
                athleteId: userId,
                sportId: activeSportId,
                title: `Target ${secondMetric.benchmarkElite} ${secondMetric.unit} in ${secondMetric.label}`,
                metricKey: secondMetric.metricKey,
                metricLabel: secondMetric.label,
                currentValue: Number(
                  (secondMetric.benchmarkIntermediate + (secondMetric.benchmarkElite - secondMetric.benchmarkIntermediate) * 0.5).toFixed(2)
                ),
                targetValue: secondMetric.benchmarkElite,
                unit: secondMetric.unit,
                startDate: isoDateDaysAgo(14),
                targetDate: isoDateDaysAhead(45),
                category: 'Speed',
                status: 'In Progress',
              },
            ]
          : []),
      ]);
    }

    // Create a starter team if none exists for this user
    const existingTeams = await db.select({ count: sql<number>`count(*)::int` }).from(teams);
    if ((existingTeams[0]?.count ?? 0) === 0) {
      const [team] = await db
        .insert(teams)
        .values({
          name: 'First Performance Squad',
          sportId: activeSportId,
          division: 'Regional Development',
          headCoachId: userId,
          upcomingEvent: 'Upcoming Fixture',
        })
        .returning();
      await db
        .insert(teamMemberships)
        .values({ teamId: team.id, userId, roleInTeam: 'Athlete', status: 'Active' })
        .onConflictDoNothing();
    }

    await db.insert(notifications).values({
      userId,
      title: 'Starter dataset loaded',
      message: 'Sample training sessions, results, and goals were added to your workspace. Edit or remove them anytime.',
      type: 'system',
      read: false,
      actionView: 'sessions',
    });
  });
}
