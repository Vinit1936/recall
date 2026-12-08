import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as getHold, POST as startHold } from './hold/route';
import { POST as resumeHold } from './resume/route';
import { prisma } from '@/lib/prisma';
import { auth } from '@/auth';

vi.mock('@/auth', () => ({
  auth: vi.fn(),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: {
    revisionHold: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    problem: {
      findMany: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  },
}));

const mockedAuth = auth as unknown as ReturnType<typeof vi.fn>;
const mockedFindFirstHold = prisma.revisionHold.findFirst as unknown as ReturnType<typeof vi.fn>;
const mockedCreateHold = prisma.revisionHold.create as unknown as ReturnType<typeof vi.fn>;
const mockedTransaction = prisma.$transaction as unknown as ReturnType<typeof vi.fn>;

describe('/api/revisions/hold and /api/revisions/resume', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('GET /api/revisions/hold returns 401 when unauthenticated', async () => {
    mockedAuth.mockResolvedValue(null);
    const req = new NextRequest('http://localhost/api/revisions/hold');
    const res = await getHold(req);
    expect(res.status).toBe(401);
  });

  it('GET /api/revisions/hold returns null when no active hold exists', async () => {
    mockedAuth.mockResolvedValue({ user: { id: 'u1' } });
    mockedFindFirstHold.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/revisions/hold?tzOffset=-330');
    const res = await getHold(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json).toEqual({ activeHold: null });
  });

  it('GET /api/revisions/hold returns activeHold with accurate pausedDays', async () => {
    vi.setSystemTime(new Date('2026-12-11T04:30:00.000Z'));
    mockedAuth.mockResolvedValue({ user: { id: 'u1' } });
    mockedFindFirstHold.mockResolvedValue({
      id: 'hold-1',
      userId: 'u1',
      startedAt: new Date('2026-12-08T04:30:00.000Z'),
      endedAt: null,
      tzOffsetMinutes: -330,
      daysShifted: null,
    });

    const req = new NextRequest('http://localhost/api/revisions/hold?tzOffset=-330');
    const res = await getHold(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.activeHold).toMatchObject({
      id: 'hold-1',
      pausedDays: 3,
      tzOffsetMinutes: -330,
    });
  });

  it('POST /api/revisions/hold returns 409 if already on hold', async () => {
    mockedAuth.mockResolvedValue({ user: { id: 'u1' } });
    mockedFindFirstHold.mockResolvedValue({ id: 'hold-1' });

    const req = new NextRequest('http://localhost/api/revisions/hold', {
      method: 'POST',
      body: JSON.stringify({ tzOffsetMinutes: -330 }),
    });
    const res = await startHold(req);
    expect(res.status).toBe(409);
  });

  it('POST /api/revisions/hold creates a hold when none is active', async () => {
    vi.setSystemTime(new Date('2026-12-08T04:30:00.000Z'));
    mockedAuth.mockResolvedValue({ user: { id: 'u1' } });
    mockedFindFirstHold.mockResolvedValue(null);
    mockedCreateHold.mockResolvedValue({
      id: 'hold-1',
      userId: 'u1',
      startedAt: new Date('2026-12-08T04:30:00.000Z'),
      endedAt: null,
      tzOffsetMinutes: -330,
      daysShifted: null,
    });

    const req = new NextRequest('http://localhost/api/revisions/hold', {
      method: 'POST',
      body: JSON.stringify({ tzOffsetMinutes: -330 }),
    });
    const res = await startHold(req);
    const json = await res.json();

    expect(res.status).toBe(201);
    expect(json.activeHold.id).toBe('hold-1');
    expect(json.activeHold.pausedDays).toBe(0);
  });

  it('POST /api/revisions/resume returns 404 when no active hold exists', async () => {
    mockedAuth.mockResolvedValue({ user: { id: 'u1' } });
    mockedFindFirstHold.mockResolvedValue(null);

    const req = new NextRequest('http://localhost/api/revisions/resume', { method: 'POST' });
    const res = await resumeHold(req);
    expect(res.status).toBe(404);
  });

  it('POST /api/revisions/resume bulk-shifts active problems by calendar days elapsed', async () => {
    vi.setSystemTime(new Date('2026-12-11T04:30:00.000Z'));
    mockedAuth.mockResolvedValue({ user: { id: 'u1' } });
    mockedFindFirstHold.mockResolvedValue({
      id: 'hold-1',
      userId: 'u1',
      startedAt: new Date('2026-12-08T04:30:00.000Z'),
      endedAt: null,
      tzOffsetMinutes: -330,
      daysShifted: null,
    });

    const txExecuteRaw = vi.fn().mockResolvedValue(2);
    const txHoldUpdate = vi.fn().mockResolvedValue({
      id: 'hold-1',
      endedAt: new Date('2026-12-11T04:30:00.000Z'),
      daysShifted: 3,
    });

    mockedTransaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        problem: {
          findMany: vi.fn().mockResolvedValue([
            {
              id: 'p1',
              status: 'ACTIVE',
              nextRevisionAt: new Date('2026-12-09T04:30:00.000Z'),
              createdAt: new Date('2026-12-05T04:30:00.000Z'),
              revisions: [],
            },
            {
              id: 'p2',
              status: 'ACTIVE',
              nextRevisionAt: new Date('2026-12-10T04:30:00.000Z'),
              createdAt: new Date('2026-12-05T04:30:00.000Z'),
              revisions: [],
            },
          ]),
        },
        $executeRaw: txExecuteRaw,
        revisionHold: {
          update: txHoldUpdate,
        },
      })
    );

    const req = new NextRequest('http://localhost/api/revisions/resume', {
      method: 'POST',
      body: JSON.stringify({ tzOffsetMinutes: -330 }),
    });
    const res = await resumeHold(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.resumed).toBe(true);
    expect(json.daysShifted).toBe(3);
    expect(json.problemsUpdated).toBe(2);
    expect(txExecuteRaw).toHaveBeenCalledTimes(1);
    expect(txHoldUpdate).toHaveBeenCalledWith({
      where: { id: 'hold-1' },
      data: {
        endedAt: new Date('2026-12-11T04:30:00.000Z'),
        daysShifted: 3,
      },
    });
  });
});
