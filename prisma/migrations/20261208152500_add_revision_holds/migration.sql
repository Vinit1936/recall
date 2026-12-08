-- CreateTable
CREATE TABLE "RevisionHold" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endedAt" TIMESTAMP(3),
    "tzOffsetMinutes" INTEGER NOT NULL DEFAULT 0,
    "daysShifted" INTEGER,

    CONSTRAINT "RevisionHold_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RevisionHold_userId_endedAt_idx" ON "RevisionHold"("userId", "endedAt");

-- AddForeignKey
ALTER TABLE "RevisionHold" ADD CONSTRAINT "RevisionHold_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
