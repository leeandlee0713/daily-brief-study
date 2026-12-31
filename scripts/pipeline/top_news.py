"""Daily publisher-direct political briefing, with per-edition fallback.
Read the body, retain a short attributed lead and structured facts, never the page.
"""
import datetime as dt
import email.utils
import html
import re
import time
from pathlib import Path
import json
from lxml import etree, html as dom

FEEDS=[
 ('dom','연합뉴스','https://www.yna.co.kr/rss/politics.xml'),
 ('world','연합뉴스','https://www.yna.co.kr/rss/international.xml'),
 ('dom','SBS','https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=01&plink=RSSREADER'),
 ('world','SBS','https://news.sbs.co.kr/news/SectionRssFeed.do?sectionId=07&plink=RSSREADER'),
]
# Editorial interpretation is separate from the publisher's words.
RULES=[
 ('입법','일몰|법안|개정안|필리버스터|본회의|상임위','상임위 심사와 본회의 의결, 공포는 서로 다른 단계다. 부칙에는 효력이 시작되거나 끝나는 날짜가 정해질 수 있다.','법안의 어느 조항이 언제 바뀔까?','의안 원문과 최종 의결문에서 대상과 적용 시점을 비교해야 한다.','후속 표결이나 관보 게재가 확인되면 실제 적용 일정을 판단할 수 있다. 협상이 길어지면 경과 규정이 중요해진다.'),
 ('인사','후보자|임명|지명|내정|장관 인선|청문회','후보를 추천하거나 지명한 시점과 실제 직무를 시작하는 시점에는 차이가 있다.','인선 절차에서 아직 남은 결정은 무엇일까?','공식 인선 발표 여부와 경력 검증, 직위별 임명 절차를 구분해야 한다.','후속 인사 발표와 업무 인계 일정이 나오면 지휘 체계가 바뀌는 시점을 확인할 수 있다.'),
 ('사법','탄핵|판결|법원|기소|선고|재판|수사|특검|검찰|체포','수사기관의 판단과 법원의 결정은 절차와 효력이 다르다. 당사자의 주장도 별도로 구분해야 한다.','어떤 판단이 내려졌고 무엇이 남았을까?','공식 결정문이 다루는 범위와 당사자의 반론을 비교해야 한다.','추가 심리나 불복 절차가 진행되면 일정이 달라질 수 있다. 다음 결정의 주문과 효력 발생 시점이 관건이다.'),
 ('정당','민주당|국민의힘|공천|여야|당대표|원내대표|비대위|탈당|국힘','당내 의견은 의결 기구의 결정이나 소속 의원들의 실제 표결로 이어질 때 정책에 영향을 준다.','개별 발언이 공식 당론이 될까?','발언자가 대표하는 범위와 당내 의사 결정 절차를 살펴야 한다.','지도부의 공식 입장과 의원총회 결과가 일치하면 협상 방향이 구체화될 수 있다.'),
 ('선거','총선|대선|투표|선거|개표','투표율과 유효 득표율, 의석 배분은 서로 다른 기준으로 계산한다.','표심이 실제 권력 구성에 어떻게 반영될까?','선거 방식과 당선 확정 절차에 따라 득표 결과와 의석 점유율이 달라질 수 있다.','선거 당국의 확정 발표와 이후의 연대 움직임을 함께 살펴야 한다.'),
 ('통상','수출|수입|관세|제재|무역|통상|반도체|공급망','통상 조치는 품목과 원산지, 예외 규정에 따라 기업별 적용 범위가 달라진다.','어떤 품목과 거래가 영향을 받을까?','발표 시점과 세관·금융기관이 실제 기준을 적용하는 시점에는 차이가 있을 수 있다.','시행 지침과 유예 기간이 정해지면 한국 기업의 비용과 납기에 미칠 영향을 구체화할 수 있다.'),
 ('한반도','북한|김정은|북미|비핵화|남북|北','한반도 정세를 판단할 때는 각국의 공식 담화와 실제 외교·군사 활동을 나눠 봐야 한다.','발언 이후 행동이나 대화 조건도 달라질까?','상대국이 확인한 내용과 일방 발표에만 등장하는 주장을 구분해야 한다.','실무 접촉이 공개되면 협상 의제가 드러날 수 있다. 긴장이 이어지면 양측의 공식 대응과 후속 일정을 확인해야 한다.'),
 ('분쟁','휴전|교전|공습|우크라|침공|포로|가자|미사일|군사|전쟁|반군|공격','분쟁 당사자의 발표는 시점과 집계 범위가 다르다. 중재국과 국제기구가 확인한 내용도 함께 볼 필요가 있다.','현장에서 어느 조치까지 확인됐을까?','당사자가 밝힌 계획과 실제 이행을 분리하고 인원·기간에 대한 양측 설명을 비교해야 한다.','후속 협의가 열리면 이행 기한과 감시 절차가 쟁점이 될 수 있다. 현장 상황이 악화되면 기존 일정도 달라질 수 있다.'),
 ('외교','정상회담|정상회의|트럼프|시진핑|푸틴|회담|안보리|외교|협상|유엔|다카이치|공동성명|총리|순방|방한','정상이나 외교 당국의 개별 발표와 당사국 모두가 동의한 문서에는 차이가 있을 수 있다.','양측이 함께 확인한 합의는 어디까지일까?','발표에 구체적인 이행 주체와 시한이 명시됐는지, 상대국 설명에 같은 내용이 있는지 확인해야 한다.','공동 발표문과 실무 회의 일정이 나오면 선언적 제안과 실제 추진 사업을 구분하기 쉬워진다.'),
 ('국정','대통령|청와대|국무회의|예산|정부|총리실|정책|국정|부처','정부의 정책 발표는 예산 편성이나 제도 정비를 거쳐 현장에서 집행된다.','정책이 실제로 바꾸는 대상과 시점은 무엇일까?','정책의 대상, 담당 부처, 비용 부담 주체를 구분해야 파급 범위를 판단할 수 있다.','세부 지침이나 예산 배정이 공개되면 수혜 범위와 집행 시점을 확인할 수 있다.'),
]
ROLES={'이재명':'한국 대통령','트럼프':'미국 대통령','김정은':'북한 국무위원장','시진핑':'중국 국가주석','푸틴':'러시아 대통령','젤렌스키':'우크라이나 대통령','다카이치':'일본 총리','더불어민주당':'국내 정당','국민의힘':'국내 정당','청와대':'대통령실','국회':'입법기관','헌법재판소':'헌법재판 기관','백악관':'미국 대통령실','유엔':'국제기구','안보리':'유엔 안전보장이사회'}
def plain(s):
    return ' '.join(html.unescape(s).split())
