import fs from 'node:fs'
import {soundtrack} from './library.mjs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const root=fileURLToPath(new URL('..',import.meta.url))
process.chdir(root)
const type={'.png':'image/png','.mp3':'audio/mpeg','.js':'text/javascript','.webp':'image/webp','.woff2':'font/woff2'}
const read=f=>fs.readFileSync(f,'utf8')
const data=(name,payload)=>'data:'+type[path.extname(name)]+';base64,'+Buffer.from(payload).toString('base64')
const assets={}
for(const file of fs.readdirSync('assets').sort()){
  if(!type[path.extname(file)])continue
  assets[file]=data(file,fs.readFileSync('assets/'+file))
}
const imports={}
const id=f=>'mini4wd/'+f
for(const dir of ['lib','src']){
  for(const name of fs.readdirSync(dir).sort().filter(f=>f.endsWith('.js'))){
    const filename=dir+'/'+name
    const rewritten=read(filename).replace(/\bfrom\s*(['"])(\.[^'"]+|three)\1/g,(_,q,ref)=>{
      const dest=ref==='three'?'lib/three.module.js':path.posix.join(dir,ref)
      if(!fs.existsSync(dest))throw Error('Missing module '+dest)
      return 'from "'+id(dest)+'"'
    })
    imports[id(filename)]=data(name,rewritten)
  }
}
const css=read('game.css').replace(/url\("assets\/([^"]+)"\)/g,(_,name)=>{
  if(!assets[name])throw Error('Missing texture or font '+name)
  return 'url("'+assets[name]+'")'
})
for(const key of ['barlow.woff2','clubs.woff2','racing.woff2','garage.webp','workbench.webp','gene.png'])delete assets[key]
const personal=process.argv.includes('--music')
const score=personal?soundtrack(root,true):''
if(personal&&!score)throw Error('Prepare the local tracks with python3 tools/soundtrack.py first')
const page=read('index.html')
  .replace('<!--personal-score-->',()=>score)
  .replace(/  <script id="file-launch">.*?<\/script>\n/,'')
  .replace('<link rel="stylesheet" href="game.css">',()=>'<style>'+css+'</style>')
  .replace(/<script type="importmap">.*?<\/script>/s,()=>'<script type="importmap">'+JSON.stringify({imports})+'</script>')
  .replace('<script type="module" src="src/main.js"></script>',()=>'<script>globalThis.__RACE_ASSETS__='+JSON.stringify(assets)+'</script>\n  <script type="module">import "'+id('src/main.js')+'"</script>')
  .replace('</head>',()=>'<!--\n'+read('lib/LICENSE')+'\n'+read('lib/OFL-racing.txt')+'\n'+read('lib/OFL-barlow.txt')+'\n-->\n</head>')
if(/src="src\/|href="game.css"/.test(page))throw Error('Unresolved external file')
const filename=personal?'四驱大冒险-双曲版.html':'四驱大冒险.html'
fs.writeFileSync(filename,page)
console.log(filename,Buffer.byteLength(page),'bytes,',Object.keys(imports).length,'modules,',Object.keys(assets).length,'embedded media files')
