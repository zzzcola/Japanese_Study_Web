"""Check the course, public file boundaries and distributable archives."""
from pathlib import Path
import json,re,zipfile
root=Path(__file__).resolve().parents[1]
site=root/'site'
course=json.loads((site/'course.js').read_text('utf8').strip().removeprefix('const COURSE=').removesuffix(';'))
assert [int(x) for x in course]==list(range(1,51))
clips=set()
for key,lesson in course.items():
    n=int(key)
    assert len(lesson['video'])>=3 and all(1<=p<=150 for label,p in lesson['video'])
    assert lesson['read'].endswith(f'book=minna-shokyu-{1 if n<26 else 2}&lesson=lesson-{n:02}')
    assert len(lesson['sentences'])==len(lesson['quiz'])>=3
    for a in lesson['sentences']+lesson['quiz']:
        assert a['cn'] and a['jp']
        assert a['audio'] not in clips
        clips.add(a['audio'])
        mp3=(site/'audio'/(a['audio']+'.mp3')).read_bytes()
        assert len(mp3)>1500 and (mp3.startswith(b'ID3') or mp3[0]==255)
    for a in lesson['quiz']:
        assert a['prompt'].count('（　）')==1
        assert a['prompt'].replace('（　）',a['answer'])==re.sub(r'\{[^}]+\}','',a['jp'])
assert len(clips)==302
assert course['11']['tracks']==[39,40,41,42]
assert course['11']['video']==[['单词',31],['语法',32],['练习',33]]
assert course['50']['video'][-1][1]==150
for start,num in [(1,87),(26,75)]:
    tracks=[t for n in range(start,start+25) for t in course[str(n)]['tracks']]
    assert tracks==list(range(1,num+1))
allowed={'index.html','icon.svg','shop.svg','icon-192.png','icon-512.png','app.webmanifest','course.js','sw.js','style.css','app.js'} | {'audio/'+clip+'.mp3' for clip in clips}
assert allowed=={p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file()}
if (root/'github-pages.zip').exists():
    with zipfile.ZipFile(root/'github-pages.zip') as z:
        assert set(z.namelist())==allowed
        for name in allowed: assert z.read(name)==(site/name).read_bytes()
if (root/'午间日语.html').exists():
    single=(root/'午间日语.html').read_text('utf8')
    assert 'AUDIO[b.dataset.audio]' in single and '<script src=' not in single
print('OK - 50 lessons, 151 fill-ins, 151 dictations, 302 clips, 162 CD track references, clean public files')
