import { AddBooks, useBooks } from './ReadingLibrary';
import { readBook } from '../lib/readingBooks';
import { useEffect, useRef, useState } from 'react';
import { ExternalLink, ZoomIn, ZoomOut } from 'lucide-react';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type { StudyQuestion } from '../types/app';

type Material = NonNullable<StudyQuestion['exam']>;
let last: { url:string; pdf:Promise<PDFDocumentProxy> } | undefined;

// Reuse one document across questions. No test content is copied to the site.
function openPdf(url:string) {
  if (last?.url===url) return last.pdf;
  const pdf = Promise.all([
    import('pdfjs-dist'),
    fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)})
      .then(response=>{
        if (!response.ok) throw new Error('PDF '+response.status);
        return response.arrayBuffer();
      }),
  ]).then(([pdfjs,data])=>{
    pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
    return pdfjs.getDocument({data, isEvalSupported:false}).promise;
  });
  last={url,pdf};
  pdf.catch(()=>{if (last?.pdf===pdf) last=undefined;});
  return pdf;
}

function Sheet({url,page,focus,rotation}:{url:string;page:number;focus?:Material['focus'];rotation:number}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    let disposed=false;
    let task:RenderTask|undefined;
    const draw = async () => {
      const doc = await openPdf(url);
      if (disposed) return;
      const sheet = await doc.getPage(page);
      const canvas=ref.current;
      if (!canvas || disposed) return;
      const angle=(sheet.rotate+rotation+360)%360;
      const width=sheet.getViewport({scale:1,rotation:angle}).width;
      const viewport=sheet.getViewport({scale:1560/width,rotation:angle});
      canvas.width=Math.ceil(viewport.width);
      canvas.height=Math.ceil(viewport.height);
      task=sheet.render({canvas,viewport});
      await task.promise;
      if (!disposed) setStatus('ready');
    };
    draw().catch(()=>{if (!disposed) {
      if (last?.url===url) last=undefined;
      setStatus('error');
    }});
    return ()=>{disposed=true;task?.cancel();};
  },[url,page,attempt,rotation]);
  return <>
    {status==='loading' && <p role="status">문제 원문을 불러오는 중…</p>}
    {status==='error' && <p role="alert">원문을 불러오지 못했어요. 위의 PDF에서 {page}쪽을 열어 주세요.{' '}
      <button onClick={()=>{setStatus('loading');retry(n=>n+1);}}>다시 시도</button></p>}
    <div className="exam-viewport" hidden={status!=='ready'}
      style={focus?{aspectRatio:focus[2]+'/'+focus[3],maxWidth:focus[2]*2}:undefined}>
      <canvas role="img" aria-label={'문제 원문 PDF '+page+'쪽'} ref={ref}
        style={focus?{width:61200/focus[2]+'%',transform:'translate('+(-100*focus[0]/612)+'%,'+(-100*focus[1]/792)+'%)'}:undefined}/>
    </div>
  </>;
}

function ReadingPages({exam,year}:{exam:Material;year:number}) {
  const years=useBooks();
  const [local,setLocal]=useState<{url:string;offset:number;rotation:number}|null>();
  useEffect(()=>{
    let stale=false, url='';
    readBook(year).then(book=>{
      if (stale) return;
      if (!book) {setLocal(null);return;}
      url=URL.createObjectURL(book.file);
      setLocal({url,offset:book.offset,rotation:book.rotation});
    }).catch(()=>{if (!stale) setLocal(null);});
    return ()=>{stale=true;if (url) URL.revokeObjectURL(url);};
  },[year,years]);
  if (local===undefined) return <p role="status">교재 확인 중…</p>;
  if (local) return <PdfView key={local.url} exam={{...exam,url:local.url}} offset={local.offset} rotation={local.rotation}/>;
  if (exam.preview) return <PdfView key={exam.preview.page} exam={{url:exam.preview.url,pages:[exam.preview.page]}}/>;
  return <div className="paper-book">
    <strong>{year}학년도 영어독해연습 · {exam.pages.join('–')}쪽</strong>
    <p>교재를 펴고 답을 선택해 주세요. 본문 PDF를 연결하면 이곳에 문제도 표시돼요.</p>
    <AddBooks/>
  </div>;
}

export function ExamPages({exam}:{exam:Material}) {
  return exam.year ? <ReadingPages exam={exam} year={exam.year}/> : <PdfView exam={exam}/>;
}

function PdfView({exam,offset=0,rotation=0}:{exam:Material;offset?:number;rotation?:number}) {
  const [zoom,setZoom]=useState(false);
  const [full,setFull]=useState(false);
  const [failed,setFailed]=useState(false);
  return <div className="exam-material" data-no-swipe="">
    <div className="exam-links">
      <a href={exam.url+'#page='+(exam.pages[0]+offset)} target="_blank" rel="noreferrer">
        {exam.year?exam.year+'학년도':exam.url.includes('ebsi.co.kr')?'EBSi':'ETS'} 원문 PDF · {exam.pages.join('–')}쪽 <ExternalLink size={14}/>
      </a>
      {exam.focus && <button onClick={()=>{setFull(!full);setZoom(false);}} aria-pressed={full}>
        {full?'문항 보기':'전체 보기'}
      </button>}
      <button onClick={()=>setZoom(!zoom)} aria-pressed={zoom}>
        {zoom?<ZoomOut size={16}/>:<ZoomIn size={16}/>}{zoom?'맞춤':'확대'}
      </button>
    </div>
    {exam.audio && <>
      <audio src={exam.audio} controls preload="metadata" aria-label="공식 듣기 음원" onError={()=>setFailed(true)}/>
      <div className="exam-audio-note">
        {failed?'재생할 수 없어요. 원본 페이지에서 들어 주세요.':exam.audio.includes('_')?'세 문항이 같은 음원을 사용합니다.':''}
        <a href={exam.source} target="_blank" rel="noreferrer">IIBC 듣기 <ExternalLink size={13}/></a>
      </div>
    </>}
    <div className={'exam-sheets'+(zoom?' enlarged':'')} tabIndex={zoom?0:undefined}>
      {exam.pages.map(page=><Sheet key={page} url={exam.url} page={page+offset} rotation={rotation} focus={full?undefined:exam.focus}/>)}
    </div>
  </div>;
}
