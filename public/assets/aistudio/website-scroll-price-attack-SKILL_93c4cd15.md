---
name: website-scroll-price-attack
description: Make a SHORT (about 15-30s) vertical promo reel for a free open-source alternative to a paid tool in the Open Suite style - an ease-in-out scroll down the dark README inside a Windows-style app window, huge box-less condensed ALL-CAPS captions (white + orange) where the orange follows the spoken word, a price-attack hook, a fast feature list, and a "link is in the caption" CTA. Works with any agent (Claude, Muse, Gemini, GPT, local) that can run Python/Node + ffmpeg + a TTS engine.
---

# website-scroll-price-attack (v2 - measured from the real video)

Reference file: `Ref-Video-2-OpenSuite.mp4`. Measured: **1440x2560**, 30 fps,
AV1 video + AAC audio, **18.60 s** (558 frames). Captions end at 18.3 s.
(REF) = read from that file frame by frame. (UNVERIFIED) = could not be checked
without listening (voice character, absence of music/SFX). Treat as defaults.

**Big correction to v1:** the reference is **18.6 s, not 45-75 s**. It is the fastest of the three
styles (about 2.8 spoken words/s). Do not pad it. Scale length with features, see section 8.

## 0. Agent compatibility (read first)

Tool-neutral. You need four capabilities. Use whatever your agent has:

| Need | Any of |
|---|---|
| Script, chunking, facts | the agent (LLM) |
| Voice (TTS) | Muse TTS, Gemini TTS, ElevenLabs, OpenAI TTS, Azure, Edge-TTS, Piper. One file per caption chunk |
| README page image | Playwright/Puppeteer full-page screenshot of the repo README (dark mode), zoomed (section 3) |
| Frames + assembly | `ffmpeg` (required) + Pillow / HTML-canvas / Skia for window chrome, background, captions |

Rules for any agent:
- Work from one `beats.json` (section 9) so another agent can resume.
- Do not depend on one vendor's tool names. Describe the step, then use the tool you have.
- If a capability is missing (no TTS, no ffmpeg), say so and stop. Never fake audio.

## 1. Concept

Price first, then the alternative, then features, then the link. The page scroll is
motion and proof; the captions carry the message. No presenter, no terminal, no live demo,
no separate end card, no on-screen pill, no on-screen URL.
Story order: **price-attack hook -> "X is a free open-source alternative to <rival>, built on
<trusted base>" -> fast feature list -> "zero license gates" -> "the link is in the caption".**

## 2. Layout (REF; px at 1440x2560, also % so it scales)

| Element | Position | Look |
|---|---|---|
| Background | full frame | Near-black navy `~#06060E` with faint wavy topographic contour lines (thin, low-contrast white/blue) and sparse tiny teal/green particle dots. Static |
| App window | x 9%-91% (`~x 130-1310`), y 9.5%-90.6% (`~y 243-2320`) | **Windows-style** chrome (NOT macOS): small app icon at top-left, minimise / maximise / close glyphs at top-right, dark title bar (~3% tall), thin 1 px border, small corner radius. Body = GitHub dark README |
| Caption | centred, **vertical centre at y 64.5% (`~y 1650`)** FIXED | Section 4. Overlaps the window on purpose |
| Header / badge pill / bottom pill | none | v1 was right: no persistent pill, no header |

The caption does not move; the page scrolls under it.

## 3. README scroll (REF)

**Not linear.** It is an ease-in-out scroll with a stationary start:

- 0.0-2.2 s: page is still (top of README: logo, title, badges, install line).
- 2.2-18.4 s: smooth accelerate then decelerate. Peak speed about 650-860 px/s (1440 px wide)
  around 10-12 s, then slows to ~0 at 18.4 s. Total travel about **5,700 px** at 1440 wide.
- Cumulative scroll offset measured (px from the page start), +-10%:

| t (s) | 2.2 | 3 | 4 | 6 | 8 | 10 | 12 | 14 | 16 | 18 | 18.6 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| offset | 0 | 40 | 166 | 638 | 1446 | 2524 | 3816 | 4764 | 5382 | 5682 | 5700 |

Interpolate these keyframes with a smooth curve (monotone cubic / smoothstep between points).
Fallback if you only have a formula: `offset = 5700 * smoothstep((t-2.2)/16.2)`
(a bit slower at the peak than the REF).

- Sections that pass by (REF): hero/logo and badges, one-command install line, dashboard
  screenshot, "Free and open source" with foundation logos, "Why we built it", "What it is",
  "See it in action" (two screenshots), "Help build", "Roadmap", "Scanning and detection",
  "Highlights". So the README must be at least ~5,700 px tall at this scale.
