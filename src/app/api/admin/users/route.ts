// GET /api/admin/users — strictly admin-only endpoint returning user activity, overview, & global feed

import { auth } from '@/auth';
import { prisma } from '@/lib/prisma';
import { isAdminEmail } from '@/lib/admin';
import {
  computeAdminOverview,
  computeAdminSummary,
  computeAdminUserRow,
  type RawAdminUserInput,
} from '@/lib/admin-metrics';

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return Response.json({ error: 'Unauthorized' }, { status: 401 });
    }
    if (!isAdminEmail(session.user.email)) {
      return Response.json({ error: 'Forbidden' }, { status: 403 });
    }

    const [users, problems, revisions, streakLogs, columnConfigs] = await Promise.all([
      prisma.user.findMany({
        select: {
          id: true,
          name: true,
          email: true,
          image: true,
          emailVerified: true,
          password: true,
          createdAt: true,
          accounts: {
            select: { provider: true },
          },
          revisionHolds: {
            select: { id: true, startedAt: true, endedAt: true },
            orderBy: { startedAt: 'desc' },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.problem.findMany({
        select: {
          id: true,
          userId: true,
          title: true,
          platform: true,
          difficulty: true,
          status: true,
          isFavorite: true,
          nextRevisionAt: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.revision.findMany({
        select: {
          id: true,
          revisedAt: true,
          confidence: true,
          type: true,
          stepBefore: true,
          stepAfter: true,
          problem: {
            select: { userId: true, title: true },
          },
        },
      }),
      prisma.streakLog.findMany({
        select: {
          userId: true,
          date: true,
          completed: true,
        },
      }),
      prisma.userColumnConfig.findMany({
        select: { userId: true },
      }),
    ]);

    const userMap = new Map<string, { name: string | null; email: string }>();
    const allHolds: Array<{ id: string; userId: string; startedAt: Date }> = [];

    for (const u of users) {
      userMap.set(u.id, { name: u.name, email: u.email });
      for (const h of u.revisionHolds) {
        allHolds.push({ id: h.id, userId: u.id, startedAt: h.startedAt });
      }
    }

    const problemsByUser = new Map<string, RawAdminUserInput['problems']>();
    for (const p of problems) {
      const list = problemsByUser.get(p.userId) ?? [];
      list.push(p);
      problemsByUser.set(p.userId, list);
    }

    const revisionsByUser = new Map<string, RawAdminUserInput['revisions']>();
    for (const r of revisions) {
      const uid = r.problem.userId;
      const list = revisionsByUser.get(uid) ?? [];
      list.push({
        revisedAt: r.revisedAt,
        confidence: r.confidence,
        type: r.type,
      });
      revisionsByUser.set(uid, list);
    }

    const streaksByUser = new Map<string, RawAdminUserInput['streakLogs']>();
    for (const s of streakLogs) {
      const list = streaksByUser.get(s.userId) ?? [];
      list.push({ date: s.date, completed: s.completed });
      streaksByUser.set(s.userId, list);
    }

    const colCountByUser = new Map<string, number>();
    for (const c of columnConfigs) {
      colCountByUser.set(c.userId, (colCountByUser.get(c.userId) ?? 0) + 1);
    }

    const now = new Date();
    const rows = users.map((u) => {
      const providers = Array.from(
        new Set([
          ...u.accounts.map((a) => a.provider),
          ...(u.password ? ['credentials'] : []),
        ])
      );

      return computeAdminUserRow(
        {
          id: u.id,
          name: u.name,
          email: u.email,
          image: u.image,
          emailVerified: u.emailVerified,
          hasPassword: Boolean(u.password),
          createdAt: u.createdAt,
          providers,
          customColumnsCount: colCountByUser.get(u.id) ?? 0,
          holds: u.revisionHolds,
          problems: problemsByUser.get(u.id) ?? [],
          revisions: revisionsByUser.get(u.id) ?? [],
          streakLogs: streaksByUser.get(u.id) ?? [],
        },
        now
      );
    });

    const summary = computeAdminSummary(rows, now);
    const overview = computeAdminOverview({
      rows,
      userMap,
      problems,
      revisions,
      holds: allHolds,
      now,
    });

    return Response.json(
      { summary, overview, users: rows, generatedAt: now.toISOString() },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } }
    );
  } catch (e) {
    console.error('[GET /api/admin/users]', e);
    return Response.json({ error: 'Failed to load admin user metrics' }, { status: 500 });
  }
}
