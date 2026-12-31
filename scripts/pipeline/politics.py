"""Collect public source links, publication times and structured political data for Pages."""
import concurrent.futures, datetime as dt, email.utils, html, json, re, subprocess, time
from pathlib import Path
from urllib.parse import urlencode, urljoin
from lxml import html as dom, etree

file = Path(__file__).resolve().parents[2] / 'public/data/politics.json'
now = dt.datetime.now(dt.timezone(dt.timedelta(hours=9)))
today = now.date()
day = str(today)
old = json.loads(file.read_text(encoding='utf8')) if file.exists() else {}
queries = {
  'dom':'대통령 OR 국회 OR 여야 OR 당대표 OR 국무회의',
  'world':'정상회담 OR 휴전 OR 외교장관 OR 총선 OR 국제제재 OR 유엔',
  'pres':'이재명 대통령 OR 청와대 대통령',
  'ministries':'정부 장관 OR 국무총리 OR 정부 정책 발표',
  'parties':'민주당 OR 국민의힘 OR 개혁신당 OR 조국혁신당',
  'assembly':'국회 본회의 OR 상임위 OR 국회 청문회',
  'shock':'정치인 사퇴 OR 의원 징계 OR 국회 수사 OR 의원 기소',
  'media':'사설 정치 OR 칼럼 국회 OR 사설 정부',
  'living':'정부 물가 OR 주거 정책 OR 고용 정책 OR 교육부 OR 의료 정책',
  'asia':'일본 총리 OR 다카이치 OR 시진핑 OR 동남아 정상',
  'risk':'정권교체 OR 쿠데타 OR 내각붕괴 OR 시위대 OR 반정부',
  'rivalry':'미중 OR 미·중 OR 미중관계 OR 미중갈등',
  'sanctions':'대북제재 OR 경제제재 OR 대러제재 OR 제재안 OR 수출통제',
  'defense':'국제 분쟁 OR 전쟁 OR 우크라이나 OR 중동 휴전 OR 가자지구',
  'trade':'미중 무역 OR 관세 OR 수출통제 OR 경제 제재 OR 희토류',
  'north':'북한 OR 김정은 OR 남북관계',
  'diplomacy':'외교부 OR 외교 일정 OR 정상회의 OR 다자회담',
  'signal':'임명 OR 내정 OR 사퇴 OR 신임장',
  'social':'정치 유튜브 OR 대통령 SNS OR 정치권 온라인 커뮤니티',
  'case':'대법원 선고 OR 헌법재판소 OR 공판 정치 OR 특검 기소',
  'check':'정치 팩트체크 OR 대통령 팩트체크 OR 국회 팩트체크',
  'promise':'국정과제 OR 대통령 공약 OR 대선 공약',
  'abroad':'"South Korea" (president OR Seoul OR trade) (site:reuters.com OR site:bbc.com OR site:apnews.com OR site:ft.com OR site:nikkei.com OR site:theguardian.com OR site:scmp.com OR site:bloomberg.com)',
}
world = {'world','asia','risk','defense','trade','north','diplomacy','abroad','rivalry','sanctions'}
def fetch(url, enc='utf8'):
    retry = url.startswith(('https://likms.assembly.go.kr/', 'https://www.gallup.co.kr/'))
    options = ['--connect-timeout','10','--max-time','25','--retry','1','--retry-delay','2'] if retry else ['--max-time','12']
    raw = subprocess.check_output(['curl','-fsSL','-A','Mozilla/5.0','-b','','--max-redirs','4',*options,'--max-filesize','5000000',url],stderr=subprocess.PIPE)
    return raw.decode(enc,errors='replace')
def text(node):
    return ' '.join(node.text_content().split())
def run(jobs, worker, size=4):
    def safe(key):
        try:
            time.sleep(.32)
            return worker(key)
        except subprocess.CalledProcessError as e:
            print('Source unavailable',key,'curl',e.returncode,e.stderr.decode(errors='replace').strip()[:180])
            return []
        except Exception as e:
            print('Source unavailable',key,str(e)[:98])
            return []
    with concurrent.futures.ThreadPoolExecutor(size) as pool:
        return [row for rows in pool.map(safe,jobs) for row in rows]
