import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import type { SubjectId } from '../types/app';

export const subjectNames: Record<SubjectId, string> = {
  korean: '국어', english: '영어', history: '역사', philosophy: '철학', business: '경영경제',
  science: '과학', music: '음악', art: '미술', film: '영화', architecture: '건축',
};

export const plannerTabs = [
  { id: 'schedule', name: '일정', href: '#/planner' },
  { id: 'finance', name: '금융', href: '#/planner/finance' },
] as const;
export type PlannerTab = typeof plannerTabs[number]['id'];

export const briefingTabs = [
  { id: 'overview', name: '오늘 브리핑', href: '#/briefing' },
  { id: 'market', name: '경제동향', href: '#/briefing/market' },
  { id: 'business', name: '경영동향', href: '#/briefing/business' },
  { id: 'policy', name: '정치·사회', href: '#/briefing/policy' },
  { id: 'ai', name: 'AI 트렌드', href: '#/briefing/ai' },
  { id: 'science', name: '과학동향', href: '#/briefing/science' },
];

export const studyTabs = [
  { id: 'hub', name: '홈', href: '#/study' },
  { id: 'mine', name: '내 공부', href: '#/study/mine' },
  ...Object.entries(subjectNames).map(([id, name]) => ({ id, name, href: '#/study/' + id })),
];

export const schoolTabs = [
  { id: 'calendar', name: '일정&캘린더', href: '#/school' },
  { id: 'notices', name: '학교전체공지', href: '#/school/notices' },
  { id: 'lectures', name: '강의공지', href: '#/school/lectures' },
  { id: 'files', name: '파일정리', href: '#/school/files' },
  { id: 'assignments', name: '과제', href: '#/school/assignments' },
  { id: 'scholarships', name: '장학금', href: '#/school/scholarships' },
] as const;
export type SchoolTab = typeof schoolTabs[number]['id'];

export const careerTabs = [
  { id: 'explore', name: '전체', href: '#/career' },
  { id: 'certificates', name: '자격증', href: '#/career/certificates' },
  { id: 'activities', name: '대외활동', href: '#/career/activities' },
  { id: 'grants', name: '국가지원금', href: '#/career/grants' },
  { id: 'programs', name: '국가사업', href: '#/career/programs' },
  { id: 'saved', name: '저장함', href: '#/career/saved' },
] as const;
export type CareerTab = typeof careerTabs[number]['id'];

type CategoryTab = { id: string; name: string; href: string };

export function CategoryTabs({ tabs, active, label, onNavigate }: {
  tabs: readonly CategoryTab[];
  active: string;
  label: string;
  onNavigate: (href: string) => void;
}) {
  const bar = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflow, setOverflow] = useState(false);

  useEffect(() => {
    const strip = bar.current!;
    const reveal = () => {
      setOverflow(strip.scrollWidth > strip.clientWidth + 2);
      const item = strip.querySelector<HTMLElement>('[aria-selected="true"]');
      if (!item) return;
      const target = item.offsetLeft + (item.offsetWidth - strip.clientWidth) / 2;
      const start = Array.from(strip.children as HTMLCollectionOf<HTMLElement>)
        .find(el=>el.offsetLeft >= target && el.offsetLeft <= item.offsetLeft);
      strip.scrollLeft = tabs===briefingTabs && start ? start.offsetLeft : Math.max(0,target);
    };
    const resize = new ResizeObserver(reveal);
    const edges = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle('clipped-tab', entry.intersectionRatio < 0.95);
    }, { root: strip, threshold: [0, 0.95, 1] });
    resize.observe(strip);
    for (const child of strip.children) {
      resize.observe(child);
      edges.observe(child);
    }
    reveal();
    setExpanded(false);
    return () => { resize.disconnect(); edges.disconnect(); };
  }, [active, tabs]);

  useEffect(() => {
    if (!expanded) return;
    const close = (e: Event) => {
      if (!bar.current?.parentElement?.contains(e.target as Node)) setExpanded(false);
    };
    const escape = (e: globalThis.KeyboardEvent) => {
      if (e.key === 'Escape') {
        setExpanded(false);
        toggle.current?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', escape);
    };
  }, [expanded]);

  function choose(i: number) {
    setExpanded(false);
    (bar.current?.children[i] as HTMLElement | undefined)?.focus({ preventScroll: true });
    onNavigate(tabs[i].href);
  }

  function onKey(e: KeyboardEvent, index: number) {
    const ends: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0, End: tabs.length - 1,
    };
    if (Object.hasOwn(ends, e.key)) {
      e.preventDefault();
      choose(ends[e.key]);
    }
  }

  return (
    <div className="shell category-wrap">
      <div ref={bar} role="tablist" aria-label={label} className="category-tabs no-scrollbar">
        {tabs.map((t, i) => (
          <button key={t.id} role="tab" type="button" id={'tab-' + t.id} aria-controls="main-content"
            aria-selected={active === t.id} tabIndex={active === t.id ? 0 : -1}
            onKeyDown={e => onKey(e, i)} onClick={() => choose(i)}>
            {t.name}
          </button>
        ))}
      </div>
      {overflow && (
        <button ref={toggle} type="button" aria-expanded={expanded} className="all-tabs" aria-label={label + ' 전체 보기'}
          onClick={() => setExpanded(v => !v)}><ChevronDown size={19} /></button>
      )}
      {overflow && expanded && (
        <div className="tab-menu">
          {tabs.map((t, i) => (
            <button key={t.id} type="button" onClick={() => choose(i)} aria-current={active === t.id ? 'page' : undefined}>
              {t.name}{active === t.id && <Check size={14} aria-hidden />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
