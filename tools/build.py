from pathlib import Path
import json, re, base64, sys, gzip, urllib.request, html
from voice import ROOT, lines, plain, key
import pykakasi
site=ROOT/'site'
kakasi=pykakasi.kakasi()
def get(url):
    request=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'})
    data=urllib.request.urlopen(request,timeout=20).read()
    return (gzip.decompress(data) if data[:2]==b'\x1f\x8b' else data).decode('utf8')
def resources():
    data=get('https://www.bilibili.com/video/BV1j741167og/')
    parts=[json.loads('"'+v+'"') for v in re.findall(r'"part":"(.*?)"',data)]
    assert len(parts)==150, len(parts)
    links={}
    for book in [1,2]:
        page=html.unescape(get(f'https://nihongodesk.com/textbooks/minna-no-nihongo/beginner-{book}/'))
        offset=0
        for n,count in re.findall(r'课次 (\d+).*?(\d+) 段音频',page):
            n,count=int(n),int(count)
            links[n]={'read':f'https://nihongodesk.com/reader/?book=minna-shokyu-{book}&lesson=lesson-{n:02d}',
                      'tracks':list(range(offset+1,offset+1+count)),'video':[]}
            offset+=count
        assert offset==[87,75][book-1]
    assert len(links)==50
    for i,v in enumerate(parts,1):
        label='单词' if '单词' in v else '语法'+(v[-1] if v[-1].isdigit() else '') if '语法' in v else '练习'
        if '1-8' in v:continue
        if '/' in v: ns=[1,2]
        elif '49+50' in v: ns=[49,50]
        else:
            digit='零一二三四五六七八九'
            a=re.search('第(.*?)课',v)[1]
            if '十' in a:
                x,y=a.split('十')
                ns=[digit.index(x or '一')*10+digit.index(y or '零')]
            else:ns=[digit.index(a)]
        for n in ns: links[n]['video'].append([label,i])
    assert all(len(v['video'])>=3 for v in links.values())
    return links
links_path=ROOT/'content'/'links.json'
if '--links' in sys.argv or not links_path.exists():
    links_path.write_text(json.dumps(resources(),indent=1,ensure_ascii=False),encoding='utf8')
links=json.loads(links_path.read_text('utf8'))
fix=dict(時に='じに',飯='はん',今日は='きょうは',開け='あけ',開き='あき',開い='あい',人='ひと',入ら='はいら',入る='はいる',日='ひ',日本='にほん',止まり='とまり',描い='かい',後='のち')
def ruby(s):
    result=''
    for j in kakasi.convert(s):
        x=j['orig']
        y=fix.get(x,j['hira'])
        if not re.search('[一-龥]',x):
            result+=x
            continue
        while x and y and x[-1]==y[-1]: x,y=x[:-1],y[:-1]
        result+=x+'{'+y+'}'+j['orig'][len(x):]
    return result.replace('三十{さんじゅう}分{ふん}','三十分{さんじゅっぷん}')
def sentence(s,cn):
    val=plain(s)
    row=dict(jp=ruby(val),cn=cn,audio=key(s))
    if '[' in s:
        left,rest=s.split('[')
        a,right=rest.split(']')
        row.update(answer=a,prompt=left+'（　）'+right)
    return row
lessons={}
for n,t,g,pairs in lines():
    if n==11:
        pairs.insert(3,('この店に店員が四人います。','这家店里有四名店员。'))
        pairs.append(('毎日、[三十分]日本語を勉強します。','每天学三十分钟日语。'))
    entries=[sentence(s,cn) for s,cn in pairs]
    lessons[n]=dict(title=t,grammar=g,sentences=[e for e in entries if 'answer' not in e],quiz=[e for e in entries if 'answer' in e],**links[str(n)])
assert list(lessons)==list(range(1,51))
assert all(len(l['quiz'])>=3 for l in lessons.values())
data='const COURSE='+json.dumps(lessons,ensure_ascii=False,separators=(',',':'))+';\n'
(site/'course.js').write_text(data,encoding='utf8')
print('Built',len(lessons),'lessons')
