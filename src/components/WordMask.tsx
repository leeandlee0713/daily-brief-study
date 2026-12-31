import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

export interface Mask { en:boolean; ko:boolean }
export const clearMask:Mask = {en:false,ko:false};

export function MaskControls({mask,change}:{mask:Mask;change:(next:Mask)=>void}) {
  return <div className="desk-actions word-mask" role="group" aria-label="단어 가리기">
    {(['en','ko'] as const).map(lang =>
      <button key={lang} aria-pressed={mask[lang]} onClick={()=>change({...mask,[lang]:!mask[lang]})}>
        {mask[lang]?<EyeOff size={16}/>:<Eye size={16}/>}
        {lang==='en'?'영어 숨김':'한국어 숨김'}
      </button>)}
  </div>;
}

export function MaskedWord({mask,term,meaning}:{mask:Mask;term:string;meaning:string}) {
  const [revealed,show] = useState(false);
  return <button className="masked-word" aria-expanded={revealed} onClick={()=>show(!revealed)}>
    <strong lang="en">{mask.en && !revealed ? <i>영어 보기</i> : term}</strong>
    <span>{mask.ko && !revealed ? <i>뜻 보기</i> : meaning}</span>
    {revealed && <small>다시 가리기</small>}
  </button>;
}
