# Daily Brief × Study

단일 SPA(iframe 0개)·단일 마스트헤드·단일 타이포그래피·흑/백 극성 전환으로 **데일리 시사·시장·정책·AI 브리핑(흑 · Obsidian)**과 **10개 분야 7,427개 카드·11,390개 문항 간격 반복학습(백 · Crisp Paper White)**을 통합한 웹 애플리케이션입니다.

- 라이브 배포: https://leeandlee0713.github.io/daily-brief-study/
- 기존 저장소(`leeandlee0713/insight-board`, `leeandlee0713/etc-study`)는 변경하지 않고 독립 저장소로 구성했습니다.
- 구현 전 Claude CLI ↔ Codex CLI 2라운드 교차 검토 기록: [`docs/architecture-review-log.md`](docs/architecture-review-log.md)

## 핵심 기능
1. **iframe 완전 제거 & 흑/백 극성 전환**: `<head>` 인라인 스크립트로 FOUC 없이 `data-polarity="obsidian"`(브리핑) / `data-polarity="paper"`(스터디) 전환.
2. **시세-헤드라인 기준 시점 정합성 해소**: 거래소 현지 거래일(`tradingDate`)·장상태(`pre|open|closed`)·±0.05% 보합 구간 기준으로 지수별 방향 모순을 자동 검증하고, 단일 원자적 `public/data/briefing-bundle.json`으로 배포.
3. **10개 분야 네이티브 스터디 & 수정형 SM-2 SRS**: 과목별 JSON 지연 로딩(브리핑 탭 학습 JSON 요청 0건), 오늘의 복습 큐(KST 04:00 일자 경계, 4단계 평가), 약점 클리닉(최소 3회 표본), 브리핑-학습 연계, `dbs:v2:*` 독립 저장소 + `etc-study:v1` 읽기 전용 멱등 마이그레이션 + JSON 백업/복원.
4. **반응형 & 접근성 검증**: Playwright 기반 `320·360·390·420·1280px` 5개 해상도 × 6개 라우트 가로 넘침 0, 단일 스크롤, iframe 0건, 콘솔 오류 0건 통과.

## 로컬 실행 및 검증
```bash
npm install
npm run build        # 학습 JSON 분할 + 브리핑 정합성 번들 + 타입검사 + Vite 빌드
npm test             # 시세 정합성 + SM-2 + 마이그레이션 단위 테스트
npm run test:e2e     # Playwright 5개 해상도 x 6개 라우트 반응형·접근성 검증
```
