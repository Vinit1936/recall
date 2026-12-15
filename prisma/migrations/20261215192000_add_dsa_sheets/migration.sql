-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "Platform" ADD VALUE 'TUF';
ALTER TYPE "Platform" ADD VALUE 'CODINGNINJAS';
ALTER TYPE "Platform" ADD VALUE 'OTHER';

-- CreateTable
CREATE TABLE "SheetItemProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "canonicalKey" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT true,
    "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SheetItemProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSheetPin" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "sheetSlug" TEXT NOT NULL,
    "pinnedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSheetPin_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SheetItemProgress_userId_idx" ON "SheetItemProgress"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SheetItemProgress_userId_canonicalKey_key" ON "SheetItemProgress"("userId", "canonicalKey");

-- CreateIndex
CREATE INDEX "UserSheetPin_userId_idx" ON "UserSheetPin"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserSheetPin_userId_sheetSlug_key" ON "UserSheetPin"("userId", "sheetSlug");

-- AddForeignKey
ALTER TABLE "SheetItemProgress" ADD CONSTRAINT "SheetItemProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSheetPin" ADD CONSTRAINT "UserSheetPin_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
