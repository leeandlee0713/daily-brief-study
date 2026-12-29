import { BookOpenText, Languages, Landmark, Lightbulb, ChartNoAxesCombined, FlaskConical, Music2, Palette, Clapperboard, Building2 } from 'lucide-react';
import type { SubjectId } from '../types/app';

const symbols = {
  korean: [BookOpenText, '#186bdf', '#e6f1ff'],
  english: [Languages, '#00836b', '#ddf7ee'],
  history: [Landmark, '#b46b10', '#fff1d3'],
  philosophy: [Lightbulb, '#8555d7', '#f0e9ff'],
  business: [ChartNoAxesCombined, '#e54954', '#ffe8ec'],
  science: [FlaskConical, '#14899d', '#dff5fa'],
  music: [Music2, '#d94887', '#ffe6f1'],
  art: [Palette, '#e27919', '#ffefd9'],
  film: [Clapperboard, '#4964d2', '#e6edff'],
  architecture: [Building2, '#486380', '#e9eff6'],
} as const;

export function SubjectArt({ subject }: { subject: SubjectId }) {
  const [Icon, color, background] = symbols[subject];
  return <span className="subject-art" aria-hidden style={{ color, background }}><Icon size={24} strokeWidth={2.25}/></span>;
}

export function StudyBooks() {
  return (
    <svg className="books" viewBox="0 0 192 138" fill="none" aria-hidden="true">
      <defs>
        <linearGradient id="cover" x1="40" y1="10" x2="140" y2="90" gradientUnits="userSpaceOnUse">
          <stop stopColor="#81bdff"/><stop offset="1" stopColor="#277cf7"/>
        </linearGradient>
        <linearGradient id="spine" x1="0" y1="0" x2=".6" y2="1">
          <stop stopColor="#3182f6"/><stop offset="1" stopColor="#1656c3"/>
        </linearGradient>
      </defs>
      <ellipse cx="97" cy="121" rx="67" ry="9" fill="#e9eef5"/>
      <g transform="rotate(9 94 95)">
        <rect x="37" y="71" width="120" height="46" rx="13" fill="#32b9a4"/>
        <path d="M52 76h105q-6 14 0 34H52a17 17 0 1 1 0-34" fill="#def5f6"/>
        <path d="M44 98h100" stroke="#b4dddc" strokeWidth="2"/>
      </g>
      <g transform="rotate(-9 95 67)">
        <path d="M29 64q0-7 9-12l38-24q6-4 13-3l65 8q9 1 9 8v21q0 5-7 9l-31 18q-6 4-13 4H42q-13 0-13-14Z" fill="url(#spine)"/>
        <path d="M43 64h78l39-22v19l-39 22H43q-8 0-8-9t8-10" fill="#eef6ff"/>
        <path d="M121 64l39-22v19l-39 22Z" fill="#bddaff"/>
        <path d="M33 56l45-32q4-3 12-2l71 10q7 1 2 7l-39 25q-4 3-11 3H33q-10-3 0-11Z" fill="url(#cover)"/>
        <path d="M55 57l35-25" stroke="#9dcbff" strokeWidth="3" strokeLinecap="round"/>
        <path d="M95 38l29 3m-38 4 20 2" stroke="white" strokeWidth="4" strokeLinecap="round"/>
        <path d="M63 72h14v28l-7-6-7 6Z" fill="#ffb333"/>
      </g>
      <path d="M141 6q0 12-11 14 11 1 13 12 2-11 12-14-11-1-14-12" fill="#ffc14f"/>
      <circle cx="31" cy="35" r="5" fill="#accfff"/>
    </svg>
  );
}
