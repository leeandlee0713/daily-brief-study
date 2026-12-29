# Daily Brief × Study — 아키텍처 교차 검토 로그 (Claude CLI ↔ Codex CLI)

본 문서는 `leeandlee0713/daily-brief-study` 구현 전, 로컬 **Claude CLI**(`claude 2.1.346`)와 **Codex CLI**(`codex-cli 0.177.3`)를 활용해 **총 2라운드(독립 비판 → Draft v1 통합 → 상호 교차 비판 → 최종 합의 v2)**로 수행한 아키텍처·디자인 시스템·데이터 파이프라인·SRS UX·모바일 접근성 검토 로그와 최종 반영 내역을 정리한 기록입니다.

- 원문 로그 파일:
  - 초안 v0: `docs/reviews/draft-v0.md`
  - Round 1 (Claude 독립 검토): `docs/reviews/round1-claude.md`
  - Round 1 (Codex 독립 검토): `docs/reviews/round1-codex.md`
  - 개정안 v1: `docs/reviews/draft-v1.md`
  - Round 2 (Claude 상호 비판): `docs/reviews/round2-claude.md`
  - Round 2 (Codex 상호 비판): `docs/reviews/round2-codex.md`

---

## 1. Round 1 요약 (독립 비판 — Draft v0 대상)

| 영역 | Claude CLI 핵심 지적 | Codex CLI 핵심 지적 |
|---|---|---|
| **동일 출처 저장소** | `[CRITICAL]` `leeandlee0713.github.io` 동일 출처로 `etc-study:v1` localStorage 공유 → `dbs:v2:*` 네임스페이스 분리 및 원본 읽기 전용 마이그레이션 필수 | `[CRITICAL]` `etc-study:v1` 직접 수정 시 원본 서비스 오염 위험 → 읽기 전용·멱등 마이그레이션·완료 플래그·JSON 백업 필수 |
| **번들 & 코드 분할** | `[HIGH]` TS 모듈 직접 `import()` 대신 빌드 시 과목별 JSON 분할 + 전역 매니페스트로 브리핑 초기 번들 최소화 | `[CRITICAL]` `data/index.ts` 정적 재수출 차단, `public/study/` 분할, `import.meta.env.BASE_URL` 통일, 청크 실패 1회 새로고침 가드 |
| **흑/백 극성 디자인** | `[HIGH]` `<head>` 인라인 스크립트로 FOUC 방지, 대비 4.5:1/3:1 검증, 상승·하락 기호+U+2212 병기, 과목색은 장식 바/칩으로만 제한 | `[HIGH]` 테마별 `--up`/`--down` 분리, `#1d4ed8` 공통 액션 유지, `<head>` 초기 극성 결정으로 번쩍임 차단 |
| **시세·헤드라인 정합성** | `[CRITICAL]` 단순 `generated_at` vs `updatedAt` 2시간 비교는 주말/세션 차이 오탐 → 거래일(`tradingDate`)·장상태(`session`) 기준 비교, KRX/US 마감 cron 정렬, 클라이언트 서술문 합성 금지 | `[CRITICAL]` 지수별 Quote 계약(`tradingDate`, `session`, `status`), 언급된 지수만 방향 검사, ±0.05% 보합 구간, 스냅샷 원자성 |
| **SRS & 브리핑 연계** | `[HIGH]` SM-2 단일 확정, KST 04:00 일자 경계, 일일 복습 상한, 브리핑-학습 연계는 파이프라인 사전 계산 | `[HIGH]` 결정론적 간격 계산 필드(`algorithmVersion`, `lastReviewedAt`) 명시, 표본 편향 방지, 연계 카드 열람만으로 큐 자동 오염 금지 |
| **모바일·접근성** | `[HIGH]` 360×640 화면 높이 예산(마스트헤드+Dock), `overflow-x: clip`, `overflow-wrap: anywhere`, 라우트 이동 시 `h1` 포커스, 44px 터치 영역 | `[HIGH]` `min-width: 0`, `minmax(0, 1fr)`, `scroll-padding-top/bottom`, 320~420px + 키보드 탐색 + `aria-live="polite"` |

---

## 2. Round 2 요약 (상호 비판 — Draft v1 및 상대방 Round 1 평가)

