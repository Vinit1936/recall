import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getSheetHandler } from './[slug]/route';
import { POST as postProgressHandler } from './progress/route';
import { POST as postSyncHandler } from './progress/sync/route';
import { POST as postPinHandler } from './pin/route';
import { GET as getDueProblemsHandler } from '../problems/due/route';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';
import { getSheetBySlug } from '@/data/sheets';
import { mergeSheetWithUserState } from '@/lib/sheets/server';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    problem: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      createMany: vi.fn(),
    },
    sheetItemProgress: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
    },
    userSheetPin: {
      findUnique: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}));

const mockAuth = vi.mocked(auth) as unknown as {
  mockResolvedValue: (val: { user: { id: string } } | null) => void;
};

describe('Sheet Merge Engine (Cross-Sheet Sync)', () => {
  it('merges existing Problem rows across multiple sheets via canonicalKey and computes overdue status', async () => {
    const blind75 = (await getSheetBySlug('blind-75'))!;
    const striver180 = (await getSheetBySlug('striver-180'))!;

    const now = new Date('2026-12-15T10:00:00.000Z');
    const twoDaysAgo = new Date('2026-12-13T10:00:00.000Z');

    const mockProblems = [
      {
        id: 'prob-two-sum',
        platform: 'LEETCODE',
        problemNumber: 1,
        title: 'Two Sum',
        url: 'https://leetcode.com/problems/two-sum/',
        status: 'ACTIVE' as const,
        currentStep: 1,
        nextRevisionAt: twoDaysAgo,
        revisionCount: 1,
        notes: 'Use hash map',
        revisions: [{ confidence: 'CLEAN' as const, revisedAt: twoDaysAgo }],
      },
    ];

    const b75Merged = mergeSheetWithUserState(blind75, mockProblems, [], now);
    const s180Merged = mergeSheetWithUserState(striver180, mockProblems, [], now);

    for (const merged of [b75Merged, s180Merged]) {
      const state = merged.userStateByKey['leetcode:two-sum'];
      expect(state).toBeDefined();
      expect(state.tracked).toBe(true);
      expect(state.completed).toBe(true);
      expect(state.problemId).toBe('prob-two-sum');
      expect(state.isDue).toBe(true);
      expect(state.overdueDays).toBe(2);
      expect(state.lastConfidence).toBe('CLEAN');
      expect(merged.summary.trackedCount).toBe(1);
      expect(merged.summary.dueCount).toBe(1);
    }
  });
});

