import {skillSlots} from './data.js'

// The hint clock follows the race. Pausing, watching a cut-in, or replaying
// an impact cannot spend a player's chance to see a hint.
export class SkillGuide{
 constructor(){
    this.reset()
 }
 reset(){
    this.queued=-1
    this.until=0;this.focus=-1;this.text=''
    this.shown=0;this.next=0;this.refill=0;this.after=0;this.secondChance=false
    this.cooling=false;this.readyAt=-10
 }
 queue(n){
    this.queued=this.queued===n?-1:n
 }
 clear(){
    this.focus=-1;this.text='';this.until=0
 }
 start(t,n,text,duration){
    this.focus=n;this.text=text;this.until=t+duration
    this.shown|=1<<n;this.next=t+duration+2.95
 }
 // Count actual neighbours, ignoring disassembled and already-finished cars.
 crowded(g){
    let found=0
    for(const c of g.cars){
       if(!c.id||c.finish||c.wreck||c.fall)continue
       if(Math.hypot(c.s-g.p.s,c.x-g.p.x,c.h-g.p.h)<17&&++found>=2)return true
    }
    return false
 }
 update(g,state,desktop,settings,busy){
    const p=g.p,t=g.time,ultimate=g.powers[3],seen=settings.learned||0
    const wasCooling=this.cooling
    this.cooling=ultimate.left>0
    if(!desktop||state!=='grid'&&state!=='run'){
       this.clear();return
    }
    if(this.queued>=0){
       this.focus=this.queued
       this.text='起跑释放'+(this.queued===3?g.spec.skill:skillSlots(g.model,g.weapon)[this.queued].name)
       return
    }
    if(!settings.hints){this.clear();return}
    if(state==='grid'){
       if(g.weapon&&!(seen&2)){
          this.focus=1;this.text='预备武器 · '+g.weapon.name
       }else if(!(seen&8)){
          this.focus=3;this.text='预备大招 · 起跑释放'
       }else this.clear()
       return
    }
    if(wasCooling&&!this.cooling&&g.stats.casts[3]){
       this.refill=t+4;this.readyAt=t
    }
    if(ultimate.active)this.after=t+5.7
    if(t>=this.until||this.focus>=0&&g.powers[this.focus].left>0)this.clear()
    if(t<.74||busy||g.cut||g.focus||p.rebuild||p.fall||p.skid||g.lock||ultimate.active||g.overdrive||g.ended){
       this.clear();return
    }
    if(g.weapon&&!(seen&2)&&!(this.shown&2)&&!g.powers[1].left){
       this.start(t,1,'第二绝招 · '+g.weapon.name,4.16)
       return 'ready'
    }
    if(this.refill>t&&!this.cooling){
       this.refill=0
       this.start(t,3,g.spec.skill+'再次就绪',2.06)
       return 'ready'
    }
    if(this.focus>=0)return
    if(!this.cooling&&!(seen&8)&&!(this.shown&8)){
       this.start(t,3,'释放大招 · '+g.spec.skill,4.12)
       return 'ready'
    }
    // One follow-up after the first ultimate, then leave habitual players
    // to their own decisions. Subsequent reminders concern new skills only.
    const follow=this.after>t&&g.stats.casts[3]===1
    if(t<this.next&&!follow||t<4.5||t>36&&!follow)return
    if(!this.secondChance&&!this.cooling&&!(seen&8)&&t>=15&&this.crowded(g)){
       this.secondChance=true
       this.start(t,3,'车群密集 · '+g.spec.skill,2.83)
       return 'ready'
    }
    const can=i=>!g.powers[i].left&&!(this.shown&1<<i)&&!(seen&1<<i)
    if(can(0)&&!p.pad&&!g.road.turnAt(p.s,Math.max(85,p.v*1.3))){
       this.start(t,0,p.rank===1?'氮气加速 · 拉开距离':'氮气加速 · 追上前车',2.68)
    }else if(can(2)&&t>11&&!p.shield&&p.hp<3){
       this.start(t,2,'磁力护航 · 抵挡撞击',2.68)
    }else return
    this.after=0
 }
}
