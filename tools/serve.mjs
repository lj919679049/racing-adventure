import http from 'node:http'
import {soundtrack} from './library.mjs'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,extname,sep} from 'node:path'
const port=Number(process.argv[2]||8955)
const root=fileURLToPath(new URL('../',import.meta.url))
const types={'.mp3':'audio/mpeg','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.woff2':'font/woff2','.webp':'image/webp','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg','.json':'application/json','.mp4':'video/mp4'}
http.createServer((req,res)=>{
  let file=''
  try {
    const p=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
    file=resolve(root,'.'+(p==='/'?'/index.html':p))
    if (!file.startsWith(resolve(root)+sep) || !fs.statSync(file).isFile())throw new Error()
  } catch {
    res.writeHead(404);res.end('Missing file');return
  }
  res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'})
  if(file===resolve(root,'index.html')){
    res.end(fs.readFileSync(file,'utf8').replace('<!--personal-score-->',()=>soundtrack(root)))
  }else fs.createReadStream(file).pipe(res)
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port))
