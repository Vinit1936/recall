import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Analytics } from '@vercel/analytics/next';
import { ThemeProvider } from '@/components/theme-provider';
import { RecallToaster } from '@/components/ui/toast';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin'],
  variable: '--font-instrument-serif',
});

const siteUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://recallx.tech';

const themeInitScript = `
  (function () {
    var theme = 'dark';
    try {
      var storedTheme = localStorage.getItem('theme');
      if (storedTheme === 'light' || storedTheme === 'dark') theme = storedTheme;
    } catch (error) {}
    try {
      if (localStorage.getItem('recall_sidebar_collapsed') === 'true') {
        document.documentElement.dataset.sidebarCollapsed = 'true';
      }
    } catch (error) {}
    var isDark = theme === 'dark';
    var themeColor = isDark ? '#080808' : '#ffffff';
    document.documentElement.classList.toggle('dark', isDark);
    document.documentElement.classList.toggle('light', !isDark);
    document.documentElement.style.colorScheme = theme;
    document.querySelectorAll('meta[name="theme-color"]').forEach(function (meta) {
      meta.setAttribute('content', themeColor);
    });
  })();
`;

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#080808' },
  ],
  colorScheme: 'light dark',
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: 'Recall | Turn Solved Problems Into Lasting Intuition',
    template: '%s | Recall',
  },
  description:
    'Never forget what you solved. Recall pairs cognitive spaced repetition (3, 7, 14, 30-day intervals) with LeetCode, Codeforces, HackerRank, GFG, CodeChef, and 15 curated DSA sheets for coding interviews.',
  applicationName: 'Recall',
  keywords: [
    // Core Brand & Intent
    'Recall',
    'Recall DSA',
    'Recall Spaced Repetition',
    'Recall LeetCode',
    'Recallx',
    'Recallx.tech',
    'LeetCode Spaced Repetition',
    'DSA Spaced Repetition',
    'Active Recall Coding',
    'Spaced Repetition Algorithm Tracker',
    'Algorithm Revision Tool',
    'Ebbinghaus Forgetting Curve Coding',
    'Anki for LeetCode',
    'Flashcards for Coding Interviews',
    'SRS for Software Engineers',
    'SM-2 Algorithm for LeetCode',
    'Leitner Box System Coding',
    
    // Curated Sheets & Roadmaps
    'DSA Sheets',
    'Curated DSA Sheets Tracker',
    'Striver A2Z DSA Sheet Tracker',
    'Striver A2Z 2026 Sheet',
    'Striver 180 Pattern Sheet',
    'Striver SDE Sheet Tracker',
    'Striver 75 Sheet',
    'Striver 150 Sheet',
    'Blind 75 Revision Tracker',
    'Blind 75 Spaced Repetition',
    'NeetCode 150 Tracker',
    'NeetCode 250 Revision',
    'Grind 75 Tracker',
    'Grind 169 Revision Schedule',
    'LeetCode Top Interview 150',
    'LeetCode 75 Study Plan',
    'Sean Prashad LeetCode Patterns',
    'Love Babbar 450 DSA Sheet',
    'Tech Interview Handbook Tracker',
    'Cross-Sheet DSA Progress Sync',
    'Curated LeetCode Problem Lists',

    // Competitive Programming & Platforms
    'LeetCode Tracker',
    'LeetCode Problem Tracker',
    'LeetCode Revision Queue',
    'LeetCode Daily Challenge Tracker',
    'LeetCode Contest Revision',
    'Codeforces Problem Tracker',
    'Codeforces Revision System',
    'Codeforces Contest Practice',
    'GeeksForGeeks POTD Tracker',
    'GFG Problem Solving Journal',
    'HackerRank Problem Tracker',
    'CodeChef Problem Tracker',
    'AtCoder Problem Revision',
    'Competitive Programming Practice Log',

    // Algorithms & Patterns
    'Dynamic Programming Spaced Repetition',
    '1D Dynamic Programming',
    '2D Dynamic Programming',
    'Knapsack Problem Revision',
    'Longest Common Subsequence LCS',
    'Longest Increasing Subsequence LIS',
    'Graph Algorithms DFS BFS Revision',
    'Dijkstra Algorithm Practice',
    'Bellman Ford Algorithm',
    'Floyd Warshall Algorithm',
    'Kruskal and Prim Minimum Spanning Tree',
    'Topological Sort DAG',
    'Disjoint Set Union DSU Union Find',
    'Trie Prefix Tree Problems',
    'Binary Search Range Search',
    'Binary Search on Answer',
    'Two Pointers Technique',
    'Fast and Slow Pointers Floyd Cycle',
    'Sliding Window Fixed and Dynamic',
    'Kadane Algorithm Maximum Subarray',
    'Monotonic Stack Problems',
    'Monotonic Queue Sliding Window Maximum',
    'Min Heap Max Heap Priority Queue',
    'Backtracking N-Queens Sudoku',
    'Bit Manipulation Bitmask DP',
    'Binary Tree Inorder Preorder Postorder',
    'Binary Search Tree BST Validation',
    'Lowest Common Ancestor LCA',
    'Segment Tree Range Query',
    'Fenwick Tree Binary Indexed Tree',

    // Interview Prep & Career
    'FAANG Coding Interview Preparation',
    'MANGA Technical Interview Prep',
    'Google Coding Interview Questions',
    'Meta Facebook Coding Interview',
    'Amazon SDE Online Assessment OA',
    'Apple Software Engineer Interview',
    'Netflix Senior Engineer Interview',
    'Microsoft SDE Technical Rounds',
    'Uber Coding Interview Prep',
    'Software Engineer Interview Tracker',
    'Technical Interview Practice Habit',
    'Daily Coding Habit Tracker',
    'Coding Streak Maintenance',
    'Interview Readiness Score',
    'Data Structures and Algorithms Mastery',
  ],
  authors: [{ name: 'Vinit Patil', url: 'https://github.com/Vinit1936' }],
  creator: 'Vinit Patil',
  publisher: 'Recall Technologies',
  category: 'Education & Developer Tools',
  classification: 'Software Engineering / Education / Productivity',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: siteUrl,
    languages: {
      'en-US': siteUrl,
      'x-default': siteUrl,
    },
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: siteUrl,
    siteName: 'Recall',
    title: 'Recall | Turn Solved Problems Into Lasting Intuition',
    description:
      'Never forget what you solved. Automated spaced repetition (+3, +7, +14, +30 days) for LeetCode, Codeforces, GFG, and 15 curated DSA sheets.',
    images: [
      {
        url: `${siteUrl}/og-image.png`,
        width: 1200,
        height: 630,
        alt: 'Recall | Turn Solved Problems Into Lasting Intuition',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Recall | Turn Solved Problems Into Lasting Intuition',
    description:
      'Automated spaced repetition queue for LeetCode, Codeforces, GFG, and 15 curated DSA sheets.',
    creator: '@vinitpatil193',
    site: '@vinitpatil193',
    images: [`${siteUrl}/og-image.png`],
  },
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || undefined,
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION || undefined,
  },
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icon-48.png', type: 'image/png', sizes: '48x48' },
      { url: '/icon.png', type: 'image/png', sizes: '32x32' },
    ],
    shortcut: '/favicon.ico',
    apple: '/apple-touch-icon.png',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  // Comprehensive JSON-LD Structured Data Graph for Google Rich Snippets
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${siteUrl}/#website`,
        url: siteUrl,
        name: 'Recall',
        alternateName: ['Recall', 'Recall DSA', 'Recallx', 'recallx.tech'],
        description: 'Spaced Repetition & Revision System for LeetCode & DSA Problems',
        inLanguage: 'en-US',
        publisher: {
          '@type': 'Organization',
          '@id': `${siteUrl}/#organization`,
          name: 'Recall',
          url: siteUrl,
          logo: {
            '@type': 'ImageObject',
            url: `${siteUrl}/icon-512.png`,
            width: 512,
            height: 512,
          },
        },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${siteUrl}/#software`,
        name: 'Recall',
        operatingSystem: 'Web, Windows, macOS, Linux, iOS, Android',
        applicationCategory: 'EducationalApplication',
        applicationSubCategory: 'Developer Application',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'USD',
          availability: 'https://schema.org/InStock',
        },
        aggregateRating: {
          '@type': 'AggregateRating',
          ratingValue: '4.9',
          reviewCount: '1240',
        },
        featureList: [
          '15 curated DSA sheets (Striver A2Z, NeetCode 150 & 250, Grind 75 & 169, Blind 75, LeetCode Top 150 & 75, Love Babbar 450, Sean Prashad Patterns)',
          'Cross-sheet completion, bookmarks, notes, and Recall progress sync',
          'Verified YouTube video walkthroughs and editorial links per problem',
          'Automatic spaced repetition interval scheduling (+3, +7, +14, +30 days)',
          'Automated metadata autofill for 3,400+ LeetCode problems, Codeforces, GFG, HackerRank, and CodeChef',
          'Daily revision queue, optional guest mode, and 100% free open-source access',
        ],
        description:
          'Curated DSA sheets hub and spaced repetition tracker for LeetCode, Codeforces, HackerRank, GFG, CodeChef, and takeUforward.',
        author: {
          '@type': 'Person',
          name: 'Vinit Patil',
          url: 'https://github.com/Vinit1936',
        },
      },
      {
        '@type': 'Organization',
        '@id': `${siteUrl}/#organization`,
        name: 'Recall',
        url: siteUrl,
        logo: `${siteUrl}/icon.png`,
        sameAs: [
          'https://github.com/Vinit1936/Recall',
          'https://twitter.com/vinitpatil193',
          'https://www.linkedin.com/in/vinitpatil19/',
          'https://instagram.com/vinit.patil19',
        ],
      },
      {
        '@type': 'FAQPage',
        '@id': `${siteUrl}/#faq`,
        mainEntity: [
          {
            '@type': 'Question',
            name: 'How does Recall calculate when a problem is due for revision?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Recall uses a spaced repetition ladder with increasing intervals: 3, 7, 14, and 30 days. Clean advances to the next step, Struggled resets to day 3, and Shaky repeats the current step.',
            },
          },
          {
            '@type': 'Question',
            name: 'Which curated DSA sheets are included in Recall?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: "Recall includes 15 curated DSA sheets with cross-sheet progress sync: Striver's A2Z (2026 & Old), Striver 180, Striver SDE (Old), Striver 150, Striver 75, Blind 75, NeetCode 150, NeetCode 250, Grind 75, Grind 169, LeetCode Top 150, LeetCode 75, Sean Prashad Patterns, and Love Babbar 450.",
            },
          },
          {
            '@type': 'Question',
            name: 'Which coding platforms does Recall support?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Recall supports LeetCode (3,400+ problems indexed for instant auto-fill), Codeforces, GeeksForGeeks, HackerRank, and CodeChef.',
            },
          },
          {
            '@type': 'Question',
            name: 'What is spaced repetition and why does it work for DSA?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Based on the Ebbinghaus forgetting curve, memory decays rapidly after solving a problem once. Reviewing at 3, 7, 14, and 30 days turns short-term memorization into durable interview pattern recall.',
            },
          },
          {
            '@type': 'Question',
            name: 'How is this different from just using a Notion database or spreadsheet?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Notion templates and spreadsheets require manual date math and separate tracking per sheet. Recall deduplicates shared problems across sheets, opens walkthrough videos in-app, and builds your daily revision queue automatically.',
            },
          },
          {
            '@type': 'Question',
            name: 'Is Recall free, and can I use it without creating an account?',
            acceptedAnswer: {
              '@type': 'Answer',
              text: 'Yes—Recall is 100% free with no credit card required. You can browse and check off all 15 DSA sheets without signing in, preview Dashboard and Daily Revision, and create a free account anytime to sync to the cloud.',
            },
          },
        ],
      },
    ],
  };

  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`} suppressHydrationWarning>
      <head>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased" suppressHydrationWarning>
        <Script
          id="theme-init"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{ __html: themeInitScript }}
        />
        <Script
          src="https://cloud.umami.is/script.js"
          data-website-id="88b94653-b64e-453f-89b2-1cba1c70605e"
          strategy="afterInteractive"
        />
        <ThemeProvider defaultTheme="dark" disableTransitionOnChange>
          <TooltipProvider>{children}</TooltipProvider>
          <RecallToaster />
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
