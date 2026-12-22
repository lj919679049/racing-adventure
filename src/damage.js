import {CARS,STEP,rng,clamp} from './data.js'

const armoured=new Set(['piston','slider','blade'])
const tau=Math.PI*2
// Detached bodies use the same banked road coordinates and 120 Hz clock as
// the drivers. The renderer only consumes transforms, including during cuts.
export class Damage{
 constructor(race,seed){
    this.g=race;this.rand=rng(seed^0xa26a119)
    this.items=[]
    this.serial=0
 }
 piece(source,kind,color,x,y,s,r,group=0,style=-1,model=-1,side=0){
    const f=this.rand,heavy=kind==='hull'||kind==='frame',rim=kind==='wheel'
    const g=this.g,angle=f()*tau,dir=side||Math.sign(source.x-g.p.x)||1
    const scatter=style===6?1.35:style===7?1.16:1
    const v=group?Math.max(38,g.p.v*.78+f()*21):10+f()*22
    const q={
      id:++this.serial,kind,color,model,style,owner:source.id??-1,
      s:source.s+s,x:source.x+x,h:source.h+y,
      vx:dir*(heavy?5+f()*7:8+f()*11)*scatter+Math.cos(angle)*8,
      vy:(heavy?8+f()*7:6+f()*13)*(style===5?1.31:1),vs:Math.min(121,v+Math.sin(angle)*11),
      ax:rim?0:f()*.3,ay:source.yaw||0,az:0,
      dx:rim?-(19+f()*19):4+f()*6,dy:(f()-.5)*10,dz:dir*(rim?1.6:4+f()*7),
      life:(rim?2.69:heavy?1.96:1.33)+f()*.26,r,
      contacts:0,hit:0,force:group===1&&(heavy||rim),age:0,
    }
    this.items.push(q)
    if(this.items.length>268)this.items.shift()
 }
 wreck(c,style){
    if(!c.id||c.wreck||c.finish||c.fall||c.invul>.01)return false
    const g=this.g,f=this.rand,cols=CARS[c.type].colors
    const dir=Math.sign(c.x-g.p.x)||(c.id%2?1:-1)
    g.emit('wreck',c,{style,model:c.type,side:dir})
    this.piece(c,'hull',cols[0],0,.74,0,.667,1,style,c.type,dir)
    this.piece(c,'frame',0x252c37,0,.44,0,.58,1,style,c.type,-dir)
    this.piece(c,'wing',cols[1],0,1.17,-1.44,.32,1,style,c.type,dir)
    for(const side of [-1,1])for(const axle of [-1,1]){
       this.piece(c,'wheel',cols[3],side*.97,.386,axle*1.14,.376,1,style,c.type,side)
    }
    for(let i=0;i<7;i++)this.piece(c,'shard',cols[i%4],f()-.5,.67,f()*3-1.5,.122+f()*.214,1,style,c.type)
    g.stats.wrecks++
    g.special.wrecks++
    Object.assign(c,{wreck:2.36,knock:0,v:0,vx:0,vy:0,web:0,shock:0,ember:0,spin:0,loft:0,roll:0,shield:0})
    return true
 }
 repair(c){
    c.wreck=Math.max(0,c.wreck-STEP)
    if(!c.wreck){
       // Re-enter behind the pack with a protected rolling start. A wreck
       // never teleports beyond the next checkpoint or finish line.
       c.gap=null
       this.g.rescue(c,false)
       c.v=48;c.shield=1.51;c.invul=1.58
       this.g.emit('repaired',c)
    }
 }
 break(o,style=-1,byPlayer=true){
    const g=this.g
    if(g.broken.has(o.id)||o.type!=='block'&&!armoured.has(o.type))return
    const heavy=armoured.has(o.type)
    if(heavy&&style<0)return
    const pos=g.road.moving(o,g.time),f=this.rand
    const src={s:o.s,x:pos.x,h:pos.h,id:-1}
    g.broken.add(o.id)
    if(byPlayer)g.stats.broken++
    g.emit('splinters',g.p,{s:o.s,x:src.x,h:src.h,style,heavy,object:o.type})
    const n=heavy?15:8
    for(let i=0;i<n;i++){
      const x=o.type==='blade'?(f()-.5)*o.width:((i%4)-1.5)*o.width*.231
      const r=(heavy?.36:.235)+f()*(heavy?.451:.264)
      const color=heavy?[0x546379,0xffb732,0x961f2c,0x2e3445][i%4]:[0xe48926,0x412532,0xf9ba45,0xac4822][i%4]
      this.piece(src,heavy&&i%5===0?'gear':'block',color,x,.4+f()*.5,f()-.5,r,byPlayer?2:0,style,-1,Math.sign(x))
    }
 }
 // A pressure front raises pieces of the road as it propagates. They
 // move under gravity just like splinters but cannot trigger more attacks.
 heave(x,s,style){
    const f=this.rand,g=this.g
    const obj={s,x,h:0,id:-2}
    for(let i=0;i<8;i++){
       const dx=(i-3.5)*3.11+f()-.5
       const r=.253+f()*.364
       if(g.road.hole(s,dx+x)||Math.abs(dx+x)>g.road.at(s).w)continue
       this.piece(obj,'slab',i%3?0x313144:0x5b5c70,dx,.027,f()*3,r,0,style,-1,Math.sign(dx))
       const q=this.items.at(-1)
       q.life=.437+.28*f();q.vy=4.38+f()*8.163
       q.vs=4.3+f()*22;q.vx*=.51;q.dx*=.52;q.dy*=.43
    }
 }
 advance(){
   const g=this.g,tr=g.road,list=this.items,dt=STEP
   let kept=0
   for(const q of list){
      q.age+=dt
      if(q.age>=q.life||q.s<g.p.s-58||q.h< -14)continue
      q.vy-=37.6*dt
      q.s+=q.vs*dt;q.x+=q.vx*dt;q.h+=q.vy*dt
      q.ax+=q.dx*dt;q.ay+=q.dy*dt;q.az+=q.dz*dt
      const limit=tr.at(q.s).w-q.r
      if(Math.abs(q.x)>limit&&q.h<2.41&&q.h>.12){
         q.x=Math.sign(q.x)*limit;q.vx*=-.58;q.dz*=-.61
      }
      if(q.h<q.r&&!tr.hole(q.s,q.x)){
         q.h=q.r
         if(q.vy<-3.9){
           q.vy*=q.kind==='wheel'?-.66:-.417
           q.contacts++;q.vx*=.817;q.vs*=.865;q.dx*=.83;q.dz*=.79
         }else{
           q.vy=0;q.vs*=.976;q.vx*=.97;q.dx*=.967;q.dz*=.971
         }
      }
      if(q.force&&q.age>.119&&q.h<2.2&&q.age<1.32&&!q.hit){
        for(const c of g.cars){
           if(!c.id||c.id===q.owner||c.invul||c.wreck||c.fall||c.finish||c.impact)continue
           if(Math.abs(q.s-c.s)>1.7+q.r||Math.abs(c.x-q.x)>1.12+q.r||Math.abs(c.h+.56-q.h)>.68+q.r)continue
           const impulse=Math.abs(q.vs-c.v)+Math.abs(q.vx-c.vx)
           if(impulse<12)continue
           q.hit=c.id;q.vy=6.51;q.vx*=-.64;q.vs*=.6
           c.v*=.849;c.vx+=Math.sign(c.x-q.x)*8;c.impact=.51;c.flash=.148;c.knock=.124
           g.stats.ricochets++;g.emit('bump',c);break
        }
      }
      list[kept++]=q
   }
   list.length=kept
 }
}
