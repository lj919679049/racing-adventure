import {clamp,lerp,ease,STEP} from './data.js'
import {swordContact} from './maneuvers.js'

// Input, geometry and scoring use metres in the same banked frame as the
// circuit. An offer expires on the simulation clock, including during slow-mo.
export const LINKS=[
 {name:'风眼再跃',hint:'连穿两道风圈，第二圈借风再跳',tone:'#58f7ff',wait:5.5,life:1.34},
 {name:'回旋双刃',hint:'转向漂移蓄能，松手甩出双刃',tone:'#ff8d75',wait:8.4,life:1.43},
 {name:'火墙弹射',hint:'贴近发光护栏，再向内弹出',tone:'#ff9b3e',wait:5.8,life:1.3},
 {name:'雷闪折跃',hint:'左右换线，依次穿过两道电门',tone:'#58ceff',wait:6,life:1.23},
 {name:'猎网收割',hint:'等追兵进入蛛网，再按大招收线',tone:'#ff6eb2',wait:5,life:1.38},
 {name:'陨星重落',hint:'瞄准地面裂纹，跳起再砸一次',tone:'#ffbe49',wait:5.36,life:1.71},
 {name:'收刃再刺',hint:'收刃后再按大招，沿红线突刺',tone:'#ff6172',wait:4.35,life:1.53},
 {name:'狼群超越',hint:'跟住金色尾流，蓄满切出超车',tone:'#ffd557',wait:6.4,life:1.82}
]
const targetable=c=>c.id&&!c.wreck&&!c.finish&&!c.fall&&c.invul<.01
const steer=(g,x,v=0)=>clamp((x-g.p.x)*.291-g.p.vx*.037+v,-1,1)
export class FollowUp{
 constructor(g){
    this.g=g
    this.kind=g.model;this.data=LINKS[g.model]
    this.cancel()
 }
 cancel(){
    this.waiting=false;this.running=false;this.gates=null;this.team=null
    this.cutAt=0;this.until=0;this.charge=0;this.guided=false;this.step=0;this.cool=0
    this.steer=null;this.lastHit=null;this.catchCount=0
 }
 get left(){return Math.max(0,this.until-this.g.time)}
 get age(){return this.g.time-this.cutAt}
 get ratio(){return clamp(this.left/(this.running?this.data.life:this.span))}
 get live(){return this.waiting||this.running}
 get ready(){return this.waiting&&!this.g.p.fall&&!this.g.p.rebuild&&!this.g.ended&&!this.g.cut}
 get leap(){return this.running&&(this.kind===0||this.kind===2||this.kind===5)||this.waiting&&this.kind===0&&this.step===1}
 get input(){
   const k=this.kind
   if(this.running)return this.perfect?'完美追击':'追击成功'
   if(k===6)return (this.targetId?'锁定 '+this.g.cars[this.targetId].name:this.metal?'锁定路障':'锁定破甲靶')+' · 再刺'
   if(k===7)return this.charge>=1?'切出尾流超车':(this.guided?'保持尾流 ':'跟入尾流 ')+Math.floor(this.charge*100)+'%'
   if(k===1)return this.charge>=.28?'松开漂移 · 斩击':this.guided?'转向蓄刃':'转向漂移蓄刃'
   if(k===2)return this.charge>=1?'向内切弯弹射':(this.side<0?'靠左':'靠右')+'贴近火墙'
   if(k===4)return '网内 '+this.catchCount+' 辆 · 收网'
   if(k===5)return this.guided?'已瞄准 · 借力起跳':'对准裂纹 · 起跳'
   if(k===0)return this.step?'穿圈再跃':this.guided?'对齐风圈':'穿过风圈'
   return this.step?'换线穿第二门':this.guided?'对齐电门':'穿过电门'
 }
 // Selecting F is an optional short steer assist for touch or an unfamiliar
 // car. Driver input always wins. Crossing a gate still needs real contact.
 trigger(){
   if(!this.ready||this.g.time<this.cool)return false
   const g=this.g,k=this.kind
   this.cool=g.time+.17
   if(k===6){
      this.mark()
      this.fire(Math.abs(this.x-g.p.x)<2.31&&!!(this.targetId||this.metal))
   }else if(k===7&&this.charge>=1||k===2&&this.charge>=1){
      this.fire(false)
   }else if(k===4){
      this.fire(this.catchCount>=2)
   }else if(k===1&&this.charge>=.28){
      this.fire(this.charge>=.61)
   }else{
      this.guided=true
      g.emit('focusLink')
   }
   return true
 }
 lane(s,x){
    const lim=this.g.road.at(s).w-2.48
    return clamp(x,-lim,lim)
 }
 open(){
   this.cancel()
   const g=this.g,p=g.p,k=this.kind
   if(p.fall||p.rebuild||p.finish||p.s+15>=g.road.length)return
   this.waiting=true;this.cutAt=g.time;this.span=this.data.wait;this.until=g.time+this.span
   this.start=p.s;this.orig=p.x;this.side=Math.sign(p.x||g.wallSide||1)
   this.perfect=false;this.caught=false;this.kills=0;this.hit=0;this.bounce=false;this.metal=false
   this.targetId=0;this.pocket=0;this.distance=0;this.landed=false
   this.s=p.s;this.x=p.x;this.steer=null;this.tier=0
   const first=clamp(p.x*.8,-6.1,6.1)
   const gate=(d,x,r,h)=>({s:p.s+d,x:this.lane(p.s+d,x),r,h})
   if(k===0||k===3){
      const turn=Math.sign(g.road.at(p.s+137).bend)||-this.side
      const a=k===0?103:114
      this.gates=k===0?[gate(a,first,4.36,2.76),gate(a+46,first+turn*2.08,4.09,3.31)]:
        [gate(a,this.side*3.81,3.43,1.87),gate(a+69,-this.side*3.81,3.55,1.91)]
   }else if(k===5){
      // Prefer a destructible target, but keep a marked landing even on a
      // clean straight. Never alter the circuit shared with the next heat.
      this.s=p.s+162;this.x=first
      let best=65
      for(const obj of g.road.objects){
         if(!obj.light&&obj.type!=='block'||g.broken.has(obj.id)||obj.s<p.s+113||obj.s>p.s+207)continue
         const d=Math.abs(this.s-obj.s)+1.84*Math.abs(obj.x-first)
         if(d<best){best=d;this.s=obj.s;this.x=this.lane(obj.s,obj.x)}
      }
   }else if(k===6)this.mark()
   else if(k===7)this.formation()
   else if(k===4)this.catchCount=this.inWeb().length
   else if(k===2)this.side=g.wallSide
   g.stats.offers++
   g.emit('linkOpen')
 }
 mark(){
   const g=this.g,p=g.p
   let best=Infinity,choice
   for(const c of g.cars){
      const ds=c.s-p.s
      if(!targetable(c)||ds<-.61||ds>101)continue
      const score=ds+Math.abs(c.x-p.x)*2.61-(c.elite?9:0)
      if(score<best){best=score;choice=c}
   }
   this.targetId=choice?.id||0
   if(!choice){
     for(const o of g.road.near(p.s)){
       if(o.s<p.s+11||o.s>p.s+108||g.broken.has(o.id)||!(o.light||['block','blade','piston','slider'].includes(o.type)))continue
       const m=g.road.moving(o,g.time),score=o.s-p.s+Math.abs(m.x-p.x)*1.78
       if(score<best){best=score;choice={s:o.s,x:m.x}}
     }
   }
   this.metal=!!choice&&!this.targetId
   this.x=choice?.x??this.lane(p.s+48,p.x*.76)
   this.s=choice?.s??p.s+48
 }
 inWeb(){
    const p=this.g.p
    return this.g.cars.filter(c=>targetable(c)&&c.s>p.s-56&&c.s<p.s+24&&Math.abs(c.x-p.x*.54)<10.6)
 }
 formation(){
   const p=this.g.p,b=this.running
   const a=b?ease(this.age/.66):ease(this.age/.62)
   const s=p.s+(b?lerp(17,-12,a):lerp(4.8,17,a))
   const mid=this.lane(s,this.orig*.48),w=3.72+(b?2.9*a:0)
   const wing=side=>({s,x:this.lane(s,mid+side*w),h:.06+Math.max(0,p.h)*.17,side})
   this.team={left:wing(-1),right:wing(1),gain:b?1-ease(this.age/.94):.48+.52*a}
   return p.x<mid?this.team.left:this.team.right
 }
 fire(perfect=false){
   if(!this.ready)return
   const g=this.g,p=g.p,k=this.kind
   this.waiting=false;this.running=true;this.perfect=!!perfect
   this.cutAt=g.time;this.until=g.time+this.data.life;this.steer=null
   this.originX=p.x;this.at=p.s;this.prev=p.s;this.before=p.rank;this.tier=p.tier
   this.startScore=g.stats.wrecks
   const impulse=[97,88,91,92,81,89,106,109][k]
   p.shield=Math.max(p.shield,this.data.life+.148)
   p.knock=0;p.v=Math.max(p.v,impulse+(perfect?2:0));p.pad=Math.max(p.pad,.84)
   if(k===0)g.leap(p,perfect?21.3:18.94)
   if(k===1){this.side=Math.sign(p.skid||p.steer||this.side);g.emit('slice')}
   if(k===2){p.vx=-this.side*23.2;g.leap(p,13.7);g.emit('fireKick')}
   if(k===3){g.emit('zap',p,{side:this.side});p.shield=Math.max(p.shield,2.85)}
   if(k===4){
      this.traps=this.inWeb().map(c=>c.id)
      for(const id of this.traps){
        const c=g.cars[id]
        c.web=.92;c.wire=p.x;c.knock=.39;c.vx=(p.x-c.x)*2.83;c.v*=.69
      }
      this.s=p.s;this.x=p.x
   }
   if(k===5){
      g.jumpBuffer=0;g.leap(p,16.2)
      p.vy=clamp((this.s-p.s)/p.v*19.9,11.3,19.2)
   }
   if(k===6){this.decoy=!this.metal&&!this.targetId;g.emit('thrust',p,{index:6})}
   if(k===7){p.vx=this.side*-11;g.emit('merge',p,{index:3})}
   g.stats.chases++
   if(perfect)g.stats.perfect++
   g.emit('linkFire',p,{perfect:this.perfect})
 }

