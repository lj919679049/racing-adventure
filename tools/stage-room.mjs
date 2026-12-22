// Copy only the public game and the room handler to the linked Sites project.
// A local music mix, browser state and test recordings never enter the site.
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
const source=fileURLToPath(new URL('..',import.meta.url))
const target=path.resolve(process.argv[2]||path.join(source,'../racing-adventure-rooms'))
const manifest=JSON.parse(fs.readFileSync(path.join(target,'.openai/hosting.json'),'utf8'))
if(!manifest.project_id||manifest.d1!=='DB')throw Error('Select a Sites project with the room database')
const play=path.join(target,'public/play')
fs.mkdirSync(play,{recursive:true})
const include=['index.html','game.css']
for(const dir of ['assets','lib','src']){
   fs.mkdirSync(path.join(play,dir),{recursive:true})
   for(const entry of fs.readdirSync(path.join(source,dir),{withFileTypes:true})){
      if(!entry.isFile()||entry.name.startsWith('.')||!/(\.(js|png|webp|woff2|mp3|txt)|^LICENSE)$/.test(entry.name))continue
      include.push(dir+'/'+entry.name)
   }
}
for(const name of include){
   const file=path.join(source,name)
   if(!fs.statSync(file).isFile())throw Error(name)
   const out=path.join(play,name)
   if(!fs.existsSync(out)||!fs.readFileSync(file).equals(fs.readFileSync(out)))fs.copyFileSync(file,out)
}
const handler=fs.readFileSync(path.join(source,'net/rooms.mjs'))
const dest=path.join(target,'lib/rooms.mjs')
fs.mkdirSync(path.dirname(dest),{recursive:true})
if(!fs.existsSync(dest)||!handler.equals(fs.readFileSync(dest)))fs.writeFileSync(dest,handler)
const dirs=fs.readdirSync(play,{recursive:true,withFileTypes:true})
const extras=dirs.filter(e=>e.isFile()&&!e.name.startsWith('.')&&!include.includes(path.relative(play,path.join(e.parentPath,e.name))))
if(extras.length)throw Error('Unexpected public assets '+extras.map(e=>e.name))
console.log('Public game ready:',include.length,'files')