def news(job):
    tag,offset=job
    past=today-dt.timedelta(days=offset)
    window = f'after:{past-dt.timedelta(days=1)} before:{past+dt.timedelta(days=1)}' if offset else 'when:7d'
    language = ('en','US','US:en') if tag=='abroad' else ('ko','KR','KR:ko')
    url='https://news.google.com/rss/search?'+urlencode(dict(q=f'({queries[tag]}) {window}',hl=language[0],gl=language[1],ceid=language[2]))
    xml=fetch(url)
    if '<!DOCTYPE' in xml: return []
    root=etree.fromstring(xml.encode(),etree.XMLParser(resolve_entities=False,no_network=True))
    out=[]
    for item in root.findall('./channel/item'):
        source=item.findtext('source') or ''
        title=html.unescape(item.findtext('title') or '').removesuffix(' - '+source).strip()
        link=item.findtext('link') or ''
        if not source or not link.startswith('https://news.google.com/') or not 12<=len(title)<=150: continue
        if re.search(r'스포츠|코인|디시인사이드|블로그|인벤|더쿠|나무위키|증권방송|루리웹|인스티즈',source): continue
        if re.search(r'포토뉴스|사진\]|\[포토|부고|운세|채용|특징주|사설토토|사설도박|사설업체|주가 전망|게임 출시|[가-힣]시의회|도의회|군의회|구의회|지자체장|종목 추천|시의원|군의원|코스피|야구|축구|광고\]',title):continue
        at=email.utils.parsedate_to_datetime(item.findtext('pubDate')).astimezone(now.tzinfo)
        if at>now or (offset and at.date()!=past) or (not offset and (today-at.date()).days>6):continue
        if tag=='abroad' and not re.search('Korea|Seoul',title,re.I):continue
        if tag=='media' and not re.search('사설|칼럼|기고',title): continue
        if tag=='check' and '팩트체크' not in title: continue
        if tag in ['dom','pres','parties','assembly','shock','case','signal','social','promise'] and not re.search('대통령|청와대|국회|정부|국민의힘|민주당|총리|특검|헌재|대법|여야|이재명|개혁신당|조국혁신당|의원|탄핵|원내대표|한동훈|장동혁|헌법재판소|국정과제|공약',title):continue
        out.append(dict(at=at.isoformat(timespec='minutes'),title=title,source=source,url=link,scope='world' if tag in world else 'dom',tags=[tag]))
    return sorted(out,key=lambda x:x['at'],reverse=True)[:18 if offset else 42]
def combine(rows):
    items={}
    for row in rows:
        key=re.sub(r'\W','',row['title'])[:65]
        if key in items:
            existing=items[key]
            existing['tags']=list(dict.fromkeys(existing['tags']+row['tags']))
        else:items[key]=row
    return sorted(items.values(),key=lambda x:x['at'],reverse=True)
def papers(p):
    name,id=p
    root=dom.fromstring(fetch('https://media.naver.com/press/'+id+'/newspaper'))
    out=[]
    for a in root.xpath('(//div[@class="newspaper_inner"])[1]//a[contains(@href,"/article/newspaper/")]'):
        url=a.get('href')
        m=re.search(r'date=(\d{8})',url)
        if not m or not url.startswith('https://n.news.naver.com/'):continue
        date=str(dt.datetime.strptime(m[1],'%Y%m%d').date())
        out.append(dict(title=text(a),url=url,date=date,source=name))
    return out[:4]
def bills(_):
    base='https://likms.assembly.go.kr'
    root=dom.fromstring(fetch(base+'/bill/bi/main/mainPage.do'))
    out=[]
    for section,stage in [('mooringBill','접수'),('beforePropose','본회의 부의'),('finishBill','본회의 처리')]:
        for a in root.xpath('//*[@id="first__tab_state__'+section+'"]//li/a[starts-with(@href,"/bill/bi/billDetailPage.do")]'):
            title=a.xpath('.//p[@class="title_roll"]')
            m=re.search(r'(22\d{5})\s*(.*?)\s*(20\d\d-\d\d-\d\d)',text(a))
            if not title or not m:continue
            out.append(dict(title=text(title[0]),url=base+a.get('href'),number=m[1],stage=stage,detail=m[2],date=m[3]))
    return out
def schedules(_):
    base='https://www.president.go.kr'
    r=dom.fromstring(fetch(base+'/'))
    return [dict(title=text(a),date=str(dt.datetime.strptime(a.get('href')[-8:],'%Y%m%d').date()),url=base+a.get('href'),source='청와대') for a in r.xpath('//div[@class="swiperSchedule"]//a[starts-with(@href,"/schedule/")]') if a.get('href')[-8:].isdigit()]
def parliament(_):
    root=etree.fromstring(fetch('https://www.yna.co.kr/rss/politics.xml').encode(),etree.XMLParser(resolve_entities=False,no_network=True))
    for item in root.findall('./channel/item'):
        title=item.findtext('title') or ''
        url=item.findtext('link') or ''
        if '[오늘의 국회일정]' in title and url.startswith('https://www.yna.co.kr/view/'):
            date=email.utils.parsedate_to_datetime(item.findtext('pubDate')).astimezone(now.tzinfo).date()
            if date==today:return [dict(title='오늘의 국회 일정 · 연합뉴스',date=day,url=url,source='연합뉴스')]
    return []
