'use strict'
const $=q=>document.querySelector(q)
const dialog=$('dialog'), panel=$('#panel'), file=$('#file')
const ids=Object.keys(COURSE).map(Number)
const key='lunch-ja-v2'
const icon={
 sound:'<path d="M3 9h4l6-5v16l-6-5H3Z" fill="currentColor"/><path d="M16 8q4 4 0 8m3-11q7 7 0 14"/>',
 settings:'<path d="M3 7h5m5 0h8M3 17h10m5 0h3"/><circle cx="10" cy="7" r="2.6"/><circle cx="15.5" cy="17" r="2.6"/>',
 stop:'<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>'
}
function svg(name){return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.7" aria-hidden="true">${icon[name]}</svg>`}
$('#settings').innerHTML=svg('settings')
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const pad=n=>String(n).padStart(2,'0')
const volume=n=>n<=25?1:2
const tabs=['例句','练习','听写','教材']
const markName=['待自评','待复习','已掌握']
const defaults=()=>({n:11,tab:0,speed:1,kana:true,cn:false,marks:{},draft:{},pos:{},notes:{},seen:{},last:{},custom:[]})
let state=defaults(),shown=false,retry=false,book=1,delay,offline=false
function toast(s){
 const t=$('#toast')
 ;(dialog.open?dialog:document.body).append(t)
 t.textContent=s;t.hidden=false
 clearTimeout(delay);delay=setTimeout(()=>t.hidden=true,4200)
}
dialog.onclose=()=>{document.body.append($('#toast'))}
function save(){
 try{localStorage.setItem(key,JSON.stringify(state))}
 catch{toast('本机存储不可用，请及时导出备份。')}
}
function validPack(items){
 if(!Array.isArray(items)||items.length>5000)throw Error('请提供最多 5000 条资料的 JSON 数组')
 const set=new Set()
 for(const a of items){
  if(!a||!ids.includes(a.lesson)||!['课本','标准习题集','补充'].includes(a.source)||typeof a.id!=='string'||!/^[a-z0-9_-]{1,48}$/i.test(a.id))throw Error('请检查课号、来源和编号')
  const id=[a.lesson,a.source,a.id].join('-')
  if(set.has(id))throw Error('重复题号 '+id)
  set.add(id)
  if(![a.jp,a.cn,a.prompt,a.answer,a.ref].every(x=>x==null||typeof x==='string'&&x.length<1500)||!a.jp?.trim()||Boolean(a.prompt)!==Boolean(a.answer))throw Error('请检查日文、题干和答案是否齐全')
 }
 return items
}
function restore(raw){
 const s=JSON.parse(raw)
 if(!ids.includes(s.n)||!Number.isInteger(s.tab)||!tabs[s.tab]||![.75,.85,1,1.15,1.25].includes(s.speed)||typeof s.kana!=='boolean'||typeof s.cn!=='boolean')throw Error('无效的学习备份')
 for(const name of ['marks','pos','draft','notes','last','seen']){
  if(!s[name]||Object.getPrototypeOf(s[name])!==Object.prototype||Object.values(s[name]).some(v=>['marks','pos','last'].includes(name)?!Number.isSafeInteger(v)||v<0||name==='marks'&&v>2||name==='last'&&v>3:typeof v!=='string'))throw Error('备份格式不正确')
 }
 validPack(s.custom)
 return s
}
try{if(localStorage.getItem(key))state=restore(localStorage.getItem(key))}catch{toast('无法读取上次的学习进度')}
book=volume(state.n)
function rows(n,tab){
 const course=COURSE[n]
 if(tab===3)return []
 const base=tab===1?course.quiz:course.sentences
 const extra=state.custom.filter(a=>a.lesson===n&&!!a.prompt===(tab===1)&&tab!==2)
 return [...base.map((a,i)=>({...a,uid:`${n}-${tab}-${i}`})),...extra.map(a=>({...a,audio:null,uid:`${n}-${tab}-${a.source}-${a.id}`}))]
}
const current=()=>rows(state.n,state.tab)
const posKey=()=>`${state.n}-${state.tab}`
function pos(){return Math.min(state.pos[posKey()]||0,Math.max(0,current().length-1))}
const item=()=>current()[pos()]
function stats(n){
 const all=[...rows(n,1),...rows(n,2)]
 const done=all.filter(x=>state.marks[x.uid]===2).length
 return [done,all.length]
}
function reviewRows(){
 return ids.flatMap(n=>[1,2].flatMap(t=>rows(n,t).map((a,i)=>({n,t,i,a})).filter(x=>state.marks[x.a.uid]===1)))
}
const btn=(act,label,cls='',attr='')=>`<button data-act="${act}" class="${cls}" ${attr}>${label}</button>`
const link=(url,label)=>`<a class="link" target="_blank" rel="noopener noreferrer" href="${esc(url)}">${label} ↗</a>`
function jp(str){return `<div class="jp" lang="ja">${esc(str).replace(/([一-龥々]+)\{([ぁ-ゖー]+)\}/g,'<ruby>$1<rt>$2</rt></ruby>')}</div>`}
function playButton(a,label){
 if(!a.audio)return ''
 return btn('play',svg('sound'),'play',`data-audio="${a.audio}" aria-label="${label}"`)
}
function sentence(a,label){
 return `<div class="words">${jp(a.jp)}${state.cn&&a.cn?`<div class="cn">${esc(a.cn)}</div>`:''}</div>${playButton(a,label)}`
}
function catalog(){
 const list=ids.filter(n=>volume(n)===book)
 const completed=list.filter(n=>{const [d,total]=stats(n);return d===total}).length
 return `<div class="row"><h3>大家的日语</h3><small>已掌握 ${completed} / 25</small></div>
 <div class="seg">${[1,2].map(b=>btn('book','初级 '+(b===1?'Ⅰ':'Ⅱ'),' ',`aria-pressed="${book===b}" data-book="${b}"`)).join('')}</div>
 <div class="lessons">${list.map(n=>{
 const [d,total]=stats(n)
 return btn('lesson',`<i>${pad(n)}</i><span>${COURSE[n].title}</span><b>${d===total?'✓':d?`${d}/${total}`:n===state.n?'●':''}</b>`,'',`aria-pressed="${state.n===n}" data-n="${n}"`)
 }).join('')}</div>`
}
function alignList(root){
 const b=root.querySelector('.lessons [aria-pressed=true]')
 if(b)b.parentNode.scrollTop=b.offsetTop-b.parentNode.offsetTop-b.parentNode.clientHeight/2+22
}
function practice(){
 const t=state.tab,a=item(),list=current(),i=pos(),dict=t===2
 const mark=state.marks[a.uid]||0
 const last=i===list.length-1
 const correct=list.filter(x=>state.marks[x.uid]===2).length
 const answer=dict?'听力原文':'参考答案'
 const prompt=dict?`<div class="row"><p>听整句，在心里复述或写下来。</p>${playButton(a,'播放听写')}</div>`:
 `<p>${a.source?esc(a.source+' · '+(a.ref||a.id)):'根据中文补全句子'}</p>${jp(a.prompt)}<p>${esc(a.cn||'')}</p>`
 return `<article class="card pad">
 <div class="row"><small>${retry?'重做 · ':''}第 ${i+1} / ${list.length} 题　·　${markName[mark]}</small><span class="small">已掌握 ${correct} / ${list.length}</span></div>
 <div class="progress"><div style="width:${correct/list.length*100}%"></div></div>
 ${prompt}
 <input id="draft" aria-label="我的答案" lang="ja" placeholder="可以默答，也可以输入日语" autocomplete="off">
 ${btn('answer',(shown?'收起':'查看')+answer,'full '+(shown?'soft':'primary'),`aria-expanded="${shown}"`)}
 ${shown?`<div class="answer">${dict?'':`<b lang="ja">${esc(a.answer)}</b>`}
 <div class="row">${sentence(a,'播放完整答案')}</div>
 ${!state.cn&&dict?`<p>${esc(a.cn)}</p>`:''}
 <div class="actions">${[1,2].map(m=>btn('mark',markName[m],'',`aria-pressed="${mark===m}" data-mark="${m}"`)).join('')}</div></div>`:''}
 <div class="row" style="margin-top:16px">${btn('prev','← 上一题','',i?'':'disabled')}${btn('next',last?(dict?'本课小结 →':'进入听写 →'):'下一题 →','soft')}</div>
 </article>`
}
function resources(){
 const n=state.n,c=COURSE[n],b=volume(n)
 return `<section class="card pad"><h3>课本与学习辅导</h3><p>在日语课桌打开第 ${n} 课，切换「正文」和「学习辅导」查阅原页。</p>
 <div class="tools">${link(c.read,'阅读第 '+n+' 课')}${link('https://plus.3anet.co.jp/mnc/omoshiro_contents/','3A 填字练习')}</div></section>
 <section class="card pad"><h3>周业繁 · 第 ${n} 课</h3><div class="tools">${c.video.map(([name,p])=>link('https://www.bilibili.com/video/BV1j741167og/?p='+p,name+' P'+p)).join('')}</div>
 <p>最近打开的分集会标记在这里。</p><small id="seen">${esc(state.seen[n]||'尚未打开')}</small></section>
 <section class="card pad"><div class="row"><h3>教材原声 · 初级 ${b===1?'Ⅰ':'Ⅱ'}</h3><small id="disc">配套 CD</small></div>
 <div class="tools">${c.tracks.map(track=>btn('cd',svg('sound')+' '+String(track).padStart(3,'0'),'',`data-track="${track}" aria-label="播放教材原声 ${track}"`)).join('')}</div>
 <p>初次使用可从 3A 官网下载本册 ZIP，再选取文件。录音只保存在当前设备。</p>
 <div class="tools">${link('https://www.3anet.co.jp/np/resrcs/'+(b===1?'230020':'240020')+'/','3A 原声下载')}${btn('zip','导入原声 ZIP','soft')}</div></section>
 <section class="card pad"><h3>第 ${n} 课笔记</h3><textarea aria-label="本课笔记" id="note" rows="3" placeholder="记下习题集页码、错题或视频时间"></textarea>
 <p>笔记自动保存在本机。原书习题和《标准习题集》可从个人资料包添加。</p>${btn('import','导入个人题目','soft')}</section>`
}
function draw(){
 const {n,tab:t}=state,c=COURSE[n]
 const [done,total]=stats(n)
 document.title=`第 ${n} 课 · ${c.title} | 午间日语`
 document.body.classList.toggle('no-kana',!state.kana)
 $('#count').textContent=reviewRows().length
 $('#side').innerHTML=catalog()
 alignList($('#side'))
 $('#hero-text').innerHTML=`<small>初级 ${volume(n)===1?'Ⅰ':'Ⅱ'}　/　第 ${pad(n)} 课</small><h1>${c.title}</h1><p lang="ja">${c.grammar}</p>`
 $('#tabs').innerHTML=tabs.map((name,i)=>btn('tab',name,'',`aria-pressed="${i===t}" data-tab="${i}"`)).join('')
 $('.bar').style.display=t===3?'none':'flex'
 for(const k of ['kana','cn'])$('[data-act='+k+']').setAttribute('aria-pressed',state[k])
 $('#speed').value=String(state.speed)
 const box=$('#content')
 if(t===0){
 box.innerHTML=`<section class="card">${current().map((a,i)=>`<div class="line"><span class="index">${pad(i+1)}</span>${sentence(a,'播放例句 '+(i+1))}</div>`).join('')}</section>
 <div class="actions">${btn('sequence','连续播放','soft')}${btn('tab','开始练习　→','primary','data-tab="1"')}</div>`
 }else if(t===3){
  box.innerHTML=resources()
  $('#note').value=state.notes[n]||''
  discStatus()
 }else{
  box.innerHTML=practice()
  $('#draft').value=retry?fresh:state.draft[item().uid]||''
 }
 $('#footer').innerHTML=`${t===3?'外部资料需要联网':'Nanami 日语女声 · 原创配套内容'+(state.custom.length?'及个人资料':'')}<div class="row">${btn('lesson','← 上一课','',`data-n="${n-1}" ${n===1?'disabled':''}`)}<span>已掌握 ${done} / ${total}</span>${btn('lesson','下一课 →','',`data-n="${n+1}" ${n===50?'disabled':''}`)}</div>`
}

let player=null,active=null,serial=0,objectUrl='',fresh='',playingAll=false,timer
function stop(){
 serial++
 clearTimeout(timer)
 if(player){player.pause();player.removeAttribute('src');player.load()}
 if(objectUrl){URL.revokeObjectURL(objectUrl);objectUrl=''}
 if(active){active.classList.remove('active');active.innerHTML=active.dataset.original;active.setAttribute('aria-label',active.dataset.label)}
 if(playingAll&&$('[data-act=sequence]'))$('[data-act=sequence]').textContent='连续播放'
 active=player=null
 playingAll=false
}
function start(b,url,sequence=false){
 const already=b===active
 stop()
 if(already&&!sequence)return
 const id=serial
 if(url instanceof Blob){objectUrl=URL.createObjectURL(url);url=objectUrl}
 active=b
 b.dataset.original=b.innerHTML
 b.dataset.label=b.getAttribute('aria-label')
 b.classList.add('active')
 b.setAttribute('aria-label','停止播放')
 b.innerHTML=svg('stop')+(b.dataset.track?' '+b.dataset.track:'')
 if(sequence){
  playingAll=true
  $('[data-act=sequence]').textContent='停止连播'
 }
 const a=player=new Audio(url)
 a.playbackRate=state.speed
 a.onended=()=>{
  if(serial!==id)return
  const buttons=[...document.querySelectorAll('[data-audio]')]
  const next=buttons[buttons.indexOf(b)+1]
  if(sequence&&next)timer=setTimeout(()=>sound(next,true),520)
  else stop()
 }
 a.play().catch(()=>{if(id===serial){stop();toast('播放失败，请检查音频和网络后再试。')}})
}
function sound(b,sequence=false){start(b,`audio/${b.dataset.audio}.mp3`,sequence)}
$('#speed').onchange=e=>{
 state.speed=Number(e.target.value)
 if(player)player.playbackRate=state.speed
 save()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
function move(n,t,i,redo=false){
 if(!ids.includes(n))return
 stop()
 if(dialog.open)dialog.close()
 state.n=n;state.tab=t;state.last[n]=t;book=volume(n)
 if(i!==undefined)state.pos[posKey()]=i
 shown=false;retry=redo;fresh=''
 save();draw()
 window.scrollTo(0,0)
}
function modal(title,body){
 stop()
 $('#heading').textContent=title
 panel.innerHTML=body
 if(!dialog.open)dialog.showModal()
 dialog.scrollTop=0
}
function settings(){
 modal('设置与备份',`<h3>离线学习</h3><p>${offline?'本机已缓存 50 课和 Nanami 音频。':location.protocol==='file:'?'本地版需要保留整个 site 文件夹。':'用 HTTPS 或 localhost 打开后，会自动缓存页面和全套 Nanami 音频。'}</p>
 <h3>学习进度</h3><p>草稿、掌握状态、课程笔记和个人题目保存在当前浏览器。更换设备或清理数据前请导出。原声 ZIP 需单独保留。</p>
 <div class="actions">${btn('backup','导出备份','soft')}${btn('restore','恢复备份','soft')}</div>
 <h3>个人资料</h3><p>已导入 ${state.custom.length} 条。支持课本、标准习题集和补充例句的 JSON 文件。导入按课号、来源和编号合并。个人文字条目不自动上传合成。</p>
 <div class="tools">${btn('template','下载模板')}${btn('import','导入个人题目')}</div>
 <h3>教材原声</h3><p>当前为第 ${state.n} 课。原声与教材阅读入口在「教材」中。</p>${btn('tab','查看本课教材 →','soft','data-tab="3"')}`)
}
function review(){
 const entries=reviewRows()
 modal('待复习 · '+entries.length,entries.length?`<p>选择题目重新作答。原答案和草稿会暂时隐藏。</p>`+entries.map(({n,t,i})=>btn('redo',`<span>第 ${n} 课 · ${COURSE[n].title}</span><small>${tabs[t]} ${i+1} →</small>`,'listbtn',`data-n="${n}" data-tab="${t}" data-i="${i}"`)).join(''):'<p>还没有待复习的题目。核对答案后，可以把不熟悉的题目放到这里。</p>'+btn('tab','去做练习','soft','data-tab="1"'))
}
function download(name,obj){
 const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}))
 const a=document.createElement('a');a.href=url;a.download=name;a.click()
 setTimeout(()=>URL.revokeObjectURL(url),2000)
}
function choose(kind){
 file.value=''
 file.accept=kind==='zip'?'.zip':'.json'
 file.dataset.kind=kind
 file.click()
}
let pending=null
file.onchange=async()=>{
 const f=file.files[0]
 if(!f)return
 try{
  const kind=file.dataset.kind
  if(kind==='zip'){await importDisc(f);return}
  if(f.size>5e6)throw Error('文件超过 5 MB，请拆分后导入')
  const raw=await f.text()
  if(kind==='restore'){
   pending=restore(raw)
   modal('恢复备份',`<p>将替换本机学习记录，包括笔记和个人题目。备份位于第 ${pending.n} 课。</p>${btn('apply','确认恢复','primary full')}`)
  }else{
   const incoming=validPack(JSON.parse(raw))
   const id=a=>[a.lesson,a.source,a.id].join('-')
   const map=new Map(state.custom.map(a=>[id(a),a]))
   for(const a of incoming)map.set(id(a),a)
   pending={...state,custom:validPack([...map.values()])}
   modal('导入个人资料',`<p>本次共 ${incoming.length} 条，其中 ${state.custom.length+incoming.length-map.size} 条将更新已有条目。</p>${btn('apply','确认导入','primary full')}`)
  }
 }catch(err){toast('导入失败，'+(err instanceof SyntaxError?'请检查 JSON 格式':err.message))}
}
document.addEventListener('input',e=>{
 if(e.target.id==='draft'){
  if(retry)fresh=e.target.value
  else state.draft[item().uid]=e.target.value
 }else if(e.target.id==='note')state.notes[state.n]=e.target.value
 else return
 save()
})
document.addEventListener('click',e=>{
 const a=e.target.closest('a')
 if(a){
  stop()
  if(a.href.includes('bilibili.com')){state.seen[state.n]=a.textContent.replace(' ↗','');$('#seen').textContent=state.seen[state.n];save()}
 }
 const b=e.target.closest('button[data-act]')
 if(!b||b.disabled)return
 const d=b.dataset,act=d.act,n=Number(d.n),t=Number(d.tab)
 switch(act){
 case 'close':dialog.close();return
 case 'settings':settings();return
 case 'catalog':book=volume(state.n);modal('课程目录',catalog());alignList(panel);return
 case 'book':{
  book=Number(d.book)
  const root=dialog.open?panel:$('#side')
  root.innerHTML=catalog();alignList(root);return
 }
 case 'lesson':move(n,state.last[n]||0);return
 case 'tab':move(state.n,t);return
 case 'home':move(state.n,0);return
 case 'review':review();return
 case 'redo':move(n,t,Number(d.i),true);return
 case 'play':sound(b);return
 case 'sequence':if(playingAll)stop();else sound($('[data-audio]'),true);return
 case 'cd':playDisc(b);return
 case 'backup':download('午间日语-进度.json',state);return
 case 'template':download('个人资料.json',[{lesson:state.n,id:'a1',source:'课本',jp:'今日{きょう}は日曜日{にちようび}です。',cn:'今天是星期天。',ref:'示例句'},{lesson:state.n,id:'b1',source:'标准习题集',ref:'示例 1-1',prompt:'明日は月曜日（　）。',answer:'です',jp:'明日{あした}は月曜日{げつようび}です。',cn:'明天是星期一。'}]);return
 case 'restore':case 'import':case 'zip':choose(act);return
 case 'apply':if(pending){state=pending;pending=null;move(state.n,state.tab);toast('已保存到本机')}return
 case 'answer':shown=!shown;break
 case 'mark':
  state.marks[item().uid]=Number(d.mark)
  if(retry)state.draft[item().uid]=fresh
  break
 case 'prev':move(state.n,state.tab,pos()-1);return
 case 'next':
  if(pos()+1<current().length)move(state.n,state.tab,pos()+1)
  else if(state.tab===1)move(state.n,2)
  else{
   const [done,total]=stats(state.n)
   modal('第 '+state.n+' 课小结',`<p>本课已掌握 ${done} / ${total} 题，待复习 ${reviewRows().filter(r=>r.n===state.n).length} 题。</p><div class="actions">${btn('review','待复习','soft')}${state.n<50?btn('lesson','下一课 →','primary',`data-n="${state.n+1}"`):btn('catalog','课程目录','primary')}</div>`)
  }
  return
 case 'cn':case 'kana':state[act]=!state[act];break
 }
 stop();save();draw()
})

