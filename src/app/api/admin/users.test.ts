import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getAdminUsers } from './users/route';
import { GET as getAdminUserDetail } from './users/[id]/route';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
    },
    problem: {
      findMany: vi.fn(),
    },
    revision: {
      findMany: vi.fn(),
    },
    streakLog: {
      findMany: vi.fn(),
    },
    userColumnConfig: {
      findMany: vi.fn(),
    },
    revisionHold: {
      findMany: vi.fn(),
    },
  },
}));

const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;

describe('admin API authorization and data shaping', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    mockedAuth.mockResolvedValue(null);
    const res1 = await getAdminUsers();
    const res2 = await getAdminUserDetail(new NextRequest('http://localhost/api/admin/users/u1'), {
      params: Promise.resolve({ id: 'u1' }),
    });
    expect(res1.status).toBe(401);
    expect(res2.status).toBe(401);
  });

  it('returns 403 for any non-admin signed-in user', async () => {
    mockedAuth.mockResolvedValue({ user: { id: 'u2', email: 'someoneelse@gmail.com' } });
    const res1 = await getAdminUsers();
    const res2 = await getAdminUserDetail(new NextRequest('http://localhost/api/admin/users/u1'), {
      params: Promise.resolve({ id: 'u1' }),
    });
    expect(res1.status).toBe(403);
    expect(res2.status).toBe(403);
  });

  it('allows vinitdpatil1936@gmail.com and omits password hashes', async () => {
    mockedAuth.mockResolvedValue({
      user: { id: 'admin-1', email: 'vinitdpatil1936@gmail.com' },
    });

    vi.mocked(prisma.user.findMany).mockResolvedValue([
      {
        id: 'u1',
        name: 'Alice',
        email: 'alice@example.com',
        image: null,
        emailVerified: new Date('2026-12-01T10:00:00.000Z'),
        password: '$2b$10$secretHashValue',
        createdAt: new Date('2026-12-01T10:00:00.000Z'),
        accounts: [{ provider: 'google' }],
        revisionHolds: [],
      } as never,
    ]);
    vi.mocked(prisma.problem.findMany).mockResolvedValue([
      {
        id: 'p1',
        userId: 'u1',
        title: 'Two Sum',
        platform: 'LEETCODE',
        difficulty: 'EASY',
        status: 'ACTIVE',
        isFavorite: false,
        nextRevisionAt: new Date('2026-12-08T10:00:00.000Z'),
        createdAt: new Date('2026-12-01T11:00:00.000Z'),
        updatedAt: new Date('2026-12-01T11:00:00.000Z'),
      } as never,
    ]);
    vi.mocked(prisma.revision.findMany).mockResolvedValue([
      {
        id: 'r1',
        revisedAt: new Date('2026-12-02T10:00:00.000Z'),
        confidence: 'CLEAN',
        type: 'REGULAR',
        stepBefore: 0,
        stepAfter: 1,
        problem: { userId: 'u1', title: 'Two Sum' },
      } as never,
    ]);
    vi.mocked(prisma.streakLog.findMany).mockResolvedValue([]);
    vi.mocked(prisma.userColumnConfig.findMany).mockResolvedValue([]);

    const res = await getAdminUsers();
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.summary.totalUsers).toBe(1);
    expect(json.summary.totalProblems).toBe(1);
    expect(json.summary.totalRevisions).toBe(1);
    expect(json.overview.dailySeries).toHaveLength(30);
    expect(json.overview.recentFeed.length).toBeGreaterThanOrEqual(3);
    expect(json.users[0].hasPassword).toBe(true);
    expect(json.users[0].providers).toEqual(['google', 'credentials']);
    expect(json.users[0].password).toBeUndefined();
  });
});
