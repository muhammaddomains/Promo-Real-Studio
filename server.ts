import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { GoogleGenAI, Type } from '@google/genai';
import sharp from 'sharp';
import type {
  BeatsPlan,
  CaptionChunk,
  EnvVarRow,
  MusicTrack,
  RepoData,
  TechStackRow,
} from './src/types/reel.ts';

const execFileAsync = promisify(execFile);

const LOFI_LIBRARY: Array<MusicTrack & { filename: string }> = [
  {
    id: 'midnight-commit',
    title: 'Midnight Commit',
    bpm: 76,
    mood: 'Warm Rhodes · Dusty Pocket',
    durationSec: 25.26,
    source: 'library',
    url: '/audio/lofi/midnight-commit.mp3',
    filename: 'midnight-commit.mp3',
  },
  {
    id: 'tape-loop-84',
    title: 'Tape Loop 84',
    bpm: 84,
    mood: 'Mellow Electric Piano · Chill',
    durationSec: 22.86,
    source: 'library',
    url: '/audio/lofi/tape-loop-84.mp3',
    filename: 'tape-loop-84.mp3',
  },
  {
    id: 'rainy-deploy',
    title: 'Rainy Deploy',
    bpm: 72,
    mood: 'Ambient Vinyl · Soft Keys',
    durationSec: 26.67,
    source: 'library',
    url: '/audio/lofi/rainy-deploy.mp3',
    filename: 'rainy-deploy.mp3',
  },
  {
    id: 'warm-terminal',
    title: 'Warm Terminal',
    bpm: 88,
    mood: 'Upbeat Study Beat · Sub Bass',
    durationSec: 21.82,
    source: 'library',
    url: '/audio/lofi/warm-terminal.mp3',
    filename: 'warm-terminal.mp3',
  },
];

const uploadedMusicRegistry = new Map<
  string,
  { filePath: string; mimeType: string; track: MusicTrack }
>();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Shared server-side Gemini clients
function getAiClients() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.'
    );
  }
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  const ttsAi = new GoogleGenAI({
    apiKey,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
  return { ai, ttsAi };
}

const workDir = path.join(os.tmpdir(), 'sendcms-reel-studio');
fs.mkdirSync(workDir, { recursive: true });

function parseGithubRepoUrl(input: string): { owner: string; name: string } {
  const trimmed = input.trim().replace(/\.git$/, '').replace(/\/+$/, '');
  const ghMatch = trimmed.match(/github\.com\/([^/]+)\/([^/]+)/i);
  if (ghMatch) {
    return { owner: ghMatch[1], name: ghMatch[2] };
  }
  const slashMatch = trimmed.match(/^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)$/);
  if (slashMatch) {
    return { owner: slashMatch[1], name: slashMatch[2] };
  }
  throw new Error('Invalid GitHub repository URL or owner/name format.');
}

function parseMarkdownTable(
  markdown: string,
  headingRegex: RegExp
): Array<[string, string]> {
  const lines = markdown.split(/\r?\n/);
  let inSection = false;
  const rows: Array<[string, string]> = [];
  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line)) {
      if (headingRegex.test(line)) {
        inSection = true;
        continue;
      } else if (inSection) {
        break;
      }
    }
    if (inSection && line.trim().startsWith('|')) {
      const cells = line
        .split('|')
        .map((c) => c.trim().replace(/`/g, ''))
        .filter(Boolean);
      if (
        cells.length >= 2 &&
        !/^[-:]+$/.test(cells[0]) &&
        !/^(layer|variable)$/i.test(cells[0])
      ) {
        rows.push([cells[0], cells[1]]);
      }
    }
  }
  return rows;
}

function extractFeaturesFromReadme(markdown: string): string[] {
  const featuresLine = markdown.match(/\*\*Features:\*\*\s*([^\n]+(?:\n(?!\n|#)[^\n]+)*)/i);
  if (featuresLine) {
    return featuresLine[1]
      .replace(/\n/g, ' ')
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const bullets = markdown
    .split(/\r?\n/)
    .filter((l) => /^\s*[-*]\s+/.test(l))
    .map((l) => l.replace(/^\s*[-*]\s+/, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').trim())
    .filter((l) => l.length > 8 && l.length < 140);
  return bullets.slice(0, 8);
}

function extractCodeBlock(markdown: string, headingRegex: RegExp): string[] {
  const lines = markdown.split(/\r?\n/);
  let inSection = false;
  let inCode = false;
  const codeLines: string[] = [];
  for (const line of lines) {
    if (/^#{1,3}\s+/.test(line)) {
      if (headingRegex.test(line)) {
        inSection = true;
        continue;
      } else if (inSection) {
        break;
      }
    }
    if (inSection && line.trim().startsWith('```')) {
      if (inCode) {
        break;
      }
      inCode = true;
      continue;
    }
    if (inSection && inCode) {
      codeLines.push(line);
    }
  }
  return codeLines;
}

