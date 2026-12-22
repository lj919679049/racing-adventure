import {createServer} from 'node:http'
import {handle} from './rooms.mjs'
import {db} from './sqlite.mjs'

const port=8977
const server=createServer(async(req,res)=>{
 try{
    if(req.url!=='/api/rooms'){res.writeHead(404);res.end();return}
    if(req.method==='GET'){
       res.writeHead(200,{'content-type':'application/json','cache-control':'no-store'})
       res.end(JSON.stringify({game:'四驱大冒险',protocol:1,seats:10,assembly:30}));return
    }
    let size=0
    const chunks=[]
    for await(const part of req){
       size+=part.length
       if(size>=90000){res.writeHead(413);res.end();return}
       chunks.push(part)
    }
    const request=new Request('http://127.0.0.1:'+port+req.url,{
       method:req.method,headers:req.headers,body:['OPTIONS','HEAD'].includes(req.method)?undefined:Buffer.concat(chunks)
    })
    const out=await handle(request,db)
    res.writeHead(out.status,Object.fromEntries(out.headers))
    res.end(Buffer.from(await out.arrayBuffer()))
 }catch{
    res.writeHead(400);res.end()
 }
})
server.listen(port,'127.0.0.1',()=>console.log('Local room server http://127.0.0.1:'+port+'/api/rooms'))
