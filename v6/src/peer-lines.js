// Optional low-latency data channels. The ordinary room service remains
// usable behind symmetric NATs or on devices that disallow peer connections.
export const ticket=bytes=>Array.from(crypto.getRandomValues(new Uint8Array(bytes)),x=>x.toString(16).padStart(2,'0')).join('')
const directOK=()=>typeof RTCPeerConnection==='function'
const clock=()=>performance.now()
const waitIce=pc=>new Promise(resolve=>{
   if(pc.iceGatheringState==='complete'){resolve();return}
   const done=()=>{clearTimeout(timeout);pc.removeEventListener('icegatheringstatechange',check);resolve()}
   const check=()=>{if(pc.iceGatheringState==='complete'||pc.signalingState==='closed')done()}
   const timeout=setTimeout(done,1950)
   pc.addEventListener('icegatheringstatechange',check)
})
function valid(s){
 return typeof s==='string'&&s.startsWith('v=0')&&s.length<8192&&s.includes('m=application')&&!/\nm=(?:audio|video)/i.test(s)
}
export class PeerLines{
 constructor(room){
    this.room=room;this.links=new Map();this.enabled=!!room.rtc&&directOK()
    this.active=true;this.retry=0;this.again=0;this.lastSent=0;this.timer=0
 }
 drop(id){
    const item=this.links.get(id)
    if(!item)return
    this.links.delete(id)
    item.channel?.close();item.pc.close()
 }
 closed(){this.active=false;clearTimeout(this.timer);for(const k of [...this.links.keys()])this.drop(k)}
 usable(slot){
    const item=this.links.get(slot)
    return !!item&&item.channel?.readyState==='open'&&clock()-item.last<3800
 }
 get fast(){
    const room=this.room
    if(!this.enabled||room.members.length<2)return false
    return room.members.every(m=>m.retired||!m.slot||m.direct)&&
       (room.host?room.members.every(m=>!m.slot||m.retired||this.usable(m.slot)):this.usable(0))
 }
 wire(item,ch){
    if(ch.label!=='4wd-input-v1'||item.channel){ch.close();return}
    item.channel=ch
    ch.onopen=()=>{
       item.last=clock();item.sdp=''
       this.retry=0;this.room.request();this.send(true)
    }
    ch.onmessage=e=>{
       if(this.links.get(item.id)!==item||typeof e.data!=='string'||e.data.length>13000)return
       try{
          const msg=JSON.parse(e.data)
          item.last=clock()
          if(msg.echo!=null&&Number.isFinite(msg.echo))item.rtt=Math.max(0,Math.round(clock()-msg.echo))
          item.stamp=msg.ts
          this.receive(item.id,msg)
       }catch{}
    }
    ch.onclose=()=>{if(this.links.get(item.id)===item){item.failed=true;this.room.request()}}
 }
 async connect(id,link,offer){
    this.drop(id)
    const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}]})
    const item={id,link,pc,born:clock(),last:0,failed:false}
    this.links.set(id,item)
    pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'){item.failed=true;this.room.request()}}
    try{
       if(offer){
          pc.ondatachannel=e=>this.wire(item,e.channel)
          await pc.setRemoteDescription({type:'offer',sdp:offer})
          await pc.setLocalDescription(await pc.createAnswer())
       }else{
          this.wire(item,pc.createDataChannel('4wd-input-v1',{ordered:true}))
          await pc.setLocalDescription(await pc.createOffer())
       }
       await waitIce(pc)
       if(!this.active||this.links.get(id)!==item)return
       const s=pc.localDescription?.sdp
       if(!valid(s))throw Error('No data channel description')
       if(!this.usable(id)){item.sdp=s;this.room.request()}
    }catch{item.failed=true}
 }
 // Offer credentials are never sent to other guests. On reconnect the
 // guest changes the link id so a stale answer cannot take over its slot.
 update(){
    const r=this.room,now=clock()
    if(!this.active||!this.enabled)return
    if(r.host){
       for(const [slot,item] of this.links){
          if(!r.members.some(m=>m.slot===slot&&m.link===item.link&&!m.retired))this.drop(slot)
       }
       for(const m of r.members){
          if(!m.slot||m.retired||!m.link||!valid(m.offer))continue
          if(this.links.get(m.slot)?.link!==m.link)this.connect(m.slot,m.link,m.offer).catch(()=>{})
       }
    }else{
       const host=r.members[0],self=r.self
       if(!host?.direct||!self||self.retired){this.drop(0);return}
       const item=this.links.get(0)
       if(!item){
          if(now>this.again&&this.retry<3){
             this.retry++
             this.connect(0,ticket(8)).catch(()=>{this.enabled=false})
          }
          return
       }
       if(item.failed||(now-item.born>15000&&!this.usable(0))){
          this.drop(0);this.again=now+3200;this.room.request()
       }else if(item.link===self.link&&valid(self.answer)&&!item.answered){
          item.answered=true;item.sdp=''
          item.pc.setRemoteDescription({type:'answer',sdp:self.answer}).catch(()=>{item.failed=true})
       }
    }
 }
 attach(out){
    const r=this.room
    out.rtc=this.enabled
    if(r.host){
       out.answers=[]
       for(const i of this.links.values())if(i.sdp)out.answers.push({slot:i.id,link:i.link,sdp:i.sdp})
    }else{
       const i=this.links.get(0)
       if(i){
          out.link=i.link
          if(i.sdp)out.offer=i.sdp
          if(this.usable(0))out.direct=true
       }else if(r.self?.link)out.reset=true
    }
 }
 receive(id,msg){
    const r=this.room
    if(!r.racing||msg.heat!==r.info.heat||!Array.isArray(msg.rows)||msg.rows.length>10)return
    let changed=false
    for(const row of msg.rows){
       if(!row||row.slot===r.seat||r.host&&row.slot!==id||!r.members.some(m=>m.slot===row.slot&&!m.retired))continue
       const {slot,from,ack,delta}=row
       if(ack<=r.logs.ack[slot]||delta?.length>384)continue
       const length=r.logs.lines[slot].length
       if(r.logs.merge({slot,from,ack,delta},r.frame+180)&&length!==r.logs.lines[slot].length)changed=true
    }
    if(changed&&r.host)this.send(true)
 }
 send(force=false){
    if(!this.active||!this.enabled||!this.links.size)return
    const now=clock(),r=this.room
    if(!force&&now-this.lastSent<(r.racing?121:740))return
    if(now-this.lastSent<22){
       if(!this.timer)this.timer=setTimeout(()=>{this.timer=0;this.send(true)},24)
       return
    }
    this.lastSent=now
    const rows=[]
    if(r.racing)for(const {slot,retired} of r.members){
       if(!retired&&(r.host||slot===r.seat)){
          const log=r.logs.lines[slot]
          rows.push(r.logs.packet(slot,Math.max(0,log.length-14)))
       }
    }
    for(const i of this.links.values()){
       if(i.channel?.readyState!=='open'||i.channel.bufferedAmount>24000)continue
       try{i.channel.send(JSON.stringify({heat:r.info.heat,rows,ts:now,echo:i.stamp}))}catch{}
    }
 }
}
