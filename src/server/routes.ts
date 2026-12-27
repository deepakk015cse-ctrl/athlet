import { Router, type Request, type Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { and, desc, eq, gt, inArray, isNull, or, sql } from 'drizzle-orm';
import { GoogleGenAI } from '@google/genai';
import { getDb, runDbQuery } from '../db/index.ts';
import {
  users,
  roles,
  sports,
  sportMetrics,
  athleteProfiles,
  teams,
  teamMemberships,
  trainingSessions,
  sessionMetrics,
  matchResults,
  performanceRecords,
  goals,
  performancePassports,
  sharingPermissions,
  scoutWatchlist,
  notifications,
  authSessions,
  passwordResetTokens,
} from '../db/schema.ts';
import { ensureCatalogSeeded, seedStarterDataForUser } from '../db/seedData.ts';
import {
  requireAuth,
  requireRoles,
  INITIAL_ADMIN_EMAILS,
  makePassportCode,
  type AppUserRole,
} from '../middleware/auth.ts';
import {
  hashPassword,
  verifyPassword,
  generateSessionToken,
  generateResetToken,
  hashToken,
  isStrongPassword,
  createRateLimiter,
} from '../lib/authCrypto.ts';
import {
  computeDigitalTwin,
  computeWorkloadMetrics,
  normalizeScore,
  runImpulseResponseSimulation,
  type SessionRowWithMetrics,
  type SportMetricDef,
} from './analytics.ts';

export const apiRouter = Router();

// Lazy Gemini AI client (server-side only)
let aiClient: GoogleGenAI | null = null;
function getAiClient(): GoogleGenAI | null {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return aiClient;
}

function parseIntId(raw: string | string[] | undefined): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

function safeError(res: Response, err: unknown, fallback = 'Request could not be completed') {
  const msg = err instanceof Error ? err.message : fallback;
  if (msg.startsWith('Database operation failed')) {
    return res.status(500).json({ error: fallback });
  }
  return res.status(500).json({ error: fallback });
}

function slugifySport(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 40);
}

async function loadSessionsWithMetrics(
  athleteIds: number[],
  sportFilter?: string
): Promise<SessionRowWithMetrics[]> {
  if (athleteIds.length === 0) return [];
  const db = getDb();

  const conditions = [inArray(trainingSessions.athleteId, athleteIds)];
  if (sportFilter && sportFilter !== 'all') {
    conditions.push(eq(trainingSessions.sportId, sportFilter));
  }

  const rows = await runDbQuery('loadSessions', () =>
    db
      .select({
        id: trainingSessions.id,
        athleteId: trainingSessions.athleteId,
        athleteName: users.name,
        sportId: trainingSessions.sportId,
        date: trainingSessions.date,
        sessionType: trainingSessions.sessionType,
        title: trainingSessions.title,
        durationMinutes: trainingSessions.durationMinutes,
        intensityRpe: trainingSessions.intensityRpe,
        heartRateAvg: trainingSessions.heartRateAvg,
        heartRateMax: trainingSessions.heartRateMax,
        notes: trainingSessions.notes,
        status: trainingSessions.status,
        coachFeedback: trainingSessions.coachFeedback,
        verifiedByDevice: trainingSessions.verifiedByDevice,
      })
      .from(trainingSessions)
      .innerJoin(users, eq(users.id, trainingSessions.athleteId))
      .where(and(...conditions))
      .orderBy(desc(trainingSessions.date), desc(trainingSessions.id))
  );

  if (rows.length === 0) return [];
  const sessionIds = rows.map((r) => r.id);

  const metricRows = await runDbQuery('loadSessionMetrics', () =>
    db.select().from(sessionMetrics).where(inArray(sessionMetrics.sessionId, sessionIds))
  );

  const metricsMap = new Map<number, Record<string, number>>();
  for (const mr of metricRows) {
    const existing = metricsMap.get(mr.sessionId) ?? {};
    existing[mr.metricKey] = mr.value;
    metricsMap.set(mr.sessionId, existing);
  }

  return rows.map((r) => ({
    ...r,
    metrics: metricsMap.get(r.id) ?? {},
  }));
}

async function loadSportMetricDefs(sportId: string): Promise<SportMetricDef[]> {
  const db = getDb();
  const rows = await runDbQuery('loadSportMetricDefs', () =>
    db.select().from(sportMetrics).where(eq(sportMetrics.sportId, sportId))
  );
  return rows.map((r) => ({
    metricKey: r.metricKey,
    label: r.label,
    unit: r.unit,
    higherIsBetter: r.higherIsBetter,
    benchmarkElite: r.benchmarkElite,
    benchmarkIntermediate: r.benchmarkIntermediate,
    minValue: r.minValue,
    maxValue: r.maxValue,
  }));
}

// ---------- PUBLIC ENDPOINTS ----------

apiRouter.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    platform: 'ATHLIX Performance Intelligence',
    aiEnabled: Boolean(process.env.GEMINI_API_KEY),
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/sports', async (_req, res) => {
  try {
    await ensureCatalogSeeded();
    const db = getDb();
    const [sportRows, metricRows] = await runDbQuery('getSportsCatalog', () =>
      Promise.all([db.select().from(sports).orderBy(sports.name), db.select().from(sportMetrics)])
    );

    const bySport = new Map<string, typeof metricRows>();
    for (const m of metricRows) {
      const list = bySport.get(m.sportId) ?? [];
      list.push(m);
      bySport.set(m.sportId, list);
    }

    return res.json({
      sports: sportRows.map((s) => ({
        id: s.id,
        name: s.name,
        category: s.category,
        description: s.description,
        iconName: s.iconName,
        positions: s.positions,
        events: s.events ?? undefined,
        popularLeagues: s.popularLeagues,
        isCustom: s.isCustom,
        metrics: (bySport.get(s.id) ?? []).map((m) => ({
          id: m.metricKey,
          label: m.label,
          unit: m.unit,
          type: m.type,
          description: m.description,
          higherIsBetter: m.higherIsBetter,
          benchmarkElite: m.benchmarkElite,
          benchmarkIntermediate: m.benchmarkIntermediate,
          min: m.minValue,
          max: m.maxValue,
        })),
      })),
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load sports catalog');
  }
});

// ---------- PUBLIC AUTHENTICATION ENDPOINTS ----------

const authLimiter = createRateLimiter(20, 15 * 60 * 1000);
const phoneRegex = /^\+?[0-9\s\-().]{7,20}$/;

const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(100),
    email: z.string().trim().email('Enter a valid email address').max(160),
    phone: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || phoneRegex.test(v), 'Enter a valid phone number'),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128, 'Password is too long')
      .refine(
        isStrongPassword,
        'Include uppercase, lowercase, a number, and a symbol'
      ),
    confirmPassword: z.string(),
    role: z.enum(['athlete', 'coach', 'academy_admin', 'scout']),
    preferredSport: z.string().trim().min(1, 'Select a preferred sport').max(50),
    termsAccepted: z.literal(true, {
      message: 'Accept the Terms & Conditions to continue',
    }),
    // Optional role-specific fields
    position: z.string().trim().max(80).optional(),
    club: z.string().trim().max(120).optional(),
    age: z.number().int().min(10).max(99).nullable().optional(),
    organization: z.string().trim().max(120).optional(),
    certification: z.string().trim().max(120).optional(),
    nationality: z.string().trim().max(80).optional(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

const publicAuthRouter = Router();
const PUBLIC_AUTH_PATHS = [
  '/auth/register',
  '/auth/login',
  '/auth/logout',
  '/auth/forgot-password',
  '/auth/reset-password',
];

for (const authPath of PUBLIC_AUTH_PATHS) {
  publicAuthRouter.options(authPath, (_req, res) => {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(204).end();
  });
}

publicAuthRouter.post('/auth/register', authLimiter, async (req, res) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      const flat = parsed.error.flatten().fieldErrors;
      const firstErr = Object.values(flat).flat()[0] || 'Please check your registration details';
      return res.status(400).json({ error: firstErr, fieldErrors: flat });
    }

    await ensureCatalogSeeded();
    const db = getDb();
    const d = parsed.data;
    const normalizedEmail = d.email.toLowerCase();

    const existing = await runDbQuery('checkDuplicateEmail', () =>
      db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail)).limit(1)
    );
    if (existing.length > 0) {
      return res.status(409).json({
        error: 'An account with this email already exists',
        fieldErrors: { email: ['An account with this email already exists'] },
      });
    }

    // Validate preferred sport exists
    const sportRow = await runDbQuery('checkSportExists', () =>
      db.select({ id: sports.id }).from(sports).where(eq(sports.id, d.preferredSport)).limit(1)
    );
    const sportId = sportRow.length > 0 ? sportRow[0].id : 'football';

    // Privileged role gating: academy_admin requires approval unless email is pre-authorized
    const isAdminAllowed = INITIAL_ADMIN_EMAILS.has(normalizedEmail);
    const needsApproval = d.role === 'academy_admin' && !isAdminAllowed;
    const assignedRole: AppUserRole = needsApproval ? 'athlete' : d.role;
    const requestedRole: string | null = needsApproval ? 'academy_admin' : null;
    const roleApprovalStatus = needsApproval ? 'pending' : 'approved';

    const passwordHash = await hashPassword(d.password);
    const uid = `local_${crypto.randomUUID()}`;

    const createdUser = await runDbQuery('registerUser', async () => {
      await db
        .insert(roles)
        .values({ name: assignedRole, description: `${assignedRole} role` })
        .onConflictDoNothing();

      const [userRow] = await db
        .insert(users)
        .values({
          uid,
          email: normalizedEmail,
          name: d.fullName,
          phone: d.phone || null,
          passwordHash,
          authProvider: 'password',
          role: assignedRole,
          requestedRole,
          roleApprovalStatus,
          termsAcceptedAt: new Date(),
          verified: false,
          status: 'active',
          onboardingComplete: true,
        })
        .returning({
          id: users.id,
          email: users.email,
          name: users.name,
          role: users.role,
          requestedRole: users.requestedRole,
          roleApprovalStatus: users.roleApprovalStatus,
        });

      await db.insert(athleteProfiles).values({
        userId: userRow.id,
        sportId,
        position: d.position || null,
        club: d.club || null,
        nationality: d.nationality || null,
        age: d.age ?? null,
        organization: d.organization || null,
        certification: d.certification || null,
        verified: false,
      });

      await db.insert(performancePassports).values({
        athleteId: userRow.id,
        passportCode: makePassportCode(userRow.id),
        visibility: 'scout_only',
      });

      await db.insert(notifications).values({
        userId: userRow.id,
        title: needsApproval ? 'Account created (admin review pending)' : 'Welcome to ATHLIX',
        message: needsApproval
          ? 'Your account is active with Athlete access while an existing administrator reviews your Academy Administrator request.'
          : 'Your profile is ready. Log your first session or load starter sample data from the dashboard.',
        type: 'system',
        read: false,
        actionView:
          assignedRole === 'coach'
            ? 'coach-workspace'
            : assignedRole === 'academy_admin'
            ? 'admin-command'
            : assignedRole === 'scout'
            ? 'scout-discovery'
            : 'dashboard',
      });

      return userRow;
    });

    return res.status(201).json({
      success: true,
      pendingAdminApproval: needsApproval,
      message: needsApproval
        ? 'Account created. Administrator privileges require approval — you can sign in now with Athlete access.'
        : 'Account created successfully. Please sign in with your email and password.',
      user: createdUser,
    });
  } catch (err) {
    // Catch unique constraint race condition gracefully
    if (err instanceof Error && err.cause && typeof err.cause === 'object' && 'code' in err.cause && (err.cause as { code?: string }).code === '23505') {
      return res.status(409).json({
        error: 'An account with this email already exists',
        fieldErrors: { email: ['An account with this email already exists'] },
      });
    }
    return safeError(res, err, 'Could not create account. Please try again.');
  }
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

