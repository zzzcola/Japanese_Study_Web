"""Generate Nanami clips from the course script. Only the Japanese lines go to TTS."""
import asyncio, hashlib, re, os, sys
from pathlib import Path
import edge_tts
ROOT = Path(__file__).resolve().parents[1]
VOICE = 'ja-JP-NanamiNeural'
def plain(s):
    return s.replace('[','').replace(']','')
def key(s):
    return hashlib.sha256((VOICE + plain(s)).encode()).hexdigest()[:20]
def lines():
    for path in sorted((ROOT/'content').glob('*.txt')):
        for row in path.read_text('utf8').splitlines():
            if not row.strip(): continue
            parts = row.split('|')
            assert len(parts) == 15, row
            yield int(parts[0]),parts[1],parts[2],list(zip(parts[3::2],parts[4::2]))
async def synthesize(sentences,folder):
    folder.mkdir(exist_ok=True,parents=True)
    pool = asyncio.Semaphore(3)
    async def produce(s):
        out = folder / (key(s)+'.mp3')
        if out.exists() and out.stat().st_size>900: return
        async with pool:
            tmp = out.with_suffix('.part')
            for attempt in range(5):
                try:
                    text = plain(s).replace('か。','か？') if s.endswith('か。') else plain(s)
                    await edge_tts.Communicate(text,VOICE).save(str(tmp))
                    if tmp.stat().st_size < 900: raise ValueError('Empty audio')
                    tmp.replace(out)
                    return
                except Exception as err:
                    if attempt==4: raise
                    await asyncio.sleep(2**attempt)
    await asyncio.gather(*(produce(s) for s in set(map(plain,sentences))))
if __name__ == '__main__':
    sentences=[s for n,_,_,pairs in lines() if not sys.argv[1:] or n in map(int,sys.argv[1:]) for s,_ in pairs]
    if not sys.argv[1:] or '11' in sys.argv[1:]:
        sentences.extend(['この店に店員が四人います。','毎日、三十分日本語を勉強します。'])
    asyncio.run(synthesize(sentences,ROOT/'site'/'audio'))
    print(len(sentences),'Nanami lines ready')