// Store the original disc file once per volume. Consult only its central directory and selected track.
let db
function discs(){
 if(!db)db=new Promise((resolve,reject)=>{
  const req=indexedDB.open('lunch-ja-discs',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('books')
  req.onerror=()=>reject(req.error)
  req.onsuccess=()=>resolve(req.result)
 })
 return db
}
async function discFile(book,file){
 const base=await discs()
 return new Promise((resolve,reject)=>{
  const tx=base.transaction('books',file?'readwrite':'readonly')
  const store=tx.objectStore('books')
  const req=file?store.put(file,book):store.get(book)
  tx.oncomplete=()=>resolve(req.result)
  tx.onabort=()=>reject(tx.error)
 })
}
async function directory(file){
 const start=Math.max(0,file.size-65557)
 const tail=new DataView(await file.slice(start).arrayBuffer())
 let p=tail.byteLength-22
 while(p>=0&&tail.getUint32(p,true)!==0x06054b50)p--
 if(p<0)throw Error('需要 3A 原版 ZIP 文件')
 const size=tail.getUint32(p+12,true),off=tail.getUint32(p+16,true)
 if(size>1000000||off+size>file.size)throw Error('文件目录异常')
 const index=new DataView(await file.slice(off,off+size).arrayBuffer())
 const tracks={},decoder=new TextDecoder()
 let book
 for(let i=0;i<size;){
  if(index.getUint32(i,true)!==0x02014b50)throw Error('ZIP 目录损坏')
  const len=index.getUint16(i+28,true)
  const name=decoder.decode(new Uint8Array(index.buffer,i+46,len))
  const m=name.match(/(?:^|\/)minna_shokyu_([12])_(\d{3})\.mp3$/i)
  if(m){
   if(book&&book!==Number(m[1]))throw Error('请按册导入')
   book=Number(m[1])
   const length=index.getUint32(i+20,true),output=index.getUint32(i+24,true)
   if(output>12000000||length>12000000)throw Error('音轨过大')
   tracks[Number(m[2])]={at:index.getUint32(i+42,true),method:index.getUint16(i+10,true),length,output}
  }
  i+=46+len+index.getUint16(i+30,true)+index.getUint16(i+32,true)
 }
 if(!book||!Array.from({length:book===1?87:75},(_,i)=>tracks[i+1]).every(Boolean))throw Error('未发现完整的第二版原声')
 return {book,tracks}
}
async function unpack(file,track){
 const {at,method,length,output}=track
 const header=new DataView(await file.slice(at,at+30).arrayBuffer())
 if(header.getUint32(0,true)!==0x04034b50)throw Error('音轨损坏')
 const offset=at+30+header.getUint16(26,true)+header.getUint16(28,true)
 const blob=file.slice(offset,offset+length,'audio/mpeg')
 if(method===0)return blob
 const reader=blob.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
 const chunks=[]
 let size=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  size+=value.length
  if(size>output){await reader.cancel();throw Error('无效的音轨长度')}
  chunks.push(value)
 }
 if(size!==output)throw Error('音轨不完整')
 return new Blob(chunks,{type:'audio/mpeg'})
}
async function importDisc(file){
 const {book,tracks}=await directory(file)
 await unpack(file,tracks[1])
 await discFile(book,file)
 toast(`初级 ${book} 已导入 ${Object.keys(tracks).length} 段原声`)
 discStatus()
}
async function discStatus(){
 const label=$('#disc')
 if(!label)return
 try{label.textContent=(await discFile(volume(state.n)))?'本机已导入':'待导入'}catch{label.textContent='存储不可用'}
}
async function playDisc(b){
 if(active===b){stop();return}
 stop()
 const id=serial
 try{
  const f=await discFile(volume(state.n))
  if(!f){toast('请先导入本册原声 ZIP');return}
  const data=await directory(f)
  const clip=await unpack(f,data.tracks[b.dataset.track])
  if(id===serial)start(b,clip)
 }catch{toast('无法读取录音，请用新版浏览器重新导入原声')}
}
draw()
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>{offline=true}).catch(()=>toast('离线缓存尚未完成，联网后刷新重试。'))
}
