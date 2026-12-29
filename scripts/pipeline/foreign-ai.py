"""Refresh translated AI briefs. Keep the last edition when sources or translation fail."""
import concurrent.futures
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import html
import json
from pathlib import Path
import re
import sys
from urllib.parse import urlparse
from urllib.request import Request, urlopen
import xml.etree.ElementTree as ET

DATA = Path(__file__).resolve().parents[2] / 'public/data/daily-news.json'
FEEDS = {
    'TechCrunch': 'https://techcrunch.com/category/artificial-intelligence/feed/',
    'Ars Technica': 'https://arstechnica.com/ai/feed/',
    'The Verge': 'https://www.theverge.com/rss/ai-artificial-intelligence/index.xml',
    'The Guardian': 'https://www.theguardian.com/technology/artificialintelligenceai/rss',
    'WIRED': 'https://www.wired.com/feed/tag/ai/latest/rss',
    'IEEE Spectrum': 'https://spectrum.ieee.org/feeds/topic/artificial-intelligence.rss',
}
# Editorial context is selected independently of the translated news abstract.
CONTEXT = [
    ('copyright|royalt|licens|author[s ]|lawsuit|artists?|publishers?', 'AI가 학습한 자료와 생성 결과물의 권리는 별개다. 허락을 받은 범위와 실제 사용 방식을 함께 살펴야 한다.'),
    ('privacy|surveillance|personal data|user data|consent', '대화 기록을 서비스 운영에 쓰는 것과 모델 훈련에 다시 쓰는 것은 목적이 다르다. 동의와 거부 절차가 중요한 이유다.'),
    ('teen|children|mental health|young people', '미성년자 보호에는 연령 확인뿐 아니라 위험한 대화를 감지하고 보호자나 전문가에게 연결하는 절차도 필요하다.'),
    ('deepfake|disinformation|impersonat|scam', '생성형 AI로 합성물 제작 비용이 낮아졌다. 원본의 출처와 제작 이력을 확인하는 기술도 함께 주목받는다.'),
    ('security|malware|cyber|vulnerabilit|hackers?', 'AI가 외부 도구와 연결되면 잘못된 판단이 실제 작업에 영향을 줄 수 있다. 도구별 접근 범위와 승인 절차가 중요하다.'),
    ('electricity|water consumption|energy|data cent(er|re)|datacenter|power grid', '데이터센터를 늘리려면 연산 장치와 함께 전력, 냉각 설비, 송전망을 확보해야 한다. 설비 건설과 실제 가동 시점이 달라지는 이유다.'),
    ('nvidia|chips?|semiconductor|gpu|accelerator', 'AI 칩은 모델을 훈련하고 실행하는 데 쓰인다. 연산 성능뿐 아니라 메모리와 전력 소모가 실제 처리 비용을 좌우한다.'),
    ('funding|invest|billion|acqui|valuation|ipo|merger|startup', 'AI 기업은 연산 자원을 확보하기 위해 수익이 나기 전부터 자본을 조달하기도 한다. 투자액과 실제 매출은 구분해서 봐야 한다.'),
    ('robot|self-driving|autonomous vehicle', '실물 기기는 낯선 환경에서 즉시 판단해야 한다. 통제된 시연과 실제 사용 환경의 성능이 다를 수 있다.'),
    ('regulat|legislat|government|policy|antitrust|congress', 'AI 관련 규정은 모델을 만드는 회사와 서비스를 운영하는 회사에 서로 다른 의무를 부과할 수 있다. 적용 대상과 시행일을 함께 살펴야 한다.'),
    ('agents?|coding|programming|developer', 'AI 에이전트는 제안에 그치지 않고 여러 단계를 연이어 실행할 수 있다. 중간 결과를 검토하고 되돌릴 수 있는지가 중요하다.'),
    ('video|image|voice|audio|music', '생성형 AI가 여러 형태의 자료를 함께 다루면서 창작 도구에도 통합되고 있다. 결과의 품질과 이용 권한을 따로 확인할 필요가 있다.'),
    ('jobs?|workers?|layoff|workplace', '일부 업무를 자동화할 수 있다는 사실만으로 고용 변화를 예측하긴 어렵다. 도입 비용과 검수 업무까지 고려해야 한다.'),
    ('chatbot|chatgpt|gemini|claude|openai|anthropic|llm|language model|reasoning|benchmark', '언어모델의 성능은 질문 유형과 사용 환경에 따라 달라진다. 표준 시험 점수와 실제 서비스에서의 신뢰도를 함께 살펴야 한다.'),
]

def date(s):
    try:
        return datetime.fromisoformat(s)
    except ValueError:
        return parsedate_to_datetime(s)

