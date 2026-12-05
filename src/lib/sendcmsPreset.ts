import type { BeatsPlan, CaptionChunk, RepoData } from '../types/reel.ts';

export const DEFAULT_SENDCMS_URL = 'https://github.com/DashingMZA/sendcms';

export function buildScrollKeyframes(
  duration: number,
  maxTravelAt1440 = 5700
): [number, number][] {
  const refDuration = 18.6;
  const refKeyframes: [number, number][] = [
    [2.2, 0],
    [3.0, 40],
    [4.0, 166],
    [6.0, 638],
    [8.0, 1446],
    [10.0, 2524],
    [12.0, 3816],
    [14.0, 4764],
    [16.0, 5382],
    [18.0, 5682],
    [18.6, 5700],
  ];

  const tScale = duration / refDuration;
  const yScale = maxTravelAt1440 / 5700;

  return refKeyframes.map(([t, y]) => [
    Number((t * tScale).toFixed(2)),
    Math.round(y * yScale),
  ]);
}

export function interpolateScrollY(
  t: number,
  keyframes: [number, number][]
): number {
  if (keyframes.length === 0) return 0;
  if (t <= keyframes[0][0]) return keyframes[0][1];
  if (t >= keyframes[keyframes.length - 1][0]) {
    return keyframes[keyframes.length - 1][1];
  }
  for (let i = 0; i < keyframes.length - 1; i++) {
    const [t0, y0] = keyframes[i];
    const [t1, y1] = keyframes[i + 1];
    if (t >= t0 && t <= t1) {
      const u = (t - t0) / Math.max(0.0001, t1 - t0);
      const s = u * u * (3 - 2 * u);
      return y0 + (y1 - y0) * s;
    }
  }
  return keyframes[keyframes.length - 1][1];
}

