import {CARS,skillSlots,ROUTES,WORLDS,SECTOR,TAU,clamp,pad,timer,ease,rng} from './data.js'
import {pointAt,TRIAL_SECONDS} from './telemetry.js'
import {WEAPONS} from './arsenal.js'
import {stars} from './career.js'
import {SkillGuide} from './skill-guide.js'
import {Knockout} from './knockout.js'
import {Navigator} from './navigator.js'
import {LOCK,REBUILD,HP} from './duel.js'
import {SKY_IDS,CLIMATES} from './conditions.js'
import {icon} from './icons.js'
export const el=id=>document.getElementById(id)
export const txt=(name,value)=>{
 const e=el(name),s=String(value)
 if(e.textContent!==s)e.textContent=s
}
export class Dashboard{
 constructor(settings,ready){
   this.settings=settings;this.onReady=ready
   this.guide=new SkillGuide()
   const canvas=this.canvas=el('wind')
   this.ctx=canvas.getContext('2d')
   const f=rng(8127)
   this.lines=Array.from({length:106},(_,i)=>[f()*TAU,f(),f()*.41+.41,.62+f()*.59,f()])
   this.confetti=Array.from({length:340},()=>[f(),f(),f(),f(),f()])
   this.nav=new Navigator()
   this.ko=new Knockout(el('knockout'))
   this.segments=Array.from(el('armor').querySelectorAll('i'))
   this.reset()
 }
 reset(){
   this.nav.reset();this.ko.reset();this.guide.reset()
   el('skillCue').hidden=true;el('linkPrompt').hidden=true;this.prompt='';this.linkState=''
   this.message='';this.until=0;this.priority=0;this.tint='';this.flash=0
   this.weather=-1;this.takedowns=0;this.lastImpact=-5;this.objectHits=0
   el('impactCount').hidden=true
   el('shot').hidden=el('alert').hidden=true
   el('race').classList.remove('in-shot','under-fire','rebuilding')
   el('count').hidden=true
   el('notice').hidden=true
   el('forecast').hidden=true
 }
 load(id,tr,weapon=null,trial=false){
   this.reset()
   el('race').classList.toggle('equipped',!!weapon)
   this.slots=skillSlots(id,weapon)
   el('controls').innerHTML=this.slots.map((skill,i)=>{
     if(!skill){
        if(trial)return ''
        const grade=stars(this.settings.career.garage[id]),w=WEAPONS[id]
        const cue=grade>=2?'待装备':grade+' / 2 星'
        const tip=w.name+'　'+(grade>=2?'到改装盒安装':'获得两星后解锁')
        return '<button class="weapon-preview" data-action="explainWeapon" title="'+tip+'" aria-label="'+tip+'">'+
          icon(grade>=2?w.id:'lock')+'<span><kbd>X</kbd>'+cue+'</span><strong>'+w.name+'</strong></button>'
     }
     const name=skill.skill||skill.name,key=skill.key||'F'
     const keys='<span class="hotkeys"><kbd>'+key+'</kbd><small>或</small><kbd>'+(i+1)+'</kbd>'+(i===3||i===1?'<em>'+(i===3?'大招':'武器')+'</em>':'')+'</span>'
     return '<button data-action="cast" data-id="'+i+'" class="ability" aria-label="'+name+'" aria-keyshortcuts="'+key+' '+(i+1)+'" title="'+name+' · '+key+' / '+(i+1)+'" style="--tone:'+(skill.tone||skill.colors[4])+'">'+
          '<span class="ability-ring">'+icon(skill.id||'s'+id)+'<span class="cool"></span></span>'+keys+'<label>'+name+'</label></button>'
   }).join('')
   this.keys=[]
   for(const node of el('controls').querySelectorAll('.ability'))this.keys[+node.dataset.id]={node,cool:node.querySelector('.cool')}
   el('lap').style.setProperty('--each',100/tr.gates.length+'%')
   el('pursuit').innerHTML='<i></i><i></i><i></i>'
   this.dots=Array.from(el('pursuit').children)
   this.count=-1;this.hitUntil=0
   this.keys[3].node.insertAdjacentHTML('beforeend','<span class="saved-time" hidden></span>')
   this.saved=this.keys[3].node.querySelector('.saved-time');this.saving=0;this.savedUntil=0
 }
 say(g,text,seconds=1,priority=0){
   if(this.until>g.time&&this.priority>priority)return
   this.message=text;this.until=g.time+seconds;this.priority=priority
 }
 event(g,e){
    if(e.kind==='wreck'||(e.kind==='splinters'||e.kind==='prop')&&e.byPlayer){
       if(g.time-this.lastImpact>=1.45)this.takedowns=this.objectHits=0
       this.lastImpact=g.time
       if(e.kind==='wreck')this.takedowns++
       else this.objectHits++
    }
    this.ko.hit(e)
    if(e.id||e.byPlayer===false)return
    const t=g.time
    if(!this.touch&&e.saved>0){
       this.saving=(this.savedUntil>t?this.saving:0)+e.saved
       this.savedUntil=t+1.18
       this.saved.textContent='冷却 −'+(Math.round(this.saving*10)/10)+' 秒'
    }
    if(e.kind==='linkLost')this.say(g,'错过追击时机',.75,1)
    if(e.kind==='linkFire'){this.flash=t+.171;this.tint=g.link.data.tone}
    if(e.kind==='weapon'){this.flash=t+.24;this.tint=g.weapon.tone}
    if(e.kind==='special'){this.flash=t+.34;this.tint=g.spec.colors[4]}
    if(['crash','struck','rebuild'].includes(e.kind)){this.flash=t+.3;this.tint='#ff2b1b'}
    if(e.kind==='prop'&&e.object==='drone'){
       const bonus=e.saved>=2?'大招冷却 −2 秒':e.saved?'大招就绪':'加速'
       this.say(g,'击落靶机　'+bonus,1.13,2)
    }
    if(e.kind==='prop'&&e.object==='cache')this.say(g,e.heal?'车身修复 +1　冷却缩短':'补给到手　冷却缩短',.88,1)
    if(e.kind==='revive'){this.flash=t+.41;this.tint='#47f7ff';this.say(g,'复活　护盾加速',1.69,4)}
    if(e.kind==='split'){
       const title=g.road.title(e.index)
       this.say(g,pad(e.index+1)+'   '+title,1.62,2)
    }
    else if(e.kind==='slip')this.say(g,'磁力护航',.87)
    else if(e.kind==='fall')this.say(g,'即将回到赛道',.72,4)
    else if(e.kind==='rescue')this.say(g,'已回到赛道',.82,4)
    else if(e.kind==='boost')this.say(g,'氮气加速',.69)
 }
 battle(g,state){
    const d=g.duel,r=g.rival,p=g.p
    const raced=state==='run',threat=!!(d.shot||d.lock),healing=!!p.rebuild
    const alert=el('alert'),armor=el('armor'),race=el('race')
    const show=!!g.focus
    race.classList.toggle('in-shot',show)
    race.classList.toggle('under-fire',threat)
    race.classList.toggle('rebuilding',healing)
    race.style.setProperty('--cinema',String(g.focus?.weight||0))
    el('shot').hidden=!show
    if(show){
       const frame=g.focus
       txt('slowRate',frame.rate===0?'0.00 ×':frame.rate.toFixed(2)+' ×')
       txt('finishMove',(frame.hit.weapon?WEAPONS[frame.hit.style].name:CARS[frame.hit.style].skill)+'　/　'+(frame.hit.elite?'击破'+r.name:CARS[frame.hit.model].name))
    }
    el('battle').hidden=g.ended||show
    if(g.net){
       txt('aceName',g.cars.length+' 人赛')
       el('aceName').style.color='#6eeaff'
    }else if(el('aceName').textContent!==r.name){
       txt('aceName',r.name)
       el('aceName').style.color=d.spec.tint
    }
    const delta=r.s-p.s
    if(g.net)txt('versus',p.wake>1.12?'尾流 +'+Math.round(p.wake*3.6):'好友对决')
    else txt('versus',r.finish?'已冲线':r.wreck?'重组中':Math.abs(delta)<1.65?'并驾':(delta>0?'前方 ':'后方 ')+Math.round(Math.abs(delta))+' m')
    armor.dataset.hp=String(p.hp)
    armor.setAttribute('aria-label','车身耐久 '+p.hp+' / '+HP)
    for(const [i,part] of this.segments.entries())part.classList.toggle('spent',i>=p.hp)
    armor.classList.toggle('shielded',p.shield>0&&!healing)
    if(g.net&&(p.rebuild||p.fall)){
       const wait=p.rebuild||Math.max(0,p.reset-g.time)
       alert.hidden=false;alert.dataset.kind='repair'
       txt('alertName',p.fall?'掉落救援':'车身重组')
       txt('alertAction',(Math.ceil(wait*10-1e-8)/10).toFixed(1)+' 秒后复活')
       alert.style.setProperty('--fill',String(1-wait))
       return
    }
    alert.hidden=!raced||show||!(healing||threat||d.result>0)
    if(alert.hidden)return
    const shield=d.guarded
    const tag=healing?'repair':threat?(shield?'defend':'danger'):d.last.includes('命中')?'hit':'safe'
    if(alert.dataset.kind!==tag)alert.dataset.kind=tag
    if(healing){
       txt('alertName','车身重组');txt('alertAction',(Math.ceil(p.rebuild*10-1e-8)/10).toFixed(1)+' 秒后复活')
    }else if(threat){
       txt('alertName',r.name+'  ·  '+d.spec.skill)
       const safe=!d.inPath(p.x)
       let command=shield?'护盾保护':d.lock>.93?'正在瞄准':safe?'保持路线':'换道或跳跃'
       if(!this.touch&&this.settings.hints&&!shield&&!safe&&d.lock>0){
          const keys=[]
          if(!g.powers[2].left)keys.push('Q 护盾')
          if(keys.length)command=keys.join(' · ')
       }
       txt('alertAction',command)
    }else{
       txt('alertName',d.last);txt('alertAction','')
    }
    alert.style.setProperty('--fill',String(healing?1-p.rebuild/REBUILD:threat?1-d.lock/LOCK:0))
 }
 update(g,state,countdown,finishTime,dt=0){
   const p=g.p,tr=g.road,t=g.time
   this.battle(g,state)
   for(const [id,n] of [['kills',g.stats.wrecks],['deaths',g.stats.deaths]]){
      if(el(id).textContent===String(n))continue
      txt(id,n)
      if(n&&!g.reduced)el(id).animate?.([{transform:'scale(1.52)',filter:'brightness(1.75)'},{transform:'none',filter:'none'}],{duration:320})
   }
   const banner=this.ko.update(g,dt,state==='run'&&el('alert').hidden&&p.returning<1.65)
   const trial=g.trial,plan=trial?.plan
   const start=trial?.startS||0,span=trial?.span||tr.length
   const r=clamp((p.s-start)/span),sector=tr.section(p.s),world=WORLDS[tr.world(p.s)]
   txt('rank',p.rank)
   txt('clock',g.trial?timer(TRIAL_SECONDS-(t-g.trial.from)):timer(p.finish||t))
   el('clock').classList.toggle('timed',!!g.trial)
   txt('cells',pad(g.stats.cells))
   const rival=p.rank===1?g.order[1]:g.order[p.rank-2]
   const gap=Math.round(Math.abs(p.s-rival.s))
   el('gap').hidden=t<1.9||g.ended
   if(t>1.9){
     txt('gap',p.rank===1?'领先 '+gap+' 米':rival.finish?'前车已冲线':'距前车 '+gap+' 米')
     el('gap').classList.toggle('leader',p.rank===1)
   }
   let shown=0
   for(const opponent of g.order){
     if(!opponent.id||opponent.retired)continue
     const d=this.dots[shown++];d.hidden=false
     d.style.left=clamp((opponent.s-start)/span)*100+'%'
     if(shown===3)break
   }
   while(shown<this.dots.length)this.dots[shown++].hidden=true
   txt('speed',String(Math.round(p.v*3.6)).padStart(3,'0'))
   el('band').style.strokeDashoffset=String(100-clamp(p.v/111)*100)
   el('band').style.stroke=g.overdrive?g.weapon.tone:g.powers[3].active?'var(--accent)':p.pad||g.powers[0].active?'#41ffff':'var(--acid)'
   el('drift').style.transform='scaleX('+p.drift+')'
   this.nav.update(g,state)
   txt('stage',world.title)
   if(this.weather!==g.weather.type){
      this.weather=g.weather.type
      el('skyTag').innerHTML=icon(SKY_IDS[this.weather])+' '+CLIMATES[this.weather+1]
   }
   const showDamage=t-this.lastImpact<1.45&&state==='run'&&!g.focus
   el('impactCount').hidden=!showDamage
   if(showDamage){
      const badge=el('impactCount')
      badge.style.opacity=String(clamp((1.45-(t-this.lastImpact))*4.29))
      const length=g.chain
      badge.dataset.kind=this.takedowns?'car':'wall'
      const count='× '+length
      if(badge.dataset.counter!==count+badge.dataset.kind){
        badge.dataset.counter=count+badge.dataset.kind
        badge.innerHTML='<strong>'+count+'</strong> '+(this.takedowns?this.objectHits?'连环破坏':'击毁赛车':'击碎障碍')
        if(!g.reduced)badge.animate?.([{transform:'scale(1.14) skew(-7deg)'},{transform:'scale(1) skew(-7deg)'}],{duration:220})
      }
   }
   el('lap').classList.toggle('in-trial',!!trial)
   el('pursuit').hidden=!!trial
   el('retryMark').hidden=!trial
   if(trial){
      const delta=Math.round(plan.at-p.s)
      el('retryMark').style.left=clamp((plan.at-start)/span)*100+'%'
      txt('distance','TRIAL  /  '+TRIAL_SECONDS+' S')
      txt('remaining',delta>0?plan.reason+' · '+delta+' m':'已通过 '+(plan.at/1000).toFixed(2)+' km')
   }else{
      txt('distance',pad(sector+1)+' / '+pad(tr.gates.length))
      txt('remaining',(Math.max(0,p.s)/1000).toFixed(2)+' / '+(tr.length/1000).toFixed(2)+' KM')
   }
   const ghost=pointAt(g.ghost,t)
   el('ghostMark').hidden=!ghost
   if(ghost){
      el('ghostMark').style.left=clamp((ghost.s-start)/span)*100+'%'
      const gap=Math.round(p.s-ghost.s)
      txt('lapText',(gap===0?'并驾':(gap<0?'落后':'领先'))+(g.trial?'原车':'幽灵')+(gap===0?'':' '+Math.abs(gap)+' m'))
      el('lapText').dataset.ahead=String(gap>=0)
   }else{
      txt('lapText',g.heat?'锦标赛 · 第 '+g.heat+' 站':tr.title(sector))
      delete el('lapText').dataset.ahead
   }
   el('progress').style.transform='scaleX('+r+')'
   el('mark').style.left=r*100+'%'
   for(const [i,k] of g.powers.entries()){
      if(!this.keys[i])continue
      const {node,cool}=this.keys[i],active=k.active>0,link=i===3&&g.link.ready
      node.style.setProperty('--pct',Math.round((link?g.link.ratio:active?k.active/k.duration:1-k.left/k.cd)*100)+'%')
      const wait=i===3&&!!g.overdrive||i===1&&(!!g.powers[3].active||g.link.live)
      node.classList.toggle('standby',wait&&!k.left)
      node.classList.toggle('cooling',k.left>0&&!link||wait)
      node.classList.toggle('active',active)
      node.classList.toggle('counterable',i===2&&!k.left&&!!g.duel.lock&&!g.duel.guarded&&!p.rebuild)
      node.setAttribute('aria-disabled',String(!!(wait||!link&&k.left>0||state!=='run'&&(this.touch||state!=='grid')||p.rebuild||p.fall||g.lock)))
      const v=active?k.active:k.left
      const val=!v?wait?'待机':'':v>5?String(Math.ceil(v)):v.toFixed(1)
      if(cool.textContent!==val)cool.textContent=val
   }
   const main=g.powers[g.overdrive?1:3]
   el('castTime').parentElement.hidden=!main.active||g.ended
   if(main.active){
      el('castTime').style.transform='scaleX('+main.active/main.duration+')'
      el('castTime').parentElement.style.setProperty('--accent',g.overdrive?g.weapon.tone:g.spec.colors[4])
      txt('castName',(g.overdrive?g.weapon.name:g.spec.skill)+(g.special?.hit.size?' ×'+g.special.hit.size:''))
   }
   const count=state==='grid'?String(Math.max(1,Math.ceil(countdown/.95))):state==='finish'?'FINISH':t<.62&&!g.focus&&!g.attacking?'GO!':''
   el('count').hidden=!count
   if(count){
      txt('count',count)
      const f=state==='grid'?1-(countdown%.95)/.95:state==='finish'?finishTime/2:t/.62
      el('count').style.opacity=state==='run'?1-ease((f-.59)*2.44):1
      el('count').style.scale=g.reduced?'1':String(1.04-.17*ease(f))
      el('count').style.fontSize=state==='finish'?'min(18vw,17vh)':''
   }
   const show=!banner&&t<this.until&&state==='run'&&t>.62&&el('alert').hidden&&!g.focus
   el('notice').hidden=!show
   if(show){
      txt('notice',this.message)
      el('notice').style.opacity=String(clamp((this.until-t)*3))
   }
   let forecast=''
   if(state==='run'&&!p.fall&&!p.shield&&!p.rebuild&&!g.focus){
     const seam=tr.seams.find(o=>o.a-p.s>1&&o.a-p.s<Math.max(60,p.v*1.62))
     if(seam){
       if(seam.left===-20&&seam.right===20)forecast='断桥  ·  自动飞跃'
       else if(p.x>seam.left-.65&&p.x<seam.right+.65)forecast=seam.left===-20?'左侧断桥  ·  靠右行驶':seam.right===20?'右侧断桥  ·  靠左行驶':'前方断桥  ·  从两侧通过'
     }
   }
   el('knockout').classList.toggle('with-warning',!!forecast)
   el('forecast').hidden=!forecast
   if(forecast)txt('forecast',forecast)
   this.pursue(g,state)
   this.teach(g,state,!!(banner||forecast||show||!el('alert').hidden||!el('slideCue').hidden&&!el('navigator').hidden))
   this.wind(g,finishTime)
 }
 pursue(g,state){
   const l=g.link,button=el('linkPrompt'),key=this.keys[3].node
   const phase=l.ready?'aim':l.running?'fire':''
   const display=!!phase&&state==='run'&&!g.focus&&!g.ended
   button.hidden=!display
   if(this.linkState!==phase){
      this.linkState=phase
      const label=l.ready?l.data.name:g.spec.skill
      key.querySelector('label').textContent=label
      const tag=key.querySelector('em')
      tag.textContent=l.ready?'追击':'大招'
      key.setAttribute('aria-label',label)
      key.title=label+' · F / 4'
      key.classList.toggle('chasing',l.ready)
      key.style.setProperty('--tone',l.ready?l.data.tone:g.spec.colors[4])
      button.style.setProperty('--tone',l.data.tone)
      button.dataset.mode=phase
      txt('linkName',l.data.name)
      if(phase&&!g.reduced)button.animate?.([{opacity:.81,translate:'0 4px'},{opacity:1,translate:'0 0'}],{duration:138})
   }
   if(!display)return
   txt('linkKey',l.ready?(this.touch?'点按':'F'):'✓')
   txt('linkMove',l.input+(l.running&&l.kills?' ×'+l.kills:''))
   txt('linkClock',l.running?'':l.left.toFixed(1)+'s')
   button.style.setProperty('--fill',l.ratio)
   // A charged handbrake and the chase cannot share the same HUD space.
   if(!el('driftGauge').hidden&&l.kind===1)el('driftGauge').hidden=true
 }
 teach(g,state,busy){
   const hint=this.guide
   this.saved.hidden=this.touch||g.link.live||g.time>=this.savedUntil||!!g.focus
   const chime=hint.update(g,state,!this.touch&&!g.link.live,this.settings,busy)
   if(chime)this.onReady()
   const i=hint.focus,queued=hint.queued>=0,signal=el('skillCue')
   const next=i+'|'+hint.text+'|'+queued
   if(next===this.prompt)return
   this.prompt=next
   for(const [n,button] of this.keys.entries()){
      if(!button)continue
      const {node}=button
      node.classList.toggle('hinted',i===n)
      node.classList.toggle('queued',queued&&i===n)
   }
   signal.hidden=i<0
   if(signal.hidden)return
   const key=this.slots[i]?.key||'F'
   signal.dataset.id=i;signal.dataset.queued=queued
   signal.style.setProperty('--tone',this.slots[i]?.tone||'#ffdf4d')
   txt('cueKey',key)
   txt('cueVerb',queued?'已预备':'按')
   txt('cueText',queued?hint.text+'　再按取消':hint.text)
   if(!g.reduced)signal.animate?.([{opacity:.74,translate:'0 -.35em'},{opacity:1,translate:'0 0'}],{duration:151,easing:'ease-out'})
 }
 rival(pos,g){
    if(g.focus||g.ended||pos.z>1||pos.z< -1||Math.abs(pos.x)>.986||pos.y<-.76||pos.y>.571)return
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height
    const u=Math.max(11,Math.min(h*.021,w*.0327))
    const k=g.rival.name.length>2?1.48:1
    const x=clamp((pos.x*.5+.5)*w,2.39*u*k,w-2.39*u*k),y=(.5-pos.y*.5)*h
    c.save();c.translate(x,y);c.scale(u*k,u)
    c.fillStyle='#140d2beb';c.strokeStyle=g.duel.lock?'#ff1345':g.duel.spec.tint;c.lineWidth=.103
    c.beginPath();c.moveTo(-1.91,-2.16);c.lineTo(2.14,-2.16);c.lineTo(1.87,-.59);c.lineTo(.44,-.59)
    c.lineTo(0,-.074);c.lineTo(-.44,-.59);c.lineTo(-2.11,-.59);c.closePath();c.fill();c.stroke()
    c.fillStyle=g.duel.spec.tint
    for(let i=0;i<2;i++)c.fillRect(-1.63+i*.31,-1.78,.169,.78)
    c.fillStyle='#fff'
    c.setTransform(1,0,0,1,0,0);c.font='900 '+(u*.94)+'px Race,sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText(g.rival.name,x+u*.279*k,y-u*1.362,2.74*u*k)
    c.restore()
 }
 identify(pos,t){
    const c=this.ctx,w=this.canvas.width,h=this.canvas.height
    const u=Math.max(12,Math.min(h*.026,w*.046))
    const x=(pos.x*.5+.5)*w,y=(-pos.y*.5+.5)*h
    c.save()
    c.translate(x,y)
    c.globalAlpha=clamp((2.94-t)*1.91)
    c.scale(u,u)
    c.fillStyle='#d7ff26';c.strokeStyle='#0a1528';c.lineWidth=.135
    c.beginPath();c.moveTo(-1.11,-1.92);c.lineTo(1.11,-1.92);c.lineTo(.92,-.5);c.lineTo(.34,-.5)
    c.lineTo(0,0);c.lineTo(-.34,-.5);c.lineTo(-1.24,-.5);c.closePath();c.stroke();c.fill()
    c.setTransform(1,0,0,1,0,0)
    c.fillStyle='#040c1a';c.font='900 '+u+'px Race, sans-serif'
    c.textAlign='center';c.textBaseline='middle';c.fillText('你',x-.056*u,y-1.24*u)
    c.restore()
 }
 wind(g,finishTime){
   const c=this.ctx,w=this.canvas.width,h=this.canvas.height
   c.clearRect(0,0,w,h)
   const p=g.p,t=g.time,active=g.attacking
   const u=clamp((p.v-50)/52),speed=g.reduced?0:u*(1-(g.focus?.weight||0)*.87)
   if(speed>.12){
     c.save()
     const z=Math.max(w,h)*.0017
     const color=g.overdrive?g.weapon.tone:active?g.spec.colors[4]:'#ccedff'
     c.lineCap='round'
     for(const [a,b,r,s,k] of this.lines){
        if(k>speed+.095)continue
        const phase=(b+t*s*1.45)%1
        const size=r*.58+phase*.32
        const dx=Math.cos(a)*w,dy=Math.sin(a)*h
        const midX=w*.5-p.steer*w*.05,midY=h*.44
        const dist=size+(.07+k*.23)*phase
        c.globalAlpha=speed*(.047+.74*phase)
        c.strokeStyle=k>.39?color:'#ffffff'
        c.lineWidth=z*(k+.43)
        c.beginPath();c.moveTo(midX+dx*size,midY+dy*size);c.lineTo(midX+dx*dist,midY+dy*dist);c.stroke()
     }
     c.restore()
   }
   if(this.flash>t&&!g.reduced){
      const q=clamp((this.flash-t)*3.25)
      const grad=c.createRadialGradient(w*.5,h*.5,h*.16,w*.5,h*.5,Math.hypot(h,w)*.51)
      grad.addColorStop(0,this.tint+'00');grad.addColorStop(.5,this.tint+'34');grad.addColorStop(1,this.tint+'97')
      c.globalAlpha=q;c.fillStyle=grad;c.fillRect(0,0,w,h);c.globalAlpha=1
   }
   if(finishTime>0){
      const j=h/750
      for(const [a,b,r,v,k] of this.confetti){
        const x=w*(a+.05*Math.sin(finishTime*5+b*18)),y=h*(-r*.58+finishTime*(.54+.5*v))
        c.save();c.translate(x,y);c.rotate(finishTime*5+k*TAU)
        c.fillStyle=['#ff3153','#d7ff35','#1eacff','#ffffff','#ffaa00'][Math.floor(b*5)]
        c.fillRect(0,0,j*(5+Math.sin(r*24+finishTime*12)*4),13*j)
        c.restore()
      }
   }
 }
}