def read(source):
    url = FEEDS[source]
    rows = []
    try:
        with urlopen(Request(url,headers={'User-Agent':'DailyBriefStudy/1.0 Newsreader'}),timeout=12) as stream:
            root = ET.fromstring(stream.read(4_000_000))
        for e in root.findall('.//item') + root.findall('{*}entry'):
            link = e.find('{*}link')
            if link is None:
                continue
            href = link.text or link.get('href','')
            if urlparse(href).scheme != 'https' or urlparse(href).hostname != urlparse(url).hostname:
                continue
            title = html.unescape(e.findtext('{*}title') or '').strip()
            when = date(e.findtext('{*}pubDate') or e.findtext('{*}published') or '')
            text = e.findtext('{*}description') or e.findtext('{*}summary') or e.findtext('{*}content') or ''
            plain = re.sub(r'\s+', ' ',re.sub('<[^>]+>', ' ',html.unescape(text))).strip()
            if re.search(r'newsletter|podcast|episode |subscribe|sign up|read more',title+' '+plain[:290],re.I):
                continue
            if source=='The Guardian' and '</p>' in text:
                paragraphs = [re.sub('<[^>]+>', ' ',html.unescape(x)).strip() for x in text.split('</p>')]
                plain = next((x for x in paragraphs if x.endswith('.') and len(x)>55), '')
            lead = re.split(r'(?<=[.!?])\s+(?=[A-Z“])',plain)[0]
            if not 52 <= len(lead) <= 340 or not 15 <= len(title) <= 165 or lead.lower().startswith(('read more','sign up','subscribe')) or lead.endswith(('…','...')):
                continue
            topic = (title+' '+lead).lower()
            if not re.search(r'\bai\b|artificial intelligence|chatgpt|openai|anthropic|claude|nvidia|gemini|machine learning|deepfake|chatbot|language models?',topic):
                continue
            context = next((c for pattern,c in CONTEXT if re.search(pattern,title.lower())),None)
            context = context or next((c for pattern,c in CONTEXT if re.search(pattern,topic)),None)
            if context:
                rows.append(dict(url=href,source=source,title=title,summary=lead,at=when.isoformat(),background=context))
    except Exception as exc:
        print(source, str(exc)[:100])
    return rows

def translate(texts):
    import torch
    from transformers import M2M100ForConditionalGeneration, M2M100Tokenizer
    torch.set_num_threads(2)
    model = 'facebook/m2m100_418M'
    rev = '55c2e61bbf05dfb8d7abccdc3fae6fc8512fd636'
    tok = M2M100Tokenizer.from_pretrained(model,revision=rev)
    tok.src_lang = "en"
    mt = M2M100ForConditionalGeneration.from_pretrained(model,revision=rev,weights_only=True).eval()
    with torch.inference_mode():
        for i in range(0,len(texts),4):
            batch = tok(texts[i:i+4],return_tensors='pt',padding=True,truncation=True,max_length=160)
            result = mt.generate(**batch, forced_bos_token_id=tok.get_lang_id("ko"),num_beams=3,max_new_tokens=160,no_repeat_ngram_size=4)
            yield from tok.batch_decode(result,skip_special_tokens=True)

def terms(t):
    return set(re.findall('[가-힣]{2,}|[a-z0-9]{3,}',t.lower())) - set('the how for and new are its this with from'.split())

def duplicate(a,b):
    x,y = terms(a['title']),terms(b['title'])
    return a['url']==b['url'] or a['background']==b['background'] or (len(x&y)>=2 and len(x&y)>=.55*min(len(x),len(y)))

def main():
    data = json.loads(DATA.read_text(encoding='utf8'))
    section = next(s for s in data if s['id']=='ai')
    old = section['items']
    now = datetime.now(timezone.utc)
    test = '--preview' in sys.argv
    with concurrent.futures.ThreadPoolExecutor(4) as pool:
        rows = sum(pool.map(read,FEEDS),[])
    candidates = []
    for r in sorted(rows,key=lambda r:date(r['at']),reverse=True):
        if not 0 <= (now-date(r['at'])).total_seconds() < 7*86400:
            continue
        if not test and (date(r['at']) <= date(section['asOf']) or any(r['url']==o['url'] for o in old)):
            continue
        if not any(duplicate(r,o) for o in candidates):
            candidates.append(r)
    print('eligible',len(candidates))
    if not candidates or '--check' in sys.argv:
        return
    translated = iter(translate([text for r in candidates[:10] for text in (r['title'],r['summary'])]))
    fresh = []
    for row in candidates[:10]:
        title,summary = next(translated).strip(),next(translated).strip()
        if re.search(r'[\u4e00-\u9fff\ufffd]|(.)\1{5}',title+summary):
            continue
        if len(summary)>275 or len(title)>115 or not summary.endswith(('.', '?', '!', '다', '요','”')):
            continue
        if len(re.findall('[가-힣]',title))>=5 and len(re.findall('[가-힣]',summary))>=12 and title!=summary:
            fresh.append(dict(row,title=title,summary=summary,machine=True))
    if test:
        print(json.dumps(fresh,ensure_ascii=False))
        return
    selected = []
    for r in sorted(fresh+old,key=lambda r:date(r['at']),reverse=True):
        if sum(s['source']==r['source'] for s in selected)<4 and not any(duplicate(r,s) for s in selected):
            selected.append(r)
        if len(selected)==10:
            break
    if len(selected)==10 and any(s in fresh for s in selected):
        section.update(items=selected,asOf=now.isoformat())
        tmp = DATA.with_suffix('.tmp')
        tmp.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
        tmp.replace(DATA)

if __name__ == '__main__':
    main()