publicAuthRouter.post('/auth/login', authLimiter, async (req, res) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid email and password' });
    }
    const db = getDb();
    const normalizedEmail = parsed.data.email.toLowerCase();

    const rows = await runDbQuery('loginLookup', () =>
      db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1)
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const userRow = rows[0];
    if (userRow.status === 'suspended') {
      return res.status(403).json({ error: 'Account is suspended' });
    }

    if (!userRow.passwordHash) {
      return res.status(401).json({
        error: 'This account uses Google Sign-In. Continue with Google to sign in.',
      });
    }

    const valid = await verifyPassword(parsed.data.password, userRow.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const rawToken = generateSessionToken();
    const tokenDigest = hashToken(rawToken);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await runDbQuery('createAuthSession', () =>
      db.insert(authSessions).values({
        userId: userRow.id,
        tokenHash: tokenDigest,
        expiresAt,
      })
    );

    const [profileRows, passportRows] = await runDbQuery('loginProfile', () =>
      Promise.all([
        db.select().from(athleteProfiles).where(eq(athleteProfiles.userId, userRow.id)).limit(1),
        db.select().from(performancePassports).where(eq(performancePassports.athleteId, userRow.id)).limit(1),
      ])
    );

    const p = profileRows[0];
    const pass = passportRows[0];

    return res.json({
      token: rawToken,
      expiresAt: expiresAt.toISOString(),
      user: {
        id: userRow.id,
        uid: userRow.uid,
        name: userRow.name,
        email: userRow.email,
        phone: userRow.phone ?? '',
        authProvider: userRow.authProvider,
        role: userRow.role,
        requestedRole: userRow.requestedRole,
        roleApprovalStatus: userRow.roleApprovalStatus,
        avatar: userRow.avatarUrl,
        verified: userRow.verified,
        onboardingComplete: userRow.onboardingComplete,
        sport: p?.sportId ?? 'football',
        position: p?.position ?? '',
        club: p?.club ?? '',
        organization: p?.organization ?? '',
        certification: p?.certification ?? '',
        nationality: p?.nationality ?? '',
        age: p?.age ?? undefined,
        heightCm: p?.heightCm ?? undefined,
        weightKg: p?.weightKg ?? undefined,
        dominantSide: p?.dominantSide ?? undefined,
        availabilityStatus: p?.availabilityStatus ?? 'Available',
        bio: p?.bio ?? '',
        passportVisibility: pass?.visibility ?? 'scout_only',
        passportCode: pass?.passportCode ?? '',
      },
    });
  } catch (err) {
    return safeError(res, err, 'Unable to sign in right now');
  }
});

publicAuthRouter.post('/auth/logout', async (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.slice(7).trim();
      if (token.startsWith('ath_')) {
        const db = getDb();
        await runDbQuery('revokeSession', () =>
          db.delete(authSessions).where(eq(authSessions.tokenHash, hashToken(token)))
        );
      }
    }
    return res.json({ success: true });
  } catch {
    return res.json({ success: true });
  }
});

publicAuthRouter.post('/auth/forgot-password', authLimiter, async (req, res) => {
  try {
    const parsed = z.object({ email: z.string().trim().email('Enter a valid email address') }).safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Enter a valid email address' });
    }
    const db = getDb();
    const normalizedEmail = parsed.data.email.toLowerCase();

    const rows = await runDbQuery('forgotLookup', () =>
      db.select({ id: users.id }).from(users).where(eq(users.email, normalizedEmail)).limit(1)
    );

    if (rows.length > 0) {
      const rawResetToken = generateResetToken();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await runDbQuery('storeResetToken', () =>
        db.insert(passwordResetTokens).values({
          userId: rows[0].id,
          tokenHash: hashToken(rawResetToken),
          expiresAt,
        })
      );
      // Do not log or return raw reset tokens; outbound email requires an SMTP provider.
    }

    return res.json({
      message:
        'If an account exists for that email, a password reset request has been recorded. Outbound email delivery requires SMTP configuration.',
    });
  } catch (err) {
    return safeError(res, err, 'Unable to process reset request');
  }
});

const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Enter a valid reset token').max(128),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128)
      .refine(isStrongPassword, 'Include uppercase, lowercase, a number, and a symbol'),
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

publicAuthRouter.post('/auth/reset-password', authLimiter, async (req, res) => {
  try {
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstErr = Object.values(parsed.error.flatten().fieldErrors).flat()[0] || 'Invalid reset details';
      return res.status(400).json({ error: firstErr });
    }
    const db = getDb();
    const digest = hashToken(parsed.data.token);

    const tokenRows = await runDbQuery('lookupResetToken', () =>
      db
        .select()
        .from(passwordResetTokens)
        .where(
          and(
            eq(passwordResetTokens.tokenHash, digest),
            isNull(passwordResetTokens.usedAt),
            gt(passwordResetTokens.expiresAt, new Date())
          )
        )
        .limit(1)
    );

    if (tokenRows.length === 0) {
      return res.status(400).json({ error: 'Reset token is invalid or expired' });
    }

    const newHash = await hashPassword(parsed.data.password);
    const userId = tokenRows[0].userId;

    await runDbQuery('completePasswordReset', async () => {
      await db
        .update(users)
        .set({ passwordHash: newHash, updatedAt: new Date() })
        .where(eq(users.id, userId));
      await db
        .update(passwordResetTokens)
        .set({ usedAt: new Date() })
        .where(eq(passwordResetTokens.id, tokenRows[0].id));
      await db.delete(authSessions).where(eq(authSessions.userId, userId));
    });

    return res.json({ message: 'Password updated. Please sign in with your new password.' });
  } catch (err) {
    return safeError(res, err, 'Unable to reset password');
  }
});

for (const authPath of PUBLIC_AUTH_PATHS) {
  publicAuthRouter.all(authPath, (_req, res) => {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ error: 'Method not allowed' });
  });
}

// Mount public authentication router BEFORE requireAuth middleware
apiRouter.use(publicAuthRouter);

// ---------- AUTHENTICATED ROUTES ----------
apiRouter.use(requireAuth);