export const SENDCMS_PRESET_CHUNKS: CaptionChunk[] = [
  {
    id: 'c01',
    section: 'hook',
    t0: 0.0,
    t1: 1.2,
    audio: 'c01.wav',
    words: [
      { w: 'STOP', t: 0.0 },
      { w: 'PAYING', t: 0.42 },
      { w: 'MONTHLY', t: 0.8 },
    ],
  },
  {
    id: 'c02',
    section: 'hook',
    t0: 1.25,
    t1: 2.35,
    audio: 'c02.wav',
    words: [
      { w: 'FEES', t: 1.25 },
      { w: 'FOR', t: 1.55 },
      { w: 'PROPRIETARY', t: 1.8 },
    ],
  },
  {
    id: 'c03',
    section: 'hook',
    t0: 2.4,
    t1: 4.35,
    audio: 'c03.wav',
    words: [
      { w: 'CONTACT-FORM', t: 2.4 },
      { w: 'BACKENDS.', t: 3.15 },
    ],
  },
  {
    id: 'c04',
    section: 'intro',
    t0: 4.45,
    t1: 5.55,
    audio: 'c04.wav',
    words: [
      { w: 'SENDCMS', t: 4.45 },
      { w: 'IS', t: 4.95 },
      { w: 'A', t: 5.2 },
    ],
  },
  {
    id: 'c05',
    section: 'intro',
    t0: 5.6,
    t1: 6.75,
    audio: 'c05.wav',
    words: [
      { w: 'FREE,', t: 5.6 },
      { w: 'OPEN-SOURCE', t: 5.95 },
      { w: 'BACKEND', t: 6.4 },
    ],
  },
  {
    id: 'c06',
    section: 'intro',
    t0: 6.8,
    t1: 8.85,
    audio: 'c06.wav',
    words: [
      { w: 'BUILT', t: 6.8 },
      { w: 'ON', t: 7.15 },
      { w: 'NEXT.JS,', t: 7.45 },
      { w: 'POSTGRES,', t: 8.15 },
    ],
  },
  {
    id: 'c07',
    section: 'intro',
    t0: 8.9,
    t1: 9.85,
    audio: 'c07.wav',
    words: [
      { w: 'AND', t: 8.9 },
      { w: 'PRISMA.', t: 9.2 },
    ],
  },
  {
    id: 'c08',
    section: 'features',
    t0: 9.95,
    t1: 11.15,
    audio: 'c08.wav',
    words: [
      { w: 'EMBED', t: 9.95 },
      { w: 'ONE', t: 10.35 },
      { w: '7KB', t: 10.65 },
      { w: 'SCRIPT,', t: 10.9 },
    ],
  },
  {
    id: 'c09',
    section: 'features',
    t0: 11.2,
    t1: 12.55,
    audio: 'c09.wav',
    words: [
      { w: 'VERIFY', t: 11.2 },
      { w: 'DOMAINS,', t: 11.7 },
      { w: 'STOP', t: 12.15 },
    ],
  },
  {
    id: 'c10',
    section: 'features',
    t0: 12.6,
    t1: 13.85,
    audio: 'c10.wav',
    words: [
      { w: 'SPAM', t: 12.6 },
      { w: 'WITH', t: 12.95 },
      { w: 'TURNSTILE,', t: 13.25 },
    ],
  },
  {
    id: 'c11',
    section: 'features',
    t0: 13.9,
    t1: 15.25,
    audio: 'c11.wav',
    words: [
      { w: 'MANAGE', t: 13.9 },
      { w: 'A', t: 14.35 },
      { w: 'FULL', t: 14.5 },
      { w: 'INBOX,', t: 14.8 },
    ],
  },
  {
    id: 'c12',
    section: 'features',
    t0: 15.3,
    t1: 16.95,
    audio: 'c12.wav',
    words: [
      { w: 'WITH', t: 15.3 },
      { w: 'BETTER', t: 15.65 },
      { w: 'AUTH', t: 16.05 },
      { w: 'AND', t: 16.4 },
      { w: 'RESEND', t: 16.65 },
    ],
  },
  {
    id: 'c13',
    section: 'features',
    t0: 17.0,
    t1: 17.75,
    audio: 'c13.wav',
    words: [
      { w: 'RETRIES.', t: 17.0 },
    ],
  },
  {
    id: 'c14',
    section: 'cta',
    t0: 17.85,
    t1: 18.75,
    audio: 'c14.wav',
    words: [
      { w: 'THE', t: 17.85 },
      { w: 'LINK', t: 18.05 },
      { w: 'IS', t: 18.25 },
      { w: 'IN', t: 18.4 },
      { w: 'THE', t: 18.55 },
    ],
  },
  {
    id: 'c15',
    section: 'cta',
    t0: 18.78,
    t1: 19.3,
    audio: 'c15.wav',
    words: [
      { w: 'CAPTION.', t: 18.78 },
    ],
  },
];

