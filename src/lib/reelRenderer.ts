import type { BeatsPlan, CaptionChunk, RepoData } from '../types/reel.ts';
import { interpolateScrollY } from './sendcmsPreset.ts';

export interface ReelAssets {
  width: number;
  height: number;
  backgroundCanvas: HTMLCanvasElement;
  chromeCanvas: HTMLCanvasElement;
  readmeCanvas: HTMLCanvasElement;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

export function renderBackgroundCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  // Near-black navy ~#06060E
  ctx.fillStyle = '#06060E';
  ctx.fillRect(0, 0, width, height);

  // Subtle radial atmosphere
  const grad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.45,
    width * 0.1,
    width * 0.5,
    height * 0.5,
    height * 0.75
  );
  grad.addColorStop(0, 'rgba(18, 28, 52, 0.22)');
  grad.addColorStop(1, 'rgba(6, 6, 14, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Faint wavy topographic contour lines (matching Ref-Video-2-OpenSuite)
  ctx.save();
  ctx.strokeStyle = 'rgba(195, 210, 240, 0.085)';
  ctx.lineWidth = Math.max(1, width * 0.0011);

  const rings = 26;
  for (let i = 0; i < rings; i++) {
    const baseY = (height / (rings - 3)) * (i - 1);
    ctx.beginPath();
    for (let x = -40; x <= width + 40; x += 18) {
      const nx = x / width;
      const wave1 = Math.sin(nx * 5.2 + i * 0.42) * (height * 0.022);
      const wave2 = Math.cos(nx * 9.8 - i * 0.28) * (height * 0.011);
      const wave3 = Math.sin(nx * 2.4 + i * 0.7) * (height * 0.016);
      const y = baseY + wave1 + wave2 + wave3;
      if (x === -40) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Secondary diagonal contour clusters in upper and lower margins
  ctx.strokeStyle = 'rgba(140, 175, 225, 0.055)';
  for (let c = 0; c < 12; c++) {
    ctx.beginPath();
    const cx = width * (c % 2 === 0 ? 0.12 : 0.88);
    const cy = height * (c < 6 ? 0.06 : 0.94);
    const rx = width * (0.14 + (c % 6) * 0.075);
    const ry = height * (0.04 + (c % 6) * 0.025);
    ctx.ellipse(cx, cy, rx, ry, c % 2 === 0 ? -0.25 : 0.25, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Sparse tiny teal/green particle dots in outer edges
  const dots: Array<[number, number, number, number]> = [
    [0.04, 0.08, 2.2, 0.65],
    [0.07, 0.24, 1.8, 0.45],
    [0.03, 0.49, 2.4, 0.55],
    [0.06, 0.73, 1.9, 0.6],
    [0.04, 0.91, 2.1, 0.5],
    [0.95, 0.11, 2.0, 0.55],
    [0.93, 0.34, 2.5, 0.7],
    [0.96, 0.58, 1.8, 0.45],
    [0.94, 0.81, 2.2, 0.6],
    [0.24, 0.04, 2.0, 0.55],
    [0.72, 0.05, 1.7, 0.5],
    [0.36, 0.96, 2.1, 0.6],
    [0.82, 0.95, 1.9, 0.5],
  ];
  for (const [dx, dy, r, a] of dots) {
    ctx.fillStyle = `rgba(45, 212, 191, ${a})`;
    ctx.beginPath();
    ctx.arc(width * dx, height * dy, (r * width) / 1080, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  return canvas;
}

export function renderChromeCanvas(
  width: number,
  height: number,
  appTitle: string
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  const winX = Math.round(width * 0.09);
  const winY = Math.round(height * 0.095);
  const winW = Math.round(width * 0.82);
  const winH = Math.round(height * 0.811);
  const titleH = Math.round(height * 0.03);
  const radius = Math.round(width * 0.008);

  // Subtle shadow outside window border
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.75)';
  ctx.shadowBlur = Math.round(width * 0.035);
  ctx.shadowOffsetY = Math.round(width * 0.012);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = Math.max(1.5, width * 0.0014);
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.stroke();
  ctx.restore();

  // Windows-style dark title bar
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(winX + radius, winY);
  ctx.lineTo(winX + winW - radius, winY);
  ctx.quadraticCurveTo(winX + winW, winY, winX + winW, winY + radius);
  ctx.lineTo(winX + winW, winY + titleH);
  ctx.lineTo(winX, winY + titleH);
  ctx.lineTo(winX, winY + radius);
  ctx.quadraticCurveTo(winX, winY, winX + radius, winY);
  ctx.closePath();
  ctx.fillStyle = '#12161F';
  ctx.fill();

  // Title bar bottom divider
  ctx.strokeStyle = '#262C38';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(winX, winY + titleH);
  ctx.lineTo(winX + winW, winY + titleH);
  ctx.stroke();

  // Small app icon at top-left (Windows style)
  const iconSize = Math.round(titleH * 0.44);
  const iconX = winX + Math.round(titleH * 0.38);
  const iconY = winY + Math.round((titleH - iconSize) / 2);
  ctx.fillStyle = '#FF6900';
  drawRoundedRect(ctx, iconX, iconY, iconSize, iconSize, Math.round(iconSize * 0.24));
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(iconX + iconSize * 0.5, iconY + iconSize * 0.5, iconSize * 0.18, 0, Math.PI * 2);
  ctx.fill();

  // Window title text
  ctx.fillStyle = '#9BA3B4';
  ctx.font = `500 ${Math.round(titleH * 0.34)}px "Public Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `${appTitle} — GitHub README`,
    iconX + iconSize + Math.round(titleH * 0.28),
    winY + titleH / 2 + 1
  );

  // Windows-style minimise / maximise / close glyphs at top-right
  const btnStep = Math.round(titleH * 1.15);
  const glyphSize = Math.round(titleH * 0.24);
  const centerY = winY + titleH / 2;
  const closeCx = winX + winW - Math.round(titleH * 0.65);
  const maxCx = closeCx - btnStep;
  const minCx = maxCx - btnStep;

  ctx.strokeStyle = '#8B949E';
  ctx.lineWidth = Math.max(1.4, width * 0.0014);

  // Minimise —
  ctx.beginPath();
  ctx.moveTo(minCx - glyphSize * 0.55, centerY);
  ctx.lineTo(minCx + glyphSize * 0.55, centerY);
  ctx.stroke();

  // Maximise □
  ctx.strokeRect(
    maxCx - glyphSize * 0.5,
    centerY - glyphSize * 0.5,
    glyphSize,
    glyphSize
  );

  // Close ✕
  ctx.beginPath();
  ctx.moveTo(closeCx - glyphSize * 0.5, centerY - glyphSize * 0.5);
  ctx.lineTo(closeCx + glyphSize * 0.5, centerY + glyphSize * 0.5);
  ctx.moveTo(closeCx + glyphSize * 0.5, centerY - glyphSize * 0.5);
  ctx.lineTo(closeCx - glyphSize * 0.5, centerY + glyphSize * 0.5);
  ctx.stroke();

  // Thin 1px outer window border
  ctx.strokeStyle = '#2B3240';
  ctx.lineWidth = Math.max(1.2, width * 0.0012);
  drawRoundedRect(ctx, winX, winY, winW, winH, radius);
  ctx.stroke();
  ctx.restore();

  return canvas;
}

export function renderReadmeCanvas(
  repo: RepoData,
  canvasWidth: number,
  includeSections: {
    architecture: boolean;
    quickStart: boolean;
    techStack: boolean;
    envVars: boolean;
  }
): HTMLCanvasElement {
  // Zoomed ~1.45x GitHub Dark README so text is ~30-40px tall behind captions
  const padX = Math.round(canvasWidth * 0.068);
  const contentW = canvasWidth - padX * 2;
  const scale = canvasWidth / 886; // 886 is winW at 1080p export

  // Pre-calculate height dynamically
  const totalHeight = Math.round(4700 * scale);
  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d')!;

  // GitHub Dark background
  ctx.fillStyle = '#0D1117';
  ctx.fillRect(0, 0, canvasWidth, totalHeight);

  let y = Math.round(52 * scale);

  // --- HERO HEADER (visible during 0.0 - 2.2s stationary hold) ---
  // Centered mark + Repo title (mirrors OpenSuite top-of-README look)
  const logoSize = Math.round(56 * scale);
  const logoX = Math.round(canvasWidth * 0.5 - logoSize * 2.7);
  ctx.fillStyle = '#FF6900';
  drawRoundedRect(ctx, logoX, y, logoSize, logoSize, Math.round(12 * scale));
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(logoX + logoSize * 0.25, y + logoSize * 0.35);
  ctx.lineTo(logoX + logoSize * 0.5, y + logoSize * 0.56);
  ctx.lineTo(logoX + logoSize * 0.75, y + logoSize * 0.35);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.round(4.5 * scale);
  ctx.stroke();
  ctx.strokeRect(
    logoX + logoSize * 0.22,
    y + logoSize * 0.28,
    logoSize * 0.56,
    logoSize * 0.44
  );

  ctx.fillStyle = '#F0F6FC';
  ctx.font = `700 ${Math.round(52 * scale)}px "Plus Jakarta Sans", sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText(repo.name === 'sendcms' ? 'SendCMS' : repo.name, logoX + logoSize + Math.round(18 * scale), y + logoSize * 0.5);
  y += logoSize + Math.round(28 * scale);

  // Subtitle
  ctx.fillStyle = '#E6EDF3';
  ctx.font = `600 ${Math.round(24 * scale)}px "Public Sans", sans-serif`;
  ctx.textAlign = 'center';
  const subLines = wrapTextLines(
    ctx,
    repo.description || 'Open-source contact-form backend for any website.',
    contentW * 0.94
  );
  for (const line of subLines.slice(0, 3)) {
    ctx.fillText(line, canvasWidth / 2, y);
    y += Math.round(34 * scale);
  }
  ctx.textAlign = 'left';
  y += Math.round(12 * scale);

  // Shields.io style badges row
  const badges = [
    { label: 'License', value: repo.license || 'MIT', color: '#238636' },
    { label: 'Stack', value: 'Next.js 16', color: '#1F6FEB' },
    { label: 'DB', value: 'PostgreSQL', color: '#8957E5' },
    { label: 'SDK', value: '7 KB', color: '#D29922' },
    { label: 'Stars', value: String(repo.stars), color: '#FF6900' },
  ];
  ctx.font = `600 ${Math.round(16 * scale)}px "JetBrains Mono", monospace`;
  let bx = padX;
  const bh = Math.round(32 * scale);
  for (const b of badges) {
    const lw = ctx.measureText(b.label).width + Math.round(18 * scale);
    const vw = ctx.measureText(b.value).width + Math.round(18 * scale);
    if (bx + lw + vw > canvasWidth - padX) break;
    ctx.fillStyle = '#21262D';
    ctx.fillRect(bx, y, lw, bh);
    ctx.fillStyle = b.color;
    ctx.fillRect(bx + lw, y, vw, bh);
    ctx.fillStyle = '#E6EDF3';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.label, bx + Math.round(9 * scale), y + bh / 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(b.value, bx + lw + Math.round(9 * scale), y + bh / 2);
    bx += lw + vw + Math.round(12 * scale);
  }
  y += bh + Math.round(34 * scale);

  // Divider
  const drawDivider = () => {
    ctx.fillStyle = '#21262D';
    ctx.fillRect(padX, y, contentW, Math.max(1, Math.round(2 * scale)));
    y += Math.round(32 * scale);
  };

  const drawHeading = (title: string) => {
    ctx.fillStyle = '#F0F6FC';
    ctx.font = `700 ${Math.round(34 * scale)}px "Plus Jakarta Sans", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(title, padX, y);
    y += Math.round(46 * scale);
    ctx.fillStyle = '#21262D';
    ctx.fillRect(padX, y, contentW, Math.max(1, Math.round(1.5 * scale)));
    y += Math.round(24 * scale);
  };

  const drawParagraph = (text: string, color = '#C9D1D9') => {
    ctx.fillStyle = color;
    ctx.font = `400 ${Math.round(24 * scale)}px "Public Sans", sans-serif`;
    ctx.textBaseline = 'top';
    const lines = wrapTextLines(ctx, text, contentW);
    for (const line of lines) {
      ctx.fillText(line, padX, y);
      y += Math.round(35 * scale);
    }
    y += Math.round(14 * scale);
  };

  const drawCodeCard = (title: string, codeLines: string[]) => {
    const lineH = Math.round(31 * scale);
    const cardPad = Math.round(24 * scale);
    const headerH = title ? Math.round(40 * scale) : 0;
    const cardH = headerH + cardPad * 2 + codeLines.length * lineH;

    ctx.fillStyle = '#161B22';
    ctx.strokeStyle = '#30363D';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
    drawRoundedRect(ctx, padX, y, contentW, cardH, Math.round(10 * scale));
    ctx.fill();
    ctx.stroke();

    if (title) {
      ctx.fillStyle = '#1F242D';
      ctx.fillRect(padX + 1, y + 1, contentW - 2, headerH);
      ctx.fillStyle = '#8B949E';
      ctx.font = `600 ${Math.round(17 * scale)}px "JetBrains Mono", monospace`;
      ctx.textBaseline = 'middle';
      ctx.fillText(title, padX + cardPad, y + headerH / 2);
    }

    let cy = y + headerH + cardPad;
    ctx.font = `400 ${Math.round(19 * scale)}px "JetBrains Mono", monospace`;
    ctx.textBaseline = 'top';
    for (const rawLine of codeLines) {
      const trimmed = rawLine.slice(0, 62);
      ctx.fillStyle = trimmed.startsWith('#') ? '#8B949E' : '#79C0FF';
      if (trimmed.includes('<') || trimmed.includes('data-')) ctx.fillStyle = '#7EE787';
      ctx.fillText(trimmed, padX + cardPad, cy);
      cy += lineH;
    }

    y += cardH + Math.round(30 * scale);
  };

  // --- EMBED SNIPPET OR README SECTIONS ---
  if (repo.embedSnippet || repo.name === 'sendcms') {
    drawHeading('Embed on your site');
    drawParagraph(
      'Register your domain, create a form, and drop one script tag into Astro, Hugo, Next.js, WordPress, or plain HTML.'
    );
    const embedLines = (repo.embedSnippet || '').split('\n').filter(Boolean);
    drawCodeCard(
      'index.html — 7 KB SDK',
      embedLines.length > 0
        ? embedLines.slice(0, 8)
        : [
            '<script src="https://your-domain.com/forms/v1.js"',
            '  data-user-id="YOUR_USER_ID" data-form-id="YOUR_FORM_ID"></script>',
            '<form data-cms-form>',
            '  <input name="name" required />',
            '  <input name="email" type="email" required />',
            '  <button type="submit">Send</button>',
            '</form>',
          ]
    );
  } else if (repo.readmeRaw) {
    const rawBlocks = repo.readmeRaw.split(/\r?\n/);
    let inFence = false;
    let fenceLines: string[] = [];
    for (const rawLine of rawBlocks.slice(0, 120)) {
      if (y > totalHeight - Math.round(450 * scale)) break;
      const line = rawLine.trim();
      if (line.startsWith('```')) {
        if (inFence) {
          if (fenceLines.length > 0) drawCodeCard('Code', fenceLines.slice(0, 8));
          fenceLines = [];
          inFence = false;
        } else {
          inFence = true;
        }
        continue;
      }
      if (inFence) {
        fenceLines.push(rawLine);
        continue;
      }
      if (/^#{1,3}\s+/.test(line)) {
        drawHeading(line.replace(/^#{1,3}\s+/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1'));
      } else if (line && !line.startsWith('![') && !line.startsWith('|')) {
        drawParagraph(line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*`]/g, ''));
      }
    }
  }

  // --- KEY FEATURES ---
  drawHeading('Key features');
  const featureList =
    repo.features.length > 0
      ? repo.features
      : [
          'Domain ownership verification via DNS TXT, meta tag, or file',
          'Configurable form schemas with validation',
          'Turnstile spam defense, honeypot, Origin allowlist & rate limits',
          'Searchable inbox with filters and bulk actions',
          'Resend & SMTP email notifications with outbox retries',
          'Better Auth OAuth + email/password authentication',
        ];
  for (const feat of featureList.slice(0, 7)) {
    ctx.fillStyle = '#FF6900';
    ctx.beginPath();
    ctx.arc(padX + Math.round(10 * scale), y + Math.round(15 * scale), Math.round(4.5 * scale), 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#E6EDF3';
    ctx.font = `400 ${Math.round(23 * scale)}px "Public Sans", sans-serif`;
    ctx.textBaseline = 'top';
    const lines = wrapTextLines(ctx, feat, contentW - Math.round(34 * scale));
    for (const line of lines) {
      ctx.fillText(line, padX + Math.round(28 * scale), y);
      y += Math.round(33 * scale);
    }
    y += Math.round(8 * scale);
  }
  y += Math.round(16 * scale);
  drawDivider();

  // --- ARCHITECTURE DIAGRAM CARD ---
  if (includeSections.architecture) {
    drawHeading('Architecture & request flow');
    drawParagraph(
      'Submissions hit a public REST endpoint, pass Origin allowlist, honeypot, Turnstile & rate limits, persist in PostgreSQL via Prisma, and queue outbox email retries.'
    );
    const diagH = Math.round(330 * scale);
    ctx.fillStyle = '#161B22';
    ctx.strokeStyle = '#30363D';
    drawRoundedRect(ctx, padX, y, contentW, diagH, Math.round(12 * scale));
    ctx.fill();
    ctx.stroke();

    const boxes = [
      { title: 'Any Website', sub: 'Astro · Next.js · Hugo · HTML (7 KB SDK)', color: '#1F6FEB' },
      { title: 'SendCMS Server', sub: 'Next.js 16 App Router · Zod · Turnstile', color: '#FF6900' },
      { title: 'Services & Outbox', sub: 'Prisma 7 ORM · Better Auth · Resend / SMTP', color: '#238636' },
      { title: 'PostgreSQL', sub: 'Durable Inbox Storage & Audit Log', color: '#8957E5' },
    ];
    let dy = y + Math.round(24 * scale);
    for (let bi = 0; bi < boxes.length; bi++) {
      const box = boxes[bi];
      const bhBox = Math.round(54 * scale);
      ctx.fillStyle = '#0D1117';
      ctx.strokeStyle = box.color;
      ctx.lineWidth = Math.round(2 * scale);
      drawRoundedRect(ctx, padX + Math.round(26 * scale), dy, contentW - Math.round(52 * scale), bhBox, Math.round(8 * scale));
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F0F6FC';
      ctx.font = `700 ${Math.round(19 * scale)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(box.title, padX + Math.round(44 * scale), dy + bhBox * 0.36);

      ctx.fillStyle = '#8B949E';
      ctx.font = `400 ${Math.round(16 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(box.sub, padX + Math.round(44 * scale), dy + bhBox * 0.72);

      dy += bhBox + Math.round(20 * scale);
    }
    y += diagH + Math.round(34 * scale);
  }

  // --- TECHNICAL SETUP & QUICK START ---
  if (includeSections.quickStart) {
    drawHeading('Technical setup & quick start');
    drawParagraph(
      'Clone the repository, configure PostgreSQL and Better Auth environment variables, run Prisma migrations, and launch the control plane.'
    );
    const qsLines =
      repo.quickStart.length > 0
        ? repo.quickStart
        : [
            '# 1. Install dependencies',
            'pnpm install',
            '# 2. Configure environment',
            'cp .env.example .env',
            '# 3. Generate Prisma client & migrate Postgres',
            'pnpm db:generate && pnpm db:migrate',
            '# 4. Build 7 KB SDK & start server',
            'pnpm dev',
          ];
    drawCodeCard('Terminal — Setup', qsLines.slice(0, 10));
  }

  // --- TECH STACK TABLE ---
  if (includeSections.techStack && repo.techStack.length > 0) {
    drawHeading('Tech stack');
    const rowH = Math.round(54 * scale);
    const tableH = rowH * (repo.techStack.length + 1);
    ctx.fillStyle = '#161B22';
    ctx.strokeStyle = '#30363D';
    ctx.lineWidth = Math.max(1, Math.round(1.5 * scale));
    drawRoundedRect(ctx, padX, y, contentW, tableH, Math.round(8 * scale));
    ctx.fill();
    ctx.stroke();

    const col1W = Math.round(contentW * 0.32);
    // Header
    ctx.fillStyle = '#21262D';
    ctx.fillRect(padX + 1, y + 1, contentW - 2, rowH);
    ctx.fillStyle = '#F0F6FC';
    ctx.font = `700 ${Math.round(20 * scale)}px "Public Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('Layer', padX + Math.round(18 * scale), y + rowH / 2);
    ctx.fillText('Technology', padX + col1W + Math.round(18 * scale), y + rowH / 2);

    let ry = y + rowH;
    for (const row of repo.techStack) {
      ctx.fillStyle = '#30363D';
      ctx.fillRect(padX, ry, contentW, 1);
      ctx.fillStyle = '#FF6900';
      ctx.font = `600 ${Math.round(19 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(row.layer.slice(0, 16), padX + Math.round(18 * scale), ry + rowH / 2);

      ctx.fillStyle = '#E6EDF3';
      ctx.font = `400 ${Math.round(19 * scale)}px "Public Sans", sans-serif`;
      ctx.fillText(row.tech.slice(0, 38), padX + col1W + Math.round(18 * scale), ry + rowH / 2);
      ry += rowH;
    }
    y += tableH + Math.round(36 * scale);
  }

  // --- ENVIRONMENT VARIABLES ---
  if (includeSections.envVars && repo.envVars.length > 0) {
    drawHeading('Required environment variables');
    const rowH = Math.round(52 * scale);
    const rows = repo.envVars.slice(0, 9);
    const tableH = rowH * (rows.length + 1);

    ctx.fillStyle = '#161B22';
    ctx.strokeStyle = '#30363D';
    drawRoundedRect(ctx, padX, y, contentW, tableH, Math.round(8 * scale));
    ctx.fill();
    ctx.stroke();

    const col1W = Math.round(contentW * 0.42);
    ctx.fillStyle = '#21262D';
    ctx.fillRect(padX + 1, y + 1, contentW - 2, rowH);
    ctx.fillStyle = '#F0F6FC';
    ctx.font = `700 ${Math.round(19 * scale)}px "Public Sans", sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.fillText('Variable', padX + Math.round(18 * scale), y + rowH / 2);
    ctx.fillText('Purpose', padX + col1W + Math.round(18 * scale), y + rowH / 2);

    let ry = y + rowH;
    for (const env of rows) {
      ctx.fillStyle = '#30363D';
      ctx.fillRect(padX, ry, contentW, 1);
      ctx.fillStyle = '#79C0FF';
      ctx.font = `500 ${Math.round(17 * scale)}px "JetBrains Mono", monospace`;
      ctx.fillText(env.name.slice(0, 22), padX + Math.round(18 * scale), ry + rowH / 2);

      ctx.fillStyle = '#C9D1D9';
      ctx.font = `400 ${Math.round(18 * scale)}px "Public Sans", sans-serif`;
      ctx.fillText(env.description.slice(0, 34), padX + col1W + Math.round(18 * scale), ry + rowH / 2);
      ry += rowH;
    }
    y += tableH + Math.round(36 * scale);
  }

  // --- LICENSE FOOTER ---
  drawHeading('Open source license');
  drawParagraph(
    `${repo.fullName} is released under the ${repo.license} License. Zero proprietary lock-in, zero per-submission fees, and full self-hosted control.`
  );

  // Trim canvas to exact rendered height (minimum 4200*scale so scroll never runs short)
  const finalH = Math.max(Math.round(4200 * scale), y + Math.round(120 * scale));
  if (finalH !== canvas.height) {
    const trimmed = document.createElement('canvas');
    trimmed.width = canvasWidth;
    trimmed.height = finalH;
    const tCtx = trimmed.getContext('2d')!;
    tCtx.fillStyle = '#0D1117';
    tCtx.fillRect(0, 0, canvasWidth, finalH);
    tCtx.drawImage(canvas, 0, 0);
    return trimmed;
  }

  return canvas;
}

export function drawCaptionOnContext(
  ctx: CanvasRenderingContext2D,
  width: number,
  yCenter: number,
  chunk: CaptionChunk,
  currentTime: number
) {
  const words = chunk.words;
  if (!words.length) return;

  // Determine which word is currently spoken (orange #FF6900).
  // Last word stays orange during hold until chunk ends.
  let activeIndex = 0;
  for (let i = 0; i < words.length; i++) {
    if (currentTime >= words[i].t) {
      activeIndex = i;
    }
  }

  // Fit inside 68% of frame width (matching skill Section 4: x 229-1210 at 1440)
  const maxWidth = width * 0.68;
  let fontSize = Math.round(width * 0.076); // ~110px at 1440, ~82px at 1080
  const gapPx = Math.round(width * 0.018);

  const measureWords = (fSize: number) => {
    ctx.font = `400 ${fSize}px "Anton", Impact, sans-serif`;
    let total = 0;
    const widths = words.map((item) => {
      const w = ctx.measureText(item.w).width;
      total += w;
      return w;
    });
    total += gapPx * Math.max(0, words.length - 1);
    return { total, widths };
  };

  let layout = measureWords(fontSize);
  while (layout.total > maxWidth && fontSize > Math.round(width * 0.044)) {
    fontSize -= 2;
    layout = measureWords(fontSize);
  }

  ctx.save();
  ctx.font = `400 ${fontSize}px "Anton", Impact, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.lineJoin = 'round';
  ctx.miterLimit = 2;

  let x = (width - layout.total) / 2;
  const strokeW = Math.max(6, Math.round(fontSize * 0.13));

  for (let i = 0; i < words.length; i++) {
    const word = words[i].w;
    const isOrange = i === activeIndex;

    // Soft black drop shadow behind all words
    ctx.save();
    ctx.shadowColor = isOrange ? 'rgba(255, 105, 0, 0.35)' : 'rgba(0, 0, 0, 0.85)';
    ctx.shadowBlur = isOrange ? Math.round(fontSize * 0.28) : Math.round(fontSize * 0.18);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = Math.round(fontSize * 0.05);

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = strokeW;
    ctx.strokeText(word, x, yCenter);
    ctx.restore();

    // Flat solid fill: #FF6900 for active spoken word, #FFFFFF for all other words
    ctx.fillStyle = isOrange ? '#FF6900' : '#FFFFFF';
    ctx.fillText(word, x, yCenter);

    x += layout.widths[i] + gapPx;
  }

  ctx.restore();
}

export function renderReelFrame(
  ctx: CanvasRenderingContext2D,
  assets: ReelAssets,
  beats: BeatsPlan,
  currentTime: number
) {
  const { width, height, backgroundCanvas, chromeCanvas, readmeCanvas } = assets;

  // 1. Background
  ctx.drawImage(backgroundCanvas, 0, 0, width, height);

  // 2. Cropped zoomed README inside Windows window bounds
  const winX = Math.round(width * 0.09);
  const winY = Math.round(height * 0.095);
  const winW = Math.round(width * 0.82);
  const winH = Math.round(height * 0.811);
  const titleH = Math.round(height * 0.03);
  const bodyTop = winY + titleH;
  const bodyH = winH - titleH;

  const scaleToCanvas = width / beats.size[0];
  const scaledKeyframes: [number, number][] = beats.scroll_keyframes.map(([kt, ky]) => [
    kt,
    ky * scaleToCanvas,
  ]);
  const maxScroll = Math.max(0, readmeCanvas.height - bodyH);
  const rawMaxKf = scaledKeyframes[scaledKeyframes.length - 1]?.[1] || 1;
  const offsetScale = maxScroll > 0 && rawMaxKf > 0 ? Math.min(1, maxScroll / rawMaxKf) : 1;

  const scrollTop = Math.max(
    0,
    Math.min(maxScroll, Math.round(interpolateScrollY(currentTime, scaledKeyframes) * offsetScale))
  );

  ctx.save();
  drawRoundedRect(ctx, winX, winY, winW, winH, Math.round(width * 0.008));
  ctx.clip();
  ctx.drawImage(
    readmeCanvas,
    0,
    scrollTop,
    readmeCanvas.width,
    Math.min(bodyH, readmeCanvas.height - scrollTop),
    winX,
    bodyTop,
    winW,
    Math.min(bodyH, readmeCanvas.height - scrollTop)
  );
  ctx.restore();

  // 3. Windows-style chrome overlay
  ctx.drawImage(chromeCanvas, 0, 0, width, height);

  // 4. Fixed y=64.5% box-less karaoke caption
  const activeChunk = beats.chunks.find(
    (c) => currentTime >= c.t0 && currentTime <= c.t1
  );
  if (activeChunk) {
    const yCenter = Math.round(height * 0.645);
    drawCaptionOnContext(ctx, width, yCenter, activeChunk, currentTime);
  }
}

export function buildExportOverlaySlices(
  beats: BeatsPlan,
  width: number,
  height: number
): Array<{ t0: number; t1: number; top: number; pngBase64: string }> {
  const yCenter = Math.round(height * 0.645);
  const bandHeight = Math.round(height * 0.14);
  const top = Math.max(0, Math.round(yCenter - bandHeight / 2));

  const slices: Array<{ t0: number; t1: number; top: number; pngBase64: string }> = [];
  const offCanvas = document.createElement('canvas');
  offCanvas.width = width;
  offCanvas.height = bandHeight;
  const offCtx = offCanvas.getContext('2d')!;

  for (const chunk of beats.chunks) {
    const words = chunk.words;
    for (let i = 0; i < words.length; i++) {
      const segStart = i === 0 ? chunk.t0 : words[i].t;
      const segEnd = i < words.length - 1 ? words[i + 1].t : chunk.t1;
      if (segEnd <= segStart) continue;

      offCtx.clearRect(0, 0, width, bandHeight);
      drawCaptionOnContext(
        offCtx,
        width,
        yCenter - top,
        chunk,
        segStart + 0.001
      );
      slices.push({
        t0: segStart,
        t1: segEnd,
        top,
        pngBase64: offCanvas.toDataURL('image/png'),
      });
    }
  }

  return slices;
}