describe('GET /api/sheets/[slug]', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 404 for unknown sheet slug', async () => {
    const req = new NextRequest('http://localhost/api/sheets/does-not-exist');
    const res = await getSheetHandler(req, { params: Promise.resolve({ slug: 'does-not-exist' }) });
    expect(res.status).toBe(404);
  });

  it('returns static sheet payload cleanly for guests (unauthenticated)', async () => {
    mockAuth.mockResolvedValue(null);
    const req = new NextRequest('http://localhost/api/sheets/blind-75');
    const res = await getSheetHandler(req, { params: Promise.resolve({ slug: 'blind-75' }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.authenticated).toBe(false);
    expect(json.sheet.slug).toBe('blind-75');
    expect(json.sheet.stats.totalItems).toBe(75);
    expect(json.userStateByKey).toEqual({});
    expect(json.summary).toBeNull();
  });

  it('returns merged user state and pin status when authenticated', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    vi.mocked(prisma.problem.findMany).mockResolvedValue([]);
    vi.mocked(prisma.sheetItemProgress.findMany).mockResolvedValue([
      { canonicalKey: 'leetcode:two-sum', completed: true },
    ] as never);
    vi.mocked(prisma.userSheetPin.findUnique).mockResolvedValue({ id: 'pin-1' } as never);

    const req = new NextRequest('http://localhost/api/sheets/blind-75');
    const res = await getSheetHandler(req, { params: Promise.resolve({ slug: 'blind-75' }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.authenticated).toBe(true);
    expect(json.isPinned).toBe(true);
    expect(json.userStateByKey['leetcode:two-sum'].completed).toBe(true);
    expect(json.userStateByKey['leetcode:two-sum'].tracked).toBe(false);
    expect(json.summary.completedCount).toBe(1);
  });
});

describe('POST /api/sheets/progress', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    mockAuth.mockResolvedValue(null);
    const req = new NextRequest('http://localhost/api/sheets/progress', {
      method: 'POST',
      body: JSON.stringify({ canonicalKey: 'leetcode:two-sum', completed: true }),
    });
    const res = await postProgressHandler(req);
    expect(res.status).toBe(401);
  });

  it('toggles SheetItemProgress without creating Problem when trackInRecall is false', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    vi.mocked(prisma.sheetItemProgress.upsert).mockResolvedValue({
      canonicalKey: 'tuf:breaking-the-myth',
      completed: true,
    } as never);

    const req = new NextRequest('http://localhost/api/sheets/progress', {
      method: 'POST',
      body: JSON.stringify({
        sheetSlug: 'striver-a2z',
        canonicalKey: 'tuf:breaking-the-myth',
        completed: true,
        trackInRecall: false,
      }),
    });
    const res = await postProgressHandler(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.completed).toBe(true);
    expect(json.tracked).toBe(false);
    expect(prisma.problem.create).not.toHaveBeenCalled();
  });

  it('toggles bookmarked on SheetItemProgress without altering completion when completed is omitted', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    vi.mocked(prisma.sheetItemProgress.upsert).mockResolvedValue({
      canonicalKey: 'leetcode:two-sum',
      completed: false,
      bookmarked: true,
    } as never);

    const req = new NextRequest('http://localhost/api/sheets/progress', {
      method: 'POST',
      body: JSON.stringify({
        sheetSlug: 'blind-75',
        canonicalKey: 'leetcode:two-sum',
        bookmarked: true,
      }),
    });
    const res = await postProgressHandler(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.bookmarked).toBe(true);
    expect(json.completed).toBe(false);
    expect(json.state.bookmarked).toBe(true);
    expect(prisma.sheetItemProgress.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        update: { bookmarked: true },
        create: expect.objectContaining({ completed: false, bookmarked: true }),
      })
    );
  });

  it('tracks a TUF-only problem in Recall with deterministic problemNumber and backdated dueNow when 3d_ago', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    vi.mocked(prisma.sheetItemProgress.upsert).mockResolvedValue({
      canonicalKey: 'tuf:pattern-1',
      completed: true,
    } as never);
    vi.mocked(prisma.problem.findUnique).mockResolvedValue(null);
    vi.mocked(prisma.problem.create).mockImplementation((async (args: { data: Record<string, unknown> }) => ({
      id: 'new-p1',
      ...args.data,
      revisionCount: 0,
    })) as never);

    const before = Date.now();
    const req = new NextRequest('http://localhost/api/sheets/progress', {
      method: 'POST',
      body: JSON.stringify({
        sheetSlug: 'striver-a2z',
        itemId: 'striver-a2z:pattern-1',
        trackInRecall: true,
        solvedPreset: '3d_ago',
      }),
    });
    const res = await postProgressHandler(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.tracked).toBe(true);
    expect(json.completed).toBe(true);

    const createCall = vi.mocked(prisma.problem.create).mock.calls[0][0] as unknown as {
      data: { platform: string; problemNumber: number; nextRevisionAt: Date };
    };
    expect(createCall.data.platform).toBe('TUF');
    expect(createCall.data.problemNumber).toBeGreaterThanOrEqual(100000);
    expect(createCall.data.nextRevisionAt.getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(createCall.data.nextRevisionAt.getTime()).toBeLessThanOrEqual(Date.now() + 2000);
  });
});