apiRouter.get('/auth/me', async (req, res) => {
  try {
    const u = req.dbUser!;
    const db = getDb();
    const [profileRows, passportRows] = await runDbQuery('getAuthMe', () =>
      Promise.all([
        db.select().from(athleteProfiles).where(eq(athleteProfiles.userId, u.id)).limit(1),
        db.select().from(performancePassports).where(eq(performancePassports.athleteId, u.id)).limit(1),
      ])
    );

    const p = profileRows[0];
    const pass = passportRows[0];

    return res.json({
      user: {
        id: u.id,
        uid: u.uid,
        name: u.name,
        email: u.email,
        phone: u.phone ?? '',
        authProvider: u.authProvider,
        role: u.role,
        requestedRole: u.requestedRole,
        roleApprovalStatus: u.roleApprovalStatus,
        avatar: u.avatarUrl,
        verified: u.verified,
        onboardingComplete: u.onboardingComplete,
        sport: p?.sportId ?? 'football',
        position: p?.position ?? '',
        club: p?.club ?? '',
        organization: p?.organization ?? '',
        certification: p?.certification ?? '',
        nationality: p?.nationality ?? '',
        age: p?.age ?? undefined,
        heightCm: p?.heightCm ?? undefined,
        weightKg: p?.weightKg ?? undefined,
        dominantSide: p?.dominantSide ?? undefined,
        availabilityStatus: p?.availabilityStatus ?? 'Available',
        bio: p?.bio ?? '',
        passportVisibility: pass?.visibility ?? 'scout_only',
        passportCode: pass?.passportCode ?? '',
      },
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load profile');
  }
});

const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  phone: z.string().trim().max(24).optional(),
  sport: z.string().min(1).max(50).optional(),
  position: z.string().max(80).optional(),
  club: z.string().max(120).optional(),
  organization: z.string().max(120).optional(),
  certification: z.string().max(120).optional(),
  nationality: z.string().max(80).optional(),
  age: z.number().int().min(10).max(99).nullable().optional(),
  heightCm: z.number().int().min(100).max(250).nullable().optional(),
  weightKg: z.number().int().min(25).max(220).nullable().optional(),
  dominantSide: z.enum(['Left', 'Right', 'Ambidextrous']).nullable().optional(),
  availabilityStatus: z.enum(['Available', 'Under Contract', 'Trial Invited', 'Signed']).optional(),
  bio: z.string().max(600).optional(),
  // Onboarding allows non-admin users to choose their workspace role once before completing onboarding
  initialRole: z.enum(['athlete', 'coach', 'scout']).optional(),
  onboardingComplete: z.boolean().optional(),
});

apiRouter.patch('/profile', async (req, res) => {
  try {
    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid profile details', details: parsed.error.flatten() });
    }
    const u = req.dbUser!;
    const db = getDb();
    const data = parsed.data;

    await runDbQuery('updateProfile', async () => {
      const userUpdates: Record<string, unknown> = { updatedAt: new Date() };
      if (data.name !== undefined) userUpdates.name = data.name.trim();
      if (data.phone !== undefined) userUpdates.phone = data.phone.trim() || null;
      if (data.onboardingComplete !== undefined) userUpdates.onboardingComplete = data.onboardingComplete;
      if (data.initialRole && !u.onboardingComplete && u.role !== 'academy_admin') {
        userUpdates.role = data.initialRole;
      }

      await db.update(users).set(userUpdates).where(eq(users.id, u.id));

      const profileUpdates: Record<string, unknown> = { updatedAt: new Date() };
      if (data.sport !== undefined) profileUpdates.sportId = data.sport;
      if (data.position !== undefined) profileUpdates.position = data.position;
      if (data.club !== undefined) profileUpdates.club = data.club;
      if (data.organization !== undefined) profileUpdates.organization = data.organization;
      if (data.certification !== undefined) profileUpdates.certification = data.certification;
      if (data.nationality !== undefined) profileUpdates.nationality = data.nationality;
      if (data.age !== undefined) profileUpdates.age = data.age;
      if (data.heightCm !== undefined) profileUpdates.heightCm = data.heightCm;
      if (data.weightKg !== undefined) profileUpdates.weightKg = data.weightKg;
      if (data.dominantSide !== undefined) profileUpdates.dominantSide = data.dominantSide;
      if (data.availabilityStatus !== undefined) profileUpdates.availabilityStatus = data.availabilityStatus;
      if (data.bio !== undefined) profileUpdates.bio = data.bio;

      await db
        .insert(athleteProfiles)
        .values({
          userId: u.id,
          sportId: data.sport ?? 'football',
          position: data.position ?? null,
          club: data.club ?? null,
          organization: data.organization ?? null,
          certification: data.certification ?? null,
          nationality: data.nationality ?? null,
          age: data.age ?? null,
          heightCm: data.heightCm ?? null,
          weightKg: data.weightKg ?? null,
          dominantSide: data.dominantSide ?? null,
          availabilityStatus: data.availabilityStatus ?? 'Available',
          bio: data.bio ?? null,
        })
        .onConflictDoUpdate({
          target: athleteProfiles.userId,
          set: profileUpdates,
        });
    });

    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to update profile');
  }
});

// Explicit starter data loader for empty workspaces
apiRouter.post('/demo/seed-my-data', async (req, res) => {
  try {
    const u = req.dbUser!;
    const db = getDb();
    const profileRows = await runDbQuery('getSportForSeed', () =>
      db.select().from(athleteProfiles).where(eq(athleteProfiles.userId, u.id)).limit(1)
    );
    const sportId = (req.body?.sportId as string) || profileRows[0]?.sportId || 'football';
    await seedStarterDataForUser(u.id, sportId);
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to load starter dataset');
  }
});

// Add custom sport
const createSportSchema = z.object({
  name: z.string().min(2).max(60),
  category: z.enum(['Team Field', 'Racket', 'Athletics', 'Court', 'Water', 'Combat']),
  description: z.string().min(2).max(300),
  positions: z.array(z.string().min(1).max(60)).min(1).max(16),
  metrics: z
    .array(
      z.object({
        label: z.string().min(1).max(60),
        unit: z.string().min(1).max(20),
        higherIsBetter: z.boolean().default(true),
        benchmarkElite: z.number().finite(),
        benchmarkIntermediate: z.number().finite(),
        min: z.number().finite(),
        max: z.number().finite(),
      })
    )
    .min(1)
    .max(10),
});

