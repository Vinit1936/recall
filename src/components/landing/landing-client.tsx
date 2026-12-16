'use client';

import dynamic from 'next/dynamic';
import { SmoothScroll } from '@/components/landing/smooth-scroll';
import { Navbar } from '@/components/landing/navbar';
import { Hero } from '@/components/landing/hero';
import { SheetsSection } from '@/components/landing/sheets-section';
import { RevisionSection } from '@/components/landing/revision-section';
import { HowItWorks } from '@/components/landing/how-it-works';
import { Capabilities } from '@/components/landing/capabilities';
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
        <Hero TableDemo={TableDemo} />
        <SheetsSection sheetsCount={sheets.length} />
        <RevisionSection RevisionDemo={RevisionDemo} />
        <HowItWorks />
        <Science />
        <Capabilities />
        <FAQ />
        <FinalCTA />
        <Footer />
      </main>
      <LandingCreatorPopup />
    </DotBackgroundDemo>
  );
}
