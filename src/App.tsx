import { lazy, Suspense, useLayoutEffect, useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcw, Settings as SettingsIcon } from 'lucide-react';
import { CategoryTabs, plannerTabs, type PlannerTab, briefingTabs, studyTabs, careerTabs, schoolTabs, type SchoolTab, subjectNames, type CareerTab } from './components/CategoryTabs';
import type { BriefingBundle, SubjectId } from './types/app';
import { fetchBriefingBundle } from './lib/dataLoader';
import { StoreProvider, useAppStore } from './lib/storeContext';
import { BriefingView, type BriefingSubTab } from './components/BriefingView';
import { StudyView } from './components/StudyView';
import { SettingsModal } from './components/SettingsModal';

const Planner = lazy(() => import('./planner/Planner'));
const SchoolView = lazy(() => import('./components/SchoolView'));
const CareerView = lazy(() => import('./components/CareerView'));

interface ParsedRoute {
  tab: 'planner' | 'briefing' | 'study' | 'career' | 'school';
  plannerTab?: PlannerTab;
  plannerInbox?: boolean;
  schoolTab?: SchoolTab;
  careerTab?: CareerTab;
  briefingSub: BriefingSubTab;
  studyMode: 'hub' | 'mine' | 'review' | 'subject';
  subject: SubjectId | null;
  cardId: string | null;
}

const VALID_SUBJECTS = new Set(Object.keys(subjectNames));