apiRouter.post('/sports', async (req, res) => {
  try {
    const parsed = createSportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid sport definition', details: parsed.error.flatten() });
    }
    const db = getDb();
    const baseId = slugifySport(parsed.data.name);
    if (!baseId) {
      return res.status(400).json({ error: 'Sport name must contain letters or numbers' });
    }
    const sportId = `${baseId}_${Date.now().toString().slice(-4)}`;

    await runDbQuery('createSport', async () => {
      await db.insert(sports).values({
        id: sportId,
        name: parsed.data.name.trim(),
        category: parsed.data.category,
        description: parsed.data.description.trim(),
        iconName: 'Award',
        positions: parsed.data.positions,
        popularLeagues: ['Custom Discipline'],
        isCustom: true,
        createdById: req.dbUser!.id,
      });

      await db.insert(sportMetrics).values(
        parsed.data.metrics.map((m) => ({
          sportId,
          metricKey: slugifySport(m.label) || `metric_${Math.random().toString(36).slice(2, 6)}`,
          label: m.label.trim(),
          unit: m.unit.trim(),
          type: 'number',
          description: `${m.label.trim()} (${m.unit.trim()})`,
          higherIsBetter: m.higherIsBetter,
          benchmarkElite: m.benchmarkElite,
          benchmarkIntermediate: m.benchmarkIntermediate,
          minValue: m.min,
          maxValue: m.max,
        }))
      );
    });

    return res.status(201).json({ id: sportId, success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to create sport discipline');
  }
});

// ---------- DASHBOARD & ANALYTICS (Real Computed KPIs) ----------

apiRouter.get('/dashboard', async (req, res) => {
  try {
    const u = req.dbUser!;
    const db = getDb();
    const sportFilter = typeof req.query.sport === 'string' ? req.query.sport : undefined;

    const profileRows = await runDbQuery('dashProfile', () =>
      db.select().from(athleteProfiles).where(eq(athleteProfiles.userId, u.id)).limit(1)
    );
    const activeSport = sportFilter && sportFilter !== 'all' ? sportFilter : profileRows[0]?.sportId || 'football';

    const [sessions, allResults, allGoals, metricDefs, records] = await Promise.all([
      loadSessionsWithMetrics([u.id], activeSport),
      runDbQuery('dashResults', () =>
        db
          .select()
          .from(matchResults)
          .where(and(eq(matchResults.athleteId, u.id), eq(matchResults.sportId, activeSport)))
          .orderBy(desc(matchResults.date))
          .limit(5)
      ),
      runDbQuery('dashGoals', () =>
        db.select().from(goals).where(eq(goals.athleteId, u.id)).orderBy(desc(goals.updatedAt))
      ),
      loadSportMetricDefs(activeSport),
      runDbQuery('dashRecords', () =>
        db.select().from(performanceRecords).where(eq(performanceRecords.athleteId, u.id)).orderBy(desc(performanceRecords.recordedDate)).limit(6)
      ),
    ]);

    const workload = computeWorkloadMetrics(sessions);
    const twin = computeDigitalTwin(sessions, metricDefs);

    // Top KPI summary cards computed from actual data
    const primaryMetric = metricDefs[0];
    const primarySeries = primaryMetric
      ? sessions
          .filter((s) => typeof s.metrics[primaryMetric.metricKey] === 'number')
          .slice(0, 12)
          .reverse()
          .map((s) => ({
            date: s.date,
            value: s.metrics[primaryMetric.metricKey],
            secondaryValue: primaryMetric.benchmarkIntermediate,
          }))
      : [];

    const bestPrimaryVal =
      primarySeries.length > 0
        ? primaryMetric!.higherIsBetter
          ? Math.max(...primarySeries.map((p) => p.value))
          : Math.min(...primarySeries.map((p) => p.value))
        : null;

    const avgHrValues = sessions
      .map((s) => s.heartRateAvg)
      .filter((v): v is number => typeof v === 'number' && v > 0);
    const avgHr = avgHrValues.length > 0 ? Math.round(avgHrValues.reduce((a, b) => a + b, 0) / avgHrValues.length) : null;

    const totalMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
    const activeGoals = allGoals.filter((g) => g.status === 'In Progress');
    const completedGoals = allGoals.filter((g) => g.status === 'Completed');

    const radarData = metricDefs.slice(0, 6).map((def) => {
      const vals = sessions
        .map((s) => s.metrics[def.metricKey])
        .filter((v): v is number => typeof v === 'number');
      const val = vals.length > 0 ? vals.reduce((a, b) => a + b, 0) / vals.length : def.minValue;
      return {
        label: def.label.length > 14 ? def.label.slice(0, 12) + '…' : def.label,
        value: vals.length > 0 ? normalizeScore(val, def) : 0,
        benchmark: normalizeScore(def.benchmarkElite, def),
      };
    });

    return res.json({
      sportId: activeSport,
      hasData: sessions.length > 0 || allResults.length > 0 || allGoals.length > 0,
      summary: {
        sessionsLogged: sessions.length,
        totalMinutes,
        acuteLoad7d: workload.acuteLoad7d,
        chronicLoad28dAvg: workload.chronicLoad28dAvg,
        acwr: workload.acuteChronicRatio,
        injuryRisk: workload.injuryRiskIndex,
        readinessScore: twin.recoveryReadiness,
        avgHeartRate: avgHr,
        activeGoalsCount: activeGoals.length,
        completedGoalsCount: completedGoals.length,
        recordsCount: records.length,
        primaryMetricLabel: primaryMetric?.label ?? 'Primary Metric',
        primaryMetricUnit: primaryMetric?.unit ?? '',
        bestPrimaryValue: bestPrimaryVal !== null ? Number(bestPrimaryVal.toFixed(2)) : null,
      },
      trendSeries: primarySeries,
      weeklyBuckets: workload.weeklyBuckets,
      radarData,
      recentSessions: sessions.slice(0, 5),
      recentResults: allResults,
      activeGoals: activeGoals.slice(0, 4),
      records,
    });
  } catch (err) {
    return safeError(res, err, 'Failed to compute dashboard metrics');
  }
});

apiRouter.get('/analytics', async (req, res) => {
  try {
    const u = req.dbUser!;
    const sportId = typeof req.query.sport === 'string' && req.query.sport !== 'all' ? req.query.sport : 'football';
    const range = typeof req.query.range === 'string' ? req.query.range : '90d';
    const metricKey = typeof req.query.metricKey === 'string' ? req.query.metricKey : undefined;

    const [sessionsAll, metricDefs] = await Promise.all([
      loadSessionsWithMetrics([u.id], sportId),
      loadSportMetricDefs(sportId),
    ]);

    const daysLimit = range === '7d' ? 7 : range === '30d' ? 30 : range === '90d' ? 90 : 3650;
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - daysLimit);
    const cutoffIso = cutoff.toISOString().slice(0, 10);

    const sessions = sessionsAll.filter((s) => s.date >= cutoffIso);
    const selectedMetric =
      metricDefs.find((m) => m.metricKey === metricKey) ?? metricDefs[0];

    const series = selectedMetric
      ? sessions
          .filter((s) => typeof s.metrics[selectedMetric.metricKey] === 'number')
          .slice()
          .reverse()
          .map((s) => ({
            date: s.date,
            value: s.metrics[selectedMetric.metricKey],
            secondaryValue: selectedMetric.benchmarkElite,
          }))
      : [];

    const vals = series.map((p) => p.value);
    const avg = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2)) : null;
    const peak =
      vals.length > 0
        ? Number((selectedMetric?.higherIsBetter ? Math.max(...vals) : Math.min(...vals)).toFixed(2))
        : null;

    const workload = computeWorkloadMetrics(sessionsAll);

    const radarData = metricDefs.slice(0, 6).map((def) => {
      const mVals = sessions
        .map((s) => s.metrics[def.metricKey])
        .filter((v): v is number => typeof v === 'number');
      const mAvg = mVals.length > 0 ? mVals.reduce((a, b) => a + b, 0) / mVals.length : def.minValue;
      return {
        label: def.label.length > 14 ? def.label.slice(0, 12) + '…' : def.label,
        value: mVals.length > 0 ? normalizeScore(mAvg, def) : 0,
        benchmark: normalizeScore(def.benchmarkElite, def),
      };
    });

    const benchmarkComparison = metricDefs.map((def) => {
      const mVals = sessions
        .map((s) => s.metrics[def.metricKey])
        .filter((v): v is number => typeof v === 'number');
      const mAvg = mVals.length > 0 ? Number((mVals.reduce((a, b) => a + b, 0) / mVals.length).toFixed(2)) : null;
      return {
        metricKey: def.metricKey,
        label: def.label,
        unit: def.unit,
        average: mAvg,
        intermediate: def.benchmarkIntermediate,
        elite: def.benchmarkElite,
        higherIsBetter: def.higherIsBetter,
        sampleCount: mVals.length,
        score: mAvg !== null ? normalizeScore(mAvg, def) : null,
      };
    });

    return res.json({
      sportId,
      range,
      selectedMetric: selectedMetric ?? null,
      stats: {
        sampleCount: vals.length,
        average: avg,
        peak,
        sessionsInRange: sessions.length,
        totalDurationMin: sessions.reduce((a, s) => a + s.durationMinutes, 0),
        avgRpe:
          sessions.length > 0
            ? Number((sessions.reduce((a, s) => a + s.intensityRpe, 0) / sessions.length).toFixed(1))
            : null,
        ...workload,
      },
      trendSeries: series,
      weeklyBuckets: workload.weeklyBuckets,
      radarData,
      benchmarkComparison,
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load analytics');
  }
});

// ---------- TRAINING SESSIONS ----------

const sessionSchema = z.object({
  sportId: z.string().min(1).max(50),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionType: z.enum([
    'Training',
    'Match / Competition',
    'Recovery / Rehab',
    'Fitness Assessment',
    'Tactical Drill',
  ]),
  title: z.string().min(2).max(140),
  durationMinutes: z.number().int().min(5).max(600),
  intensityRpe: z.number().min(1).max(10),
  heartRateAvg: z.number().int().min(40).max(230).nullable().optional(),
  heartRateMax: z.number().int().min(40).max(240).nullable().optional(),
  notes: z.string().max(1000).optional(),
  verifiedByDevice: z.string().max(80).optional(),
  metrics: z.record(z.string(), z.number().finite()).default({}),
});

apiRouter.get('/sessions', async (req, res) => {
  try {
    const u = req.dbUser!;
    const sportFilter = typeof req.query.sport === 'string' ? req.query.sport : undefined;
    const scope = typeof req.query.scope === 'string' ? req.query.scope : 'mine';
    const db = getDb();

    let targetIds = [u.id];
    if (scope === 'team' && (u.role === 'coach' || u.role === 'academy_admin')) {
      const teamAthletes = await runDbQuery('allAthletesForCoach', () =>
        db.select({ id: users.id }).from(users)
      );
      targetIds = teamAthletes.map((a) => a.id);
    }

    const items = await loadSessionsWithMetrics(targetIds, sportFilter);
    return res.json({ sessions: items });
  } catch (err) {
    return safeError(res, err, 'Failed to fetch training sessions');
  }
});

apiRouter.post('/sessions', async (req, res) => {
  try {
    const parsed = sessionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid session fields', details: parsed.error.flatten() });
    }
    const db = getDb();
    const u = req.dbUser!;
    const d = parsed.data;

    const created = await runDbQuery('createSession', async () => {
      const [row] = await db
        .insert(trainingSessions)
        .values({
          athleteId: u.id,
          sportId: d.sportId,
          date: d.date,
          sessionType: d.sessionType,
          title: d.title.trim(),
          durationMinutes: d.durationMinutes,
          intensityRpe: d.intensityRpe,
          heartRateAvg: d.heartRateAvg ?? null,
          heartRateMax: d.heartRateMax ?? null,
          notes: d.notes ?? null,
          status: 'Pending Review',
          verifiedByDevice: d.verifiedByDevice || 'Manual Log',
        })
        .returning();

      const metricEntries = Object.entries(d.metrics).filter(([, v]) => Number.isFinite(v));
      if (metricEntries.length > 0) {
        await db
          .insert(sessionMetrics)
          .values(metricEntries.map(([metricKey, value]) => ({ sessionId: row.id, metricKey, value })))
          .onConflictDoNothing();
      }
      return { ...row, athleteName: u.name, metrics: d.metrics };
    });

    return res.status(201).json({ session: created });
  } catch (err) {
    return safeError(res, err, 'Failed to log training session');
  }
});

apiRouter.patch('/sessions/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid session ID' });
    const parsed = sessionSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid update payload' });
    }
    const db = getDb();
    const u = req.dbUser!;

    const existing = await runDbQuery('getSessionOwner', () =>
      db.select().from(trainingSessions).where(eq(trainingSessions.id, id)).limit(1)
    );
    if (existing.length === 0) return res.status(404).json({ error: 'Session not found' });
    if (existing[0].athleteId !== u.id && u.role !== 'academy_admin') {
      return res.status(403).json({ error: 'You cannot edit this session' });
    }

    const d = parsed.data;
    await runDbQuery('updateSession', async () => {
      const updates: Record<string, unknown> = { updatedAt: new Date() };
      if (d.title !== undefined) updates.title = d.title.trim();
      if (d.date !== undefined) updates.date = d.date;
      if (d.sportId !== undefined) updates.sportId = d.sportId;
      if (d.sessionType !== undefined) updates.sessionType = d.sessionType;
      if (d.durationMinutes !== undefined) updates.durationMinutes = d.durationMinutes;
      if (d.intensityRpe !== undefined) updates.intensityRpe = d.intensityRpe;
      if (d.heartRateAvg !== undefined) updates.heartRateAvg = d.heartRateAvg;
      if (d.heartRateMax !== undefined) updates.heartRateMax = d.heartRateMax;
      if (d.notes !== undefined) updates.notes = d.notes;
      if (d.verifiedByDevice !== undefined) updates.verifiedByDevice = d.verifiedByDevice;

      await db.update(trainingSessions).set(updates).where(eq(trainingSessions.id, id));

      if (d.metrics) {
        await db.delete(sessionMetrics).where(eq(sessionMetrics.sessionId, id));
        const entries = Object.entries(d.metrics).filter(([, v]) => Number.isFinite(v));
        if (entries.length > 0) {
          await db.insert(sessionMetrics).values(entries.map(([metricKey, value]) => ({ sessionId: id, metricKey, value })));
        }
      }
    });

    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to update session');
  }
});