 aim(input){
   const g=this.g,p=g.p,k=this.kind,turn=input.turn||0
   this.steer=null
   if(k===0||k===3){
      const gate=this.gates[this.step]
      this.x=gate.x;this.s=gate.s
      if(this.guided)this.steer=steer(g,gate.x)
      // The faster Cyclone can leave the ramp behind and place its first
      // hoop just beyond a bridge. Riding the wake supplies a short hop
      // at the lip. The driver still has to pass through both real rings.
      if(k===0&&!this.step&&!p.fall&&p.h<.68&&p.vy<=0&&Math.abs(p.x-gate.x)<gate.r&&
         (g.road.hole(p.s+p.v*.112,p.x)||g.road.hole(p.s,p.x))){
         g.leap(p,9.14);p.shield=Math.max(p.shield,.48)
      }
      if(p.s>=gate.s){
         if(Math.abs(p.x-gate.x)>gate.r||p.h>gate.h+gate.r){
            if(k===3&&this.step)p.shield=Math.max(p.shield,2.44)
            this.miss();return
         }
         const match=Math.abs(p.x-gate.x)<gate.r*.58
         this.step++;g.stats.gates++;g.emit('linkGate',p,{index:this.step})
         if(this.step===1){
            this.precise=match;p.v=Math.max(p.v,76)
            if(k===0){this.gates[1].h=Math.max(3.31,1.93+p.h*.92);g.leap(p,14.94);p.shield=Math.max(p.shield,.92)}
            else g.emit('zap',p,{side:-this.side})
         }else this.fire(match&&this.precise&&!this.guided)
      }
   }else if(k===1){
      if(this.guided&&!turn)this.steer=Math.sign(g.road.at(p.s+23).bend)||-this.side
      if(p.skid)this.charge=Math.max(this.charge,p.drift)
      if(this.charge>=.28&&!p.skid&&p.turbo>.2)this.fire(this.charge>=.61)
      else if(this.guided&&this.charge>.43&&!input.brake&&!input.drift)this.fire(false)
   }else if(k===2){
      const edge=g.road.at(p.s).w-2.39
      this.x=edge*this.side
      if(p.x*this.side>edge-1.82)this.charge=clamp(this.charge+STEP*4.25)
      else if(this.charge<1)this.charge=clamp(this.charge-STEP*.64)
      if(this.guided)this.steer=steer(g,this.x)
      if(this.charge>=1&&(turn*this.side<-.23||this.guided&&this.age>.72))this.fire(turn*this.side<-.23)
   }else if(k===4){
      this.catchCount=this.inWeb().length
   }else if(k===5){
      const d=this.s-p.s
      if(this.guided){
        this.steer=steer(g,this.x)
        if(d<Math.max(64,.876*p.v)&&d>17)this.fire(Math.abs(p.x-this.x)<2.2&&Math.abs(d-.8*p.v)<15)
      }
      if(d<17)this.miss()
   }else if(k===6){
      this.mark()
   }else if(k===7){
      const target=this.formation()
      this.x=target.x
      if(Math.abs(p.x-target.x)<2.54&&this.charge>.071){
         if(g.road.hole(p.s+8,p.x)||g.road.hole(p.s,p.x)){
            p.shield=Math.max(p.shield,.36)
            if(p.h<.2&&p.vy<=0)g.leap(p,7.13)
         }
      }
      if(this.charge<1){
         const inside=Math.abs(target.x-p.x)<2.51&&p.h<3.11
         const gain=inside&&(target.side===this.side||this.charge<.2)
         if(this.charge<.2)this.side=target.side
         this.charge=clamp(this.charge+STEP*(gain?.722:-.482))
         if(this.guided)this.steer=steer(g,target.x)
         if(this.charge>=1){this.chargedAt=g.time;g.emit('linkGate')}
      }else{
         const lane=this.side<0?this.team.left:this.team.right
         const exit=Math.abs(p.x-lane.x)>2.84
         if(exit)this.fire(!this.guided)
         else if(this.guided&&g.time-this.chargedAt>.38)this.steer=-this.side
      }
   }
 }
 miss(){
   this.g.emit('linkLost')
   this.cancel()
 }
 strike(c){
   const g=this.g
   if(this.kills>=4||!targetable(c)||!g.damage.wreck(c,this.kind))return
   g.stats.chaseWrecks++;this.kills++
   g.emit('linkHit',g.p,{s:c.s,x:c.x,h:c.h,opponent:c.id})
 }
 sweep(x,s,r){
   const g=this.g
   for(const c of g.cars)if(targetable(c)&&Math.hypot(c.x-x,c.s-s)<r)this.strike(c)
   g.crush(s,r,x,this.kind)
 }
 boost(){
   const g=this.g,k=this.kind,t=this.age,p=g.p
   this.steer=null
   if(k===0||k===2||k===5){
      if(k===2&&t<.55)this.steer=-this.side
      if(k===5&&t<.59)this.steer=steer(g,this.x)
      if(!this.landed&&p.h<.08&&t>.265){
         this.landed=true;this.landAt=t
         this.s=p.s;this.x=p.x
         const heavy=k===5
         this.sweep(this.x,this.s,heavy?19.6:k===0?12.48:10)
         g.damage.heave(this.x,this.s,k)
         g.emit(heavy?'slam':'linkLand')
      }
      if(!this.landed&&k===0)g.crush(p.s,5.64,p.x,k)
      if(k===2){
         this.sweep(p.x,p.s+2,4.09)
         if(t<.325)this.sweep(this.originX*(1-t*3.03),this.at-127*t,9.2)
      }
      if(this.landed&&k===5&&t-this.landAt<.46){
         const d=(t-this.landAt)*141
         this.sweep(this.x,this.s+d,8.34)
      }
   }
   if(k===1){
      this.s=this.at+156*t
      this.x=lerp(this.originX,this.side*5.69,ease(t/.864))
      for(const side of [-1,1])this.sweep(this.x+side*(.4+3.8*Math.sin(t*4.03)),this.s,this.perfect?6.34:4.68)
   }
   if(k===3&&t<.736){
      this.s=p.s+8+63*t
      this.x=this.lane(this.s,Math.sin(9.8*t)*6.84)
      this.sweep(this.x,this.s,7.42)
      if(t<.21)for(const c of g.cars)if(targetable(c)&&c.s>p.s-32&&c.s<p.s+73)c.shock=Math.max(c.shock,.491)
   }
   if(k===4&&t>.167&&!this.caught){
      this.caught=true
      for(const id of this.traps)this.strike(g.cars[id])
      this.sweep(this.x,this.s+7.82,14.3)
      g.duel.disrupt()
      g.emit('slice')
   }
   if(k===6){
     const target=g.cars[this.targetId]
     if(targetable(target)&&target.s>p.s){this.x=target.x;this.s=target.s}
     this.steer=t<.95&&this.s>p.s-5?steer(g,this.x):null
     if(t<.53&&!this.targetId&&this.s>p.s&&Math.abs(p.steer)<.92)p.vx=lerp(p.vx,clamp((this.x-p.x)*3.12,-19,19),.087)
     const reach=ease(t/.156)*ease(this.left/.215)
     g.swords={reach,spread:reach*(.107+ease((t-.493)/.23)*.681),spin:0,angle:0,radius:3.66}
     for(const c of g.cars)if(targetable(c)&&swordContact(g.swords,p,c))this.strike(c)
     g.crush(p.s+3.3,4.008,p.x,k)
     if(this.decoy&&p.s+4>this.s&&Math.abs(p.x-this.x)<3.74){
       this.decoy=false;this.shards()
     }
   }
   if(k===7){
      this.formation()
      this.sweep(p.x,p.s+4.41,5.7)
   }
 }
 shards(){
    const g=this.g
    const source={x:this.x,s:this.s,id:-2}
    for(let i=0;i<15;i++)g.damage.piece(source,i%4?'plate':'gear',i%2?0xff1a30:0xd7dbe4,0,1.08,0,.24,2,6,-1,i%2?1:-1)
    g.emit('splinters',g.p,{s:this.s,x:this.x,style:6,object:'foil',byPlayer:true})
    g.stats.targets++
 }
 tick(input){
   const g=this.g
   if(!this.live)return
   if(g.p.fall||g.p.rebuild||g.ended||g.cut){this.cancel();return}
   if(!this.left){
      if(this.waiting)this.miss()
      else{
         g.stats.passes+=Math.max(0,this.before-g.p.rank)
         this.cancel()
      }
      return
   }
   if(this.waiting)this.aim(input)
   if(this.running)this.boost()
 }
}