function parseHash(rawHash: string): ParsedRoute {
  const cleaned = (rawHash || '#/briefing').replace(/^#/, '');
  const [pathPart, queryPart] = cleaned.split('?');
  const params = new URLSearchParams(queryPart || '');
  const segs = pathPart.split('/').filter(Boolean);

  if (segs[0] === 'planner') {
    const plannerTab = segs[1] === 'finance' ? 'finance' : 'schedule';
    return { tab: 'planner', plannerTab, plannerInbox: segs[1] === 'inbox', briefingSub: 'overview', studyMode: 'hub', subject: null, cardId: null };
  }
  if (segs[0] === 'school') {
    const schoolTab = schoolTabs.find(t => t.id === segs[1])?.id ?? 'calendar';
    return { tab: 'school', schoolTab, briefingSub: 'overview', studyMode: 'hub', subject: null, cardId: null };
  }
  if (segs[0] === 'career') {
    const careerTab = careerTabs.find(t => t.id === segs[1])?.id ?? 'explore';
    return { tab: 'career', careerTab, briefingSub: 'overview', studyMode: 'hub', subject: null, cardId: null };
  }
  if (segs[0] === 'study') {
    if (segs[1] === 'mine') {
      return { tab: 'study', briefingSub: 'overview', studyMode: 'mine', subject: null, cardId: null };
    }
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
    sub === 'market' || sub === 'business' || sub === 'science' || sub === 'policy' || sub === 'ai' ? sub : 'overview';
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
  const [visit, setVisit] = useState(0);
  const start = useRef<{x: number; y: number} | null>(null);
  const mainRef = useRef<HTMLDivElement>(null);

  const navigate = useCallback((hash: string) => {
    if (window.location.hash !== hash) {
      window.location.hash = hash;
    } else {
      setVisit(value => value + 1);
      setRoute(parseHash(hash));
    }
  }, []);

  // Listen to hash changes
  useEffect(() => {
    const onHash = () => setRoute(parseHash(window.location.hash));
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const isPlanner = route.tab === 'planner';
  const isBriefing = route.tab === 'briefing';
  const isSchool = route.tab === 'school';
  const schoolTab = route.schoolTab ?? 'calendar';
  const isCareer = route.tab === 'career';
  const careerTab = route.careerTab ?? 'explore';
  useLayoutEffect(() => {
    document.documentElement.dataset.mode = route.tab;
    const canvas = getComputedStyle(document.documentElement).backgroundColor;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', canvas);
  }, [route.tab]);
  const tabs = isPlanner ? plannerTabs : isBriefing ? briefingTabs : isCareer ? careerTabs : isSchool ? schoolTabs : studyTabs;
  const active = isPlanner ? route.plannerTab ?? 'schedule' : isBriefing ? route.briefingSub : isCareer ? careerTab : isSchool ? schoolTab : route.subject ?? (route.studyMode === 'mine' ? 'mine' : 'hub');
  const inReview = route.studyMode === 'review';
  const activeIndex = tabs.findIndex(t => t.id === active);

  useEffect(() => {
    const name = inReview ? '오늘의 복습' : active === 'explore' ? '진로&생활' : tabs[activeIndex]?.name;
    document.title = name + ' | Daily Brief × Study';
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (document.activeElement?.getAttribute('role') !== 'tab') {
      mainRef.current?.focus({ preventScroll: true });
    }
  }, [activeIndex, inReview, tabs, route.cardId]);

  // Only change categories on a deliberate horizontal swipe outside nested scroll areas.
  function beginSwipe(e: React.TouchEvent) {
    start.current = null;
    const t = e.touches[0];
    if (sessionActive || inReview || route.cardId || settingsOpen || e.touches.length !== 1 ||
        t.clientX < 26 || t.clientX > window.innerWidth - 26 ||
        (e.target as Element).closest('input, textarea, select, a, .table-scroll, .no-scrollbar, [data-no-swipe]')) return;
    start.current = { x: t.clientX, y: t.clientY };
  }

  function endSwipe(e: React.TouchEvent) {
    const origin = start.current;
    start.current = null;
    if (!origin || e.touches.length || !window.getSelection()?.isCollapsed) return;
    const dx = e.changedTouches[0].clientX - origin.x;
    const dy = e.changedTouches[0].clientY - origin.y;
    if (Math.abs(dx) < 68 || Math.abs(dx) < Math.abs(dy) * 1.8) return;
    const next = tabs[activeIndex + (dx < 0 ? 1 : -1)];
    if (next) navigate(next.href);
  }

  // Planner, career and school have no dependency on either the briefing feed or study JSON.
  useEffect(() => {
    if (isPlanner || isSchool || isCareer || bundle || briefingError) return;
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
  }, [isPlanner, isSchool, isCareer, bundle, briefingError]);

  const handleOpenStudyCard = useCallback(
    (subject: SubjectId, cardId: string) => {
      navigate(`#/study/${subject}?card=${encodeURIComponent(cardId)}`);
      window.scrollTo({ top: 0 });
    },
    [navigate]
  );

  return (
    <div className="min-h-[100dvh] flex flex-col">
      <button type="button" className="skip-btn" onClick={() => mainRef.current?.focus()}>본문으로 바로가기</button>
      <header className="masthead">
        <div className="shell top-line">
          <button type="button" className="brand" aria-label="Daily Brief × Study 홈" onClick={() => navigate('#/' + route.tab)}>
            <svg width="32" height="32" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect x="1" y="1" width="30" height="30" rx="10" fill="var(--ink-primary)"/>
              <path d="M8 10c3.9-.6 6.1.2 8 1.9V24c-1.8-1.6-4.8-2.1-8-1.7Z" fill="var(--ink-muted)"/>
              <path d="M16 11.9c1.8-2.6 4.5-4.3 8-4.9v12.5c-3.6.5-6 2-8 4.5Z" fill="var(--bg-canvas)"/>
            </svg>
            <span>Daily<span className="brand-long"> Brief × Study</span></span>
          </button>
          <nav className="mode-picker" aria-label="주 메뉴">
            <button type="button" aria-current={isPlanner ? 'page' : undefined} onClick={() => navigate('#/planner')}>일정&amp;금융</button>
            <button type="button" aria-current={isBriefing ? 'page' : undefined} onClick={() => navigate('#/briefing')}>브리핑</button>
            <button type="button" aria-current={route.tab === 'study' ? 'page' : undefined} onClick={() => navigate('#/study')}>스터디</button>
            <button type="button" aria-current={isCareer ? 'page' : undefined} onClick={() => navigate('#/career')}>진로&amp;생활</button>
            <button type="button" aria-current={isSchool ? 'page' : undefined} onClick={() => navigate('#/school')}>학교</button>
          </nav>
          <div className="header-tools">
            <button type="button" className="reviews-link" aria-label={'복습 ' + dueQueue.length + '건'}
              aria-current={inReview ? 'page' : undefined} onClick={() => navigate('#/study/review')}>
              <RotateCcw size={19}/><span>복습</span>{dueQueue.length > 0 && <b>{dueQueue.length}</b>}
            </button>
            <button type="button" aria-label="설정 및 백업" onClick={() => setSettingsOpen(true)}><SettingsIcon size={21} /></button>
          </div>
        </div>
        {!inReview && <CategoryTabs tabs={tabs} active={active} label={isPlanner ? '일정과 금융' : isBriefing ? '브리핑 카테고리' : isSchool ? '학교 카테고리' : isCareer ? '진로&생활 카테고리' : '스터디 과목'}
          onNavigate={href => {
            if (href === location.hash) window.scrollTo({ top: 0 });
            navigate(href);
          }} />}
      </header>

      <main className="shell main-content flex-1" onTouchStart={beginSwipe} onTouchEnd={endSwipe}
        onTouchCancel={() => { start.current = null; }}>
        <div ref={mainRef} role={inReview ? undefined : 'tabpanel'} id="main-content"
          aria-labelledby={inReview ? undefined : 'tab-' + active} tabIndex={-1}>
        {isPlanner ? (
          <Suspense fallback={<p role="status">개인 기록을 열고 있어요.</p>}>
            <Planner tab={route.plannerTab ?? 'schedule'} inbox={route.plannerInbox} />
          </Suspense>
        ) : isSchool ? (
          <Suspense fallback={<p role="status">학교 정보를 불러오고 있어요.</p>}>
            <SchoolView tab={schoolTab} />
          </Suspense>
        ) : isCareer ? (
          <Suspense fallback={<p role="status">진로 정보를 불러오고 있어요.</p>}>
            <CareerView key={careerTab + visit} tab={careerTab} onNavigate={navigate} />
          </Suspense>
        ) : isBriefing ? (
          <BriefingView
            bundle={bundle}
            loading={briefingLoading}
            error={briefingError}
            subTab={route.briefingSub}
            onSubTabChange={(sub) => navigate(sub === 'overview' ? '#/briefing' : `#/briefing/${sub}`)}
            onOpenStudyCard={handleOpenStudyCard}
          />
        ) : (
          <StudyView key={(route.subject ?? route.studyMode) + visit}
            briefing={bundle}
            activeSubject={route.subject}
            initialCardId={route.cardId}
            mode={route.studyMode}
            onNavigate={navigate}
            onSessionActive={setSessionActive}
          />
        )}
        </div>
      </main>
      <footer className="shell site-footer">
        <span>Daily Brief × Study</span>
        <span>{isPlanner ? '개인 기록은 이 브라우저에만 저장돼요. 기기를 옮기기 전에 일정·금융에서 따로 백업해 주세요.' : isBriefing ? '시세는 실제 거래 시각보다 늦게 표시될 수 있어요.' : isSchool ? '직접 추가한 일정·공지·과제와 파일은 이 브라우저에만 저장되며 설정 백업에서 제외돼요.' : isCareer ? '진로 저장함은 이 브라우저에 보관되며 설정에서 백업할 수 있어요.' : '학습 기록은 이 브라우저에 저장돼요. 설정에서 백업할 수 있어요.'}</span>
      </footer>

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

      {settingsOpen && <SettingsModal open onClose={() => setSettingsOpen(false)} />}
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
