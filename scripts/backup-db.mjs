/**
 * backup-db.mjs — Full logical backup & restore for Recall's PostgreSQL database via Prisma.
 *
 * Backup:
 *   node scripts/backup-db.mjs
 *   -> writes backups/recall-backup-<timestamp>.json
 *
 * Restore into a fresh PostgreSQL DB (after `npx prisma migrate deploy`):
 *   node scripts/backup-db.mjs --restore backups/<file>.json
 */

import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BACKUPS_DIR = path.join(__dirname, '..', 'backups');

const prisma = new PrismaClient();

async function createBackup() {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });

  const [
    users,
    accounts,
    sessions,
    verificationTokens,
    problems,
    revisions,
    streakLogs,
    userColumnConfigs,
    revisionHolds,
  ] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.account.findMany(),
    prisma.session.findMany(),
    prisma.verificationToken.findMany(),
    prisma.problem.findMany({ orderBy: { createdAt: 'asc' } }),
    prisma.revision.findMany({ orderBy: { revisedAt: 'asc' } }),
    prisma.streakLog.findMany({ orderBy: { date: 'asc' } }),
    prisma.userColumnConfig.findMany({ orderBy: { order: 'asc' } }),
    prisma.revisionHold.findMany({ orderBy: { startedAt: 'asc' } }),
  ]);

  const payload = {
    version: 1,
    createdAt: new Date().toISOString(),
    counts: {
      users: users.length,
      accounts: accounts.length,
      sessions: sessions.length,
      verificationTokens: verificationTokens.length,
      problems: problems.length,
      revisions: revisions.length,
      streakLogs: streakLogs.length,
      userColumnConfigs: userColumnConfigs.length,
      revisionHolds: revisionHolds.length,
    },
    data: {
      users,
      accounts,
      sessions,
      verificationTokens,
      problems,
      revisions,
      streakLogs,
      userColumnConfigs,
      revisionHolds,
    },
  };

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outPath = path.join(BACKUPS_DIR, `recall-backup-${stamp}.json`);
  fs.writeFileSync(outPath, JSON.stringify(payload, null, 2), 'utf-8');

  console.log('Backup created:', outPath);
  console.log('Counts:', payload.counts);
}

function pruneOldBackups(keepCount) {
  if (!Number.isFinite(keepCount) || keepCount < 1) return;
  const files = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.startsWith('recall-backup-') && f.endsWith('.json'))
    .sort()
    .reverse();

  const toDelete = files.slice(keepCount);
  for (const file of toDelete) {
    fs.unlinkSync(path.join(BACKUPS_DIR, file));
    console.log('Pruned old backup:', file);
  }
}

async function restoreBackup(filePath) {
  const resolved = path.resolve(filePath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Backup file not found: ${resolved}`);
  }

  const parsed = JSON.parse(fs.readFileSync(resolved, 'utf-8'));
  const d = parsed.data;
  if (!d) throw new Error('Invalid backup format: missing data object');

  console.log(`Restoring backup from ${parsed.createdAt}...`);

  if (d.users?.length) {
    await prisma.user.createMany({ data: d.users, skipDuplicates: true });
  }
  if (d.accounts?.length) {
    await prisma.account.createMany({ data: d.accounts, skipDuplicates: true });
  }
  if (d.sessions?.length) {
    await prisma.session.createMany({ data: d.sessions, skipDuplicates: true });
  }
  if (d.verificationTokens?.length) {
    await prisma.verificationToken.createMany({ data: d.verificationTokens, skipDuplicates: true });
  }
  if (d.userColumnConfigs?.length) {
    await prisma.userColumnConfig.createMany({ data: d.userColumnConfigs, skipDuplicates: true });
  }
  if (d.streakLogs?.length) {
    await prisma.streakLog.createMany({ data: d.streakLogs, skipDuplicates: true });
  }
  if (d.revisionHolds?.length) {
    await prisma.revisionHold.createMany({ data: d.revisionHolds, skipDuplicates: true });
  }
  if (d.problems?.length) {
    await prisma.problem.createMany({ data: d.problems, skipDuplicates: true });
  }
  if (d.revisions?.length) {
    await prisma.revision.createMany({ data: d.revisions, skipDuplicates: true });
  }

  console.log('Restore complete. Counts:', parsed.counts);
}

async function main() {
  const args = process.argv.slice(2);
  const restoreIdx = args.indexOf('--restore');
  const keepIdx = args.indexOf('--keep');
  const keepCount = keepIdx !== -1 ? parseInt(args[keepIdx + 1], 10) : null;

  if (restoreIdx !== -1) {
    const file = args[restoreIdx + 1];
    if (!file) {
      console.error('Usage: node scripts/backup-db.mjs --restore <backup-file.json>');
      process.exit(1);
    }
    await restoreBackup(file);
  } else {
    await createBackup();
    if (keepCount) {
      pruneOldBackups(keepCount);
    }
  }
}

main()
  .catch((err) => {
    console.error('Backup/Restore failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