apiRouter.delete('/sessions/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid session ID' });
    const db = getDb();
    const u = req.dbUser!;

    const existing = await runDbQuery('getSessionDelete', () =>
      db.select().from(trainingSessions).where(eq(trainingSessions.id, id)).limit(1)
    );
    if (existing.length === 0) return res.status(404).json({ error: 'Session not found' });
    if (existing[0].athleteId !== u.id && u.role !== 'academy_admin') {
      return res.status(403).json({ error: 'You cannot delete this session' });
    }

    await runDbQuery('deleteSession', () =>
      db.delete(trainingSessions).where(eq(trainingSessions.id, id))
    );
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to delete session');
  }
});

const reviewSchema = z.object({
  status: z.enum(['Approved', 'Flagged', 'Completed']),
  coachFeedback: z.string().max(600).optional(),
});

apiRouter.post('/sessions/:id/review', requireRoles('coach', 'academy_admin'), async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid session ID' });
    const parsed = reviewSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid review payload' });

    const db = getDb();
    const u = req.dbUser!;
    const existing = await runDbQuery('getSessionForReview', () =>
      db.select().from(trainingSessions).where(eq(trainingSessions.id, id)).limit(1)
    );
    if (existing.length === 0) return res.status(404).json({ error: 'Session not found' });

    await runDbQuery('reviewSession', async () => {
      await db
        .update(trainingSessions)
        .set({
          status: parsed.data.status,
          coachFeedback: parsed.data.coachFeedback ?? null,
          reviewedById: u.id,
          updatedAt: new Date(),
        })
        .where(eq(trainingSessions.id, id));

      await db.insert(notifications).values({
        userId: existing[0].athleteId,
        title: `Session ${parsed.data.status}`,
        message: `${u.name} marked "${existing[0].title}" as ${parsed.data.status}.${
          parsed.data.coachFeedback ? ` Feedback: ${parsed.data.coachFeedback}` : ''
        }`,
        type: 'review',
        read: false,
        actionView: 'sessions',
      });
    });

    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to submit session review');
  }
});

// ---------- COMPETITION RESULTS ----------

const resultSchema = z.object({
  sportId: z.string().min(1).max(50),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  tournament: z.string().min(2).max(120),
  opponentOrDivision: z.string().min(1).max(120),
  result: z.enum([
    'Won',
    'Lost',
    'Draw',
    'Podium (1st)',
    'Podium (2nd)',
    'Podium (3rd)',
    'Completed',
  ]),
  scoreOrTime: z.string().min(1).max(60),
  keyStats: z.record(z.string(), z.union([z.string(), z.number()])).default({}),
  notes: z.string().max(800).optional(),
});

apiRouter.get('/results', async (req, res) => {
  try {
    const db = getDb();
    const u = req.dbUser!;
    const rows = await runDbQuery('getResults', () =>
      db
        .select()
        .from(matchResults)
        .where(eq(matchResults.athleteId, u.id))
        .orderBy(desc(matchResults.date), desc(matchResults.id))
    );
    return res.json({ results: rows });
  } catch (err) {
    return safeError(res, err, 'Failed to load competition results');
  }
});

apiRouter.post('/results', async (req, res) => {
  try {
    const parsed = resultSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid competition result' });
    const db = getDb();
    const [row] = await runDbQuery('createResult', () =>
      db
        .insert(matchResults)
        .values({
          athleteId: req.dbUser!.id,
          sportId: parsed.data.sportId,
          date: parsed.data.date,
          tournament: parsed.data.tournament.trim(),
          opponentOrDivision: parsed.data.opponentOrDivision.trim(),
          result: parsed.data.result,
          scoreOrTime: parsed.data.scoreOrTime.trim(),
          keyStats: parsed.data.keyStats,
          notes: parsed.data.notes ?? null,
          verified: false,
        })
        .returning()
    );
    return res.status(201).json({ result: row });
  } catch (err) {
    return safeError(res, err, 'Failed to save result');
  }
});

apiRouter.delete('/results/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid result ID' });
    const db = getDb();
    const rows = await runDbQuery('findResult', () =>
      db.select().from(matchResults).where(eq(matchResults.id, id)).limit(1)
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Result not found' });
    if (rows[0].athleteId !== req.dbUser!.id && req.dbUser!.role !== 'academy_admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await runDbQuery('deleteResult', () => db.delete(matchResults).where(eq(matchResults.id, id)));
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to delete result');
  }
});

// ---------- PERFORMANCE RECORDS (PBs) ----------

const recordSchema = z.object({
  sportId: z.string().min(1).max(50),
  title: z.string().min(2).max(120),
  metricLabel: z.string().min(1).max(80),
  valueText: z.string().min(1).max(50),
  numericValue: z.number().finite().nullable().optional(),
  unit: z.string().max(24).optional(),
  recordedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  verifiedMethod: z.enum([
    'Laser Gate',
    'GPS Tracker',
    'Official Referee Log',
    'Lab Spirometry',
    'Self-Reported',
  ]).default('Self-Reported'),
  authority: z.string().max(100).optional(),
});

apiRouter.get('/records', async (req, res) => {
  try {
    const db = getDb();
    const rows = await runDbQuery('getRecords', () =>
      db
        .select()
        .from(performanceRecords)
        .where(eq(performanceRecords.athleteId, req.dbUser!.id))
        .orderBy(desc(performanceRecords.recordedDate))
    );
    return res.json({ records: rows });
  } catch (err) {
    return safeError(res, err, 'Failed to load performance records');
  }
});

apiRouter.post('/records', async (req, res) => {
  try {
    const parsed = recordSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid record fields' });
    const db = getDb();
    const [row] = await runDbQuery('createRecord', () =>
      db
        .insert(performanceRecords)
        .values({
          athleteId: req.dbUser!.id,
          sportId: parsed.data.sportId,
          title: parsed.data.title.trim(),
          metricLabel: parsed.data.metricLabel.trim(),
          valueText: parsed.data.valueText.trim(),
          numericValue: parsed.data.numericValue ?? null,
          unit: parsed.data.unit ?? null,
          recordedDate: parsed.data.recordedDate,
          verifiedMethod: parsed.data.verifiedMethod,
          authority: parsed.data.authority ?? null,
          verified: parsed.data.verifiedMethod !== 'Self-Reported',
        })
        .returning()
    );
    return res.status(201).json({ record: row });
  } catch (err) {
    return safeError(res, err, 'Failed to create record');
  }
});

apiRouter.delete('/records/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid record ID' });
    const db = getDb();
    const rows = await runDbQuery('findRecord', () =>
      db.select().from(performanceRecords).where(eq(performanceRecords.id, id)).limit(1)
    );
    if (rows.length === 0) return res.status(404).json({ error: 'Record not found' });
    if (rows[0].athleteId !== req.dbUser!.id && req.dbUser!.role !== 'academy_admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await runDbQuery('deleteRecord', () => db.delete(performanceRecords).where(eq(performanceRecords.id, id)));
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to delete record');
  }
});

// ---------- GOALS ----------

const goalSchema = z.object({
  sportId: z.string().min(1).max(50),
  title: z.string().min(2).max(140),
  metricKey: z.string().min(1).max(60),
  metricLabel: z.string().min(1).max(80),
  currentValue: z.number().finite(),
  targetValue: z.number().finite(),
  unit: z.string().min(1).max(24),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  category: z.enum(['Speed', 'Endurance', 'Power', 'Technique', 'Match Impact']),
  status: z.enum(['In Progress', 'Completed', 'Overdue']).optional(),
  athleteId: z.number().int().positive().optional(),
});

apiRouter.get('/goals', async (req, res) => {
  try {
    const db = getDb();
    const rows = await runDbQuery('getGoals', () =>
      db.select().from(goals).where(eq(goals.athleteId, req.dbUser!.id)).orderBy(desc(goals.updatedAt))
    );
    return res.json({ goals: rows });
  } catch (err) {
    return safeError(res, err, 'Failed to load goals');
  }
});

