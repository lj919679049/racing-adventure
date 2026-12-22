import {strict as assert} from "node:assert"
import {exchange,handle} from "./rooms.mjs"
import {database,db} from "./sqlite.mjs"
let now=1000000,code='',heat=0
const identity=[]
const ask=(i,op,extra={})=>exchange(db,{key:(10000+(identity[i]??i)).toString(16).padStart(32,"e"),op,protocol:1,name:'涡轮'+i,spec:i%8,course:4,weather:0,code,heat,...extra},now)
const host=await ask(0,"open")
assert(host.room.code.length===8&&host.seat===0);code=host.room.code
await assert.rejects(ask(0,"prep"),/alone/)
const entries=await Promise.allSettled(Array.from({length:10},(_,i)=>ask(i+1,'join')))
assert.equal(entries.filter(x=>x.status==='fulfilled').length,9)
assert.equal(entries.filter(x=>x.reason?.message==='full').length,1)
// Digest completion order differs between runtimes. Use assigned seats
// for the remainder of the test, including the initially rejected car.
entries.forEach((e,i)=>{identity[e.status==='fulfilled'?e.value.seat:10]=i+1})
assert.equal(new Set(identity.slice(1)).size,10)
const one=await ask(1,'join')
assert.equal(one.members.length,10)
assert.equal(one.seat,1)
assert(!JSON.stringify(one).includes('eeeeeeee'))
await assert.rejects(ask(1,'prep'),/host/)
await assert.rejects(ask(1,'set'),/host/)
const prev=one.members[9].handle
assert(Number.isSafeInteger(prev)&&prev>0)
await ask(9,'sync',{link:'3210123456789abc',offer:'v=0\r\nm=application 0 UDP/DTLS/SCTP data'})
await assert.rejects(ask(2,'kick',{slot:9,handle:prev}),/host/)
await ask(0,'kick',{slot:9,handle:prev,link:''})
await assert.rejects(ask(9,'sync'),/removed/)
const next=await ask(10,'join')
assert.equal(next.seat,9)
assert.notEqual(next.members[9].handle,prev)
await ask(0,'kick',{slot:9,handle:prev})
assert.equal((await ask(10,'sync')).seat,9)
const offer='v=0\r\nm=application 0 UDP/DTLS/SCTP data',link='1234567890abcdef'
await ask(2,'sync',{offer,link})
assert((await ask(0,'sync')).members[2].offer===offer)
assert(!(await ask(5,'sync')).members[2].offer)
await ask(0,'sync',{answers:[{slot:2,link,sdp:offer}]})
assert.equal((await ask(2,'sync')).members[2].answer,offer)
assert(!(await ask(5,'sync')).members[2].answer)
assert(!(await ask(2,'sync',{link,direct:1})).members[2].answer)
const prep=await ask(0,'prep')
heat=prep.room.heat;const deadline=prep.room.deadline
assert.equal(deadline,now+30000)
await assert.rejects(ask(19,'join'),/locked/)
const ids=[0,1,2,3,4,5,6,7,8,10]
for(let i=0;i<2;i++){
 now+=14750
 for(const key of ids)await ask(key,'sync')
}
await ask(1,'kit',{ready:true,spec:6})
now+=505
const race=await ask(0,'sync');assert.equal(race.room.phase,'race')
assert.equal(race.room.deadline,now+5200)
const late=await ask(1,'kit',{ready:true,spec:0});assert.equal(late.members[1].spec,6)
now=race.room.deadline+1200
const delta=(4096+7).toString(36).padStart(6,'0')
const u=await ask(1,'sync',{ack:10,from:0,delta});assert.equal(u.members[1].delta,delta)
await ask(1,'sync',{ack:22,from:0,delta})
assert.equal((await ask(2,'sync',{counts:[0,1]})).members[1].delta,'')
await assert.rejects(ask(1,'sync',{ack:33,from:1,delta}),/clock/)
await assert.rejects(ask(3,'done'),/host/)
await ask(3,'leave')
assert((await ask(0,'sync')).members[3].retired)
for(let k=0;k<13;k++){now+=8000;for(const key of ids)if(key!==3)await ask(key,'sync')}
const scores=ids.map((v,i)=>[i,i===3?0:92800+i*10,i===3?0:i,1,440,4,18,1,2])
assert.equal((await ask(0,'done',{scores})).room.phase,'result')
assert.deepEqual((await ask(7,'sync')).room.scores,scores)
const lobby=await ask(0,'again')
assert.equal(lobby.room.phase,'lobby');assert.equal(lobby.members.length,9)
assert(lobby.members.every(m=>!m.total&&!m.ack&&!m.ready))
heat=(await ask(0,'prep')).room.heat
let last
for(const i of ids)if(i!==3)last=await ask(i,'kit',{ready:1})
assert.equal(last.room.phase,'race')
await ask(0,'leave')
await assert.rejects(ask(1,"resume"),/missing/)
assert.equal(database.prepare("SELECT count(*) AS n FROM pilots").get().n,0)
heat=0
await assert.rejects(ask(0,"open",{name:"<angle>"}),/invalid/)
await assert.rejects(ask(0,"open",{spec:63}),/invalid/)
code=(await ask(0,"open")).room.code
await ask(1,'join')
now+=21001
const free=await ask(0,'sync')
assert.equal(free.members.length,1)
await assert.rejects(ask(1,'resume'),/removed/)
await ask(2,'join')
heat=(await ask(0,'prep')).room.heat
await ask(2,'leave')
assert.equal((await ask(0,'sync')).room.phase,'lobby')
await ask(3,'join')
heat=(await ask(0,'prep')).room.heat
await ask(3,'kit',{ready:true})
const race2=await ask(0,'kit',{ready:true})
assert.equal(race2.room.phase,'race')
now+=16001
assert((await ask(0,'sync')).members[1].retired)
await assert.rejects(ask(0,'done',{scores:[[0,1,0,0,400,0,0,0,0],[1,0,0,0,0,0,0,0,0]]}),/invalid/)
now+=45001
await assert.rejects(ask(0,'resume'),/missing/)
const old=code
code=(await ask(0,'open')).room.code
assert.equal(database.prepare("SELECT COUNT(*) AS n FROM pilots WHERE room=?").get(old).n,0)
await ask(0,'leave')
console.log('OK · stale seats, lost hosts, lapsed rooms and linked data deletion')
const req=origin=>new Request('https://game.test/api/rooms',{method:'POST',headers:{Origin:origin},body:'{}'})
assert.equal((await handle(req('https://other.test'),db)).status,403)
assert((await (await handle(req('https://game.test'),db)).json()).error==='version')
for(const url of ['null','https://lj919679049.github.io','http://127.0.0.1:8955']){
 const r=await handle(req(url),db)
 assert.equal(r.headers.get('Access-Control-Allow-Origin'),url)
 assert.match(r.headers.get('Cache-Control'),/no-store/)
}
console.log('OK · 10 seats, full, rejoin, permission, private signalling, 30 s and early starts, journal, results, rematch, removal')
