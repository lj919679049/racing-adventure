import {InputJournal,LAST_FRAME} from './race-log.js'
import {PeerLines,ticket} from './peer-lines.js'

export const ROOT='https://gene-4wd-racing.agileguppy9.chatgpt.site'
const local=/^(localhost|127\.0\.0\.1)$/.test(location.hostname)
const endpoint=(local?'http://127.0.0.1:8977':ROOT)+'/api/rooms'
export const invitation=code=>{
   const url=new URL(location.protocol==='file:'?ROOT+'/play/':location.href)
   url.search='?mode=online';url.hash='room='+code
   return url.href
}
export const cleanCode=value=>{
 const s=String(value||'').trim().toUpperCase()
 const code=s.match(/(?:^|[?#&])ROOM=([A-Z0-9]{8})(?:$|[&#])/i)
 return code?code[1]:s.replace(/[\s-]+/g,'')
}
export const codeOK=s=>/^[2-9A-HJ-NP-Z]{8}$/.test(s)
export const codeText=s=>s.slice(0,4)+' '+s.slice(4)
export const validDriver=s=>typeof s==='string'&&/^[\p{L}\p{N}·_-]{1,10}$/u.test(s)
export const issue={
    invalid:'请检查房间号和车手名',version:'版本不同，请刷新页面再加入',missing:'房间不存在或房主已离开',
    removed:'座位已释放，请重新加入',full:'房间已满，最多 10 人',locked:'已经开始整备或比赛，请等下一局',
    host:'只有房主可以操作',alone:'再邀请一名好友就能开始',offline:'暂时连不上房间服务',clock:'正在校正比赛时间',
    dropped:'已断线，返回大厅重新加入',conflict:'座位已在其他页面使用'
}
const memory=key=>'gene-heat-'+key
export function remembered(code){
    try{return JSON.parse(sessionStorage.getItem(memory(code))||'null')}catch{return null}
}
const wall=()=>performance.timeOrigin+performance.now()
const racer=(...args)=>JSON.stringify(Object.assign({protocol:1},...args))
export class RoomClient{
 constructor({change,notice,closed,rtc=true}={}){
    this.change=change;this.notice=notice;this.closed=closed
    this.seat=-1;this.id='';this.secret=ticket(16);this.rtc=rtc
    this.offset=0;this.best=Infinity;this.rtt=0;this.lag=0
    this.up=true;this.failures=0;this.queue=[];this.members=[];this.serverTotal=0
    this.info={phase:'none',heat:0};this.logs=new InputJournal()
    this.lines=new PeerLines(this)
 }
 get now(){return wall()+this.offset}
 get racing(){return this.info.phase==='race'}
 get host(){return this.seat===0}
 get self(){return this.members.find(m=>m.slot===this.seat)}
 get frame(){return this.racing?Math.min(LAST_FRAME,Math.max(0,Math.floor((this.now-this.info.deadline)*.12))):0}
 get left(){return Math.max(0,this.info.deadline-this.now)}
 get nextDelay(){
    if(this.failures)return Math.min(2400,440*this.failures)
    if(this.racing){
       if(this.left>0)return 440
       return this.lines.fast?1550:this.idleRace?600:310
    }
    if(this.info.phase==='prep')return this.left<1600?215:540
    if(this.info.phase==='result')return 1640
    return this.members.length>1?790:1170
 }
 async connect(op,data){
    this.id=data.code||''
    if(op==='resume')this.secret=data.key
    try{
       await this.call({op,...data})
       this.plan()
       return this
    }catch(e){this.stop(false);throw e}
 }
 plan(){
    clearTimeout(this.timer)
    if(!this.up||!this.id)return
    const wait=this.queue.length||this.urgent?12:Math.max(62,this.nextDelay-Math.min(this.rtt,480))
    this.timer=setTimeout(()=>this.pump(),wait)
 }
 request(op,data={}){
    if(!this.up||this.seat<0)return
    if(op){
       if(['set','kit','done','prep','again'].includes(op))this.queue=this.queue.filter(m=>m.op!==op)
       this.queue.push({op,...data,heat:this.info.heat})
    }else this.urgent=true
    if(!this.busy)this.plan()
 }
 async pump(){
    if(this.busy||!this.up)return
    this.busy=true;this.urgent=false
    const op=this.queue.shift()||{op:'sync'}
    try{
       await this.call(op)
    }catch(e){
       if(!this.up)return
       const code=e.message
       if(['version','missing','removed','conflict','dropped'].includes(code)){
          this.stop(true);this.closed?.(issue[code]);return
       }
       if(issue[code]&&code!=='offline'){
          this.notice?.(issue[code])
       }else{
          this.failures++
          if(op.op!=='sync'&&!this.queue.some(v=>v.op===op.op))this.queue.unshift(op)
          if(this.failures===1)this.notice?.('正在重连房间')
          if(this.now-(this.lastUpdate||this.now)>44000){
             this.stop(false);this.closed?.(issue.dropped);return
          }
          this.urgent=false
       }
    }finally{
       this.busy=false
       if(this.up){
          if(this.failures){clearTimeout(this.timer);this.timer=setTimeout(()=>this.pump(),this.nextDelay)}
          else this.plan()
       }
    }
 }
 async call(command){
    const item={code:this.id,key:this.secret,heat:this.info.heat,...command}
    if(this.racing){
       item.counts=this.logs.counts()
       Object.assign(item,this.logs.packet(this.seat,this.serverTotal))
    }
    this.lines.attach(item)
    const abort=new AbortController(),start=wall()
    const timeout=setTimeout(()=>abort.abort(),8500)
    let data
    try{
       const response=await fetch(endpoint,{method:'POST',mode:'cors',cache:'no-store',credentials:'omit',
          referrerPolicy:'no-referrer',body:racer(item),signal:abort.signal})
       if(!response.ok)throw Error('offline')
       data=await response.json()
    }finally{clearTimeout(timeout)}
    if(!this.up)return
    if(data.error)throw Error(data.error)
    if(!data.room||!Array.isArray(data.members)||!Number.isFinite(data.now))throw Error('offline')
    const finish=wall(),duration=finish-start
    // Use the fastest samples for time alignment. Never trust a device's
    // wall clock or modify the local clock while an input is in flight.
    const offset=data.now-(start+finish)/2
    if(duration<this.best+7||this.info.phase!=='race'&&duration<this.best*1.17){
       this.offset=this.info.phase!=='race'?offset:this.offset+.17*(offset-this.offset)
       this.best=Math.min(duration,this.best)
    }
    this.rtt=Math.round(duration);this.lastUpdate=this.now
    this.failures=0
    const previous=this.info
    this.info=data.room;this.seat=data.seat;this.id=data.room.code
    this.members=data.members
    if(previous.heat!==this.info.heat||previous.phase!=='lobby'&&this.info.phase==='lobby'){
       this.logs=new InputJournal();this.serverTotal=0;this.idleRace=false
    }
    if(!this.self||this.self.retired)throw Error('dropped')
    if(['join','open','resume'].includes(command.op))try{
       sessionStorage.setItem(memory(this.id),JSON.stringify({code:this.id,key:this.secret,rtc:this.rtc}))
    }catch{}
    if(this.racing){
       for(const m of this.members){
          const from=m.total-m.delta.length/6
          if(!this.logs.merge({slot:m.slot,from,ack:m.ack,delta:m.delta,retired:m.retired})){
             if(m.slot===this.seat)throw Error('conflict')
             // A peer may have skipped a range before switching to the
             // relay. Reload that driver's committed journal in isolation.
             this.logs.lines[m.slot]=[];this.logs.ack[m.slot]=0
             this.logs.firstChange=1;this.urgent=true
          }
       }
       this.serverTotal=this.self.total
    }
    this.lines.update();this.lines.send()
    this.change?.(previous)
 }
 sample(tick,input,buttons){
    const changed=this.logs.sample(this.seat,tick,input,buttons)
    this.lines.send(changed)
    if(changed&&!this.lines.fast&&this.now-this.lastUpdate>85)this.request()
 }
 stop(forget=true){
    this.up=false;clearTimeout(this.timer);this.queue.length=0
    this.lines.closed()
    if(forget&&this.id)try{sessionStorage.removeItem(memory(this.id))}catch{}
 }
 leave(){
    if(this.id&&this.seat>=0&&this.up){
       fetch(endpoint,{method:'POST',credentials:'omit',referrerPolicy:'no-referrer',
         keepalive:true,body:racer({op:'leave',code:this.id,key:this.secret,heat:this.info.heat})}).catch(()=>{})
    }
    this.stop(true)
 }
}