apiRouter.post('/goals', async (req, res) => {
  try {
    const parsed = goalSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid goal fields' });
    const u = req.dbUser!;
    let targetAthleteId = u.id;
    let assignedById: number | null = null;
    if (parsed.data.athleteId && parsed.data.athleteId !== u.id) {
      if (u.role !== 'coach' && u.role !== 'academy_admin') {
        return res.status(403).json({ error: 'Only coaches or admins can assign goals to other athletes' });
      }
      targetAthleteId = parsed.data.athleteId;
      assignedById = u.id;
    }

    const db = getDb();
    const [row] = await runDbQuery('createGoal', async () => {
      const resRow = await db
        .insert(goals)
        .values({
          athleteId: targetAthleteId,
          sportId: parsed.data.sportId,
          title: parsed.data.title.trim(),
          metricKey: parsed.data.metricKey,
          metricLabel: parsed.data.metricLabel,
          currentValue: parsed.data.currentValue,
          targetValue: parsed.data.targetValue,
          unit: parsed.data.unit,
          startDate: parsed.data.startDate,
          targetDate: parsed.data.targetDate,
          category: parsed.data.category,
          status: parsed.data.status ?? 'In Progress',
          assignedById,
        })
        .returning();

      if (assignedById) {
        await db.insert(notifications).values({
          userId: targetAthleteId,
          title: 'New goal assigned',
          message: `${u.name} assigned "${parsed.data.title.trim()}" (Target: ${parsed.data.targetValue} ${parsed.data.unit}).`,
          type: 'goal',
          read: false,
          actionView: 'goals',
        });
      }
      return resRow;
    });
    return res.status(201).json({ goal: row });
  } catch (err) {
    return safeError(res, err, 'Failed to create goal');
  }
});

apiRouter.patch('/goals/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid goal ID' });
    const patchSchema = z.object({
      currentValue: z.number().finite().optional(),
      targetValue: z.number().finite().optional(),
      status: z.enum(['In Progress', 'Completed', 'Overdue']).optional(),
      title: z.string().min(2).max(140).optional(),
    });
    const parsed = patchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid goal update' });

    const db = getDb();
    const existing = await runDbQuery('findGoal', () =>
      db.select().from(goals).where(eq(goals.id, id)).limit(1)
    );
    if (existing.length === 0) return res.status(404).json({ error: 'Goal not found' });
    if (existing[0].athleteId !== req.dbUser!.id && req.dbUser!.role !== 'academy_admin' && req.dbUser!.role !== 'coach') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    const [updated] = await runDbQuery('updateGoal', () =>
      db
        .update(goals)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(goals.id, id))
        .returning()
    );
    return res.json({ goal: updated });
  } catch (err) {
    return safeError(res, err, 'Failed to update goal');
  }
});

apiRouter.delete('/goals/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid goal ID' });
    const db = getDb();
    const existing = await runDbQuery('findGoalDelete', () =>
      db.select().from(goals).where(eq(goals.id, id)).limit(1)
    );
    if (existing.length === 0) return res.status(404).json({ error: 'Goal not found' });
    if (existing[0].athleteId !== req.dbUser!.id && req.dbUser!.role !== 'academy_admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }
    await runDbQuery('deleteGoal', () => db.delete(goals).where(eq(goals.id, id)));
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to delete goal');
  }
});

// ---------- TEAMS & COACH WORKSPACE ----------

