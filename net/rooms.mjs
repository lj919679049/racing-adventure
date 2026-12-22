// Anonymous private rooms. No voice, save game, user identifier or chat leaves
// the game. Only the host sees a guest's temporary WebRTC offer, and only that
// guest can read its answer. The relay carries changes to the controls, never
// an arbitrary speed, position, placement or list of claimed kills from a guest.
const ALPHABET='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const WIRE=/^[0-9a-f]{16}$/, CODE=/^[2-9A-HJ-NP-Z]{8}$/
const LIMIT=10080, HZ=120, CAP=210*HZ
const rand=()=>crypto.getRandomValues(new Uint32Array(1))[0]
// An opaque public seat handle stays stable through ICE changes, and
// expires with the seat. It never grants access to a driver's controls.
const seatHandle=()=>1+rand()*65536+(rand()&65535)
const newCode=()=>Array.from({length:8},()=>ALPHABET[rand()%32]).join('')
const nat=(v,max=1e9)=>Number.isInteger(v)&&v>=0&&v<=max
const fail=code=>{throw new RoomError(code)}
class RoomError extends Error{}
const ensure=(test,code='invalid')=>{if(!test)fail(code)}
const validName=name=>typeof name==='string'&&/^[\p{L}\p{N}·_-]{1,10}$/u.test(name)
const validSpec=n=>nat(n,16383)&&!([3,5,7].some(b=>((n>>b)&3)===3))
const checkMap=m=>ensure(nat(m.course,4)&&nat(m.weather,3))
const checkWire=s=>typeof s==='string'&&s.length<8192&&s.startsWith('v=0')&&s.includes('m=application')&&!/\nm=(?:audio|video)/i.test(s)
const roomCols='code,phase,heat,seed,course,weather,deadline'
const ticketDigest=async key=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))),b=>b.toString(16).padStart(2,'0')).join('')
function trailOK(text,time,from,last){
 if(typeof text!=='string'||text.length%6||text.length>12288||!nat(from,LIMIT)||from+text.length/6>LIMIT||!/^[0-9a-z]*$/.test(text))return false
 for(let i=0;i<text.length;i+=6){
   const n=parseInt(text.slice(i,i+6),36),t=Math.floor(n/4096)
   if(t<=last||t>time||(n&15)>14)return false
   last=t
 }
 return true
}
function scoresOK(rows,t,slots){
 if(!Array.isArray(rows)||rows.length!==slots.length)return false
 const keys=new Set(slots)
 for(const a of rows){
   // seat, milliseconds, knockouts, deaths, top speed, drifts, objects, falls, gold drifts
   if(!Array.isArray(a)||a.length!==9||!keys.delete(a[0])||!a.every(v=>nat(v,210000)))return false
   if(a[1]&&(a[1]<45000||a[1]>t+1100)||a[2]>2000||a[3]>210||a[4]>540||a[5]>400||a[6]>2000||a[7]>210||a[8]>a[5])return false
 }
 return !keys.size
}

