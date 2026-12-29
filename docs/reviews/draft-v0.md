# Daily Brief × Study — Architecture & Design Proposal (Draft v0)

## 1. Context & Goal
Unify two existing GitHub Pages apps (`leeandlee0713/insight-board` and `leeandlee0713/etc-study`) into a single, zero-iframe React 19 + TypeScript + Vite 6 + Tailwind CSS v4 application deployed at `https://leeandlee0713.github.io/daily-brief-study/`, while keeping both original repositories untouched.

### Core Assets Inherited
- **From `insight-board` (1.69 MB)**:
  - Automated Node.js data collection pipeline (`collect.mjs`, `auto-copy.mjs`, `build-desk.mjs`, `fear-greed.mjs`, `ai-trends.mjs`, `review-issues.mjs`, `check-data.mjs`, `slop-audit.mjs`) + GitHub Actions workflow (`update.yml`, every 6h).
  - JSON datasets: `today.json`, `market.json`, `briefing.json`, `desk.json`, `issues.json`, `fear-greed.json`, `ai-trends.json`, `editorial.json`, `events.json`, `explain.json`, `facts.json`, `status.json`.
  - **Known Critical Defect**: `today.json` (`generated_at: 2026-12-28T22:27Z`, "코스피 하락 마감 -1.61%") can contradict `market.json` (`updatedAt: 2026-12-29T07:05Z`, `^KS11 +1.93%`) when `auto-copy.mjs` fails/skips or uses stale news while `market.json` updates.
- **From `etc-study` (17.62 MB)**:
  - 10 study domains (`korean`, `english`, `history`, `philosophy`, `business`, `science`, `music`, `art`, `film`, `architecture`), 7,427 study cards (`Topic`), 11,745 quiz questions (`Question`), TOEIC LC/RC, curated articles, personal vocabulary, and ~15MB WebP artwork media in `public/`.
  - Existing localStorage store (`etc-study:v1`) with basic 3-step review (`1/3/7d`), mastery count (`>=2`), bookmarks, archives, and PIN lock.

## 2. Proposed Architecture (Draft v0)
- **Single SPA**: React 19 + Vite 6 + TypeScript + Tailwind v4. Hash routing (`#/briefing`, `#/briefing/market`, `#/briefing/policy`, `#/briefing/ai`, `#/study`, `#/study/review`, `#/study/:subject`) so GitHub Pages subpath `/daily-brief-study/` works with zero 404s.
- **Code Splitting & Performance**:
  - Briefing JSONs fetched on-demand from `public/data/*.json` (updated by GitHub Actions).
  - Study data (`src/data/*`) lazy-loaded per subject (`import('./data/korean')`, etc.) OR split into subject chunks + lightweight search/SRS index manifest generated at build time so initial bundle for Briefing tab stays tiny (<150 KB gzipped) and Study tab only loads the active subject!
- **Unified Design System (Black-White Polarity)**:
  - Single semantic CSS variable layer (`--bg-canvas`, `--bg-surface`, `--bg-elevated`, `--ink-primary`, `--ink-secondary`, `--ink-muted`, `--border-hairline`, `--border-strong`, `--accent`, `--accent-soft`, `--on-accent`, `--up`, `--down`).
  - `html[data-polarity="obsidian"]` for **데일리 브리핑** (`#07090f` obsidian canvas, `#111522` surface, `#f1f3f7` ink, `#f3c77a` champagne gold accent, Korean market colors `#fd616a` up / `#6da8ff` down).
  - `html[data-polarity="paper"]` for **데일리 스터디** (`#fafaf8` crisp paper white canvas, `#ffffff` surface, `#141413` ink, subject-tinted restrained accent or `#1d4ed8` editorial ink accent, zero neon/purple slop).
  - Shared typography: `Pretendard Variable` (UI & body, 16px floor, `word-break: keep-all`), `MaruBuri` (editorial display headings), `JetBrains Mono` (`tabular-nums lining-nums` for quotes, deltas, SRS stats).
  - Shared Masthead (single header across both tabs) + Mobile Bottom Dock (360–420px safe-area aware, `0px` horizontal overflow, single document scroll).
- **Headline-Market Timestamp Reconciliation**:
  1. Pipeline: `auto-copy.mjs` receives `market.updatedAt` and `marketTime` per index, embeds `market_as_of` and `quote_snapshot` inside `today.json`, and ALWAYS falls back to `ruleHeadline(lines)` when Gemini fails or `directionOK()` rejects — never leaving yesterday's contradictory headline. Add `sync-check` gate in `check-data.mjs` that fails/regenerates if `today.json` is older than `market.json` by > 2h or contradicts any major index sign.
  2. Frontend: `reconcileBriefingHeadline(today, market)` runs on load — if `today.generated_at` predates `market.updatedAt` or direction contradicts live `market.quotes`, automatically synthesizes a verified market-aligned summary and displays an explicit timestamp badge (`시세 기준 HH:MM KST · 브리핑 기준 HH:MM KST`).
- **SRS & Briefing-Study Bridge**:
  - Upgrade review engine to SM-2 / Leitner hybrid with 4 rating buttons (`다시 / 어려움 / 보통 / 쉬움`) + auto-queue from wrong quiz answers + manual "복습 큐 추가" on any study card.
  - Front-and-center Study Dashboard: **오늘의 복습 큐** (due count + immediate session), **약점 클리닉** (lowest accuracy groups + 1-click 5-question clinic), **마스터리 진도** (10-subject grid), **브리핑-학습 연계** (deterministic keyword/entity matcher linking `desk.json` & `today.json` to relevant `etc-study` cards across `business`, `philosophy`, `history`, `science`, `korean`, `english`).

## 3. Questions for Cross-Review (Claude & Codex)
Please critically review this v0 architecture and provide concrete, actionable critiques and improvements on:
1. Architecture & Code-Splitting (how to avoid bundling 15MB of TS study data into the initial JS chunk while keeping SRS/search/bridge fast).
2. Black/White Polarity Design System (contrast ratios, theme flash prevention, subject accent harmony on crisp paper white, anti-slop discipline).
3. Data Pipeline & Headline-Market Timestamp Consistency (edge cases: weekend/holiday market close, KST vs UTC, partial fetch failures, Actions commit loop).
4. Spaced Repetition (SRS) UX & Data Model (localStorage migration from `etc-study:v1`, quota safety, SM-2 vs Leitner simplicity, Briefing-Study bridge precision).
5. Mobile (360–420px) & Accessibility Edge Cases (horizontal overflow traps, sticky masthead + bottom dock height budget, keyboard/screen-reader support).
