import { SHEET_CATALOG } from '@/data/sheets';
import { LandingClient } from '@/components/landing/landing-client';

export default function LandingPage() {
  return <LandingClient sheets={SHEET_CATALOG} />;
}
