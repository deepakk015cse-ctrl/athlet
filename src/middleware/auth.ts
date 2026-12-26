import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { getAdminAuth } from '../lib/firebase-admin.ts';
import { getDb, runDbQuery } from '../db/index.ts';
import { users, roles, athleteProfiles, performancePassports } from '../db/schema.ts';
import { ensureCatalogSeeded } from '../db/seedData.ts';

export type AppUserRole = 'athlete' | 'coach' | 'academy_admin' | 'scout';

export interface DbUserRecord {
  id: number;
  uid: string;
  email: string;
  name: string;
  role: AppUserRole;
  avatarUrl: string | null;
  verified: boolean;
  status: string;
  onboardingComplete: boolean;
}

declare global {
  namespace Express {
    interface Request {
      dbUser?: DbUserRecord;
    }
  }
}

const INITIAL_ADMIN_EMAILS = new Set(['harishkdeepak23@gmail.com']);

function makePassportCode(userId: number): string {
  const num = String(10000 + userId * 37).slice(-5);
  return `ATH-${new Date().getFullYear()}-${num}`;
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
    // Ensure role exists
    await db
      .insert(roles)
      .values({ name: defaultRole, description: `${defaultRole} role` })
      .onConflictDoNothing();

    const [record] = await db
      .insert(users)
      .values({
        uid: decoded.uid,
        email,
        name: displayName,
        role: defaultRole,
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

    // Ensure profile exists
    await db
      .insert(athleteProfiles)
      .values({
        userId: record.id,
        sportId: 'football',
        verified: Boolean(decoded.email_verified),
      })
      .onConflictDoNothing();

    // Ensure passport exists
    await db
      .insert(performancePassports)
      .values({
        athleteId: record.id,
        passportCode: makePassportCode(record.id),
        visibility: 'scout_only',
      })
      .onConflictDoNothing();

    return {
      id: record.id,
      uid: record.uid,
      email: record.email,
      name: record.name,
      role: record.role as AppUserRole,
      avatarUrl: record.avatarUrl,
      verified: record.verified,
      status: record.status,
      onboardingComplete: record.onboardingComplete,
    };
  });
}

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      return res.status(401).json({ error: 'Authentication token missing' });
    }

    const decoded = await getAdminAuth().verifyIdToken(idToken);
    const db = getDb();

    // Fast path lookup; fallback to atomic upsert
    const existingRows = await runDbQuery('lookupUserByUid', () =>
      db.select().from(users).where(eq(users.uid, decoded.uid)).limit(1)
    );

    let dbUser: DbUserRecord;
    if (existingRows.length > 0) {
      const row = existingRows[0];
      if (row.status === 'suspended') {
        return res.status(403).json({ error: 'Account is suspended' });
      }
      dbUser = {
        id: row.id,
        uid: row.uid,
        email: row.email,
        name: row.name,
        role: row.role as AppUserRole,
        avatarUrl: row.avatarUrl,
        verified: row.verified,
        status: row.status,
        onboardingComplete: row.onboardingComplete,
      };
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