| 쟁점 | Claude R2 의견 | Codex R2 의견 | 최종 합의 (v2 반영) |
|---|---|---|---|
| **브리핑-학습 연계 요청 예산** | `[CRITICAL]` 브리핑 화면에서 `bridge-index.json`을 fetch하면 "학습 JSON 요청 0건" 약속 위반 → 파이프라인에서 `relatedCards`(최대 3개) 사전 계산 | `[CRITICAL]` 동일 지적. 브리핑 데이터에 `{id, subject, title, reason}`만 포함하고 카드 클릭 시 해당 과목 JSON 최초 로드 | **채택**: 빌드/파이프라인에서 `relatedCards` 사전 계산하여 `briefing-bundle.json`에 내장. 브리핑 탭 학습 요청 **0건** 달성 |
| **원자적 브리핑 배포** | `snapshots/` 폴더 누적은 Pages 아티팩트 배포에서 과잉 → 단일 `briefing-bundle.json` 통합 또는 `build_id` 본문 검증 | 파일별 캐시 혼합 방지가 핵심. 필수 파일의 `build_id` 일치 검증 후 일괄 상태 교체 | **채택**: 모든 브리핑 데이터를 단일 원자적 `public/data/briefing-bundle.json` (`build_id` 포함)으로 번들링 → CDN 혼합 가능성 0% + HTTP 1회 |
| **누적 약점 통계 vs 링버퍼** | `[HIGH]` 500건 링버퍼만 쓰면 약점 순위 표본이 잘림 → `dbs:v2:stats` 누적 카운터 분리 | `[HIGH]` 초기엔 최근 시도 수·오답 수·오답률 투명 표시가 우선 | **채택**: `dbs:v2:stats` 누적 그룹 카운터 분리 + 최소 표본(3회) 표시 및 투명 오답률 표기 |
| **헤더 극성 스위치** | `[HIGH]` 라우트 기반 극성과 별도 테마 토글은 모순 → 헤더는 "브리핑 \| 스터디" 탭 전환만 담당 | 단일 SPA 탭 구조 유지에 동의 | **채택**: 마스트헤드 스위치는 "데일리 브리핑 \| 데일리 스터디" 탭 전환 단일 역할 |
| **Paper 테마 색상 분리** | `[MEDIUM]` Paper 테마 `--down`과 `--accent`가 `#1d4ed8`으로 동일 → 하락 수치가 링크처럼 보임 | 테마별 상승·하락 색 분리 필수 | **채택**: Paper `--accent: #1d4ed8`, `--down: #0369a1`, `--up: #b91c1c`, `--danger: #dc2626` 분리 |
| **SRS 키 충돌 및 다중 탭** | `${subject}:${id}` 키 필요, v1은 localStorage + 쓰기 디바운스로 충분 | `${kind}:${subject}:${id}`로 카드/문항 충돌까지 방지, 저장 직전 최신 상태 재병합 | **채택**: `StudyKey = "${kind}:${subject}:${id}"`, 수정형 SM-2(`algorithmVersion: 2`) 수식 고정, 저장 전 최신 localStorage 재병합 + JSON 백업/복원 |
| **CI/CD 워크플로** | 단일 워크플로(수집 → 검증 → 빌드 → `deploy-pages`), 커밋 루프 제거 | 수집 실패 시 직전 정상 배포 유지 | **채택**: `.github/workflows/deploy-and-update.yml` 단일 워크플로(`concurrency`, 스케줄 + push + 수동 실행 → `deploy-pages`) |

---

## 3. 최종 합의 구현 체크리스트 (v2)
- [x] iframe 0개, 단일 React 19 + TypeScript + Vite 6 + Tailwind v4 SPA (`base: '/daily-brief-study/'`)
- [x] `<head>` 인라인 스크립트로 초기 극성(`obsidian` / `paper`) FOUC 차단 + `theme-color` 동기화
- [x] `scripts/build-study-data.ts`: 10개 분야 7,427개 카드·11,745개 문항을 `public/study/subjects/*.json` + `manifest.json`으로 분할 생성, ID 고유성 검증
- [x] `scripts/pipeline/`: `insight-board` 수집 파이프라인 계승 + `tradingDate`/`session` 기반 시세-헤드라인 정합성 검증 + `relatedCards` 사전 계산 + 단일 `briefing-bundle.json` 출력
- [x] `dbs:v2:*` 네임스페이스 + `etc-study:v1` 읽기 전용 멱등 마이그레이션 + 수정형 SM-2(4단계 평가, KST 04:00 경계, 일일 상한, JSON 백업/복원)
- [x] 단위 테스트(시세 정합성, SM-2 수식, KST 04:00 경계, 마이그레이션 멱등성) + Playwright 반응형/접근성 검증(320·360·390·420·1280px `scrollWidth <= clientWidth`, 브리핑 탭 학습 요청 0건)
