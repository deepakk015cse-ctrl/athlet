import type { Request, Response, NextFunction } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { getAdminAuth } from '../lib/firebase-admin.ts';
import { hashToken } from '../lib/authCrypto.ts';
import { getDb, runDbQuery } from '../db/index.ts';
import {
  users,
  roles,
  athleteProfiles,
  performancePassports,
  authSessions,
} from '../db/schema.ts';
import { ensureCatalogSeeded } from '../db/seedData.ts';

export type AppUserRole = 'athlete' | 'coach' | 'academy_admin' | 'scout';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: AppUserRole;
  avatarUrl: string | null;
  phone: string | null;
  authProvider: string;
  requestedRole: string | null;
  roleApprovalStatus: string;
  verified: boolean;
  status: string;
  onboardingComplete: boolean;
}

declare global {
  namespace Express {
    interface Request {
      dbUser?: DbUserRecord;
      sessionTokenHash?: string;
    }
  }
}

export const INITIAL_ADMIN_EMAILS = new Set(['harishkdeepak23@gmail.com']);

export function makePassportCode(userId: number): string {
  const num = String(10000 + userId * 37).slice(-5);
  return `ATH-${new Date().getFullYear()}-${num}`;
}

function mapUserRow(row: typeof users.$inferSelect): DbUserRecord {
  return {
    id: row.id,
    uid: row.uid,
    email: row.email,
    name: row.name,
    role: row.role as AppUserRole,
    avatarUrl: row.avatarUrl,
    phone: row.phone,
    authProvider: row.authProvider,
    requestedRole: row.requestedRole,
    roleApprovalStatus: row.roleApprovalStatus,
    verified: row.verified,
    status: row.status,
    onboardingComplete: row.onboardingComplete,
  };
}

export async function upsertFirebaseUser(decoded: {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
  email_verified?: boolean;
}): Promise<DbUserRecord> {
  await ensureCatalogSeeded();
  const db = getDb();
  const email = (decoded.email || `${decoded.uid}@users.athlix.local`).toLowerCase();
  const displayName = decoded.name || email.split('@')[0] || 'Athlete';
  const defaultRole: AppUserRole = INITIAL_ADMIN_EMAILS.has(email) ? 'academy_admin' : 'athlete';

  return runDbQuery('upsertFirebaseUser', async () => {
    await db
      .insert(roles)
      .values({ name: defaultRole, description: `${defaultRole} role` })
      .onConflictDoNothing();

    // Check if an account already exists with this verified email (e.g. registered via password)
    const existingByEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    let record: typeof users.$inferSelect;
    if (existingByEmail.length > 0) {
      const existing = existingByEmail[0];
      const nextProvider =
        existing.authProvider === 'password' ? 'both' : existing.authProvider;
      const [updated] = await db
        .update(users)
        .set({
          uid: decoded.uid,
          avatarUrl: existing.avatarUrl ?? decoded.picture ?? null,
          authProvider: nextProvider,
          verified: existing.verified || Boolean(decoded.email_verified),
          updatedAt: new Date(),
        })
        .where(eq(users.id, existing.id))
        .returning();
      record = updated;
    } else {
      const [inserted] = await db
        .insert(users)
        .values({
          uid: decoded.uid,
          email,
          name: displayName,
          role: defaultRole,
          authProvider: 'google',
          avatarUrl: decoded.picture || null,
          verified: Boolean(decoded.email_verified),
          status: 'active',
          onboardingComplete: false,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email,
            updatedAt: new Date(),
          },
        })
        .returning();
      record = inserted;
    }

    await db
      .insert(athleteProfiles)
      .values({
        userId: record.id,
        sportId: 'football',
        verified: Boolean(decoded.email_verified),
      })
      .onConflictDoNothing();

    await db
      .insert(performancePassports)
      .values({
        athleteId: record.id,
        passportCode: makePassportCode(record.id),
        visibility: 'scout_only',
      })
      .onConflictDoNothing();

    return mapUserRow(record);
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({ error: 'Authentication token missing' });
    }

    const db = getDb();

    // Path 1: Server-issued opaque session token for email/password sign-in
    if (token.startsWith('ath_')) {
      const tokenDigest = hashToken(token);
      const rows = await runDbQuery('lookupSessionToken', () =>
        db
          .select({ user: users })
          .from(authSessions)
          .innerJoin(users, eq(users.id, authSessions.userId))
          .where(and(eq(authSessions.tokenHash, tokenDigest), gt(authSessions.expiresAt, new Date())))
          .limit(1)
      );

      if (rows.length === 0) {
        return res.status(401).json({ error: 'Session expired. Please sign in again.' });
      }
      if (rows[0].user.status === 'suspended') {
        return res.status(403).json({ error: 'Account is suspended' });
      }
      req.dbUser = mapUserRow(rows[0].user);
      req.sessionTokenHash = tokenDigest;
      return next();
    }

    // Path 2: Firebase Google Sign-In ID token verification
    const decoded = await getAdminAuth().verifyIdToken(token);

    const existingRows = await runDbQuery('lookupUserByUid', () =>
      db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1)
    );

    let dbUser: DbUserRecord;
    if (existingRows.length > 0) {
      const row = existingRows[0];
      if (row.status === 'suspended') {
        return res.status(403).json({ error: 'Account is suspended' });
      }
      dbUser = mapUserRow(row);
    } else {
      dbUser = await upsertFirebaseUser(decoded);
    }

    req.dbUser = dbUser;
    return next();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unauthorized';
    if (message.startsWith('Database operation failed')) {
      return res.status(500).json({ error: 'Unable to load account profile' });
    }
    return res.status(401).json({ error: 'Invalid or expired authentication token' });
  }
}

export function requireRoles(...allowedRoles: AppUserRole[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = req.dbUser;
    if (!user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!allowedRoles.includes(user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    return next();
  };
}
