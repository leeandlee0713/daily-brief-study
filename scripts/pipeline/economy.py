"""Merge dated statistical series and trade and issuer snapshots. Only publish complete country records."""
from pathlib import Path
import csv, datetime as dt, io, json, re, subprocess, sys, time
from lxml import html, etree

here=Path(__file__).parent
data_dir=here.parents[1]/'public/data'
config=json.loads((here/'economies.json').read_bytes())
cache=Path(sys.argv[2]) if len(sys.argv)>2 else None
today=dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date()

def read(key,url):
    if cache:return (cache/key).read_text('utf8')
    time.sleep(.4)
    return subprocess.check_output(['curl','-fsSL','--max-time','22','--max-filesize','6000000','-A','Mozilla/5.0',url]).decode('utf8-sig')

def save(name,result):
    file=data_dir/(name+'.json')
    temp=file.with_suffix('.tmp')
    temp.write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n','utf8')
    temp.replace(file)

def clean(e):
    return ' '.join(e.text_content().split())

def trade(code):
    # WITS HS6 descriptions may be truncated. Only translate an exact known description.
    url='https://wits.worldbank.org/CountryProfile/en/Country/'+code+'/Year/LTST/Summarytext'
    root=html.fromstring(read('t'+code,url))
    year=int(re.search(r'Trade Summary (20\d\d)',clean(root))[1])
    out={'year':year,'url':url.replace('LTST',str(year))}
    for direction,phrase in [('out','exports to'),('in','imports from')]:
        places=[];goods=[]
        for el in root.xpath('//li'):
            line=clean(el)
            m=re.search(phrase+r' (.+?) worth US\$ ([\d,\.]+) million, with a partner share of ([\d.]+) percent',line)
            if m:places.append([config['partners'].get(m[1],m[1]),float(m[3])])
            pattern=' exported ' if direction=='out' else ' imported '
            m=re.search(pattern+r'(.+?)\s*, worth ([\d,.]+) \(US\$ Thousands\)',line)
            if m:goods.append([config['products'].get(m[1],m[1]),round(float(m[2].replace(',',''))/1e6,3)])
        if min(len(places),len(goods))<5:raise ValueError((code,places,goods))
        out[direction]={'places':places[:5],'goods':goods[:5]}
    return out

def companies(code,url):
    raw=read('c'+code,url+'?download=csv')
    rows=[]
    for r in csv.DictReader(io.StringIO(raw)):
        if len(rows)==12:break
        if r['Name'] and r['Symbol'] and float(r['marketcap'])>0:
            rows.append([r['Name'],r['Symbol'],round(float(r['marketcap'])/1e9,3)])
    if len(rows)<10 or len(set(r[1] for r in rows))!=len(rows):raise ValueError('Company count')
    return {'asOf':str(today),'rows':rows,'url':url}

def economies():
    file=data_dir/'economies.json'
    previous=json.loads(file.read_bytes())['countries'] if file.exists() else {}
    table=json.loads(read('country','https://api.worldbank.org/v2/country?per_page=500&format=json'))[1]
    valid={r['id'] for r in table if r['region']['value']!='Aggregates' and r['region']['id']!='NA'}
    iso2={r['id']:r['iso2Code'] for r in table}
    out={k:dict(name=n,iso2=iso2[k],region=reg,sectors=sec,series={}) for k,(n,reg,sec,_) in config['countries'].items()}
    ranks={}
    for key,indicator in config['wb'].items():
        url=f'https://api.worldbank.org/v2/country/all/indicator/{indicator}?format=json&date=2019:{today.year-1}&per_page=20000'
        meta,rows=json.loads(read(key,url))
        assert meta['pages']==1 and len(rows)>1200
        for r in rows:
            iso,y,v=r['countryiso3code'],r['date'],r['value']
            if v is None:continue
            if iso in valid and key in ['gdp','pop','pp','exGoods','imGoods']:
                ranks.setdefault(key,{}).setdefault(y,{})[iso]=v
            if iso in out:out[iso]['series'].setdefault(key,[]).append([int(y),round(v,4)])
    for code,c in out.items():
        for points in c['series'].values():points.sort()
        for key in ['gdp','real','pop','growth','exGoods','imGoods']:assert len(c['series'][key])>=4
        c['rank']={}
        for key,years in ranks.items():
            y=next(d for d in sorted(years,reverse=True) if code in years[d] and len(years[d])>140)
            values=years[y]
            c['rank'][key]=[int(y),1+sum(v>values[code] for v in values.values()),len(values)]
        for key,func in [('trade',trade),('companies',lambda k:companies(k,config['countries'][k][3]))]:
            try:c[key]=func(code)
            except Exception as error:
                if cache or key not in previous.get(code,{}):raise
                print('Keep prior snapshot',code,key,str(error)[:75])
                c[key]=previous[code][key]
    save('economies',dict(countries=out,indicators=config['wb'],asOf=str(today)))
    print('Country dashboards:',len(out))

def rates():
    file=data_dir/'rates.json'
    data=json.loads(file.read_bytes()) if file.exists() else {}
    def put(id,label,url,points):
        series=sorted([p for p in points if p[0]<=str(today)])[-32:]
        if len(series)<2: raise ValueError('Missing series '+id)
        if id not in data or data[id]['points'][-1][0]<=series[-1][0]:
            data[id]=dict(label=label,url=url,points=series)
    url='https://www.bok.or.kr/portal/singl/baseRate/list.do?dataSeq=01&menuNo=200656'
    try:
        root=html.fromstring(read('bok',url))
        vals=[]
        for el in root.xpath('//table//tr'):
            m=re.match(r'(\d{4}) (\d+)월 (\d+)일 ([\d.]+)',clean(el))
            if m:vals.append([str(dt.date(int(m[1]),int(m[2]),int(m[3]))),float(m[4])])
        put('BOK','한국은행 기준금리',url,vals)
    except Exception as e:print('BOK unavailable',e)
    for key,label,group in [('effr','미국 연방기금 실효금리','unsecured'),('sofr','미국 담보부 익일물 금리','secured')]:
        try:
            url=f'https://markets.newyorkfed.org/api/rates/{group}/{key}/last/30.json'
            series=json.loads(read(key,url))['refRates']
            put(key.upper(),label,'https://www.newyorkfed.org/markets/reference-rates/'+key,[[r['effectiveDate'],r['percentRate']] for r in series])
        except Exception as e:print(key,'unavailable',e)
    try:
        year=today.year
        raw=read('tsy',f'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value={year}')
        rows=[{etree.QName(el).localname:el.text for el in entry} for entry in etree.fromstring(raw.encode(),etree.XMLParser(no_network=True,resolve_entities=False)).xpath('//*[local-name()="properties"]')]
        for tenor in ['1MONTH','3MONTH','6MONTH','1YEAR','2YEAR','3YEAR','5YEAR','7YEAR','10YEAR','20YEAR','30YEAR']:
            t=tenor.replace('YEAR','년').replace('MONTH','개월')
            k='BC_'+tenor
            prior=data.get(k,{}).get('points',[])
            points=dict(prior+[[r['NEW_DATE'][:10],float(r[k])] for r in rows if r.get(k)])
            put(k,'미 국채 '+t,'https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve',[[d,v] for d,v in points.items()])
    except Exception as e:print('Treasury unavailable',e)
    assert len(data)>=14
    print('Rates',[(k,x['points'][-1]) for k,x in data.items()][:4])
    save('rates',data)
if __name__=='__main__':
    (rates if sys.argv[1]=='rates' else economies)()
