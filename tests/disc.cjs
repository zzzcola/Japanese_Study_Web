const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const src=fs.readFileSync(path.join(__dirname,'../site/app.js'),'utf8')
const {directory,unpack}=new Function(src.slice(src.indexOf('async function directory('),src.indexOf('async function importDisc('))+'\nreturn {directory,unpack}')()
async function test(){
 for(const [book,file,count] of [[1,'230020',87],[2,'240020',75]]){
  const p=path.join(__dirname,'../private/'+file+'.zip')
  if(!fs.existsSync(p)){console.log('Skip missing optional private CD',book);continue}
  const zip=new Blob([fs.readFileSync(p)])
  const data=await directory(zip)
  assert.equal(data.book,book)
  for(let i=1;i<=count;i++){
   const clip=await unpack(zip,data.tracks[i])
   const bytes=new Uint8Array(await clip.slice(0,3).arrayBuffer())
   assert(clip.size>5000 && (bytes[0]===255 || String.fromCharCode(...bytes)==='ID3'))
  }
  console.log('OK - CD',book,count,'tracks decoded from archive')
 }
 await assert.rejects(directory(new Blob(['invalid'])))
}
test().catch(err=>{console.error(err);process.exitCode=1})
