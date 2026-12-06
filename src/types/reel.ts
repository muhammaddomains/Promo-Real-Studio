export interface WordCue {
  w: string;
  t: number;
}

export interface CaptionChunk {
  id: string;
  section: 'hook' | 'intro' | 'features' | 'cta';
  t0: number;
  t1: number;
  audio?: string;
  words: WordCue[];
}

export interface BeatsPlan {
  repo: string;
  app: string;
  paid_category: string;
  size: [number, number];
  fps: number;
  duration: number;
  scroll_keyframes: [number, number][];
  caption: {
    y_center: number;
    color_white: string;
    color_accent: string;
    box: boolean;
  };
  chunks: CaptionChunk[];
}

export interface TechStackRow {
  layer: string;
  tech: string;
}

export interface EnvVarRow {
  name: string;
  description: string;
}

export interface RepoData {
  fullName: string;
  owner: string;
  name: string;
  description: string;
  stars: number;
  license: string;
  defaultBranch: string;
  htmlUrl: string;
  language: string;
  topics: string[];
  readmeRaw: string;
  architectureRaw: string;
  techStack: TechStackRow[];
  envVars: EnvVarRow[];
  features: string[];
  quickStart: string[];
  embedSnippet: string;
}

export interface TtsGenerateResponse {
  audioId: string;
  audioBase64: string;
  totalDuration: number;
  chunks: CaptionChunk[];
}

export interface MusicTrack {
  id: string;
  title: string;
  bpm: number | null;
  mood: string;
  durationSec: number;
  source: 'library' | 'upload';
  url: string;
}