def elections(_):
    base='https://www.electionguide.org'
    r=dom.fromstring(fetch(base+'/elections/'))
    out=[]
    for tr in r.xpath('//tr[td/img and td/strong]'):
        a=tr.xpath('.//a[starts-with(@href,"/elections/id/")]')
        country=tr.xpath('.//a[starts-with(@href,"/countries/id/")]')
        if not a or not country:continue
        try: date=dt.datetime.strptime(text(tr.xpath('.//strong')[0]),'%b %d %Y').date()
        except ValueError:continue
        if date<today:continue
        out.append(dict(title=text(a[0]),country=text(country[0]),url=base+a[0].get('href'),date=str(date),tentative='(t)' in text(tr)))
    return out[:24]
def poll(seq):
    url='https://www.gallup.co.kr/gallupdb/reportContent.asp?seqNo='+str(seq)
    z=text(dom.fromstring(fetch(url,'cp949')))
    survey=re.search(r'조사기간:\s*(.+?) ·.*?조사대상: (.*?) · 표본오차: (.*?) ·.*?응답률: ([\d.]+%)',z)
    values=re.search(r"\[대통령 직무 평가\].{0,25}?(\d+)%.*?(\d+)%.{0,260}?\[정당 지지도\](.{1,110}?)무당",z)
    date=re.search(r'조사일\s*:\s*(\d{4}/\d\d/\d\d)',z)
    if not (survey and values and date and '전화조사원' in z):return []
    parties=[re.search(name+r'\s+(\d+)%',values[3]) for name in ('더불어민주당','국민의힘')]
    if not all(parties):return []
    return [dict(url=url,period=survey[1],sample=survey[2],margin=survey[3],response=survey[4],date=date[1].replace('/','-'),values=[int(v) for v in [values[1],values[2],parties[0][1],parties[1][1]]])]
def gallup(_):
    r=dom.fromstring(fetch('https://www.gallup.co.kr/gallupdb/report.asp','cp949'))
    ids=[re.search(r'\d+',a.get('onclick'))[0] for a in r.xpath('//a[contains(@onclick,"fn_viewContents")]') if '데일리 오피니언 제' in text(a)]
    return run(ids,poll,2)

def current_items(rows, previous):
    # A partial RSS response should not erase an entire subject until the next job.
    window=str(today-dt.timedelta(days=6))
    fresh=[r for r in rows if r['at'][:10]>=window]
    if len(fresh)<20:return previous
    sparse={tag for tag in queries if sum(tag in r['tags'] for r in fresh)<5}
    fallback=[r for r in previous if r['at'][:10]>=window and sparse.intersection(r['tags'])]
    return combine(fresh+fallback)

def collect():
    past=str(today-dt.timedelta(days=30))
    jobs=[(tag,0) for tag in queries]
    history=old.get('history',{})

    rows=run(jobs,news,3)
    fresh=current_items(rows,old.get('items',[]))
    for date in {past,day,*[r['at'][:10] for r in fresh]}:
        data=combine([r for r in rows if r['at'][:10]==date]+history.get(date,[]))
        if data:history[date]=[r for side in ['dom','world'] for r in [x for x in data if x['scope']==side][:10]]
    history={k:v for k,v in sorted(history.items()) if past<=k<=day}
    first=run([('경향신문','032'),('동아일보','020'),('중앙일보','025'),('한겨레','028'),('조선일보','023'),('한국일보','469')],papers,2)
    data=dict(updated=now.isoformat(timespec='minutes') if fresh and fresh!=old.get('items') else old.get('updated'),items=fresh,history=history,papers=first or old.get('papers',[]))
    data['top']=old.get('top',[])
    data['topDate']=old.get('topDate','')
    data['priorBriefs']=old.get('priorBriefs',[])
    if data['topDate']!=day:
        try:
            from top_news import update
            edition=update(data['top'],now,fetch)
            if len(edition)==10 and any(n['url'] not in {o['url'] for o in data['top']} for n in edition):
                data['priorBriefs']=data['top']
                data['top']=edition
                data['topDate']=day
        except Exception as err:
            print('Keeping previous analysis',type(err).__name__)
    data['schedule']=[]
    for source,func in [('청와대',schedules),('연합뉴스',parliament)]:
        data['schedule'].extend(run([source],func) or [e for e in old.get('schedule',[]) if e['source']==source and e['date']>=day])
    data['checked']=dict(old.get('checked',{}))
    with concurrent.futures.ThreadPoolExecutor(3) as pool:
        jobs={key:pool.submit(run,[key],func) for key,func in [('bills',bills),('elections',elections),('polls',gallup)]}
        for key,job in jobs.items():
            rows=job.result()
            if rows:data['checked'][key]=now.isoformat(timespec='minutes')
            data[key]=rows or old.get(key,[])
    polls=old.get('polls',[])+data['polls']
    data['polls']=sorted({p['date']:p for p in polls}.values(),key=lambda p:p['date'])[-12:]
    print('Politics feed', {k:len(v) for k,v in data.items() if isinstance(v,(dict,list))}, data['checked'])
    if not data['items']:raise RuntimeError('No recent news')
    file.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
if __name__=='__main__': collect()
