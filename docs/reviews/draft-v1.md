# Daily Brief × Study — Architecture & Design Specification (Draft v1)

> Incorporates Round 1 independent reviews from Claude CLI and Codex CLI.

## 1. Architecture, Routing & Asset Splitting
- **Single SPA (Zero Iframes)**: React 19 + TypeScript + Vite 6 + Tailwind CSS v4 (`base: '/daily-brief-study/'`). All static/data/media fetches use `${import.meta.env.BASE_URL}...`.
- **Hash Routing + Anchor Safety**:
  - Routes: `#/briefing` (default), `#/briefing/market`, `#/briefing/policy`, `#/briefing/ai`, `#/study`, `#/study/review`, `#/study/clinic`, `#/study/:subject`.
  - Skip-to-content link uses `onClick` -> `mainRef.current?.focus()` (never `#main` hash collision).
  - Route change updates `document.title`, moves focus to the view's `<h1>` (`tabIndex={-1}`), and resets scroll cleanly.
- **Build-Time Study Data Pipeline (`scripts/build-study-data.ts`)**:
  - Compiles `etc-study`'s 10-subject TypeScript sources into static JSON under `public/study/`:
    - `public/study/manifest.json` (~15KB): subject metadata, exact card/question counts, chunk hashes, and a compact bridge index.
    - `public/study/subjects/<subject>.topics.json` & `<subject>.questions.json` (lazy-fetched on demand via `fetch` + `JSON.parse` + in-memory cache).
    - `public/study/bridge-index.json`: precomputed lightweight index (`{id, subject, section, title, tags, keywords}`) for deterministic Briefing-Study linking.
  - **Stable IDs**: Preserves all existing `etc-study` `topic.id` and `question.id` verbatim (with CI uniqueness check) so v1 migration is 1:1 lossless!
  - **Media**: Copies `etc-study/public/*.webp` & `public/media/*` into `public/` with explicit `loading="lazy" decoding="async"`, `max-width: 100%`, and `BASE_URL` prefixing.
  - **Performance Budget**: Briefing initial JS ≤ 150KB gzip, 0 study JSON requests on Briefing tab, 0 inactive subject image requests.

## 2. Black-White Polarity Design System & Anti-Slop Rules
- **FOUC Prevention**: Inline `<script>` in `index.html` `<head>` parses `location.hash` before first paint, sets `document.documentElement.dataset.polarity = isStudy ? 'paper' : 'obsidian'`, sets `color-scheme`, and updates `<meta name="theme-color">`.
- **Unified Semantic Token Layer** (`src/styles/tokens.css`):
  - **Obsidian (`[data-polarity="obsidian"]` — 데일리 브리핑)**:
    - `--bg-canvas: #07090f`, `--bg-sunk: #0c1019`, `--bg-surface: #111522`, `--bg-elevated: #182032`
    - `--ink-primary: #f1f3f7` (17.8:1), `--ink-secondary: #bec7d6` (11.2:1), `--ink-muted: #94a0b8` (6.8:1)
    - `--border-hairline: rgba(255,255,255,0.10)`, `--border-strong: rgba(255,255,255,0.22)`
    - `--accent: #f3c77a` (12.7:1 on canvas), `--on-accent: #07090f`
    - `--up: #fd616a` (6.1:1), `--down: #6da8ff` (7.6:1), `--danger: #ff7b72`, `--flat: #94a0b8`
  - **Crisp Paper White (`[data-polarity="paper"]` — 데일리 스터디)**:
    - `--bg-canvas: #fafaf8`, `--bg-sunk: #f3f2ee`, `--bg-surface: #ffffff`, `--bg-elevated: #f6f5f1`
    - `--ink-primary: #141413` (17.9:1), `--ink-secondary: #4a4a46` (8.5:1), `--ink-muted: #666660` (5.4:1)
    - `--border-hairline: rgba(20,20,19,0.12)`, `--border-strong: rgba(20,20,19,0.28)`
    - `--accent: #1d4ed8` (6.4:1 on canvas), `--on-accent: #ffffff`
    - `--up: #b91c1c` (6.4:1), `--down: #1d4ed8` (6.4:1), `--danger: #b91c1c`, `--ok: #15803d` (5.0:1)
  - **Subject Accent Discipline**: Primary CTA/links stay unified `--accent` (`#1d4ed8`). Subject colors are strictly limited to 3px left accent bars, subtle tinted pill backgrounds (`--subject-soft`), and small icons; text on paper is ALWAYS `--ink-primary` or `--ink-secondary`.
  - **Direction + Accessibility**: Every market delta pairs color + symbol + U+2212 minus (`▲ +1.93%`, `▼ −1.61%`, `— 0.00%`) plus `sr-only` Korean direction label.
  - **Typography**: `Pretendard Variable` (dynamic subset, `font-display: swap`, `font-feature-settings: "tnum" 1, "lnum" 1` for tabular figures), `MaruBuri` (display headings with `clamp()`). No decorative purple gradients, no glassmorphism, no heading emojis. Automated `scripts/slop-audit.mjs` checks built CSS.

## 3. Data Pipeline & Headline-Market Consistency
- **Independent Self-Contained Pipeline** in `daily-brief-study`:
  - Inherits `insight-board`'s Node.js collectors (`collect.mjs`, `auto-copy.mjs`, `build-desk.mjs`, `fear-greed.mjs`, `ai-trends.mjs`, `review-issues.mjs`) under `scripts/pipeline/`, outputting to `public/data/`.
  - **Cron Schedule (`.github/workflows/update.yml`)**:
    - `40 6 * * 1-5` (15:40 KST, post-KRX close)
    - `30 21 * * 1-5` (06:30 KST, post-US close)
    - `17 */6 * * *` (news/trends refresh)
    - Concurrency group `data-update`, `[skip ci]` on data-only commits or direct `deploy-pages` job chain so Pages updates cleanly without commit loops.