apiRouter.get('/teams', async (_req, res) => {
  try {
    const db = getDb();
    const [teamRows, memberCounts, coachUsers] = await runDbQuery('listTeams', () =>
      Promise.all([
        db.select().from(teams).orderBy(desc(teams.createdAt)),
        db
          .select({
            teamId: teamMemberships.teamId,
            count: sql<number>`count(*)::int`,
          })
          .from(teamMemberships)
          .groupBy(teamMemberships.teamId),
        db.select({ id: users.id, name: users.name }).from(users),
      ])
    );

    const countMap = new Map(memberCounts.map((c) => [c.teamId, c.count]));
    const nameMap = new Map(coachUsers.map((c) => [c.id, c.name]));

    return res.json({
      teams: teamRows.map((t) => ({
        id: t.id,
        name: t.name,
        sportId: t.sportId,
        division: t.division,
        headCoachId: t.headCoachId,
        headCoachName: t.headCoachId ? nameMap.get(t.headCoachId) ?? 'Unassigned' : 'Unassigned',
        athleteCount: countMap.get(t.id) ?? 0,
        upcomingEvent: t.upcomingEvent ?? '',
      })),
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load teams');
  }
});

const createTeamSchema = z.object({
  name: z.string().min(2).max(100),
  sportId: z.string().min(1).max(50),
  division: z.string().min(1).max(80).default('Development Division'),
  upcomingEvent: z.string().max(120).optional(),
});

apiRouter.post('/teams', requireRoles('coach', 'academy_admin'), async (req, res) => {
  try {
    const parsed = createTeamSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid team details' });
    const db = getDb();
    const [row] = await runDbQuery('createTeam', () =>
      db
        .insert(teams)
        .values({
          name: parsed.data.name.trim(),
          sportId: parsed.data.sportId,
          division: parsed.data.division.trim(),
          headCoachId: req.dbUser!.id,
          upcomingEvent: parsed.data.upcomingEvent ?? null,
        })
        .returning()
    );
    return res.status(201).json({ team: row });
  } catch (err) {
    return safeError(res, err, 'Failed to create team');
  }
});

apiRouter.post('/teams/:id/members', requireRoles('coach', 'academy_admin'), async (req, res) => {
  try {
    const teamId = parseIntId(req.params.id);
    const parsed = z.object({ userId: z.number().int().positive(), roleInTeam: z.string().max(40).default('Athlete') }).safeParse(req.body);
    if (!teamId || !parsed.success) return res.status(400).json({ error: 'Invalid membership request' });
    const db = getDb();
    await runDbQuery('addTeamMember', () =>
      db
        .insert(teamMemberships)
        .values({ teamId, userId: parsed.data.userId, roleInTeam: parsed.data.roleInTeam, status: 'Active' })
        .onConflictDoNothing()
    );
    return res.status(201).json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to add member to team');
  }
});

apiRouter.delete('/teams/:id/members/:userId', requireRoles('coach', 'academy_admin'), async (req, res) => {
  try {
    const teamId = parseIntId(req.params.id);
    const userId = parseIntId(req.params.userId);
    if (!teamId || !userId) return res.status(400).json({ error: 'Invalid parameters' });
    const db = getDb();
    await runDbQuery('removeTeamMember', () =>
      db
        .delete(teamMemberships)
        .where(and(eq(teamMemberships.teamId, teamId), eq(teamMemberships.userId, userId)))
    );
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to remove team member');
  }
});

apiRouter.get('/coach/overview', requireRoles('coach', 'academy_admin'), async (_req, res) => {
  try {
    const db = getDb();
    const [allUsers, profiles, teamRows, memberships] = await runDbQuery('coachOverview', () =>
      Promise.all([
        db.select({ id: users.id, name: users.name, email: users.email, role: users.role, avatarUrl: users.avatarUrl, verified: users.verified }).from(users),
        db.select().from(athleteProfiles),
        db.select().from(teams).orderBy(desc(teams.createdAt)),
        db.select().from(teamMemberships),
      ])
    );

    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    const athleteIds = allUsers.map((u) => u.id);
    const sessions = await loadSessionsWithMetrics(athleteIds);

    const pendingReviews = sessions.filter((s) => s.status === 'Pending Review');
    const roster = allUsers.map((u) => {
      const p = profileMap.get(u.id);
      const userSessions = sessions.filter((s) => s.athleteId === u.id);
      const workload = computeWorkloadMetrics(userSessions);
      const teamIds = memberships.filter((m) => m.userId === u.id).map((m) => m.teamId);
      return {
        id: u.id,
        name: u.name,
        email: u.email,
        role: u.role,
        avatar: u.avatarUrl,
        verified: u.verified,
        sportId: p?.sportId ?? 'football',
        position: p?.position ?? 'Unassigned',
        club: p?.club ?? '',
        sessionCount: userSessions.length,
        acuteLoad7d: workload.acuteLoad7d,
        acwr: workload.acuteChronicRatio,
        injuryRisk: workload.injuryRiskIndex,
        teamIds,
      };
    });

    return res.json({
      teams: teamRows.map((t) => ({
        id: t.id,
        name: t.name,
        sportId: t.sportId,
        division: t.division,
        upcomingEvent: t.upcomingEvent ?? '',
        memberCount: memberships.filter((m) => m.teamId === t.id).length,
      })),
      pendingReviews,
      roster,
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load coach workspace');
  }
});

// ---------- ACADEMY ADMIN ----------

apiRouter.get('/admin/overview', requireRoles('academy_admin'), async (_req, res) => {
  try {
    const db = getDb();
    const [allUsers, profiles, allTeams, sessionCountRows, resultCountRows, recordCountRows] = await runDbQuery(
      'adminOverview',
      () =>
        Promise.all([
          db
            .select({
              id: users.id,
              name: users.name,
              email: users.email,
              role: users.role,
              requestedRole: users.requestedRole,
              roleApprovalStatus: users.roleApprovalStatus,
              status: users.status,
              verified: users.verified,
              createdAt: users.createdAt,
            })
            .from(users)
            .orderBy(desc(users.createdAt)),
          db.select().from(athleteProfiles),
          db.select().from(teams),
          db.select({ count: sql<number>`count(*)::int` }).from(trainingSessions),
          db.select({ count: sql<number>`count(*)::int` }).from(matchResults),
          db.select({ count: sql<number>`count(*)::int` }).from(performanceRecords),
        ])
    );

    const profileMap = new Map(profiles.map((p) => [p.userId, p]));
    return res.json({
      metrics: {
        totalUsers: allUsers.length,
        athletesCount: allUsers.filter((u) => u.role === 'athlete').length,
        coachesCount: allUsers.filter((u) => u.role === 'coach').length,
        scoutsCount: allUsers.filter((u) => u.role === 'scout').length,
        pendingApprovals: allUsers.filter((u) => u.roleApprovalStatus === 'pending').length,
        teamsCount: allTeams.length,
        sessionsCount: sessionCountRows[0]?.count ?? 0,
        resultsCount: resultCountRows[0]?.count ?? 0,
        recordsCount: recordCountRows[0]?.count ?? 0,
      },
      users: allUsers.map((u) => ({
        ...u,
        sportId: profileMap.get(u.id)?.sportId ?? 'football',
        club: profileMap.get(u.id)?.club ?? '',
        organization: profileMap.get(u.id)?.organization ?? '',
      })),
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load admin overview');
  }
});

apiRouter.patch('/admin/users/:id/role', requireRoles('academy_admin'), async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    const parsed = z
      .object({
        role: z.enum(['athlete', 'coach', 'academy_admin', 'scout']),
        verified: z.boolean().optional(),
        roleApprovalStatus: z.enum(['approved', 'pending', 'rejected']).optional(),
      })
      .safeParse(req.body);
    if (!id || !parsed.success) return res.status(400).json({ error: 'Invalid role update' });

    const db = getDb();
    const updates: Record<string, unknown> = {
      role: parsed.data.role,
      updatedAt: new Date(),
    };
    if (parsed.data.verified !== undefined) updates.verified = parsed.data.verified;
    if (parsed.data.roleApprovalStatus !== undefined) {
      updates.roleApprovalStatus = parsed.data.roleApprovalStatus;
      if (parsed.data.roleApprovalStatus !== 'pending') {
        updates.requestedRole = null;
      }
    }

    const [updated] = await runDbQuery('updateUserRole', async () => {
      const resRows = await db.update(users).set(updates).where(eq(users.id, id)).returning();
      if (resRows[0] && parsed.data.roleApprovalStatus) {
        await db.insert(notifications).values({
          userId: id,
          title:
            parsed.data.roleApprovalStatus === 'approved'
              ? 'Role request approved'
              : 'Role request updated',
          message:
            parsed.data.roleApprovalStatus === 'approved'
              ? `An administrator approved your ${parsed.data.role.replace('_', ' ')} access.`
              : `Your role remains ${parsed.data.role.replace('_', ' ')}.`,
          type: 'system',
          read: false,
          actionView: parsed.data.role === 'academy_admin' ? 'admin-command' : 'dashboard',
        });
      }
      return resRows;
    });
    if (!updated) return res.status(404).json({ error: 'User not found' });
    return res.json({
      success: true,
      role: updated.role,
      verified: updated.verified,
      roleApprovalStatus: updated.roleApprovalStatus,
    });
  } catch (err) {
    return safeError(res, err, 'Failed to update user role');
  }
});

// ---------- PERFORMANCE PASSPORT & SHARING PERMISSIONS ----------

apiRouter.get('/passport', async (req, res) => {
  try {
    const u = req.dbUser!;
    const db = getDb();
    const [passportRows, recs, results, sessions] = await Promise.all([
      runDbQuery('getPassport', () =>
        db.select().from(performancePassports).where(eq(performancePassports.athleteId, u.id)).limit(1)
      ),
      runDbQuery('getPassportRecords', () =>
        db.select().from(performanceRecords).where(eq(performanceRecords.athleteId, u.id)).orderBy(desc(performanceRecords.recordedDate))
      ),
      runDbQuery('getPassportResults', () =>
        db.select().from(matchResults).where(eq(matchResults.athleteId, u.id)).orderBy(desc(matchResults.date)).limit(5)
      ),
      loadSessionsWithMetrics([u.id]),
    ]);

    const passport = passportRows[0];
    const perms = passport
      ? await runDbQuery('getPassportPerms', () =>
          db.select().from(sharingPermissions).where(eq(sharingPermissions.passportId, passport.id))
        )
      : [];

    const workload = computeWorkloadMetrics(sessions);
    return res.json({
      passport: passport ?? null,
      permissions: perms,
      records: recs,
      recentResults: results,
      summary: {
        sessionsLogged: sessions.length,
        verifiedRecords: recs.filter((r) => r.verified).length,
        acwr: workload.acuteChronicRatio,
      },
    });
  } catch (err) {
    return safeError(res, err, 'Failed to load Performance Passport');
  }
});

const passportPatchSchema = z.object({
  visibility: z.enum(['public', 'scout_only', 'academy_only', 'private']).optional(),
  shareBiometrics: z.boolean().optional(),
  shareRawGps: z.boolean().optional(),
  shareContact: z.boolean().optional(),
  shareMedical: z.boolean().optional(),
});

apiRouter.patch('/passport', async (req, res) => {
  try {
    const parsed = passportPatchSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid passport settings' });
    const db = getDb();
    const [updated] = await runDbQuery('updatePassport', () =>
      db
        .update(performancePassports)
        .set({ ...parsed.data, updatedAt: new Date() })
        .where(eq(performancePassports.athleteId, req.dbUser!.id))
        .returning()
    );
    return res.json({ passport: updated });
  } catch (err) {
    return safeError(res, err, 'Failed to update passport settings');
  }
});

apiRouter.post('/passport/permissions', async (req, res) => {
  try {
    const parsed = z
      .object({
        granteeRole: z.enum(['scout', 'coach', 'academy_admin']),
        accessLevel: z.enum(['verified_summary', 'full_metrics']).default('verified_summary'),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid permission payload' });
    const db = getDb();
    const passportRows = await runDbQuery('getOwnPassportForPerm', () =>
      db.select().from(performancePassports).where(eq(performancePassports.athleteId, req.dbUser!.id)).limit(1)
    );
    if (passportRows.length === 0) return res.status(404).json({ error: 'Passport not found' });

    const [created] = await runDbQuery('createPassportPerm', () =>
      db
        .insert(sharingPermissions)
        .values({
          passportId: passportRows[0].id,
          granteeRole: parsed.data.granteeRole,
          accessLevel: parsed.data.accessLevel,
        })
        .returning()
    );
    return res.status(201).json({ permission: created });
  } catch (err) {
    return safeError(res, err, 'Failed to add sharing permission');
  }
});

apiRouter.delete('/passport/permissions/:id', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid permission ID' });
    const db = getDb();
    const ownPass = await runDbQuery('getOwnPassDel', () =>
      db.select().from(performancePassports).where(eq(performancePassports.athleteId, req.dbUser!.id)).limit(1)
    );
    if (ownPass.length === 0) return res.status(404).json({ error: 'Passport not found' });

    await runDbQuery('deletePassportPerm', () =>
      db
        .delete(sharingPermissions)
        .where(and(eq(sharingPermissions.id, id), eq(sharingPermissions.passportId, ownPass[0].id)))
    );
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to revoke permission');
  }
});

// ---------- SCOUT DISCOVERY & WATCHLIST ----------

apiRouter.get('/scouts/prospects', async (req, res) => {
  try {
    const u = req.dbUser!;
    const db = getDb();
    const sportFilter = typeof req.query.sport === 'string' && req.query.sport !== 'all' ? req.query.sport : undefined;
    const search = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const onlyBookmarked = req.query.bookmarked === 'true';

    // Respect passport visibility: show public, scout_only (for scout/coach/admin), academy_only (for coach/admin), plus own profile
    const allowedVisibilities =
      u.role === 'academy_admin' || u.role === 'coach'
        ? ['public', 'scout_only', 'academy_only']
        : ['public', 'scout_only'];

    const [candidateRows, watchlistRows, allRecords] = await runDbQuery('scoutProspects', () =>
      Promise.all([
        db
          .select({
            id: users.id,
            name: users.name,
            avatarUrl: users.avatarUrl,
            verified: users.verified,
            email: users.email,
            sportId: athleteProfiles.sportId,
            position: athleteProfiles.position,
            club: athleteProfiles.club,
            nationality: athleteProfiles.nationality,
            age: athleteProfiles.age,
            availabilityStatus: athleteProfiles.availabilityStatus,
            bio: athleteProfiles.bio,
            visibility: performancePassports.visibility,
            shareBiometrics: performancePassports.shareBiometrics,
            shareContact: performancePassports.shareContact,
            passportCode: performancePassports.passportCode,
          })
          .from(users)
          .innerJoin(athleteProfiles, eq(athleteProfiles.userId, users.id))
          .innerJoin(performancePassports, eq(performancePassports.athleteId, users.id))
          .where(
            or(
              inArray(performancePassports.visibility, allowedVisibilities),
              eq(users.id, u.id)
            )
          ),
        db.select().from(scoutWatchlist).where(eq(scoutWatchlist.scoutId, u.id)),
        db.select().from(performanceRecords),
      ])
    );

    const watchMap = new Map(watchlistRows.map((w) => [w.athleteId, w]));
    const athleteIds = candidateRows.map((c) => c.id);
    const sessions = await loadSessionsWithMetrics(athleteIds);

    const prospects = candidateRows
      .filter((c) => (sportFilter ? c.sportId === sportFilter : true))
      .filter((c) =>
        search
          ? c.name.toLowerCase().includes(search) ||
            (c.position ?? '').toLowerCase().includes(search) ||
            (c.club ?? '').toLowerCase().includes(search)
          : true
      )
      .map((c) => {
        const watch = watchMap.get(c.id);
        const athleteSessions = sessions.filter((s) => s.athleteId === c.id);
        const athleteRecords = allRecords.filter((r) => r.athleteId === c.id);
        const keyStats: Record<string, string | number> = {
          Sessions: athleteSessions.length,
          Records: athleteRecords.length,
        };
        if (c.shareBiometrics) {
          const hrs = athleteSessions.map((s) => s.heartRateAvg).filter((v): v is number => typeof v === 'number');
          if (hrs.length > 0) {
            keyStats['Avg HR'] = `${Math.round(hrs.reduce((a, b) => a + b, 0) / hrs.length)} bpm`;
          }
        }
        const latestRecord = athleteRecords[0];
        if (latestRecord) {
          keyStats[latestRecord.metricLabel] = latestRecord.valueText;
        }
        return {
          id: c.id,
          name: c.name,
          age: c.age ?? null,
          sportId: c.sportId,
          position: c.position ?? 'Athlete',
          club: c.club ?? 'Independent',
          nationality: c.nationality ?? '',
          verified: c.verified,
          avatar: c.avatarUrl,
          passportCode: c.passportCode,
          email: c.shareContact ? c.email : null,
          availabilityStatus: c.availabilityStatus,
          keyStats,
          isBookmarked: watch?.bookmarked ?? false,
          scoutNotes: watch?.notes ?? '',
          sessionCount: athleteSessions.length,
        };
      })
      .filter((p) => (onlyBookmarked ? p.isBookmarked : true));

    return res.json({ prospects });
  } catch (err) {
    return safeError(res, err, 'Failed to load athlete prospects');
  }
});

apiRouter.patch('/scouts/watchlist/:athleteId', async (req, res) => {
  try {
    const athleteId = parseIntId(req.params.athleteId);
    if (!athleteId) return res.status(400).json({ error: 'Invalid athlete ID' });
    const parsed = z
      .object({
        bookmarked: z.boolean().optional(),
        notes: z.string().max(1000).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid watchlist update' });

    const db = getDb();
    const existing = await runDbQuery('findWatchlist', () =>
      db
        .select()
        .from(scoutWatchlist)
        .where(and(eq(scoutWatchlist.scoutId, req.dbUser!.id), eq(scoutWatchlist.athleteId, athleteId)))
        .limit(1)
    );

    await runDbQuery('upsertWatchlist', async () => {
      const nextBookmarked = parsed.data.bookmarked ?? existing[0]?.bookmarked ?? false;
      const nextNotes = parsed.data.notes ?? existing[0]?.notes ?? '';
      await db
        .insert(scoutWatchlist)
        .values({
          scoutId: req.dbUser!.id,
          athleteId,
          bookmarked: nextBookmarked,
          notes: nextNotes,
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: [scoutWatchlist.scoutId, scoutWatchlist.athleteId],
          set: {
            bookmarked: nextBookmarked,
            notes: nextNotes,
            updatedAt: new Date(),
          },
        });
    });

    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to save watchlist entry');
  }
});

// ---------- NOTIFICATIONS ----------

apiRouter.get('/notifications', async (req, res) => {
  try {
    const db = getDb();
    const rows = await runDbQuery('getNotifications', () =>
      db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, req.dbUser!.id))
        .orderBy(desc(notifications.createdAt))
        .limit(50)
    );
    return res.json({ notifications: rows });
  } catch (err) {
    return safeError(res, err, 'Failed to load notifications');
  }
});

apiRouter.patch('/notifications/:id/read', async (req, res) => {
  try {
    const id = parseIntId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid notification ID' });
    const db = getDb();
    await runDbQuery('markNotificationRead', () =>
      db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.id, id), eq(notifications.userId, req.dbUser!.id)))
    );
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to mark notification read');
  }
});

apiRouter.post('/notifications/read-all', async (req, res) => {
  try {
    const db = getDb();
    await runDbQuery('markAllNotificationsRead', () =>
      db.update(notifications).set({ read: true }).where(eq(notifications.userId, req.dbUser!.id))
    );
    return res.json({ success: true });
  } catch (err) {
    return safeError(res, err, 'Failed to update notifications');
  }
});

// ---------- DIGITAL TWIN & SIMULATOR (Clearly Marked Modeled Estimates) ----------

apiRouter.get('/digital-twin', async (req, res) => {
  try {
    const u = req.dbUser!;
    const db = getDb();
    const profileRows = await runDbQuery('dtProfile', () =>
      db.select().from(athleteProfiles).where(eq(athleteProfiles.userId, u.id)).limit(1)
    );
    const sportId =
      typeof req.query.sport === 'string' && req.query.sport !== 'all'
        ? req.query.sport
        : profileRows[0]?.sportId || 'football';

    const [sessions, metricDefs] = await Promise.all([
      loadSessionsWithMetrics([u.id], sportId),
      loadSportMetricDefs(sportId),
    ]);

    return res.json({ twin: computeDigitalTwin(sessions, metricDefs), sportId });
  } catch (err) {
    return safeError(res, err, 'Failed to compute Digital Twin model');
  }
});

const simSchema = z.object({
  weeklyVolumeHours: z.number().min(1).max(35),
  strengthSessionsPerWeek: z.number().int().min(0).max(10),
  sprintDrillIntensity: z.number().min(1).max(10),
  recoverySleepHours: z.number().min(4).max(12),
  nutritionAdherence: z.number().min(20).max(100),
  taperingDays: z.number().int().min(0).max(14),
});

apiRouter.post('/simulation', (req, res) => {
  const parsed = simSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid simulation parameters' });
  }
  return res.json({ result: runImpulseResponseSimulation(parsed.data) });
});

