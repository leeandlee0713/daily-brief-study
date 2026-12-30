import { useId } from 'react';
import type { CareerCategory } from '../lib/careers';

export function CareerArt({ category }: { category: CareerCategory }) {
  const id = useId();
  const paper = 'url(#' + id + 'p)', blue = 'url(#' + id + 'b)';
  return <svg viewBox="0 0 150 124" className="cr-art" aria-hidden="true" fill="none">
    <defs>
      <linearGradient id={id+'p'} x1="0" y1="0" x2=".7" y2="1">
        <stop stopColor="#fff"/><stop offset="1" stopColor="#e5ebf6"/>
      </linearGradient>
      <linearGradient id={id+'b'} x1=".2" y1="0" x2=".8" y2="1">
        <stop stopColor="#6da6ff"/><stop offset="1" stopColor="#235be7"/>
      </linearGradient>
    </defs>
    <ellipse cx="77" cy="110" rx="50" ry="5" fill="#173769" opacity=".07"/>
    {category === 'certificates' && <g transform="rotate(-11 76 60)">
      <rect x="24" y="20" width="100" height="79" rx="10" fill="#b8c8e3"/>
      <rect x="24" y="17" width="100" height="78" rx="10" fill={paper} stroke="#d4e0f2"/>
      <rect x="31" y="24" width="86" height="64" rx="6" stroke="#abc0e0" strokeWidth="1.5"/>
      <path d="M56 39h35" stroke="#263851" strokeWidth="6" strokeLinecap="round"/>
      <path d="M44 54h57M44 63h32M44 76h18" stroke="#b6c6da" strokeWidth="4" strokeLinecap="round"/>
      <path d="M87 84l-5 23 12-5 6 7 5-22 7 22 6-8 10 2-12-25" fill="#254fd1"/>
      <circle cx="103" cy="78" r="19" fill={blue}/><circle cx="103" cy="78" r="13" stroke="#98c5ff" strokeWidth="2"/>
      <path d="M96 78l5 5 9-10" stroke="#fff" strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
    </g>}
    {category === 'activities' && <>
      <path d="M22 104V86q0-7 7-7h23V62q0-7 7-7h25V38q0-7 7-7h26q7 0 7 7v66q0 6-6 6H28q-6 0-6-6Z" fill="#b6c9eb" transform="translate(0 -3)"/>
      <path d="M18 99V82q0-7 7-7h24V58q0-7 7-7h24V35q0-7 7-7h26q7 0 7 7v64q0 6-6 6H24q-6 0-6-6Z" fill={paper}/>
      <path d="M69 75l30-30M75 45h24v24" stroke="#3777fc" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21 54V13" stroke="#284365" strokeWidth="4" strokeLinecap="round"/>
      <path d="M23 12q10-6 21 0t20 0v23q-10 6-20 0t-21 0Z" fill={blue}/>
    </>}
    {category === 'grants' && <g transform="rotate(-7 75 60)">
      <rect x="18" y="32" width="107" height="73" rx="14" fill="#1e4dc1"/>
      <rect x="33" y="14" width="75" height="64" rx="9" fill="#c5dbfc" transform="rotate(-10 75 46)"/>
      <rect x="37" y="18" width="75" height="64" rx="9" fill={paper} transform="rotate(12 75 46)"/>
      <rect x="18" y="43" width="109" height="60" rx="12" fill={blue}/>
      <rect x="93" y="59" width="39" height="26" rx="9" fill={paper}/><circle cx="105" cy="72" r="4" fill="#7198d1"/>
      <path d="M36 65l5 16 5-14 5 14 5-16M34 72h24" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
    </g>}
    {category === 'programs' && <g transform="rotate(-8 75 60)">
      <rect x="50" y="14" width="46" height="33" rx="9" stroke="#315180" strokeWidth="9"/>
      <rect x="20" y="32" width="109" height="74" rx="14" fill="#a6bbdf"/>
      <rect x="20" y="30" width="109" height="73" rx="14" fill={paper}/>
      <path d="M18 42q0-13 14-13h84q14 0 14 13v15q0 8-10 9l-42 5h-9l-41-5q-10-1-10-9Z" fill={blue}/>
      <rect x="63" y="57" width="23" height="23" rx="6" fill="#a4b9db"/>
      <rect x="63" y="55" width="23" height="22" rx="6" fill={paper}/>
      <path d="M71 66h7" stroke="#7092c9" strokeWidth="4" strokeLinecap="round"/>
    </g>}
  </svg>;
}