export async function exchange(db,m,now=Date.now()){
 ensure(m&&m.protocol===1,'version')
 const op=m.op
 ensure(typeof m.key==='string'&&/^[a-f0-9]{32}$/.test(m.key))
 const token=await ticketDigest(m.key)
 const q=(sql,...args)=>db.prepare(sql).bind(...args)
 let code=m.code
 if(op==='open'){
   checkMap(m);ensure(validName(m.name)&&validSpec(m.spec))
   code=newCode()
   // Drop expired sessions opportunistically. A cascading foreign key
   // removes their roster, signals and inputs in the same transaction.
   await db.batch([
     q('DELETE FROM rooms WHERE code IN (SELECT code FROM rooms WHERE expires<? LIMIT 30)',now),
     q('INSERT INTO rooms(code,seed,course,weather,expires) VALUES(?,?,?,?,?)',code,rand(),m.course,m.weather,now+45000),
     q('INSERT INTO pilots(rowid,room,slot,ticket,name,seen,spec) VALUES(?,?,0,?,?,?,?)',seatHandle(),code,token,m.name,now,m.spec)
   ])
 }else{
   ensure(typeof code==='string'&&CODE.test(code),'missing')
 }
 if(op==='join'){
   ensure(validName(m.name)&&validSpec(m.spec))
   const room=await q('SELECT phase,expires FROM rooms WHERE code=?',code).first()
   ensure(room?.expires>now,'missing')
   // Allocate the lowest free slot in one SQL statement. Concurrent joins
   // cannot race past the tenth seat. A retry of the same ticket is safe.
   if(room.phase==='lobby')await db.batch([
     q("DELETE FROM pilots WHERE room=? AND slot<>0 AND seen<? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='lobby')",code,now-21000,code),
     q("INSERT OR IGNORE INTO pilots(rowid,room,slot,ticket,name,seen,spec) SELECT ?,?,column1,?,?,?,? FROM (VALUES(1),(2),(3),(4),(5),(6),(7),(8),(9)) WHERE column1 NOT IN (SELECT slot FROM pilots WHERE room=?) AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='lobby' AND expires>?) ORDER BY column1 LIMIT 1",seatHandle(),code,token,m.name,now,m.spec,code,code,now)
   ])
 }
 // A credential only has meaning within its own room.
 const me=await q("SELECT r.*,p.slot,p.seen,p.ack,p.direct,p.retired,p.link,length(p.journal)/6 AS total FROM rooms AS r LEFT JOIN pilots AS p ON p.room=r.code AND p.ticket=? WHERE r.code=? AND r.expires>?",token,code,now).first()
 ensure(me,'missing')
 ensure(me.slot!==null,op==='join'?(me.phase==='lobby'?'full':'locked'):'removed')
 const owner=me.slot===0,seat=me.slot,phase=me.phase,round=me.heat
 const live=phase==='race',t=Math.min(CAP,Math.max(0,Math.floor((now-me.deadline)*HZ/1000)))
 const batch=[]
 const self=(sql,...args)=>q('UPDATE pilots SET '+sql+' WHERE room=? AND ticket=?',...args,code,token)
 const server=(sql,...args)=>q('UPDATE rooms SET '+sql+' WHERE code=? AND phase=? AND heat=?',...args,code,phase,round)
 const same=op!=='open'&&op!=='join'&&op!=='resume'&&m.heat===round
 if(['prep','set','done','again','kick'].includes(op))ensure(owner,'host')
 if(op==='leave'){
    if(owner)await q('DELETE FROM rooms WHERE code=? AND EXISTS(SELECT 1 FROM pilots WHERE room=? AND slot=0 AND ticket=?)',code,code,token).run()
    else if(live||phase==='result')await self("retired=max(1,retired,?),offer='',answer='',direct=0,seen=0",t).run()
    else await q("DELETE FROM pilots WHERE room=? AND ticket=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase IN ('lobby','prep'))",code,token,code).run()
    return {left:true}
 }
 if(owner){
   if(me.expires-now<36000)batch.push(q("UPDATE rooms SET expires=? WHERE code=?",now+45000,code))
   if(phase==='lobby')batch.push(q("DELETE FROM pilots WHERE room=? AND slot<>0 AND seen<? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='lobby')",code,now-21000,code))
   if(live)batch.push(q("UPDATE pilots SET retired=?,direct=0,offer='',answer='' WHERE room=? AND slot<>0 AND retired=0 AND seen<? AND EXISTS (SELECT 1 FROM rooms WHERE code=? AND phase='race' AND heat=?)",Math.max(t,1),code,now-16000,code,round))
 }
 if(now-me.seen>=1400||op==='resume')batch.push(self('seen=?',now))
 if(same&&op==='set'&&phase==='lobby'){
    checkMap(m);batch.push(server('course=?,weather=?',m.course,m.weather))
 }
 if(same&&op==='kick'&&phase==='lobby'){
    ensure(nat(m.slot,9)&&m.slot>0)
    const tagged=nat(m.handle,2**48)&&m.handle>0
    const match=tagged?'rowid=?':'link=?'
    batch.push(q("DELETE FROM pilots WHERE room=? AND slot=? AND "+match+" AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='lobby' AND heat=?)",code,m.slot,tagged?m.handle:String(m.link||''),code,round))
 }
 if(same&&op==='prep'&&phase==='lobby'){
    checkMap(m)
    batch.push(q("UPDATE rooms SET course=?,weather=?,phase='prep',heat=heat+1,seed=?,deadline=?,scores='' WHERE code=? AND phase='lobby' AND heat=? AND (SELECT count(*) FROM pilots WHERE room=? AND seen>=?)>=2",m.course,m.weather,rand(),now+30000,code,round,code,now-21000))
 }
 if(same&&op==='kit'&&phase==='prep'&&now<me.deadline){
    ensure(validSpec(m.spec))
    batch.push(q("UPDATE pilots SET spec=?,ready=?,seen=? WHERE room=? AND ticket=? AND EXISTS (SELECT 1 FROM rooms WHERE code=? AND phase='prep' AND heat=? AND deadline>?)",m.spec,m.ready?1:0,now,code,token,code,round,now))
 }
 if(phase==='prep'){
    // Everyone can finish early. A partial build uses the latest legal
    // selection at the deadline, never an extra wait for an idle device.
    batch.push(q("UPDATE rooms SET phase='lobby',deadline=0 WHERE code=? AND heat=? AND phase='prep' AND (SELECT count(*) FROM pilots WHERE room=?)<2",code,round,code))
    batch.push(q("UPDATE rooms SET phase='race',deadline=? WHERE code=? AND heat=? AND phase='prep' AND (deadline<=? OR NOT EXISTS (SELECT 1 FROM pilots WHERE room=? AND ready=0))",now+5200,code,round,now,code))
    batch.push(q("UPDATE pilots SET ready=0 WHERE room=? AND ready=1 AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='lobby')",code,code))
 }
 if(same&&op==='again'&&phase==='result'){
    // Reset in a single batch, including all per-heat cursors.
    batch.push(q("DELETE FROM pilots WHERE room=? AND slot<>0 AND (retired<>0 OR seen<?) AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='result' AND heat=?)",code,now-18000,code,round))
    batch.push(q("UPDATE pilots SET ready=0,journal='',ack=0,retired=0 WHERE room=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='result' AND heat=?)",code,code,round))
    batch.push(server("phase='lobby',deadline=0,scores=''"))
 }
 if(same&&live&&op==='done'){
    const rows=await q('SELECT slot FROM pilots WHERE room=?',code).all()
    ensure(scoresOK(m.scores,now-me.deadline,rows.results.map(p=>p.slot)))
    batch.push(server("phase='result',scores=?",JSON.stringify(m.scores)))
 }
 if(same&&!me.retired&&live&&nat(m.ack,CAP)&&m.ack>me.ack&&m.from===me.total){
    ensure(m.ack<=t+180&&trailOK(m.delta,m.ack,m.from,me.ack),'clock')
    batch.push(q("UPDATE pilots SET journal=journal||?,ack=?,seen=? WHERE room=? AND ticket=? AND retired=0 AND ack=? AND length(journal)=? AND EXISTS(SELECT 1 FROM rooms WHERE code=? AND phase='race' AND heat=?)",m.delta,m.ack,now,code,token,me.ack,me.total*6,code,round))
 }
 if(owner&&typeof m.rtc==='boolean'&&(m.rtc?1:0)!==me.direct)batch.push(self('direct=?',m.rtc?1:0))
 if(!me.retired&&same){
    // Signalling is private between one seat and the host. No microphone,
    // camera or file channels. Clear temporary descriptions when paired.
    if(!owner&&m.offer&&WIRE.test(m.link)&&checkWire(m.offer)&&me.link!==m.link){
       batch.push(self("link=?,offer=?,answer='',direct=0",m.link,m.offer))
    }else if(!owner&&m.reset&&me.link){
       batch.push(self("link='',offer='',answer='',direct=0"))
    }else if(!owner&&me.link&&me.link===m.link&&m.direct&&!me.direct){
       batch.push(self("direct=1,offer='',answer=''"))
    }
    if(owner&&Array.isArray(m.answers)){
       for(const a of m.answers.slice(0,9)){
          if(!a||!nat(a.slot,9)||!a.slot||!WIRE.test(a.link)||!checkWire(a.sdp))continue
          batch.push(q("UPDATE pilots SET answer=?,offer='' WHERE room=? AND slot=? AND link=? AND direct=0 AND answer=''",a.sdp,code,a.slot,a.link))
       }
    }
 }
 const cursor=Array.from({length:10},(_,i)=>same&&nat(m.counts?.[i],LIMIT)?m.counts[i]*6:0)
 // Do not expose credentials or other guests' SDP. Return just the input
 // suffix the caller hasn't read, including enough state to repair gaps.
 const skip='CASE slot '+cursor.map((_,i)=>'WHEN '+i+' THEN ?').join(' ')+' END'
 const roster="SELECT rowid AS handle,slot,name,spec,seen,ready,retired,direct,link,ack,length(journal)/6 AS total,substr(journal,1+"+skip+") AS delta,"+(owner?"offer,'' AS answer":"'' AS offer,CASE WHEN ticket=? THEN answer ELSE '' END AS answer")+" FROM pilots WHERE room=? ORDER BY slot"
 batch.push(q('SELECT '+roomCols+',scores FROM rooms WHERE code=? AND expires>?',code,now),q(roster,...cursor,...(owner?[]:[token]),code))
 const data=await db.batch(batch)
 const room=data.at(-2).results[0],members=data.at(-1).results
 ensure(room,'missing')
 ensure(members.some(x=>x.slot===seat),'removed')
 if(op==='prep'&&room.phase==='lobby')fail('alone')
 if(room.scores)room.scores=JSON.parse(room.scores)
 return {room,members,seat}
}

export async function handle(req,db){
 const origin=req.headers.get("origin")||"",own=new URL(req.url).origin
 if(origin&&origin!=='null'&&origin!==own&&origin!=="https://lj919679049.github.io"&&origin!=="https://gene-4wd-racing.agileguppy9.chatgpt.site"&&!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)){
    return new Response('Forbidden',{status:403})
 }
 const headers={'Cache-Control':'no-store, private','Content-Type':'application/json; charset=utf-8',
    'Access-Control-Allow-Origin':origin||own,'Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','X-Content-Type-Options':'nosniff'}
 if(req.method==='OPTIONS')return new Response(null,{headers,status:204})
 const reply=value=>new Response(JSON.stringify({...value,now:Date.now()}),{headers})
 try{
    ensure(db,'offline')
    ensure(req.method==='POST'&&Number(req.headers.get('content-length')||0)<90000)
    const body=await req.text()
    ensure(body.length<90000)
    const m=JSON.parse(body)
    return reply(await exchange(db,m))
 }catch(error){
    if(error instanceof RoomError)return reply({error:error.message})
    if(error instanceof SyntaxError)return reply({error:'invalid'})
    console.warn('Room service error',String(error?.name||'unavailable'))
    return reply({error:'offline'})
 }
}