describe('POST /api/sheets/pin', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pins and unpins a valid sheet cleanly', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    vi.mocked(prisma.userSheetPin.upsert).mockResolvedValue({ id: 'p1' } as never);
    vi.mocked(prisma.userSheetPin.deleteMany).mockResolvedValue({ count: 1 });

    const pinRes = await postPinHandler(
      new NextRequest('http://localhost/api/sheets/pin', {
        method: 'POST',
        body: JSON.stringify({ sheetSlug: 'striver-180', pinned: true }),
      })
    );
    expect(pinRes.status).toBe(200);
    expect(await pinRes.json()).toEqual({ sheetSlug: 'striver-180', pinned: true });

    const unpinRes = await postPinHandler(
      new NextRequest('http://localhost/api/sheets/pin', {
        method: 'POST',
        body: JSON.stringify({ sheetSlug: 'striver-180', pinned: false }),
      })
    );
    expect(unpinRes.status).toBe(200);
    expect(await unpinRes.json()).toEqual({ sheetSlug: 'striver-180', pinned: false });
  });
});

describe('POST /api/sheets/progress/sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 401 when unauthenticated', async () => {
    mockAuth.mockResolvedValue(null);
    const req = new NextRequest('http://localhost/api/sheets/progress/sync', {
      method: 'POST',
      body: JSON.stringify({ canonicalKeys: ['leetcode:two-sum'] }),
    });
    const res = await postSyncHandler(req);
    expect(res.status).toBe(401);
  });

  it('deduplicates, filters invalid keys, and syncs valid guest keys to Postgres', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    vi.mocked(prisma.sheetItemProgress.createMany).mockResolvedValue({ count: 2 });
    vi.mocked(prisma.sheetItemProgress.updateMany).mockResolvedValue({ count: 0 });

    const req = new NextRequest('http://localhost/api/sheets/progress/sync', {
      method: 'POST',
      body: JSON.stringify({
        canonicalKeys: [
          'leetcode:two-sum',
          'leetcode:two-sum',
          'invalid-without-colon',
          'tuf:pattern-1',
        ],
      }),
    });
    const res = await postSyncHandler(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.synced).toBe(2);
    expect(prisma.sheetItemProgress.createMany).toHaveBeenCalledTimes(1);
    expect(prisma.sheetItemProgress.updateMany).toHaveBeenCalledTimes(1);
  });
});

describe('GET /api/problems/due (Sheet Membership & Filter)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('annotates due problems with matching sheet slugs and filters by ?sheet=', async () => {
    mockAuth.mockResolvedValue({ user: { id: 'u1' } });
    const yesterday = new Date(Date.now() - 86_400_000);
    vi.mocked(prisma.problem.findMany).mockResolvedValue([
      {
        id: 'p-two-sum',
        userId: 'u1',
        platform: 'LEETCODE',
        problemNumber: 1,
        title: 'Two Sum',
        url: 'https://leetcode.com/problems/two-sum/',
        status: 'ACTIVE',
        nextRevisionAt: yesterday,
      },
      {
        id: 'p-custom',
        userId: 'u1',
        platform: 'CODEFORCES',
        problemNumber: 999999,
        title: 'Custom Problem Not In Sheets',
        url: 'https://codeforces.com/problemset/problem/999/Z',
        status: 'ACTIVE',
        nextRevisionAt: yesterday,
      },
    ] as never);

    const allRes = await getDueProblemsHandler(new NextRequest('http://localhost/api/problems/due'));
    expect(allRes.status).toBe(200);
    const allJson = await allRes.json();
    expect(allJson).toHaveLength(2);
    expect(allJson[0].sheets).toContain('blind-75');
    expect(allJson[0].sheets).toContain('grind-75');
    expect(allJson[0].sheets).toContain('striver-a2z');
    expect(allJson[1].sheets).toEqual([]);

    const filteredRes = await getDueProblemsHandler(
      new NextRequest('http://localhost/api/problems/due?sheet=blind-75')
    );
    expect(filteredRes.status).toBe(200);
    const filteredJson = await filteredRes.json();
    expect(filteredJson).toHaveLength(1);
    expect(filteredJson[0].id).toBe('p-two-sum');
  });
});