def publisher_url(url):
    return bool(re.fullmatch(r'https://(?:www\.yna\.co\.kr/view/AKR\d+|news\.sbs\.co\.kr/news/endPage\.do\?news_id=N\d+)',url))
def candidates(entry,fetch,now):
    initial,source,url=entry
    root=etree.fromstring(fetch(url).encode(),etree.XMLParser(resolve_entities=False,no_network=True))
    for r in root.findall('./channel/item'):
        title=plain(r.findtext('title') or '')
        link=(r.findtext('link') or '').strip().split('&')[0]
        if not publisher_url(link) or not 14<=len(title)<=100:continue
        if re.search(r'^\[(속보|영상|포토|인사|부고|사진|일지|그래픽|오늘|동정|사설)|운세|스포츠|여론조사|지지율|리얼미터|갤럽|%p|축구|주가|증시|홍수|실종|폭설|교통사고|구조 완료|천재지변|화재|어워즈|연예|구속영장 기각 여부|주요일정',title):continue
        found=next((rule for rule in RULES if re.search(rule[1],title)),None)
        if not found:continue
        date=email.utils.parsedate_to_datetime(r.findtext('pubDate')).astimezone(now.tzinfo)
        hours=(now-date).total_seconds()/3600
        if not 0<=hours<60:continue
        scope='world' if found[0]=='한반도' or re.search('한일|한미|한중|정상회담|트럼프|미국|북한|日총리|쿠바|우크라',title) else initial
        points=16-min(hours,36)/3+6*bool(re.search('철회|가결|부결|합의|공표|의결|지명|탄핵|침공|정상회담|개정|국무회의|연장|휴전|시행|체결|승인|발표',title))
        yield (points,found,dict(title=title,url=link,source=source,scope=scope,tags=[scope],at=date.isoformat(timespec='minutes')))
def read_body(url,fetch):
    if not publisher_url(url):return []
    root=dom.fromstring(fetch(url))
    for tag in root.xpath('//script|//style|//iframe|//button|//figure'):tag.drop_tree()
    if 'yna.co.kr' in url:
        parts=[plain(p.text_content()) for p in root.xpath('//*[contains(@class,"story-news")]//p[not(@class)]')]
    else:
        for br in root.xpath('//br'):br.tail='\n'+(br.tail or '')
        parts=[plain(p) for a in root.xpath('//*[@itemprop="articleBody"]') for p in a.text_content().splitlines()]
    rows=[]
    for line in parts:
        line=re.sub(r'^.*?=\s*연합뉴스\).*?=\s*|^\(.{1,24}=연합뉴스\)\s*.*?=\s*|^<[^>]+>','',line).strip()
        if re.search('기자입니다|기자입니다|재배포|제보|@|무단|영상편집|영상취재|취재기자|영상 제공|구독|SBS 뉴스|기자 프로필|관련 뉴스|그래픽|자세한 내용은|제공한 사진',line):continue
        rows.extend(s for s in re.split(r'(?<=다\.)\s+',line) if 20<=len(s)<240)
    return rows if sum(map(len,rows))>175 else []