// Clean 2-4 words per chunk adherence
export const SENDCMS_BEATS_PRESET: BeatsPlan = {
  repo: 'DashingMZA/sendcms',
  app: 'SendCMS',
  paid_category: 'proprietary contact-form backends',
  size: [1440, 2560],
  fps: 30,
  duration: 19.6,
  scroll_keyframes: buildScrollKeyframes(19.6, 5700),
  caption: {
    y_center: 1650,
    color_white: '#FFFFFF',
    color_accent: '#FF6900',
    box: false,
  },
  chunks: [
    {
      id: 'c01',
      section: 'hook',
      t0: 0.0,
      t1: 1.2,
      audio: 'c01.wav',
      words: [
        { w: 'STOP', t: 0.0 },
        { w: 'PAYING', t: 0.42 },
        { w: 'MONTHLY', t: 0.8 },
      ],
    },
    {
      id: 'c02',
      section: 'hook',
      t0: 1.25,
      t1: 2.35,
      audio: 'c02.wav',
      words: [
        { w: 'FEES', t: 1.25 },
        { w: 'FOR', t: 1.55 },
        { w: 'PROPRIETARY', t: 1.8 },
      ],
    },
    {
      id: 'c03',
      section: 'hook',
      t0: 2.4,
      t1: 4.35,
      audio: 'c03.wav',
      words: [
        { w: 'CONTACT-FORM', t: 2.4 },
        { w: 'BACKENDS.', t: 3.15 },
      ],
    },
    {
      id: 'c04',
      section: 'intro',
      t0: 4.45,
      t1: 5.55,
      audio: 'c04.wav',
      words: [
        { w: 'SENDCMS', t: 4.45 },
        { w: 'IS', t: 4.95 },
        { w: 'A', t: 5.2 },
      ],
    },
    {
      id: 'c05',
      section: 'intro',
      t0: 5.6,
      t1: 6.85,
      audio: 'c05.wav',
      words: [
        { w: 'FREE,', t: 5.6 },
        { w: 'OPEN-SOURCE', t: 5.95 },
        { w: 'BACKEND', t: 6.45 },
      ],
    },
    {
      id: 'c06',
      section: 'intro',
      t0: 6.9,
      t1: 8.65,
      audio: 'c06.wav',
      words: [
        { w: 'BUILT', t: 6.9 },
        { w: 'ON', t: 7.2 },
        { w: 'NEXT.JS', t: 7.5 },
        { w: '16,', t: 8.15 },
      ],
    },
    {
      id: 'c07',
      section: 'intro',
      t0: 8.7,
      t1: 9.9,
      audio: 'c07.wav',
      words: [
        { w: 'POSTGRES,', t: 8.7 },
        { w: 'AND', t: 9.25 },
        { w: 'PRISMA.', t: 9.45 },
      ],
    },
    {
      id: 'c08',
      section: 'features',
      t0: 10.0,
      t1: 11.2,
      audio: 'c08.wav',
      words: [
        { w: 'EMBED', t: 10.0 },
        { w: 'ONE', t: 10.4 },
        { w: '7KB', t: 10.65 },
        { w: 'SCRIPT,', t: 10.9 },
      ],
    },
    {
      id: 'c09',
      section: 'features',
      t0: 11.25,
      t1: 12.6,
      audio: 'c09.wav',
      words: [
        { w: 'VERIFY', t: 11.25 },
        { w: 'DOMAINS,', t: 11.75 },
        { w: 'FILTER', t: 12.2 },
      ],
    },
    {
      id: 'c10',
      section: 'features',
      t0: 12.65,
      t1: 13.9,
      audio: 'c10.wav',
      words: [
        { w: 'SPAM', t: 12.65 },
        { w: 'WITH', t: 13.0 },
        { w: 'TURNSTILE,', t: 13.3 },
      ],
    },
    {
      id: 'c11',
      section: 'features',
      t0: 13.95,
      t1: 15.25,
      audio: 'c11.wav',
      words: [
        { w: 'MANAGE', t: 13.95 },
        { w: 'YOUR', t: 14.4 },
        { w: 'INBOX,', t: 14.65 },
      ],
    },
    {
      id: 'c12',
      section: 'features',
      t0: 15.3,
      t1: 16.55,
      audio: 'c12.wav',
      words: [
        { w: 'BETTER', t: 15.3 },
        { w: 'AUTH', t: 15.7 },
        { w: 'OAUTH,', t: 16.05 },
      ],
    },
    {
      id: 'c13',
      section: 'features',
      t0: 16.6,
      t1: 17.8,
      audio: 'c13.wav',
      words: [
        { w: 'AND', t: 16.6 },
        { w: 'RESEND', t: 16.85 },
        { w: 'RETRIES.', t: 17.3 },
      ],
    },
    {
      id: 'c14',
      section: 'cta',
      t0: 17.9,
      t1: 18.65,
      audio: 'c14.wav',
      words: [
        { w: 'THE', t: 17.9 },
        { w: 'LINK', t: 18.1 },
        { w: 'IS', t: 18.35 },
      ],
    },
    {
      id: 'c15',
      section: 'cta',
      t0: 18.7,
      t1: 19.3,
      audio: 'c15.wav',
      words: [
        { w: 'IN', t: 18.7 },
        { w: 'THE', t: 18.85 },
        { w: 'CAPTION.', t: 19.0 },
      ],
    },
  ],
};

