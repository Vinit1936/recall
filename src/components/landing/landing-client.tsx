'use client';

import dynamic from 'next/dynamic';
import { SmoothScroll } from '@/components/landing/smooth-scroll';
import { Navbar } from '@/components/landing/navbar';
import { Hero } from '@/components/landing/hero';
import { BentoFeatures } from '@/components/landing/bento-features';
import { SheetsDirectory } from '@/components/landing/sheets-directory';
import { FAQ } from '@/components/landing/faq';
import { FinalCTA } from '@/components/landing/final-cta';
import { Footer } from '@/components/landing/footer';
import { LandingCreatorPopup } from '@/components/landing/creator-popup';
import DotBackgroundDemo from '@/components/dot-background-demo';
import type { SheetManifestEntry } from '@/lib/sheets/types';

const TableDemo = dynamic(
  () => import('@/components/landing/table-demo').then((m) => ({ default: m.TableDemo })),
  { ssr: false }
);
const RevisionDemo = dynamic(
  () => import('@/components/landing/revision-demo').then((m) => ({ default: m.RevisionDemo })),
  { ssr: false }
);
const Science = dynamic(
  () => import('@/components/landing/science').then((m) => ({ default: m.Science })),
  { ssr: false }
);

export function LandingClient({ sheets }: { sheets: SheetManifestEntry[] }) {
  return (
    <DotBackgroundDemo>
      <SmoothScroll />
      <Navbar />
      <main>
        <Hero TableDemo={TableDemo} RevisionDemo={RevisionDemo} />
        <BentoFeatures />
        <Science />
        <SheetsDirectory sheets={sheets} />
        <FAQ />
        <FinalCTA />
        <Footer />
      </main>
      <LandingCreatorPopup />
    </DotBackgroundDemo>
  );
}
