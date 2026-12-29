import { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Brain, Newspaper, Settings as SettingsIcon } from 'lucide-react';
import type { BriefingBundle, SubjectId } from './types/app';
import { fetchBriefingBundle } from './lib/dataLoader';
import { StoreProvider, useAppStore } from './lib/storeContext';
import { BriefingView, type BriefingSubTab } from './components/BriefingView';
import { StudyView } from './components/StudyView';
import { SettingsModal } from './components/SettingsModal';

interface ParsedRoute {
  tab: 'briefing' | 'study';
  briefingSub: BriefingSubTab;
  studyMode: 'hub' | 'review' | 'subject';
  subject: SubjectId | null;
  cardId: string | null;
}

const VALID_SUBJECTS = new Set<string>([
  'korean',
  'english',
  'history',
  'philosophy',
  'business',
  'science',
  'music',
  'art',
  'film',
  'architecture',
]);

function parseHash(rawHash: string): ParsedRoute {
  const cleaned = (rawHash || '#/briefing').replace(/^#/, '');
  const [pathPart, queryPart] = cleaned.split('?');
  const params = new URLSearchParams(queryPart || '');
  const segs = pathPart.split('/').filter(Boolean);

  if (segs[0] === 'study') {
    if (segs[1] === 'review') {
      return { tab: 'study', briefingSub: 'overview', studyMode: 'review', subject: null, cardId: null };
    }
    if (segs[1] && VALID_SUBJECTS.has(segs[1])) {
      return {
        tab: 'study',
        briefingSub: 'overview',
        studyMode: 'subject',
        subject: segs[1] as SubjectId,
        cardId: params.get('card'),
      };
    }
    return { tab: 'study', briefingSub: 'overview', studyMode: 'hub', subject: null, cardId: null };
  }

  const sub = segs[1];
  const briefingSub: BriefingSubTab =
    sub === 'market' || sub === 'policy' || sub === 'ai' ? sub : 'overview';
  return { tab: 'briefing', briefingSub, studyMode: 'hub', subject: null, cardId: null };
}

function AppShell() {
  const { dueQueue, toast } = useAppStore();
  const [route, setRoute] = useState<ParsedRoute>(() => parseHash(window.location.hash));
  const [bundle, setBundle] = useState<BriefingBundle | null>(null);
  const [briefingLoading, setBriefingLoading] = useState(true);
  const [briefingError, setBriefingError] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sessionActive, setSessionActive] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setRoute(parseHash(hash));
    }
  }, []);

  // Listen to hash changes
  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Synchronize HTML polarity (obsidian vs paper), theme-color, document.title, and focus
  useEffect(() => {
    const isStudy = route.tab === 'study';
    document.documentElement.dataset.polarity = isStudy ? 'paper' : 'obsidian';
    document.documentElement.style.colorScheme = isStudy ? 'light' : 'dark';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isStudy ? '#fafaf8' : '#07090f');
    document.title = isStudy ? '데일리 스터디 | Daily Brief × Study' : '데일리 브리핑 | Daily Brief × Study';

    // Focus top h1 on route switch for screen-reader & keyboard clarity
    requestAnimationFrame(() => {
      const h1 = mainRef.current?.querySelector('h1');
      if (h1 instanceof HTMLElement) h1.focus({ preventScroll: true });
    });
  }, [route.tab, route.briefingSub, route.studyMode, route.subject]);

  // Fetch atomic briefing bundle once (zero study JSON requests on Briefing tab!)
  useEffect(() => {
    let cancelled = false;
    fetchBriefingBundle()
      .then((b) => {
        if (!cancelled) {
          setBundle(b);
          setBriefingLoading(false);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setBriefingError(e instanceof Error ? e.message : '브리핑 로드 실패');
          setBriefingLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOpenStudyCard = useCallback(
    (subject: SubjectId, cardId: string) => {
      navigate(`#/study/${subject}?card=${encodeURIComponent(cardId)}`);
      window.scrollTo({ top: 0 });
    },
    [navigate]
  );

  const isBriefing = route.tab === 'briefing';

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Skip link using focus() — never collides with hash routing */}
      <button
        type="button"
        className="skip-btn"
        onClick={() => mainRef.current?.focus()}
      >
        본문으로 바로가기
      </button>

      {/* Single Unified Masthead */}
      <header className="masthead">
        <div className="shell h-full flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate(isBriefing ? '#/briefing' : '#/study')}
            className="flex items-center gap-2.5 border-0 bg-transparent cursor-pointer min-w-0 p-0"
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-bold text-xs"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
              aria-hidden="true"
            >
              {isBriefing ? '흑' : '백'}
            </span>
            <div className="text-left min-w-0">
              <div className="text-sm sm:text-base font-bold leading-tight truncate">
                Daily Brief × Study
              </div>
              <div className="hidden sm:block text-[11px] leading-tight" style={{ color: 'var(--ink-muted)' }}>
                {isBriefing ? 'Obsidian · 시사·시장·AI 브리핑' : 'Paper · 10개 분야 교재·SRS'}
              </div>
            </div>
          </button>

          {/* Segmented Polarity Tab Switch (Strictly Tab Navigation) */}
          <nav
            aria-label="주요 모드 전환"
            className="flex items-center rounded-lg p-1 gap-1"
            style={{
              backgroundColor: 'var(--bg-sunk)',
              border: '1px solid var(--border-hairline)',
            }}
          >
            <button
              type="button"
              onClick={() => navigate('#/briefing')}
              aria-current={isBriefing ? 'page' : undefined}
              className="flex items-center gap-1.5 rounded-md px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold border-0 cursor-pointer min-h-[34px]"
              style={{
                backgroundColor: isBriefing ? 'var(--accent)' : 'transparent',
                color: isBriefing ? 'var(--on-accent)' : 'var(--ink-secondary)',
              }}
            >
              <Newspaper size={14} />
              <span>브리핑</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('#/study')}
              aria-current={!isBriefing ? 'page' : undefined}
              className="flex items-center gap-1.5 rounded-md px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold border-0 cursor-pointer min-h-[34px]"
              style={{
                backgroundColor: !isBriefing ? 'var(--accent)' : 'transparent',
                color: !isBriefing ? 'var(--on-accent)' : 'var(--ink-secondary)',
              }}
            >
              <BookOpen size={14} />
              <span>스터디</span>
              {dueQueue.length > 0 && (
                <span
                  className="rounded-full px-1.5 py-0.2 text-[10px] font-bold tnum"
                  style={{
                    backgroundColor: !isBriefing ? 'rgba(255,255,255,0.22)' : 'var(--accent-soft)',
                    color: !isBriefing ? 'var(--on-accent)' : 'var(--accent)',
                  }}
                >
                  {dueQueue.length}
                </span>
              )}
            </button>
          </nav>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="설정 및 백업"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border-0 bg-transparent cursor-pointer"
            style={{ color: 'var(--ink-secondary)' }}
          >
            <SettingsIcon size={18} />
          </button>
        </div>
      </header>

      {/* Main Single-Scroll Document */}
      <main id="main-content" ref={mainRef} tabIndex={-1} className="shell main-content flex-1">
        {isBriefing ? (
          <BriefingView
            bundle={bundle}
            loading={briefingLoading}
            error={briefingError}
            subTab={route.briefingSub}
            onSubTabChange={(sub) => navigate(sub === 'overview' ? '#/briefing' : `#/briefing/${sub}`)}
            onOpenStudyCard={handleOpenStudyCard}
          />
        ) : (
          <StudyView
            briefing={bundle}
            activeSubject={route.subject}
            initialCardId={route.cardId}
            mode={route.studyMode}
            onNavigate={navigate}
            onSessionActive={setSessionActive}
          />
        )}
      </main>

      {/* Footer (desktop) */}
      <footer
        className="hidden md:block py-5 text-xs"
        style={{ borderTop: '1px solid var(--border-hairline)', color: 'var(--ink-muted)' }}
      >
        <div className="shell flex flex-wrap items-center justify-between gap-2">
          <span>Daily Brief × Study · iframe 없는 단일 통합 앱 (흑 Obsidian / 백 Paper)</span>
          <span>시세는 지연될 수 있으며 학습 기록은 브라우저 로컬 저장소(dbs:v2)에 안전하게 분리 저장됩니다.</span>
        </div>
      </footer>

      {/* Mobile Bottom Dock (hidden during active SRS/Quiz sessions so rating buttons never overlap) */}
      {!sessionActive && (
        <nav aria-label="모바일 하단 메뉴" className="mobile-dock md:hidden">
          <div className="grid grid-cols-3 h-[58px]">
            <button
              type="button"
              onClick={() => navigate('#/briefing')}
              aria-current={isBriefing ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-0.5 border-0 bg-transparent cursor-pointer min-h-[44px]"
              style={{ color: isBriefing ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              <Newspaper size={19} />
              <span className="text-[11px] font-semibold">브리핑</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('#/study')}
              aria-current={!isBriefing && route.studyMode !== 'review' ? 'page' : undefined}
              className="flex flex-col items-center justify-center gap-0.5 border-0 bg-transparent cursor-pointer min-h-[44px]"
              style={{ color: !isBriefing && route.studyMode !== 'review' ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              <BookOpen size={19} />
              <span className="text-[11px] font-semibold">스터디</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('#/study/review')}
              aria-current={route.studyMode === 'review' ? 'page' : undefined}
              className="relative flex flex-col items-center justify-center gap-0.5 border-0 bg-transparent cursor-pointer min-h-[44px]"
              style={{ color: route.studyMode === 'review' ? 'var(--accent)' : 'var(--ink-muted)' }}
            >
              <Brain size={19} />
              <span className="text-[11px] font-semibold">
                복습{dueQueue.length > 0 ? ` (${dueQueue.length})` : ''}
              </span>
            </button>
          </div>
        </nav>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-semibold shadow-lg"
          style={{ backgroundColor: 'var(--ink-primary)', color: 'var(--bg-canvas)' }}
        >
          {toast}
        </div>
      )}

      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <AppShell />
    </StoreProvider>
  );
}