// ---------- AI PERFORMANCE ASSISTANT (Grounded in Real DB Telemetry) ----------

const aiSchema = z.object({
  message: z.string().min(1).max(2000),
  conversationHistory: z
    .array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(4000) }))
    .max(12)
    .optional(),
});

apiRouter.post('/ai/chat', async (req, res) => {
  try {
    const parsed = aiSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Message is required' });

    const u = req.dbUser!;
    const db = getDb();
    const [profileRows, sessions, userGoals] = await Promise.all([
      runDbQuery('aiProfile', () =>
        db.select().from(athleteProfiles).where(eq(athleteProfiles.userId, u.id)).limit(1)
      ),
      loadSessionsWithMetrics([u.id]),
      runDbQuery('aiGoals', () => db.select().from(goals).where(eq(goals.athleteId, u.id))),
    ]);

    const sportId = profileRows[0]?.sportId || 'football';
    const workload = computeWorkloadMetrics(sessions);
    const activeGoals = userGoals.filter((g) => g.status === 'In Progress');

    const contextSummary = `User: ${u.name} (${u.role})
Sport: ${sportId}, Position: ${profileRows[0]?.position || 'Not set'}
Logged sessions: ${sessions.length}
7-day load: ${workload.acuteLoad7d} AU
28-day weekly avg load: ${workload.chronicLoad28dAvg} AU
ACWR: ${workload.acuteChronicRatio ?? 'Insufficient data'}
Active goals: ${activeGoals.map((g) => `${g.title} (${g.currentValue}/${g.targetValue} ${g.unit})`).join('; ') || 'None'}`;

    const client = getAiClient();
    if (client) {
      try {
        const contents: Array<{ role: string; parts: Array<{ text: string }> }> = [];
        for (const item of (parsed.data.conversationHistory ?? []).slice(-6)) {
          contents.push({
            role: item.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: item.content }],
          });
        }
        contents.push({ role: 'user', parts: [{ text: parsed.data.message }] });

        const response = await client.models.generateContent({
          model: 'gemini-3.8-flash',
          contents,
          config: {
            systemInstruction: `You are ATHLIX Performance Intelligence. Provide concise, actionable sports science guidance grounded strictly in the user's real database stats below. Never fabricate match results or claim medical diagnoses.\n\n${contextSummary}`,
            temperature: 0.6,
          },
        });

        return res.json({
          reply: response.text || 'No response generated.',
          source: 'gemini',
          label: 'Gemini AI (grounded in your records)',
        });
      } catch (aiErr) {
        console.warn('[ai] Gemini request failed, using heuristic fallback:', aiErr instanceof Error ? aiErr.message : 'Error');
      }
    }

    // Honest local heuristic fallback grounded in the user's actual DB records
    const q = parsed.data.message.toLowerCase();
    let reply: string;
    if (q.includes('load') || q.includes('acwr') || q.includes('fatigue') || q.includes('recovery')) {
      reply =
        sessions.length === 0
          ? '**Insufficient load history.** Log at least one week of training sessions to calculate your acute load and recovery window.'
          : `**Workload Summary (${sportId})**\n\n- **7-Day Acute Load:** ${workload.acuteLoad7d} AU\n- **28-Day Weekly Average:** ${workload.chronicLoad28dAvg} AU\n- **ACWR:** ${workload.acuteChronicRatio ?? 'Pending 4-week baseline'} (${workload.injuryRiskIndex})\n\nKeep week-over-week spikes below 15% and prioritize 8+ hours of sleep on high-RPE blocks.`;
    } else if (q.includes('goal') || q.includes('target')) {
      reply =
        activeGoals.length === 0
          ? '**No active goals found.** Add a target metric in Goals & Progress to receive tailored progression guidance.'
          : `**Active Goal Check-In**\n\n${activeGoals
              .slice(0, 4)
              .map((g) => `- **${g.title}:** ${g.currentValue} / ${g.targetValue} ${g.unit} (due ${g.targetDate})`)
              .join('\n')}\n\nFocus your highest-intensity work on the single goal closest to completion while protecting recovery quality.`;
    } else {
      reply = `**Performance Check (${sportId})**\n\n- **Sessions recorded:** ${sessions.length}\n- **7-day load:** ${workload.acuteLoad7d} AU\n- **Active goals:** ${activeGoals.length}\n\nCombine 1–2 progressive overload blocks per week with low-intensity aerobic flushing between peak days.`;
    }

    return res.json({
      reply,
      source: 'heuristic',
      label: 'Local sports science rules (live AI unavailable)',
    });
  } catch (err) {
    return safeError(res, err, 'Failed to process assistant query');
  }
});