- The README is rendered zoomed (about 1.4-1.5x): paragraph text is roughly 40 px, semi-legible
  behind captions. Not tiny like the Edge0 style. Use the repo's REAL README.
- Never loop or jump. If the page is shorter, scale the keyframe offsets down.

## 4. Captions (REF) - the signature

**No box.** Words sit directly on the page.

**Chunking:** 2-4 words per chunk, **one line** (never 2-3 lines; v1 was wrong). Chunk
swaps are instant (pop, <= 0.1 s). Widths stay within x 229-1210 (about 68% of frame).

**Style:** very heavy condensed ALL-CAPS display font (Bebas Neue / Anton / League Gothic
are the closest, UNVERIFIED), about 105-115 px at 1440 (cap height ~75 px),
slight letter-spacing. White words: white fill, thick black stroke (~8-10 px) and soft
black drop shadow. **Orange words: solid `#FF6900`** (v1's "gradient" was wrong, fill is flat)
with the same dark stroke and a faint orange glow.

**Karaoke behaviour (same engine as Edge0, orange instead of yellow):**
1. The currently spoken word is orange. The orange moves word by word as they are spoken.
2. Other words stay white (no grey "unspoken" state in this style).
3. The last word stays orange during the hold, until the next chunk.
4. Punctuation stays attached to the word ("PROXIES.", "INTRUDER,").

Word cue table (REF, seconds, measured at 10 fps from orange-word position; +-0.1 s).
`|` separates words; the number is when that word turns orange.

```
 0.0  STOP 0.0 | PAYING 0.7 | HUNDREDS 0.9
 1.3  OF 1.3 | DOLLARS 1.4 | EVERY 1.7
 2.0  YEAR 2.0 | FOR 2.3 | PROPRIETARY 2.4          (hold to 2.8)
 2.9  WEB 2.9 | SECURITY 3.2 | PROXIES. 3.6         (hold to 4.5)
 4.6  OPEN 4.6 | SUITE 4.9 | IS 5.2                  (hold to 5.4)
 5.5  A 5.5 | FREE, 5.6 | OPEN-SOURCE 5.9             (hold to 6.4)
 6.5  ALTERNATIVE 6.5 | TO 6.9 | BURP 7.2
 7.4  SUITE 7.4 | BUILT 7.7 | ON 8.1
 8.4  THE 8.4 | OWASP 8.5 | ZAP 8.9
 9.1  ENGINE. 9.1 | IT 9.8 | GIVES 10.1
10.3  YOU 10.3 | AN 10.4 | INTERCEPTING 10.5         (hold to 11.0)
11.1  PROXY, 11.1 | REPEATER, 11.8 | INTRUDER, 12.5  (hold to 13.0)
13.1  COLLABORATOR, 13.1 | AND 13.7 | AN 14.2
14.3  AUTOMATED 14.3 | VULNERABILITY 14.7 | SCANNER 15.3   (hold to 15.6)
15.7  WITH 15.7 | ZERO 15.9 | LICENSE 16.2
16.6  GATES. 16.6 | THE 17.4 | LINK 17.5
17.7  IS 17.7 | IN 17.8 | THE 17.9
18.0  CAPTION 18.0                                   (ends 18.3; 18.3-18.6 no caption)
```

Note the grammar: the sentence continues across chunks. Chunk breaks fall at natural
breath points, not at sentence ends.

## 5. Master timeline (REF, 18.6 s)

| Time (s) | Section | Voice (reconstructed from captions) | Share |
|---|---|---|---|
| 0.0-4.5 | Price-attack hook | "Stop paying hundreds of dollars every year for proprietary web security proxies." | 24% |
| 4.6-9.0 | Intro | "Open Suite is a free, open-source alternative to Burp Suite built on the OWASP ZAP engine." | 24% |
| 9.1-16.5 | Feature list (core) | "It gives you an intercepting proxy, repeater, intruder, collaborator, and an automated vulnerability scanner with zero license gates." | 40% |
| 16.6-18.3 | CTA | "The link is in the caption." | 10% |
| 18.3-18.6 | Tail | silence | 2% |

51 spoken words in ~18.3 s = **2.8 words/s (~165 wpm)**. Fast, flat, synthetic male
English (UNVERIFIED). One feature = about 0.6-1.0 s of voice; features are listed, not explained.

Proof is implied: "free, open-source", "built on <trusted engine>", "zero license gates".
No star count, no licence name, no download number is spoken or shown in this reference.

## 6. Voice and audio

- Voice (UNVERIFIED): flat, fast, male, synthetic English. Muse speed 120-130 as before, or
  nearest voice, tuned so the track lands at 2.6-3.0 words/s.
- One TTS file per caption chunk. Measure the real durations and rebuild `beats.json`
  timings from them. Never guess seconds.
- If the engine returns word timestamps, drive the orange follower from them. Else split a
  chunk's duration by syllable weight, not equal words.
- Mix (REF): peak -1.5 dBFS, mean about -16.8 dB. No music (UNVERIFIED).

## 7. Facts and honesty

- The hook names the paid CATEGORY ("proprietary web security proxies"), no invented price.
  "Hundreds of dollars" is in the reference; only say it if you can source it. Else write
  "stop paying for <paid category>" with no number.
- Name a rival brand only if the README itself names it (REF: README names Burp Suite).
- State the trusted base only if the README names it (REF: OWASP ZAP).
- Every feature in the list must come from the README. Never invent features.
- Stars, licence: verify via GitHub API before saying them. (Not used in the reference.)
- Never read out install commands, never show a terminal, never show a URL.

## 8. Adapting to any repo

1. Fetch real facts (GitHub API + README): name, paid category, named rival, trusted base,
   features, licence.
2. Script, in this order and proportion: hook 24% | intro 24% | features 40% | CTA 10% | tail 2%.
3. Length rule: base 18.6 s for 5 features. Add about 1 s per extra feature (more than 8
   features gets tiring). Keep 2.6-3.0 words/s. Hard cap about 35 s.
4. Hook: "Stop paying <amount if sourced> every year for <paid category>."
5. Intro: "<Name> is a free, open-source alternative to <rival> built on <base>."
6. Features: "It gives you A, B, C, D, and an E with <differentiator>." One feature per chunk or
   per 1-2 chunks. Put the strongest or most unusual feature last.
7. CTA: "The link is in the caption." (If the user wants comment-gating instead, use the Edge0
   skill's pill and "Comment WORD" ending.)
8. Orange words follow speech automatically; do not hand-pick keywords.

## 9. beats.json (shared plan for all agents)

```json
{
  "repo": "owner/name", "app": "Name", "paid_category": "web security proxies",
  "size": [1440, 2560], "fps": 30, "duration": 18.6,
  "scroll_keyframes": [[2.2,0],[3,40],[4,166],[6,638],[8,1446],[10,2524],[12,3816],[14,4764],[16,5382],[18,5682],[18.6,5700]],
  "caption": {"y_center": 1650, "color_white": "#FFFFFF", "color_accent": "#FF6900", "box": false},
  "chunks": [
    {"t0": 0.0, "t1": 1.2, "audio": "c01.wav",
     "words": [{"w": "STOP", "t": 0.0}, {"w": "PAYING", "t": 0.7}, {"w": "HUNDREDS", "t": 0.9}]}
  ]
}
```

## 10. Assembly (ffmpeg, any agent)

Render per-frame (Python/Pillow or canvas) because the scroll is non-linear:

```python
import numpy as np
kf = np.array(beats["scroll_keyframes"])            # [[t, offset], ...]
off = lambda t: float(np.interp(t, kf[:,0], kf[:,1]))   # then smooth with a cubic/PCHIP
# for each frame n: t=n/30; page.crop((0, off(t), W, off(t)+H)) -> paste into the window
```

Layers per frame: background + contour lines -> window chrome -> cropped README -> caption
(alpha PNG). Then:

```bash
ffmpeg -framerate 30 -i frames/%05d.png -i voice.wav \
  -c:v libx264 -pix_fmt yuv420p -crf 18 -c:a aac -b:a 192k -shortest -movflags +faststart out.mp4
```

Native size is 1440x2560. 1080x1920 is fine for upload: scale everything by 0.75.
(The reference is AV1; deliver h264 + AAC for compatibility.)

## 11. QC checklist (before delivery)

- [ ] Duration 15-35 s, last caption ends ~0.3 s before the end, no pill, no URL
- [ ] Window is Windows-style, centred with ~9% side margins, background has contour lines
- [ ] Page still for the first ~2 s, then ease-in-out; no linear scroll, no jumps
- [ ] Caption: one line, no box, fixed y 64.5%, thick black stroke, nothing clipped
- [ ] Orange follows the spoken word; all other words white; punctuation attached
- [ ] Longest chunk fits inside 68% of the width (ALL-CAPS overflows easily)
- [ ] Hook names a category, any rival/base/feature is from the README
- [ ] Frames checked: 0.5 s, 4 s, 9 s, 12 s, 15 s, 18 s
- [ ] Delivery note: voice is synthetic, README is a captured screenshot

## 12. Leave out

Invented prices, rival brands not in the README, install commands, terminal, star-count
inflation, a presenter, a box behind captions, a pill, a visible link.

## 13. Inputs / outputs

Inputs: repo URL (owner/name); optional paid category / rival override.
Outputs: `out.mp4`, `beats.json`, and this skill file updated if the style changed.