function parseWavInfo(buf: Buffer): {
  sampleRate: number;
  channels: number;
  bitsPerSample: number;
  pcmData: Buffer;
} {
  if (buf.length < 44 || buf.toString('ascii', 0, 4) !== 'RIFF') {
    throw new Error('Invalid WAV audio returned by TTS.');
  }
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  const bitsPerSample = buf.readUInt16LE(34);

  let offset = 12;
  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString('ascii', offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === 'data') {
      const start = offset + 8;
      const end = Math.min(buf.length, start + chunkSize);
      return {
        sampleRate,
        channels,
        bitsPerSample,
        pcmData: buf.subarray(start, end),
      };
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }
  return {
    sampleRate,
    channels,
    bitsPerSample,
    pcmData: buf.subarray(44),
  };
}

function createWavFromPcm(
  pcmData: Buffer,
  sampleRate: number,
  channels: number,
  bitsPerSample: number
): Buffer {
  const header = Buffer.alloc(44);
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;

  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcmData.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcmData.length, 40);

  return Buffer.concat([header, pcmData]);
}

function trimPcmSilence(
  pcm: Buffer,
  sampleRate: number,
  channels: number,
  bitsPerSample: number
): Buffer {
  const bytesPerSample = (bitsPerSample / 8) * channels;
  const threshold = 220;
  let startSample = 0;
  let endSample = Math.floor(pcm.length / bytesPerSample);

  while (startSample < endSample) {
    const val = Math.abs(pcm.readInt16LE(startSample * bytesPerSample));
    if (val > threshold) break;
    startSample++;
  }
  while (endSample > startSample) {
    const val = Math.abs(pcm.readInt16LE((endSample - 1) * bytesPerSample));
    if (val > threshold) break;
    endSample--;
  }

  const padBefore = Math.floor(sampleRate * 0.03);
  const padAfter = Math.floor(sampleRate * 0.06);
  const s = Math.max(0, startSample - padBefore) * bytesPerSample;
  const e = Math.min(Math.floor(pcm.length / bytesPerSample), endSample + padAfter) * bytesPerSample;
  if (e <= s) return pcm;
  return pcm.subarray(s, e);
}

function estimateSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (!clean) return 1;
  if (/^\d+$/.test(clean)) return Math.max(1, clean.length);
  const groups = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