- **Quote & Session Contract**:
  - Each quote carries `tradingDate` (exchange-local YYYY-MM-DD), `exchangeTimeZone`, `session` (`pre | open | closed`), `marketTime` (UTC ISO), `fetchedAt` (UTC ISO), `status` (`valid | stale | missing`).
  - `today.json` embeds `build_id`, `market_as_of`, `quote_snapshot` (key indices + tradingDate + session + changePct), and `headline_mode` (`editorial | rule | market_fact`).
  - **Direction & Session Validation (`check-data.mjs`)**:
    - Only flags contradiction when a headline explicitly names an index AND matches its `tradingDate` (or claims "오늘/마감" while `session === 'closed'` on same tradingDate) AND contradicts `changePct` outside a `±0.05%` flat band.
    - "마감" wording is only allowed when `session === 'closed'`.
    - When Gemini fails or validation rejects, `auto-copy.mjs` deterministically writes `ruleHeadline(lines)` grounded in current `market.json` so yesterday's contradictory headline NEVER persists.
  - **Atomic Snapshot Manifest**: `public/data/manifest.json` holds `{ build_id, updated_at, files: { ... } }`. Frontend fetches `manifest.json?t=<minute>` first, then fetches each JSON with `?v=${build_id}` to prevent CDN mixed-version reads.
  - **Frontend Reconciliation (`reconcileBriefingHeadline`)**:
    - NEVER fabricates narrative news prose on the client.
    - If `today.json` contradicts `market.json` on the same index/session OR `today.market_as_of` lags `market.updatedAt` with sign flip: displays a verified numeric market fact bar (`코스피 5,238.44 ▲ +1.93% · 12/29 15:30 KST`) with explicit `시세 기준` vs `브리핑 기준` badges and marks the narrative headline as `이전 세션 브리핑 (갱신 대기)`.

## 4. SRS Engine, Storage & Briefing-Study Bridge
- **Same-Origin Safe Storage**:
  - Namespace: `dbs:v2:state` (lightweight settings, active prefs, bookmarks, streak, daily goal, migration flag) + `dbs:v2:srs` (compact map `{ [cardId]: { s: subjectId, d: dueEpochDay, i: intervalDays, e: ease, r: reps, l: lapses, k: 'card'|'q' } }`) + `dbs:v2:log` (ring buffer capped at 500 recent quiz results).
  - Read-only idempotent one-time migration from `etc-study:v1` (NEVER modifies or deletes `etc-study:v1`).
  - Full JSON export/import backup & restore, plus `storage` event cross-tab sync and `QuotaExceededError` graceful log trimming.
- **Deterministic SM-2 SRS Algorithm** (single clear model, no ambiguous hybrid):
  - **Study Cards (`Topic`)**: 4 explicit rating buttons (`다시 1일` / `어려움 ×1.2` / `보통 ×ease` / `쉬움 ×ease×1.3`), keyboard `Space` to reveal answer/explanation, `1–4` to rate.
  - **Quiz Questions (`Question`)**: Automatic rating on submission (wrong → `Again` / reset to due tomorrow, correct with hint → `Hard`, correct → `Good`) so quiz flow stays crisp without extra clicks.
  - **Day Boundary & Queue Cap**: KST 04:00 day rollover; daily review cap (default 60, configurable) to prevent backlog burnout.
  - **Weakness Clinic**: Ranks groups by Wilson-smoothed / sample-weighted error rate (requiring `>= 3` attempts before ranking as primary weakness; shows "표본 부족 — 기초 진단 퀴즈 시작" if fewer).
  - **Briefing-Study Bridge**: Pre-indexed curated concept dictionary (40+ economic/geopolitical/AI/philosophical/historical/scientific entities with aliases & stopwords) matching `desk.json` + `today.json` against `bridge-index.json`. Shows up to 3 linked study cards per briefing topic with explicit match reason (`연결 근거: 기준금리 · 통화정책`). Clicking opens the card in Study tab without auto-polluting the SRS queue (user explicitly clicks "복습 큐에 추가" if desired).

## 5. Mobile (360–420px) & Accessibility Contract
- **Viewport Budget**: Sticky masthead `52px` (single row: Brand + Obsidian/Paper Mode Segmented Switch + compact status/settings), Mobile Bottom Dock `56px + env(safe-area-inset-bottom)` (`<nav aria-label="주요 메뉴">`, 44px+ touch targets, `aria-current="page"`). Auto-hide dock when virtual keyboard opens (`visualViewport` height drop > 25%) or inside active SRS rating bar so buttons never overlap.
- **Zero Horizontal Overflow**: `overflow-x: clip` (never `hidden` on body so `position: sticky` works), `min-width: 0` on all flex children, `minmax(0, 1fr)` on grid tracks, `word-break: keep-all; overflow-wrap: anywhere` on long strings/URLs, tables wrapped in `overflow-x: auto` containers.
- **Automated Verification**: Playwright test suite checking `360px`, `390px`, `420px`, `1280px` across all routes for `scrollWidth <= clientWidth`, contrast token check, keyboard navigation, and zero console errors.
