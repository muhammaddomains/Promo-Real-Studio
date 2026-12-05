import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  Copy,
  Download,
  RefreshCw,
  Volume2,
  ExternalLink,
} from 'lucide-react';
import type { BeatsPlan, CaptionChunk, RepoData } from '../types/reel.ts';

export type InspectorTab = 'script' | 'tech' | 'beats';

interface InspectorPanelsProps {
  activeTab: InspectorTab;
  onSelectTab: (tab: InspectorTab) => void;
  repoUrl: string;
  onRepoUrlChange: (url: string) => void;
  onFetchRepo: () => void;
  isFetchingRepo: boolean;
  repoData: RepoData;
  beats: BeatsPlan;
  currentTime: number;
  voiceName: string;
  onVoiceNameChange: (v: string) => void;
  focusPrompt: string;
  onFocusPromptChange: (val: string) => void;
  onRegenerateScript: () => void;
  isGeneratingScript: boolean;
  onSynthesizeTts: () => void;
  isSynthesizingTts: boolean;
  hasAudio: boolean;
  onUpdateChunkText: (chunkId: string, newWordsText: string) => void;
  onSeek: (t: number) => void;
  includeSections: {
    architecture: boolean;
    quickStart: boolean;
    techStack: boolean;
    envVars: boolean;
  };
  onToggleSection: (
    key: 'architecture' | 'quickStart' | 'techStack' | 'envVars'
  ) => void;
  onDownloadBeatsJson: () => void;
  onCopyBeatsJson: () => void;
  copiedBeats: boolean;
  readmeHeight: number;
}

const VOICES = [
  { id: 'Fenrir', label: 'Fenrir (Deep, fast)' },
  { id: 'Charon', label: 'Charon (Steady, technical)' },
  { id: 'Puck', label: 'Puck (Energetic, crisp)' },
  { id: 'Kore', label: 'Kore (Clear narrator)' },
  { id: 'Zephyr', label: 'Zephyr (Neutral studio)' },
];

