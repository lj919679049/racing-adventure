import {CARS,SECTOR,STEP,rng} from './data.js'
import {PANEL_X,SHELL_H,WING_H,WING_Z,track,radius,axles,detachAt} from './mounts.js'
import {HP} from './duel.js'

const armoured=new Set(['piston','slider','blade'])
const tau=Math.PI*2
// Detached bodies use the same banked road coordinates and 120 Hz clock as
// the drivers. The renderer only consumes transforms, including during cuts.
export class Damage{
 constructor(race,seed){
    this.g=race;this.rand=rng(seed^0xa26a119)
    this.items=[]
    this.serial=0;this.fuses=new Map()
 }
 piece(source,kind,color,x,y,s,r,group=0,style=-1,model=-1,side=0){
    const f=this.rand,heavy=kind==='hull'||kind==='frame',rim=kind==='wheel'
    const g=this.g,angle=f()*tau,dir=side||Math.sign(source.x-g.p.x)||1
    const scatter=style===6?1.35:style===7?1.16:1
    const v=group?Math.max(38,g.p.v*.78+f()*21):10+f()*22
    const q={
      id:++this.serial,kind,color,model,style,owner:source.id??-1,elite:!!source.elite,
      s:source.s+s,x:source.x+x,h:source.h+y,
      vx:dir*(heavy?5+f()*7:8+f()*11)*scatter+Math.cos(angle)*8,
      vy:(heavy?8+f()*7:6+f()*13)*(style===5?1.31:1),vs:Math.min(121,v+Math.sin(angle)*11),
      ax:rim?0:f()*.3,ay:source.yaw||0,az:0,
      dx:rim?-(19+f()*19):4+f()*6,dy:(f()-.5)*10,dz:dir*(rim?1.6:4+f()*7),
      life:(rim?2.69:heavy?1.96:1.33)+f()*.26,r,
      contacts:0,hit:0,force:group===1&&(heavy||rim),age:0,
    }
    this.items.push(q)
    if(this.items.length>360)this.items.shift()
    return q
 }
 wreck(c,style){
    if(!c.id||c.wreck||c.finish||c.fall||c.invul>.01)return false
    const g=this.g,f=this.rand,cols=c.elite?g.duel.spec.paint:CARS[c.type].colors
    const dir=Math.sign(c.x-g.p.x)||(c.id%2?1:-1)
    g.emit('wreck',c,{style,model:c.type,side:dir,elite:!!c.elite,car:c.name,cast:g.special?.at,weapon:!!g.special?.weapon,...g.scoreKill(c)})
    const place=detachAt(c)
    const detach=(kind,color,x,h,z,r,side=0)=>{
       const q=this.piece(c,kind,color,x,h,-z,r,1,style,c.type,side)
       return place(q,x,h,z)
    }
    const hull=detach('hull',cols[0],0,SHELL_H,0,.571,dir)
    detach('frame',0x252c37,0,.341,0,.34,-dir)
    detach('wing',cols[1],0,WING_H,WING_Z,.32,dir)
    const r=radius[c.type]
    for(const side of [-1,1])for(const z of axles[c.type]){
       detach('wheel',cols[3],side*track[c.type],r,z,r,side)
    }
    // The two painted fenders inherit most of the shell's momentum.
    // Opposing impulses prise them apart before they tumble and bounce.
    for(const side of [-1,1]){
       const separation=7+f()*5,lift=f()*8-4,shear=4+f()*8
       const part=detach('panel',cols[0],PANEL_X*side,SHELL_H,0,.358,side)
       Object.assign(part,{side,
          vx:hull.vx*.86+side*separation,vy:hull.vy+lift,vs:hull.vs+side*shear,
          dx:hull.dx+side*3,dy:hull.dy+side*4.27,dz:side*11.32,life:hull.life-.16})
    }
    for(let i=0;i<5;i++)detach('shard',cols[i%4],f()-.5,.67,f()*3-1.5,.122+f()*.214)
    if(g.special&&style>=0)g.special.wrecks++
    g.combo()
    // A wrecked chassis coasts while the car is being rebuilt. Never
    // credit a checkpoint, bridge crossing, or finish during that drift.
    c.coast=c.v*(c.elite?.949:.81)
    if(g.net){g.net.knockout(g,c,style);return true}
    const gate=(Math.floor(c.s/SECTOR)+1)*SECTOR
    c.coastLimit=Math.min(g.road.length-4,gate-2)
    for(const seam of g.road.seams){
       if(seam.b>c.s){c.coastLimit=Math.min(c.coastLimit,seam.a-5);break}
    }
    c.coastLimit=Math.max(c.s,c.coastLimit)
    Object.assign(c,{wreck:c.elite?1.56:2.04,knock:0,tumble:0,v:0,vx:0,vy:0,web:0,shock:0,ember:0,spin:0,loft:0,roll:0,shield:0})
    return true
 }
 repair(c){
    c.wreck=Math.max(0,c.wreck-STEP)
    if(c.coast>0){
       c.s+=Math.min(c.coast*STEP,Math.max(0,c.coastLimit-c.s))
       c.coast*=1-STEP*(c.elite?.249:.383)
    }
    if(!c.wreck){
       // Re-enter behind the pack with a protected rolling start. A wreck
       // never teleports beyond the next checkpoint or finish line.
       c.coast=0;c.pressure=0;c.gap=null
       this.g.rescue(c,false)
       c.v=c.elite?83:70;c.shield=1.28;c.invul=1.38
       this.g.emit('repaired',c)
    }
 }
 break(o,style=-1,byPlayer=true){
    const g=this.g
    if(g.broken.has(o.id)||this.fuses.has(o.id))return
    if(o.light)return this.shatter(o,style,byPlayer)
    if(o.type!=='block'&&!armoured.has(o.type))return
    const heavy=armoured.has(o.type)
    if(heavy&&style<0)return
    const pos=g.road.moving(o,g.time),f=this.rand
    const src={s:o.s,x:pos.x,h:pos.h,id:-1}
    g.broken.add(o.id)
    if(byPlayer){g.stats.broken++;g.combo()}
    g.emit('splinters',g.p,{s:o.s,x:src.x,h:src.h,style,heavy,object:o.type,byPlayer})
    const n=heavy?15:8
    for(let i=0;i<n;i++){
      const x=o.type==='blade'?(f()-.5)*o.width:((i%4)-1.5)*o.width*.231
      const r=(heavy?.36:.235)+f()*(heavy?.451:.264)
      const color=heavy?[0x546379,0xffb732,0x961f2c,0x2e3445][i%4]:[0xe48926,0x412532,0xf9ba45,0xac4822][i%4]
      this.piece(src,heavy&&i%5===0?'gear':'block',color,x,.4+f()*.5,f()-.5,r,byPlayer?2:0,style,-1,Math.sign(x))
    }
 }
 // Distinct materials change how a hit propagates. Only the player can
 // claim a reward. A barrel set off by the ace cannot award the player a KO.
 shatter(o,style,byPlayer){
    const g=this.g,f=this.rand,p=g.p
    const drone=o.type==='drone'
    const src={s:o.s,x:o.x,h:0,id:-1}
    if(drone)Object.assign(src,g.road.moving(o,g.time))
    const type=o.type,glass=type==='glass',fuel=type==='drums',tyre=type==='tyres'
    g.broken.add(o.id)
    let heal=0,saved=0
    if(byPlayer){
       g.stats.broken++;g.stats.props++;g.combo()
       if(glass&&Math.abs(o.s-p.s)<6&&!p.rebuild){
          p.pad=Math.max(p.pad,.84);p.v=Math.min(g.speedLimit,p.v+4.7)
       }
       if(type==='cache'&&!p.rebuild){
          heal=Number(p.hp<HP);p.hp=Math.min(HP,p.hp+1)
          saved=Math.min(g.powers[3].left,.72)
          for(const k of g.powers)k.left=Math.max(0,k.left-.72)
          g.stats.supplies++
       }
       if(fuel)g.stats.barrels++
       if(drone&&!p.rebuild){
          g.stats.drones++
          saved=Math.min(g.powers[3].left,2)
          g.powers[3].left-=saved
          p.v=Math.min(g.speedLimit,p.v+4.25)
       }
    }
    g.emit('prop',p,{s:o.s,x:src.x,h:drone?src.h:o.height*.5,style,object:type,byPlayer,heal,saved})
    if(fuel){
       // Sparks leap from drum to drum with a short physical delay.
       for(const barrel of g.road.near(o.s)){
          if(barrel.type!=='drums'||g.broken.has(barrel.id)||this.fuses.has(barrel.id))continue
          const d=Math.hypot(o.x-barrel.x,o.s-barrel.s)
          if(d<5.3)this.fuses.set(barrel.id,{barrel,at:g.time+.032*d,style,byPlayer})
       }
       for(const c of g.cars){
          if(!c.id||c.elite&&!byPlayer||c.wreck||c.invul||c.fall||c.finish)continue
          const d=Math.hypot(c.x-o.x,c.s-o.s,c.h)
          if(d>10.74)continue
          if(byPlayer&&d<5.15&&this.wreck(c,style))continue
          if(c.impact)continue
          c.vy=12;c.vx=20*Math.sign(c.x-o.x||1);c.knock=.18;c.impact=.421;c.v*=.73;c.flash=.21
          g.emit('bump',c)
       }
    }
    const count=glass?16:tyre?3:fuel?9:drone?12:8
    for(let i=0;i<count;i++){
       const x=drone&&i<4?(i%2?1.382:-1.382):tyre?0:(f()-.5)*o.width
       const h=drone?.16+(f()-.5)*.75:tyre?.32+i*.62:.21+f()*(o.height-.22)
       const color=drone?[0x29344c,0xffd938,0x258fa6,0xecf6ff][i%4]:glass?[0x70eeff,0x25bbff,0xcffafb,0xfaFFFF][i%4]
         :tyre?(i===1?0xe93d2a:0x202534):fuel?[0x8c1720,0xed3731,0x927968][i%3]:i%2?0xffb923:0xffe581
       const r=drone&&i<4?.487:tyre?.8:glass?.14+f()*.38:fuel&&i<2?.56:.212+f()*.2
       const piece=drone&&i<4?'rotor':glass?'glass':tyre?'tyre':fuel&&i<2?'cap':fuel?'shard':'supply'
       const q=this.piece(src,piece,color,x,h,(f()-.5)*o.len,r,byPlayer?2:0,style,-1,Math.sign(x))
       if(glass){
         q.vs*=.78;q.vx*=1.6;q.vy*=.88;q.dx*=2.11;q.life=.91+f()*.46
       }else if(tyre){
         q.force=true;q.life=2.74;q.vs*=.93;q.vy=8.2+f()*11;q.vx*=-Math.sign(q.vx*o.x||1)
         q.dz=3.54;q.dx=-30;q.az=i*.31
       }else if(fuel){
         q.vy*=1.47;q.vx*=1.32;q.vs*=.63
       }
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
   for(const [id,fuse] of this.fuses){
      if(fuse.at>g.time)continue
      this.fuses.delete(id)
      this.break(fuse.barrel,fuse.style,fuse.byPlayer)
   }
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
           // Only nearby first bounces are audible. Use the incoming speed,
           // before applying this fragment's own coefficient of restitution.
           if(q.vy<-6&&q.age>.06&&q.contacts<(q.force?2:1)&&Math.abs(q.s-g.p.s)<26){
              g.emit('debris',g.p,{s:q.s,x:q.x,h:q.h,part:q.kind,force:-q.vy,contact:q.contacts})
           }
           q.vy*=q.kind==='tyre'?-.75:q.kind==='wheel'?-.66:-.417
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
           g.stats.ricochets++;g.emit('bump',c,{force:impulse,ricochet:true});break
        }
      }
      list[kept++]=q
   }
   list.length=kept
 }
}