function interpolateScrollY(t: number, keyframes: [number, number][]): number {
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
      // Cosine / smoothstep blend between measured keyframes for ease-in-out continuity
      const s = u * u * (3 - 2 * u);
      return y0 + (y1 - y0) * s;
    }
  }
  return keyframes[keyframes.length - 1][1];
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '50mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/music/library', (_req, res) => {
    res.json({
      tracks: LOFI_LIBRARY.map(({ filename: _fn, ...track }) => track),
    });
  });

  app.post('/api/music/upload', async (req, res) => {
    try {
      const { filename, mimeType, dataBase64 } = req.body as {
        filename?: string;
        mimeType?: string;
        dataBase64?: string;
      };
      if (!dataBase64 || !filename) {
        return res.status(400).json({ error: 'filename and dataBase64 are required.' });
      }

      const rawBase64 = dataBase64.replace(/^data:[^;]+;base64,/, '');
      const buf = Buffer.from(rawBase64, 'base64');
      if (buf.length === 0 || buf.length > 25 * 1024 * 1024) {
        return res
          .status(400)
          .json({ error: 'Audio file must be between 1 byte and 25 MB.' });
      }

      const safeExtMatch = path.extname(filename).toLowerCase().match(/^\.(mp3|wav|m4a|ogg|aac|webm)$/);
      const ext = safeExtMatch ? safeExtMatch[0] : '.mp3';
      const id = crypto.randomUUID();
      const uploadDir = path.join(workDir, 'uploads');
      fs.mkdirSync(uploadDir, { recursive: true });
      const filePath = path.join(uploadDir, `${id}${ext}`);
      fs.writeFileSync(filePath, buf);

      let durationSec = 0;
      try {
        const { stdout } = await execFileAsync('ffprobe', [
          '-v',
          'error',
          '-show_entries',
          'format=duration',
          '-of',
          'default=noprint_wrappers=1:nokey=1',
          filePath,
        ]);
        const parsed = parseFloat(stdout.trim());
        if (Number.isFinite(parsed) && parsed > 0) {
          durationSec = Number(parsed.toFixed(2));
        }
      } catch {
        durationSec = 0;
      }

      const cleanTitle =
        path.basename(filename, path.extname(filename)).replace(/[_-]+/g, ' ').trim() ||
        'Custom Track';

      const track: MusicTrack = {
        id,
        title: cleanTitle.slice(0, 48),
        bpm: null,
        mood: 'Custom Upload',
        durationSec,
        source: 'upload',
        url: `/api/music/uploads/${id}`,
      };

      uploadedMusicRegistry.set(id, {
        filePath,
        mimeType: mimeType || 'audio/mpeg',
        track,
      });

      res.json({ track });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to process uploaded audio.',
      });
    }
  });

  app.get('/api/music/uploads/:id', (req, res) => {
    const entry = uploadedMusicRegistry.get(req.params.id);
    if (!entry || !fs.existsSync(entry.filePath)) {
      return res.status(404).json({ error: 'Uploaded audio track not found.' });
    }
    res.setHeader('Content-Type', entry.mimeType);
    res.sendFile(entry.filePath);
  });

  app.get('/api/repo', async (req, res) => {
    try {
      const rawUrl = String(req.query.url || 'https://github.com/DashingMZA/sendcms');
      const { owner, name } = parseGithubRepoUrl(rawUrl);

      const metaResp = await fetch(`https://api.github.com/repos/${owner}/${name}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'sendcms-reel-studio',
        },
      });
      if (!metaResp.ok) {
        const errText = await metaResp.text();
        return res
          .status(metaResp.status)
          .json({ error: `GitHub API returned ${metaResp.status}: ${errText}` });
      }
      const meta = (await metaResp.json()) as {
        full_name: string;
        name: string;
        owner: { login: string };
        description: string | null;
        stargazers_count: number;
        license?: { spdx_id?: string | null; name?: string | null } | null;
        default_branch: string;
        html_url: string;
        language: string | null;
        topics?: string[];
      };

      const branch = meta.default_branch || 'main';
      const readmeResp = await fetch(
        `https://raw.githubusercontent.com/${owner}/${name}/${branch}/README.md`
      );
      if (!readmeResp.ok) {
        return res.status(404).json({
          error: `Could not fetch README.md from ${owner}/${name}@${branch}.`,
        });
      }
      const readmeRaw = await readmeResp.text();

      let architectureRaw = '';
      const archResp = await fetch(
        `https://raw.githubusercontent.com/${owner}/${name}/${branch}/docs/architecture.md`
      );
      if (archResp.ok) {
        architectureRaw = await archResp.text();
      }

      const techStackRows = parseMarkdownTable(readmeRaw, /tech stack/i);
      const envVarRows = parseMarkdownTable(readmeRaw, /environment variables/i);
      const quickStart = extractCodeBlock(readmeRaw, /quick start/i);
      const embedLines = extractCodeBlock(readmeRaw, /embed on your site/i);

      const techStack: TechStackRow[] = techStackRows.map(([layer, tech]) => ({
        layer,
        tech,
      }));
      const envVars: EnvVarRow[] = envVarRows.map(([envName, description]) => ({
        name: envName,
        description,
      }));

      const data: RepoData = {
        fullName: meta.full_name,
        owner: meta.owner?.login || owner,
        name: meta.name || name,
        description: meta.description || '',
        stars: meta.stargazers_count || 0,
        license: meta.license?.spdx_id || meta.license?.name || 'Open Source',
        defaultBranch: branch,
        htmlUrl: meta.html_url,
        language: meta.language || 'TypeScript',
        topics: meta.topics || [],
        readmeRaw,
        architectureRaw,
        techStack,
        envVars,
        features: extractFeaturesFromReadme(readmeRaw),
        quickStart,
        embedSnippet: embedLines.join('\n'),
      };

      res.json(data);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to fetch GitHub repository.',
      });
    }
  });

  app.post('/api/generate-script', async (req, res) => {
    try {
      const { ai } = getAiClients();
      const { repoData, focusPrompt } = req.body as {
        repoData: RepoData;
        focusPrompt?: string;
      };
      if (!repoData || !repoData.readmeRaw) {
        return res.status(400).json({ error: 'repoData with readmeRaw is required.' });
      }

      const prompt = `You are writing a high-tempo 18-24 second vertical promo reel script following the website-scroll-price-attack v2 specification.

Repository: ${repoData.fullName}
Description: ${repoData.description}
Tech Stack: ${repoData.techStack.map((t) => `${t.layer}: ${t.tech}`).join('; ')}
Features: ${repoData.features.join(' | ')}
README excerpt:
${repoData.readmeRaw.slice(0, 6500)}

User emphasis request: ${focusPrompt || 'Highlight key features and technical setup.'}

STRICT RULES:
1. Story order and proportions:
   - hook (~24%): Price-attack naming the paid category (e.g., "Stop paying monthly fees for proprietary ..."). NEVER invent a dollar number unless the README explicitly states one.
   - intro (~24%): "<App> is a free, open-source <category> built on <trusted tech base from README>." Only name a rival brand if the README itself names that rival brand.
   - features (~40%): Fast, punchy list highlighting BOTH key features AND technical setup/architecture from the README (e.g., one script tag / 7 KB SDK, domain verification, spam filtering, inbox, email retries, Prisma/PostgreSQL/Better Auth). Keep it natural spoken English (~2.7 words/sec).
   - cta (~10%): Exactly "The link is in the caption."
2. Chunking rules:
   - Split the entire script into sequential single-line caption chunks of 2 to 4 words each (except the final word "CAPTION." if needed, or 2-3 words per chunk).
   - EVERY word must be ALL-CAPS with punctuation kept attached (e.g. "BACKENDS.", "PRISMA,", "SDK.").
   - Break chunks at natural breath points so sentences flow across chunks.
   - Aim for ~45 to 58 total spoken words (~17-22 seconds total).
   - Never mention terminal install commands, star counts, or raw URLs.`;

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              app: { type: Type.STRING },
              paid_category: { type: Type.STRING },
              chunks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    section: {
                      type: Type.STRING,
                      description: 'One of: hook, intro, features, cta',
                    },
                    words: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: '2 to 4 ALL-CAPS words with punctuation attached',
                    },
                  },
                  required: ['section', 'words'],
                },
              },
            },
            required: ['app', 'paid_category', 'chunks'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        app: string;
        paid_category: string;
        chunks: Array<{ section: 'hook' | 'intro' | 'features' | 'cta'; words: string[] }>;
      };

      let cursor = 0.0;
      const timedChunks: CaptionChunk[] = (parsed.chunks || []).map((chunk, idx) => {
        const cleanWords = (chunk.words || []).map((w) => w.toUpperCase().trim()).filter(Boolean);
        const weights = cleanWords.map(estimateSyllables);
        const totalW = weights.reduce((a, b) => a + b, 0) || 1;
        const estDur = Math.max(0.75, cleanWords.length * 0.36);
        let wordCursor = cursor;
        const wordCues = cleanWords.map((w, wi) => {
          const cue = { w, t: Number(wordCursor.toFixed(2)) };
          wordCursor += (weights[wi] / totalW) * estDur;
          return cue;
        });
        const t0 = Number(cursor.toFixed(2));
        const t1 = Number((cursor + estDur).toFixed(2));
        cursor = t1 + 0.06;
        return {
          id: `c${String(idx + 1).padStart(2, '0')}`,
          section:
            chunk.section === 'hook' ||
            chunk.section === 'intro' ||
            chunk.section === 'features' ||
            chunk.section === 'cta'
              ? chunk.section
              : 'features',
          t0,
          t1,
          audio: `c${String(idx + 1).padStart(2, '0')}.wav`,
          words: wordCues,
        };
      });

      res.json({
        app: parsed.app || repoData.name,
        paid_category: parsed.paid_category || 'proprietary tools',
        chunks: timedChunks,
        duration: Number((cursor + 0.3).toFixed(2)),
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to generate script with Gemini.',
      });
    }
  });

  app.post('/api/generate-tts', async (req, res) => {
    try {
      const { ttsAi } = getAiClients();
      const { chunks, voiceName = 'Fenrir', style } = req.body as {
        chunks: CaptionChunk[];
        voiceName?: string;
        style?: string;
      };

      if (!Array.isArray(chunks) || chunks.length === 0) {
        return res.status(400).json({ error: 'chunks array is required.' });
      }

      const speechStyle =
        style ||
        'Fast, crisp, confident male product narrator, steady energetic pacing, neutral studio voice';

      const pcmSegments: Buffer[] = [];
      let sampleRate = 24000;
      let channels = 1;
      let bitsPerSample = 16;

      // Process chunks in batches of 3 to avoid overwhelming rate limits while staying fast
      const rawResults: Array<{ pcm: Buffer; dur: number }> = new Array(chunks.length);
      const batchSize = 3;

      for (let start = 0; start < chunks.length; start += batchSize) {
        const batch = chunks.slice(start, start + batchSize);
        await Promise.all(
          batch.map(async (chunk, offsetIdx) => {
            const idx = start + offsetIdx;
            const spokenLine = chunk.words.map((w) => w.w).join(' ');
            const response = await ttsAi.models.generateContent({
              model: 'gemini-3.8-flash-lite-tts',
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      text: spokenLine.toLowerCase().replace(/(^\w)/, (m) => m.toUpperCase()),
                      speechMetadata: {
                        style: speechStyle,
                      },
                    },
                  ],
                },
              ],
              config: {
                responseModalities: ['AUDIO'],
                speechConfig: {
                  voiceConfig: {
                    prebuiltVoiceConfig: { voiceName },
                  },
                },
              },
            });

            const base64Audio =
              response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
            if (!base64Audio) {
              throw new Error(`No audio returned by Gemini TTS for chunk "${spokenLine}"`);
            }
            const wavBuf = Buffer.from(base64Audio, 'base64');
            const wavInfo = parseWavInfo(wavBuf);
            sampleRate = wavInfo.sampleRate;
            channels = wavInfo.channels;
            bitsPerSample = wavInfo.bitsPerSample;

            const trimmed = trimPcmSilence(
              wavInfo.pcmData,
              sampleRate,
              channels,
              bitsPerSample
            );
            const bytesPerSecond = (sampleRate * channels * bitsPerSample) / 8;
            const dur = trimmed.length / bytesPerSecond;
            rawResults[idx] = { pcm: trimmed, dur };
          })
        );
      }

      const gapSeconds = 0.05;
      const bytesPerSecond = (sampleRate * channels * bitsPerSample) / 8;
      const gapBytes = Math.floor(gapSeconds * bytesPerSecond);
      const align = (channels * bitsPerSample) / 8;
      const alignedGapBytes = gapBytes - (gapBytes % align);
      const gapBuffer = Buffer.alloc(alignedGapBytes);

      const tailSeconds = 0.3;
      const tailBytes = Math.floor(tailSeconds * bytesPerSecond);
      const alignedTailBytes = tailBytes - (tailBytes % align);
      const tailBuffer = Buffer.alloc(alignedTailBytes);

      let cursor = 0.0;
      const updatedChunks: CaptionChunk[] = chunks.map((chunk, idx) => {
        const { pcm, dur } = rawResults[idx];
        pcmSegments.push(pcm);
        if (idx < chunks.length - 1) {
          pcmSegments.push(gapBuffer);
        }

        const t0 = Number(cursor.toFixed(2));
        const t1 = Number((cursor + dur).toFixed(2));
        const weights = chunk.words.map((w) => estimateSyllables(w.w));
        const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;
        let wordCursor = t0;
        const updatedWords = chunk.words.map((w, wi) => {
          const cue = { w: w.w, t: Number(wordCursor.toFixed(2)) };
          wordCursor += (weights[wi] / totalWeight) * dur;
          return cue;
        });

        cursor = t1 + (idx < chunks.length - 1 ? gapSeconds : 0);
        return {
          ...chunk,
          t0,
          t1,
          audio: `c${String(idx + 1).padStart(2, '0')}.wav`,
          words: updatedWords,
        };
      });

      pcmSegments.push(tailBuffer);
      const totalDuration = Number((cursor + tailSeconds).toFixed(2));
      const fullPcm = Buffer.concat(pcmSegments);
      const fullWav = createWavFromPcm(fullPcm, sampleRate, channels, bitsPerSample);

      const audioId = crypto.randomUUID();
      fs.writeFileSync(path.join(workDir, `${audioId}.wav`), fullWav);

      res.json({
        audioId,
        audioBase64: fullWav.toString('base64'),
        totalDuration,
        chunks: updatedChunks,
      });
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to synthesize Gemini TTS audio.',
      });
    }
  });

  app.post('/api/render-mp4', async (req, res) => {
    const jobId = crypto.randomUUID();
    const jobDir = path.join(workDir, jobId);
    fs.mkdirSync(jobDir, { recursive: true });

    try {
      const {
        beats,
        audioId,
        audioBase64,
        backgroundPngBase64,
        chromePngBase64,
        readmePngBase64,
        captionOverlays,
        exportScale = 0.75,
        music,
      } = req.body as {
        beats: BeatsPlan;
        audioId?: string;
        audioBase64?: string;
        backgroundPngBase64: string;
        chromePngBase64: string;
        readmePngBase64: string;
        captionOverlays: Array<{
          t0: number;
          t1: number;
          pngBase64: string;
          top: number;
        }>;
        exportScale?: number;
        music?: {
          id: string;
          source: 'library' | 'upload';
          volume: number;
          fadeOut: boolean;
        } | null;
      };

      if (!beats || !backgroundPngBase64 || !chromePngBase64 || !readmePngBase64) {
        return res.status(400).json({ error: 'Missing required layer assets for MP4 render.' });
      }

      const width = Math.round(beats.size[0] * exportScale);
      const height = Math.round(beats.size[1] * exportScale);
      const fps = beats.fps || 30;
      const totalFrames = Math.max(1, Math.round(beats.duration * fps));

      const decodePng = (b64: string) =>
        Buffer.from(b64.replace(/^data:image\/\w+;base64,/, ''), 'base64');

      const { data: bgRaw } = await sharp(decodePng(backgroundPngBase64))
        .resize(width, height)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const { data: chromeRaw } = await sharp(decodePng(chromePngBase64))
        .resize(width, height)
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const { data: readmeRaw, info: readmeInfo } = await sharp(decodePng(readmePngBase64))
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const readmeW = readmeInfo.width;
      const readmeH = readmeInfo.height;

      // Window body bounds matching skill Section 2:
      // x 9%-91%, y 9.5%-90.6%, titlebar ~3% tall
      const winX = Math.round(width * 0.09);
      const winY = Math.round(height * 0.095);
      const winW = Math.round(width * 0.82);
      const winH = Math.round(height * 0.811);
      const titleH = Math.round(height * 0.03);
      const bodyTop = winY + titleH;
      const bodyH = winH - titleH;

      const decodedOverlays = await Promise.all(
        (captionOverlays || []).map(async (ov) => {
          const { data, info } = await sharp(decodePng(ov.pngBase64))
            .ensureAlpha()
            .raw()
            .toBuffer({ resolveWithObject: true });
          return {
            t0: ov.t0,
            t1: ov.t1,
            top: Math.round(ov.top),
            width: info.width,
            height: info.height,
            raw: data,
          };
        })
      );

      // Prepare voiceover file
      const wavPath = path.join(jobDir, 'voice.wav');
      let hasVoice = false;
      if (audioId && fs.existsSync(path.join(workDir, `${audioId}.wav`))) {
        fs.copyFileSync(path.join(workDir, `${audioId}.wav`), wavPath);
        hasVoice = true;
      } else if (audioBase64) {
        const cleanB64 = audioBase64.replace(/^data:audio\/\w+;base64,/, '');
        fs.writeFileSync(wavPath, Buffer.from(cleanB64, 'base64'));
        hasVoice = true;
      } else {
        const sr = 24000;
        const totalSamples = Math.round(beats.duration * sr);
        const silentPcm = Buffer.alloc(totalSamples * 2);
        fs.writeFileSync(wavPath, createWavFromPcm(silentPcm, sr, 1, 16));
      }

      // Resolve optional background music file
      let musicFilePath: string | null = null;
      if (music && music.id) {
        if (music.source === 'library') {
          const libEntry = LOFI_LIBRARY.find((t) => t.id === music.id);
          if (libEntry) {
            const candidate = path.resolve(process.cwd(), 'public/audio/lofi', libEntry.filename);
            if (fs.existsSync(candidate)) musicFilePath = candidate;
          }
        } else if (music.source === 'upload') {
          const upEntry = uploadedMusicRegistry.get(music.id);
          if (upEntry && fs.existsSync(upEntry.filePath)) {
            musicFilePath = upEntry.filePath;
          }
        }
      }

      const outMp4Path = path.join(jobDir, 'out.mp4');
      const ffmpegArgs: string[] = [
        '-y',
        '-f',
        'rawvideo',
        '-pix_fmt',
        'rgba',
        '-s',
        `${width}x${height}`,
        '-r',
        String(fps),
        '-i',
        'pipe:0',
      ];

      if (musicFilePath) {
        const musicVol = Math.max(0, Math.min(1, Number(music?.volume ?? 0.25)));
        const fadeDur = Math.min(0.8, Math.max(0.2, beats.duration * 0.1));
        const fadeStart = Math.max(0, Number((beats.duration - fadeDur).toFixed(2)));
        const fadeFilter =
          music?.fadeOut !== false ? `,afade=t=out:st=${fadeStart}:d=${fadeDur}` : '';

        if (hasVoice) {
          ffmpegArgs.push('-i', wavPath, '-stream_loop', '-1', '-i', musicFilePath);
          ffmpegArgs.push(
            '-filter_complex',
            `[2:a]atrim=0:${beats.duration},asetpts=PTS-STARTPTS,volume=${musicVol.toFixed(3)}${fadeFilter}[bg];[1:a][bg]amix=inputs=2:duration=first:dropout_transition=2:normalize=0,alimiter=limit=0.95[aout]`,
            '-map',
            '0:v:0',
            '-map',
            '[aout]'
          );
        } else {
          ffmpegArgs.push('-stream_loop', '-1', '-i', musicFilePath);
          ffmpegArgs.push(
            '-filter_complex',
            `[1:a]atrim=0:${beats.duration},asetpts=PTS-STARTPTS,volume=${musicVol.toFixed(3)}${fadeFilter},alimiter=limit=0.95[aout]`,
            '-map',
            '0:v:0',
            '-map',
            '[aout]'
          );
        }
      } else {
        ffmpegArgs.push('-i', wavPath);
      }

      ffmpegArgs.push(
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-crf',
        '18',
        '-preset',
        'fast',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-shortest',
        '-movflags',
        '+faststart',
        outMp4Path
      );

      const ff = spawn('ffmpeg', ffmpegArgs, { stdio: ['pipe', 'pipe', 'pipe'] });
      let ffStderr = '';
      ff.stderr.on('data', (chunk) => {
        ffStderr += chunk.toString();
      });

      const ffDone = new Promise<void>((resolve, reject) => {
        ff.on('error', reject);
        ff.on('close', (code) => {
          if (code === 0) resolve();
          else reject(new Error(`ffmpeg exited with code ${code}: ${ffStderr.slice(-600)}`));
        });
      });

      const maxScrollOffset = Math.max(0, readmeH - bodyH);
      const rawKeyframes: [number, number][] = beats.scroll_keyframes.map(([kt, ky]) => [
        kt,
        ky * exportScale,
      ]);
      const rawMaxKf = rawKeyframes[rawKeyframes.length - 1]?.[1] || 1;
      const offsetScale =
        maxScrollOffset > 0 && rawMaxKf > 0 ? Math.min(1, maxScrollOffset / rawMaxKf) : 1;

      const frameBuf = Buffer.allocUnsafe(width * height * 4);
      const copyW = Math.min(readmeW, winW);
      const copyRowBytes = copyW * 4;
      const frameStride = width * 4;
      const readmeStride = readmeW * 4;

      // Pre-collect non-transparent chrome pixel offsets for rapid alpha over
      const chromePixels: number[] = [];
      for (let p = 0; p < width * height; p++) {
        if (chromeRaw[p * 4 + 3] > 0) {
          chromePixels.push(p * 4);
        }
      }

      const alphaBlend = (dst: Buffer, dstIdx: number, src: Buffer, srcIdx: number) => {
        const a = src[srcIdx + 3];
        if (a === 255) {
          dst[dstIdx] = src[srcIdx];
          dst[dstIdx + 1] = src[srcIdx + 1];
          dst[dstIdx + 2] = src[srcIdx + 2];
          dst[dstIdx + 3] = 255;
        } else if (a > 0) {
          const inv = 255 - a;
          dst[dstIdx] = (src[srcIdx] * a + dst[dstIdx] * inv) >> 8;
          dst[dstIdx + 1] = (src[srcIdx + 1] * a + dst[dstIdx + 1] * inv) >> 8;
          dst[dstIdx + 2] = (src[srcIdx + 2] * a + dst[dstIdx + 2] * inv) >> 8;
          dst[dstIdx + 3] = 255;
        }
      };

      for (let frame = 0; frame < totalFrames; frame++) {
        const t = frame / fps;
        const rawOff = interpolateScrollY(t, rawKeyframes) * offsetScale;
        const scrollTop = Math.max(0, Math.min(maxScrollOffset, Math.round(rawOff)));

        bgRaw.copy(frameBuf);

        const rowsToCopy = Math.min(bodyH, readmeH - scrollTop);
        for (let r = 0; r < rowsToCopy; r++) {
          const srcStart = (scrollTop + r) * readmeStride;
          const dstStart = (bodyTop + r) * frameStride + winX * 4;
          readmeRaw.copy(frameBuf, dstStart, srcStart, srcStart + copyRowBytes);
        }

        for (let i = 0; i < chromePixels.length; i++) {
          const idx = chromePixels[i];
          alphaBlend(frameBuf, idx, chromeRaw, idx);
        }

        const activeOverlay = decodedOverlays.find((ov) => t >= ov.t0 && t < ov.t1);
        if (activeOverlay) {
          const ovW = Math.min(width, activeOverlay.width);
          const ovH = Math.min(height - activeOverlay.top, activeOverlay.height);
          for (let r = 0; r < ovH; r++) {
            const dy = activeOverlay.top + r;
            if (dy < 0 || dy >= height) continue;
            for (let c = 0; c < ovW; c++) {
              const sIdx = (r * activeOverlay.width + c) * 4;
              if (activeOverlay.raw[sIdx + 3] > 0) {
                const dIdx = (dy * width + c) * 4;
                alphaBlend(frameBuf, dIdx, activeOverlay.raw, sIdx);
              }
            }
          }
        }

        const canWrite = ff.stdin.write(frameBuf);
        if (!canWrite) {
          await new Promise<void>((resolve) => ff.stdin.once('drain', resolve));
        }
      }

      ff.stdin.end();
      await ffDone;

      const mp4Buffer = fs.readFileSync(outMp4Path);
      res.setHeader('Content-Type', 'video/mp4');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${beats.app.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-promo.mp4"`
      );
      res.send(mp4Buffer);
    } catch (err) {
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to render MP4 video.',
      });
    } finally {
      fs.rmSync(jobDir, { recursive: true, force: true });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
