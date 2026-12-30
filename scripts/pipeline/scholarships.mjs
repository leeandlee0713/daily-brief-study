import { closesAt, reviewedGrant } from '../../src/lib/scholarships.js';

// Only interpret dates in a labelled application window, never announcement,
// award, work or interview dates. An unclear cutoff needs a manual check.
function parseWindow(value, label) {
  const parts = value.split(/[~∼～]/);
  if (parts.length > 2 || (parts.length === 1 && !/기한|기일|마감|까지/.test(label + value))) return {};
  function date(text, start) {
    const match = text.trim().match(/^(?:(20\d\d)\s*[년./-]\s*)?(\d{1,2})\s*[월./-]\s*(\d{1,2})[일.]?\s*(?:\([월화수목금토일]\))?\s*(?:(오전|오후)?\s*(\d{1,2})(?::(\d\d)|시(?:\s*(\d{1,2})분)?))?/);
    if (!match) return;
    const [,year,month,day,ampm,hour,min,minutes] = match;
    if (!year && !start) return;
    const y = year || Number(start.slice(0,4)) + Number(+month < +start.slice(5,7));
    const pad = n => String(n).padStart(2,'0');
    const iso = y + '-' + pad(+month) + '-' + pad(+day);
    const stamp = Date.parse(iso + 'T00:00:00Z');
    if (!Number.isFinite(stamp) || new Date(stamp).toISOString().slice(0,10) !== iso) return;
    if (!hour) return iso;
    const h = ampm ? +hour % 12 + (ampm === '오후' ? 12 : 0) : +hour;
    const m = +(min || minutes || 0);
    if (h < 24 && m < 60) return iso + 'T' + pad(h) + ':' + pad(m);
  }
  const start = parts.length === 2 ? date(parts[0]) : undefined;
  const deadline = date(parts.at(-1), start);
  return deadline && (!start || deadline >= start) ? { start, deadline } : {};
}

/** @returns {import('../../src/lib/scholarships.js').GrantDetails} */
export function grantDetails(html) {
  const body = html.match(/<div\b[^>]*class=["']board_viewDetail["'][^>]*>([\s\S]*?)(?:<!-- 게시판 버튼|<div class=["']board_butt|$)/i)?.[1] ?? '';
  const lines = body.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<br\b[^>]*>|<\/(?:p|div|tr|li|td|th)>/gi,'\n')
    .replace(/<[^>]*>/g,'').replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/g,'&')
    .replace(/&quot;/g,'"').replace(/&#39;/g,"'").split('\n')
    .map(line=>line.replace(/\s+/g,' ').trim()).filter(Boolean);
  const fields = {};
  const windows = [];
  let field;
  for (const line of lines) {
    const text = line.replace(/^(?:(?:[가나다라마바사아자차카타파하]|\d{1,2})[.)]|[◦○□●▶▪-])\s*/,'');
    const heading = text.match(/^(?:추가\s*|공통\s*)?((?:신청|지원|접수|모집|제출)\s*(?:기간|기한|기일|마감일?|대상|자격|방법)|선발\s*기준|지원\s*내용|장학\s*금액|장학금\s*액)\s*[:：]?\s*(.*)$/);
    let value = text;
    if (heading) {
      const [,label,rest] = heading;
      value = rest;
      if (/기간|기한|기일|마감/.test(label)) {
        windows.push({label,value});
        field = 'window';
        continue;
      }
      field = /대상|자격|기준/.test(label) ? 'eligibility' : /방법/.test(label) ? 'method' : 'benefit';
    } else if (/^(?:[가-하\d]+\.|[○□●])\s*[가-힣]|^(?:문의|기타|결과|발표|선발인원|제출서류)/.test(line)) {
      field = undefined;
    }
    if (!field || !value) continue;
    if (field === 'window') {
      if (!windows.at(-1).value) windows.at(-1).value = value;
      field = undefined;
    } else {
      fields[field] = [fields[field],value].filter(Boolean).join('\n').slice(0,700);
    }
  }
  if (windows.length === 1) {
    const {label,value} = windows[0];
    Object.assign(fields,parseWindow(value,label));
    if (!fields.deadline && value) fields.deadlineNote = value.slice(0,150);
  }
  return fields;
}

export async function collectGrants(rows, previous, fetchPage, now = Date.now()) {
  const active = [];
  for (const item of rows) {
    const checked = reviewedGrant(item.url);
    let details;
    if (!checked) {
      try {
        details = grantDetails(await fetchPage(item.url));
      } catch (error) {
        console.warn('CNU scholarship',item.url,error.message);
        details = previous.find(old => old.url === item.url);
      }
    }
    if (closesAt((checked ?? details)?.deadline) > now) active.push({...details,...item});
  }
  return active;
}