export const InspectorPanels: React.FC<InspectorPanelsProps> = ({
  activeTab,
  onSelectTab,
  repoUrl,
  onRepoUrlChange,
  onFetchRepo,
  isFetchingRepo,
  repoData,
  beats,
  currentTime,
  voiceName,
  onVoiceNameChange,
  focusPrompt,
  onFocusPromptChange,
  onRegenerateScript,
  isGeneratingScript,
  onSynthesizeTts,
  isSynthesizingTts,
  hasAudio,
  onUpdateChunkText,
  onSeek,
  includeSections,
  onToggleSection,
  onDownloadBeatsJson,
  onCopyBeatsJson,
  copiedBeats,
  readmeHeight,
}) => {
  const totalWords = beats.chunks.reduce((acc, c) => acc + c.words.length, 0);
  const lastChunkEnd = beats.chunks[beats.chunks.length - 1]?.t1 ?? 0;
  const tailGap = Number((beats.duration - lastChunkEnd).toFixed(2));
  const wordsPerSec =
    lastChunkEnd > 0 ? Number((totalWords / lastChunkEnd).toFixed(2)) : 0;

  const qcChecks = [
    {
      label: 'Duration within 15–35s target',
      detail: `${beats.duration.toFixed(2)}s (${wordsPerSec} words/s)`,
      pass: beats.duration >= 15 && beats.duration <= 35,
    },
    {
      label: 'Last caption ends ~0.3s before end',
      detail: `${tailGap.toFixed(2)}s silent tail`,
      pass: tailGap >= 0.2 && tailGap <= 0.6,
    },
    {
      label: 'Single-line 2–4 word chunks',
      detail: `Max ${Math.max(...beats.chunks.map((c) => c.words.length))} words/chunk`,
      pass: beats.chunks.every((c) => c.words.length >= 1 && c.words.length <= 4),
    },
    {
      label: 'Box-less caption at y = 64.5%',
      detail: `box: ${String(beats.caption.box)} · y: ${beats.caption.y_center}`,
      pass: !beats.caption.box && beats.caption.y_center === 1650,
    },
    {
      label: 'Ease-in-out scroll curve (stationary start)',
      detail: `${beats.scroll_keyframes.length} keyframes · README ${readmeHeight}px`,
      pass:
        beats.scroll_keyframes.length >= 2 &&
        beats.scroll_keyframes[0][0] >= 1.8 &&
        beats.scroll_keyframes[0][1] === 0,
    },
    {
      label: 'Real synthetic voiceover attached',
      detail: hasAudio ? `Gemini TTS (${voiceName})` : 'Click Synthesize Voiceover',
      pass: hasAudio,
    },
  ];

  return (
    <div className="flex flex-col bg-[#111622] border border-[#232A3B] rounded-lg overflow-hidden h-full">
      {/* Segmented Inspector Tabs */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#232A3B] bg-[#0E131E]">
        <div className="flex items-center gap-1 p-1 bg-[#0B0E14] border border-[#232A3B] rounded-md">
          {(
            [
              ['script', 'Script & Voice'],
              ['tech', 'Tech Setup'],
              ['beats', 'Beats & QC'],
            ] as Array<[InspectorTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === id
                  ? 'bg-[#1B2336] text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <a
          href={repoData.htmlUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          {repoData.fullName}
          <ExternalLink className="w-3 h-3" />
        </a>
      </div>

      {/* Panel Body */}
      <div className="flex-1 overflow-y-auto p-5 space-y-6">
        {activeTab === 'script' && (
          <>
            {/* GitHub Repository Loader */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100">
                  GitHub Repository Source
                </h2>
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span>{repoData.license}</span>
                  <span aria-hidden="true">·</span>
                  <span>{repoData.stars} stars</span>
                  <span aria-hidden="true">·</span>
                  <span>{repoData.language}</span>
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="url"
                  value={repoUrl}
                  onChange={(e) => onRepoUrlChange(e.target.value)}
                  placeholder="https://github.com/DashingMZA/sendcms"
                  className="flex-1 px-3 py-2 text-xs font-mono bg-[#0B0E14] border border-[#2A3347] rounded-md text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-[#FF6900]"
                />
                <button
                  type="button"
                  onClick={onFetchRepo}
                  disabled={isFetchingRepo}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-[#1B2336] hover:bg-[#242E46] disabled:opacity-50 text-slate-100 border border-[#2E3850] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isFetchingRepo ? 'animate-spin' : ''}`}
                  />
                  {isFetchingRepo ? 'Loading...' : 'Load Repo'}
                </button>
              </div>
            </section>

            {/* AI Script & Voice Controls */}
            <section className="space-y-3 pt-4 border-t border-[#232A3B]">
              <h2 className="text-sm font-semibold text-slate-100">
                Narration & Gemini TTS
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-400">
                    Demonstration Focus
                  </label>
                  <input
                    type="text"
                    value={focusPrompt}
                    onChange={(e) => onFocusPromptChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-[#2A3347] rounded-md text-slate-100 focus:outline-none focus:border-[#FF6900]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs text-slate-400">
                    Gemini TTS Voice
                  </label>
                  <select
                    value={voiceName}
                    onChange={(e) => onVoiceNameChange(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#0B0E14] border border-[#2A3347] rounded-md text-slate-100 focus:outline-none focus:border-[#FF6900]"
                  >
                    {VOICES.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={onRegenerateScript}
                  disabled={isGeneratingScript}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#1B2336] hover:bg-[#242E46] disabled:opacity-50 text-slate-100 border border-[#2E3850] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${isGeneratingScript ? 'animate-spin' : ''}`}
                  />
                  {isGeneratingScript ? 'Writing Script...' : 'Regenerate Script'}
                </button>

                <button
                  type="button"
                  onClick={onSynthesizeTts}
                  disabled={isSynthesizingTts}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#FF6900] hover:bg-[#e55e00] disabled:opacity-50 text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  {isSynthesizingTts ? 'Synthesizing WAV...' : 'Synthesize Voiceover'}
                </button>

                <span className="text-xs text-slate-400 font-mono tabular-nums ml-auto">
                  {totalWords} words · {wordsPerSec} wps
                </span>
              </div>
            </section>

            {/* Caption Chunks Cue Sheet */}
            <section className="space-y-3 pt-4 border-t border-[#232A3B]">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-slate-100">
                  Karaoke Caption Chunks
                </h2>
                <span className="text-xs text-slate-400">
                  Click timestamp to seek · edit text inline
                </span>
              </div>

              <div className="space-y-2">
                {beats.chunks.map((chunk: CaptionChunk) => {
                  const isActive =
                    currentTime >= chunk.t0 && currentTime <= chunk.t1;
                  return (
                    <div
                      key={chunk.id}
                      className={`flex items-center gap-3 px-3 py-2 rounded-md border transition-colors ${
                        isActive
                          ? 'bg-[#FF6900]/10 border-[#FF6900]/60'
                          : 'bg-[#0B0E14] border-[#202737]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSeek(chunk.t0)}
                        className="text-[11px] font-mono tabular-nums text-slate-400 hover:text-[#FF6900] whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {chunk.t0.toFixed(2)}s
                      </button>

                      <span className="text-[11px] uppercase tracking-wider text-slate-500 w-16 shrink-0">
                        {chunk.section}
                      </span>

                      <input
                        type="text"
                        value={chunk.words.map((w) => w.w).join(' ')}
                        onChange={(e) => onUpdateChunkText(chunk.id, e.target.value)}
                        className="flex-1 bg-transparent text-xs font-mono font-semibold text-slate-100 focus:outline-none"
                      />

                      <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                        {(chunk.t1 - chunk.t0).toFixed(2)}s
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}

        {activeTab === 'tech' && (
          <>
            {/* README Visual Sections */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-100">
                README Scroll Sections
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed">
                Toggle which technical setup and architecture blocks appear inside the scrolling Windows README frame.
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['architecture', 'Architecture Flow'],
                    ['quickStart', 'Quick Start Commands'],
                    ['techStack', 'Tech Stack Table'],
                    ['envVars', 'Environment Variables'],
                  ] as Array<[keyof typeof includeSections, string]>
                ).map(([key, label]) => (
                  <label
                    key={key}
                    className="flex items-center gap-2.5 px-3 py-2 bg-[#0B0E14] border border-[#232A3B] rounded-md text-xs text-slate-200 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={includeSections[key]}
                      onChange={() => onToggleSection(key)}
                      className="accent-[#FF6900]"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
            </section>

            {/* Key Features extracted from repo */}
            <section className="space-y-3 pt-4 border-t border-[#232A3B]">
              <h2 className="text-sm font-semibold text-slate-100">
                Key Features Highlighted
              </h2>
              <ul className="space-y-2">
                {repoData.features.map((feat, i) => (
                  <li
                    key={i}
                    className="text-xs text-slate-300 leading-relaxed flex items-start gap-2.5"
                  >
                    <span className="font-mono text-[#FF6900] text-[11px] mt-0.5 tabular-nums">
                      0{i + 1}
                    </span>
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Tech Stack Table */}
            <section className="space-y-3 pt-4 border-t border-[#232A3B]">
              <h2 className="text-sm font-semibold text-slate-100">
                Technical Stack
              </h2>
              <div className="border border-[#232A3B] rounded-md overflow-hidden">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#0E131E] border-b border-[#232A3B] text-slate-400">
                      <th className="px-3 py-2 font-medium">Layer</th>
                      <th className="px-3 py-2 font-medium">Technology</th>
                    </tr>
                  </thead>
                  <tbody>
                    {repoData.techStack.map((row) => (
                      <tr
                        key={row.layer}
                        className="border-b border-[#1D2332] last:border-b-0"
                      >
                        <td className="px-3 py-2 font-mono text-[#FF6900] whitespace-nowrap">
                          {row.layer}
                        </td>
                        <td className="px-3 py-2 text-slate-200">{row.tech}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Embed & Quick Start */}
            <section className="space-y-3 pt-4 border-t border-[#232A3B]">
              <h2 className="text-sm font-semibold text-slate-100">
                Embed & Setup Commands
              </h2>
              <pre className="p-3 bg-[#0B0E14] border border-[#232A3B] rounded-md text-[11px] font-mono text-sky-300 overflow-x-auto leading-relaxed">
                {repoData.embedSnippet}
              </pre>
              <pre className="p-3 bg-[#0B0E14] border border-[#232A3B] rounded-md text-[11px] font-mono text-emerald-300 overflow-x-auto leading-relaxed">
                {repoData.quickStart.join('\n')}
              </pre>
            </section>
          </>
        )}

        {activeTab === 'beats' && (
          <>
            {/* Automated QC Checklist */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Skill Specification Checklist
              </h2>
              <div className="space-y-2">
                {qcChecks.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 bg-[#0B0E14] border border-[#232A3B] rounded-md"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {item.pass ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                      )}
                      <span className="text-xs text-slate-200 truncate">
                        {item.label}
                      </span>
                    </div>
                    <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* beats.json Inspector */}
            <section className="space-y-3 pt-4 border-t border-[#232A3B]">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-slate-100">
                  beats.json Plan
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onCopyBeatsJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2336] hover:bg-[#242E46] text-slate-200 border border-[#2E3850] rounded-md transition-colors cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    {copiedBeats ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={onDownloadBeatsJson}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#1B2336] hover:bg-[#242E46] text-slate-200 border border-[#2E3850] rounded-md transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download
                  </button>
                </div>
              </div>

              <pre className="p-3 bg-[#0B0E14] border border-[#232A3B] rounded-md text-[11px] font-mono text-slate-300 overflow-auto max-h-[380px] leading-relaxed">
                {JSON.stringify(beats, null, 2)}
              </pre>
            </section>
          </>
        )}
      </div>
    </div>
  );
};
