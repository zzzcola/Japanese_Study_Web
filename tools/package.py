"""Write a Pages-ready ZIP and a self-contained desktop copy, excluding the private CDs."""
from pathlib import Path
import hashlib, json, zipfile, base64, re
from PIL import Image, ImageDraw
root=Path(__file__).resolve().parents[1]
site=root/'site'
icon=Image.new('RGB',(800,800),'#f8f9f5')
draw=ImageDraw.Draw(icon)
draw.ellipse((220,80,580,440),fill='#ee8245')
draw.polygon([(60,280),(200,290),(400,420),(600,290),(740,280),(740,640),(600,655),(400,740),(200,655),(60,640)],fill='#0c6553')
for coords in [(400,420,400,740),(160,420,300,480),(640,420,500,480)]:draw.line(coords,fill='white',width=35)
for d in [192,512]:icon.resize((d,d),Image.Resampling.LANCZOS).save(site/f'icon-{d}.png')
def read(f):return (site/f).read_text('utf8')
def encoded(f):return base64.b64encode((site/f).read_bytes()).decode()
names=['index.html','app.js','course.js','style.css','app.webmanifest','icon.svg','shop.svg','icon-192.png','icon-512.png']
clips=sorted(set(re.findall(r'"audio":"([0-9a-f]{20})"',read('course.js'))))
assert len(clips)==302
names.extend(f'audio/{k}.mp3' for k in clips)
digest=hashlib.sha256()
for name in names: digest.update((site/name).read_bytes())
worker=(root/'tools'/'worker.js').read_text('utf8')
digest.update(worker.encode())
(site/'sw.js').write_text(worker.replace('__VERSION__',digest.hexdigest()[:14]).replace('__FILES__',json.dumps(names)),encoding='utf8')
with zipfile.ZipFile(root/'github-pages.zip','w',zipfile.ZIP_DEFLATED) as out:
    for f in names+['sw.js']:out.write(site/f,f)
s=read('index.html')
s=re.sub('<link rel="(?:apple-touch-icon|manifest)"[^>]*>','',s)
for f in ['icon.svg','shop.svg']:s=s.replace('"'+f+'"','"data:image/svg+xml;base64,'+encoded(f)+'"')
s=s.replace('<link rel="stylesheet" href="style.css">','<style>'+read('style.css')+'</style>')
s=s.replace('<script src="course.js"></script>','<script>'+read('course.js')+'const AUDIO='+json.dumps({k:encoded('audio/'+k+'.mp3') for k in clips})+'</script>')
js=read('app.js').replace(chr(96)+'audio/$'+'{b.dataset.audio}.mp3'+chr(96),"'data:audio/mpeg;base64,'+AUDIO[b.dataset.audio]").replace("if('serviceWorker' in navigator", "if(false").replace('本地版需要保留整个 site 文件夹。','本文件已内置 50 课和 Nanami 音频。')
s=s.replace('<script src="app.js"></script>','<script>'+js+'</script>')
(root/'午间日语.html').write_text(s,encoding='utf8')
print('Packaged',len(names),'resources')