def explain(story,rule,lines):
    topic,_,context,question,issue,after=rule
    title=story['title']
    text=' '.join(lines)
    if not re.search(rule[1],text):return None
    members=json.loads((Path(__file__).parents[2]/'public/data/assembly.json').read_bytes())['members']
    public={**ROLES,'조희대':'대법원장','알자이디':'이라크 총리','마르티넬리':'파나마 전 대통령','윤석열':'전 대통령','한준호':'행정안전부 장관','김성완':'청와대 대변인','국회의장':'국회 본회의 진행과 의사 일정을 담당하는 직책','민주당':'정당','외교부':'외교 정책 담당 부처','러시아 국방부':'러시아 군사 당국','국무부':'미국 외교 담당 부처'}
    people=[[n,role] for n,role in public.items() if n in text and not (n=='민주당' and '더불어민주당' in text)]
    for m in members:
        n=m['name']
        if n in public or len(n)<3 or sum(x['name']==n for x in members)>1:continue
        if n in text and re.search(re.escape(n)+r' (?:[^.]{0,14})?(?:의원|위원장|원내대표|대표|대변인)',text):
            people.append([n,m['party']+' 의원'])
    if not people:return None
    people.sort(key=lambda p:(p[0] not in title, p[0] in ['국회','유엔','청와대','국민의힘','더불어민주당','민주당'],text.index(p[0])))
    def suitable(s,limit):
        return (20<=len(s)<=limit and s.endswith('다.') and len(s.split())<=22
            and s.count('"')%2==0 and s.count('“')==s.count('”')
            and not re.match(r'[▲<\[▶]|기자|그는|이들은|이에 |이어 |또 |그러면서|촬영|자료사진',s)
            and not re.search(r'사진=|촬영|현장에 참석해 발언|제공]|기자 =|제작=|/연합뉴스',s))
    # Keep a single short, visibly attributed original sentence. No full text is persisted.
    key=next((s for s in lines[:5] if suitable(s,140)),None)
    if not key:return None
    anchor=next((s for s in lines if s!=key and re.search(r'앞서|지난|당시|그동안|배경|기존|이전|이후|작년|올해|전날|당초',s) and suitable(s,108)),None)
    if not anchor:anchor=next((s for s in lines[1:] if s!=key and suitable(s,96)),None)
    if not anchor:return None
    key='“'+key+'”'
    anchor='“'+anchor+'”'
    # Use article dates and referenced figures only where their context is clear.
    figures=[[topic,'관련 의제'],[story['at'][5:10].replace('-','.'),'보도일']]
    facts=[(v,u) for v,u in re.findall(r'(?<![\d.])(\d{1,3}(?:,\d{3})*(?:\.\d+)?)(명|개국|건|시간|일째|개월|차례|곳|석|억 원|조 원|만 명|년 만)',title)]
    if facts:figures.insert(0,[facts[0][0]+facts[0][1],'제목 속 수치'])
    return dict(mode='auto',head=topic+' · '+story['source'],summary=key,figures=figures,history=[anchor,context],people=people[:3],question=question,issue=issue,next=after)
def update(previous,now,fetch):
    all_rows=[]
    for f in FEEDS:
        try:all_rows.extend(candidates(f,fetch,now))
        except Exception as e:print('Feed unavailable',f[1],type(e).__name__)
    output=[]
    for side in ('dom','world'):
        batch=[];used=set();attempted=set();vocabulary=[]
        for cap in [1,2,5]:
            for score,rule,s in sorted(all_rows,key=lambda t:t[0],reverse=True):
                if len(batch)==5 or len(attempted)>=19:break
                if s['scope']!=side or s['url'] in attempted or sum(rule[0]==r['brief']['figures'][-2][0] for r in batch)>=cap:continue
                terms=set(x[:3] for x in re.findall('[가-힣]{2,}',s['title']))
                if any(len(terms & words)>=2 for words in vocabulary):continue
                attempted.add(s['url'])
                try:
                    time.sleep(.4)
                    body=read_body(s['url'],fetch)
                    if not body:continue
                    brief=explain(s,rule,body)
                    if not brief:continue
                    batch.append({**s,'brief':brief})
                    used.add(s['url']);vocabulary.append(terms)
                except Exception as e:print('Skipped article',type(e).__name__)
        for old in previous:
            if len(batch)==5:break
            if old['scope']==side and old['url'] not in used and old.get('brief'):
                batch.append(old)
        if len(batch)!=5:return previous
        output+=batch
    return output