export const SENDCMS_FALLBACK_REPO: RepoData = {
  fullName: 'DashingMZA/sendcms',
  owner: 'DashingMZA',
  name: 'sendcms',
  description:
    'SendCMS — contact-form backend for any website. Register domains, build forms, embed one script tag; submissions land in an inbox with spam filtering, email notifications, AI features, MCP, and a full admin control plane.',
  stars: 7,
  license: 'MIT',
  defaultBranch: 'main',
  htmlUrl: 'https://github.com/DashingMZA/sendcms',
  language: 'TypeScript',
  topics: ['nextjs', 'prisma', 'postgresql', 'contact-form', 'cms'],
  readmeRaw: `# SendCMS — a contact-form backend for any website\n\nA centralized contact-form backend for static and modern websites — Astro, Hugo, Next.js, WordPress, or plain HTML. Register your domain, create a form, paste one script tag, and every submission lands in a dashboard inbox with spam filtering and email notifications. No server code on your site, no API keys.`,
  architectureRaw: '',
  techStack: [
    { layer: 'Framework', tech: 'Next.js 16 App Router' },
    { layer: 'Database', tech: 'PostgreSQL (Prisma)' },
    { layer: 'ORM', tech: 'Prisma 7' },
    { layer: 'Admin auth', tech: 'Better Auth 1.7 (Google/GitHub/Facebook OAuth + email/password)' },
    { layer: 'Email', tech: 'Resend (or SMTP fallback)' },
    { layer: 'UI', tech: 'shadcn/ui + Tailwind v4' },
    { layer: 'Validation', tech: 'Zod' },
    { layer: 'SDK', tech: 'Vanilla TS → esbuild (7 KB)' },
    { layer: 'Tests', tech: 'Vitest' },
  ],
  envVars: [
    { name: 'DATABASE_URL', description: 'PostgreSQL connection string (?sslmode=verify-full)' },
    { name: 'BETTER_AUTH_SECRET', description: 'Better Auth secret (openssl rand -base64 32)' },
    { name: 'BETTER_AUTH_URL', description: 'Public app URL' },
    { name: 'NEXT_PUBLIC_APP_URL', description: 'Public URL baked into SDK snippets' },
    { name: 'GOOGLE_CLIENT_ID', description: 'Google OAuth client ID' },
    { name: 'GOOGLE_CLIENT_SECRET', description: 'Google OAuth client secret' },
    { name: 'RESEND_API_KEY', description: 'Resend API key for email notifications' },
    { name: 'RESEND_FROM', description: 'Verified Resend sending address' },
    { name: 'CRON_SECRET', description: 'Bearer token for the email-outbox cron' },
  ],
  features: [
    'Domain ownership verification (DNS TXT / meta tag / file)',
    'Forms with configurable fields and validation',
    'Public submission API with Origin allowlist, honeypot, Turnstile, rate limits, idempotency',
    'Vanilla-TS SDK (7 KB) + no-JS fallback',
    'Inbox with search, filters, and bulk actions',
    'Email notifications with outbox retries (Resend / SMTP)',
    'OAuth + email/password auth with mandatory verification',
  ],
  quickStart: [
    '# 1. Install',
    'pnpm install',
    '# 2. Configure',
    'cp .env.example .env',
    '# 3. Database',
    'pnpm db:generate && pnpm db:migrate',
    '# 4. Run',
    'pnpm dev',
  ],
  embedSnippet: `<script src="https://your-domain.com/forms/v1.js"\n  data-user-id="YOUR_USER_ID" data-form-id="YOUR_FORM_ID"></script>\n<form data-cms-form>\n  <input name="name" placeholder="Your name" required />\n  <input name="email" type="email" placeholder="you@example.com" required />\n  <textarea name="message" placeholder="Your message" required></textarea>\n  <button type="submit">Send</button>\n</form>`,
};
