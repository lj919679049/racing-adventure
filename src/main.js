import * as T from 'three'
import {makeRenderer,World} from './world.js'
import {skies} from './horizon.js'
import {Armory,armoryView} from './armory.js'
import {WEAPONS} from './arsenal.js'
import {CUP,stars,armed,careerFrom,tune,grant,newCup,scoreHeat} from './career.js'
import {RunTape,replaySegment,trialScore,keepGhost,readGhost} from './telemetry.js'
import {tuneView,editionView,cupView,loansView,raceView,trialView,ghostButtons} from './paddock.js'
import {LINKS} from './follow-up.js'
import {GrandPrix} from './race.js'
import {advanceScene} from './impact.js'
import {selectEvent,tracksView,bindTracks,trackHotkey} from './events.js'
import {Circuit} from './track.js'
import {aceFor,TEAM} from './rivals.js'
import {CARS,CAR_ORDER,ROUTE_ORDER,carNumber,BADGES,ORIGINS,skillSlots,ROUTES,WORLDS,LENGTH,clamp,pad,asset,timer} from './data.js'
import {icons,icon} from './icons.js'
import {Director} from './cinema.js'
import {Dashboard,el,txt} from './hud.js'
import {VoiceEditor} from './voice-editor.js'
import {EngineAudio} from './audio.js'
import {library} from './soundtrack.js'
import {mixPanel,savedLevels,volumes} from './mix-panel.js'
import {Podium} from './podium.js'
import {RaceClub} from './race-club.js'
import {StartLights} from './loading.js'
import {PitDesk} from './pit-ui.js'
import {Workshop,COMPONENTS,STAGES} from './workshop.js'
import {CLIMATES} from './conditions.js'

const key='mini4wd-save-v3'
const load=()=>{
 let v
 try{
   v=JSON.parse(localStorage.getItem(key))
   if(!v){
     const earlier=JSON.parse(localStorage.getItem('mini4wd-save-v1'))
     if(earlier)v={...earlier,records:{}}
   }
 }catch{}
 const index=(n,a)=>Number.isInteger(n)&&a[n]?n:0
 const requested=new URLSearchParams(location.search).get('car')?.toUpperCase()
 const featured=BADGES.indexOf(requested)
 const slug=new URLSearchParams(location.search).get('course')
 const track=ROUTES.findIndex(m=>(m.bg||'grand')===slug)
 const records={}
 for(let i=0;i<ROUTES.length;i++){
   const q=v?.records?.[i]
   if(!q||!CARS[q.car]||![q.time,q.rank,q.max].every(Number.isFinite)||!Number.isInteger(q.car))continue
   records[i]={car:q.car,time:q.time,rank:q.rank,max:q.max}
 }
 return {
   model:featured<0?index(v?.model,CARS):featured,course:track<0?index(v?.course,ROUTES):track,records,
   weather:index(v?.weather,CLIMATES),career:careerFrom(v?.career),ghost:v?.ghost!==false,
   built:CARS.map((_,i)=>v?.built?.[i]===true),
   ...savedLevels(v),mixVersion:2,
   hints:v?.hints!==false,keysVersion:2,learned:Number.isInteger(v?.learned)?v.learned&(v.keysVersion===2?15:13):0,
   sound:v?.sound!==false,voice:v?.voice!==false,music:v?.music!==false,replay:v?.replay!==false,
   reduced:v?.reduced??matchMedia('(prefers-reduced-motion:reduce)').matches,
   quality:index(v?.quality,[1,1,1]),camera:index(v?.camera,[1,1,1]),
   input:index(v?.input,[1,1,1])
 }
}
const names=['跟车','远景','低视角'],qualities=['自适应','高清','流畅'],controls=['自动','触屏','键盘']
const action=(id,label,kind='secondary')=>'<button class="'+kind+'" data-action="'+id+'">'+label+'</button>'
const select=id=>el('roster').querySelector('[data-id="'+id+'"]')
const command=new Map([['ShiftLeft',0],['ShiftRight',0],['Digit1',0],['KeyX',1],['Digit2',1],['KeyQ',2],['Digit3',2],['KeyF',3],['Digit4',3]])
const direction=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','KeyE','KeyJ']
const click=e=>e.target.closest('button')
const fixed=n=>Math.max(0,n).toFixed(2)
const courseLength=i=>fixed(ROUTES[i].worlds.length*LENGTH/1000)+' KM'
const modelPic=i=>asset('car-'+i+'.webp')
function fail(e){
   console.error(e)
   const boot=el('boot');boot.hidden=false
   boot.innerHTML='<div><b>四驱<strong>大冒险</strong></b><span>无法载入 3D 画面，请检查网络和 WebGL 2 支持。</span><button class="retry">重新载入</button></div>'
   boot.querySelector('button').onclick=()=>location.reload()
}
export class Adventure{
 constructor(){
    this.root=el('game')
    this.mode='single';this.settings=load();this.audio=new EngineAudio(this.settings)
    this.hud=new Dashboard(this.settings,()=>this.audio.cue('ready'))
    this.dubbing=new VoiceEditor(this.audio)
    this.keys=new Set();this.axis={x:0,y:0}
    this.state='boot';this.modal='';this.clock=0;this.last=0
    this.lights=new StartLights()
    this.lights.start('firstLoad',this.settings.model,this.settings.reduced?0:1080)
    this.coarse=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0
    this.quality=1;this.frames=0;this.secs=0;this.low=0
    this.tiles()
    icons()
    this.soundUI()
    this.view=el('view')
    Object.assign(this,makeRenderer(this.view))
    this.director=new Director(el('burst'),this.view,this.garage)
    this.shop=new Workshop(this.garage,this.audio)
    this.club=new RaceClub(this)
    this.pit=new PitDesk(this)
    this.shop.bind(el('spin'),(kind,n)=>this.do(kind,n))
    this.touchUI()
    this.resize()
    this.listen()
    this.pick(this.settings.model,true);this.selectTrack(this.settings.course)
    this.goto('home');this.setBench('box')
    this.openGarage().catch(fail)
    this.illustrations()
    this.animate=ms=>this.frame(ms)
    requestAnimationFrame(this.animate)
 }
 async openGarage(){
    this.root.dataset.screen='boot';this.busy=true;el('boot').hidden=false
    el('home').inert=true
    this.lights.mark(48,'正在组装车库')
    await this.shop.lidReady
    this.lights.mark(71,'正在准备车盒')
    await document.fonts.ready
    this.draw(0)
    await this.lights.finish('赛车就位')
    this.root.dataset.screen='home';this.busy=false
    el('home').inert=false;this.focusCar()
    this.last=0;this.needs=true
    this.club.launch()
 }
 illustrations(){
    this.pending=skies().then(maps=>{this.maps=maps;return true},err=>{this.problem=err;return false})
 }
 save(){
   try{localStorage.setItem(key,JSON.stringify(this.settings))}catch{}
 }
 toast(message){
    clearTimeout(this.delay)
    txt('toast',message);el('toast').hidden=false
    this.delay=setTimeout(()=>el('toast').hidden=true,1390)
 }
 tiles(){
   el('partNav').innerHTML=COMPONENTS.map(([title],i)=>'<button data-action="inspect" data-id="'+i+'" aria-label="'+title+'" title="'+title+'">'+String.fromCharCode(65+i)+'</button>').join('')
   el('roster').innerHTML=CAR_ORDER.map(i=>'<button class="option" data-action="pick" aria-label="'+CARS[i].name+'" data-id="'+i+'"><span class="carId">'+carNumber(i)+'</span><img alt="" draggable="false" src="'+modelPic(i)+'"><b>'+CARS[i].name+'</b><span class="selected" data-ico="check"></span></button>').join('')
 }
 pick(id,initial=false,dir=0){
   if(!CARS[id])return
   const kit=this.settings.career.garage[id],m=tune(id,kit)
   this.shop.choose(id,dir||Math.sign(CAR_ORDER.indexOf(id)-CAR_ORDER.indexOf(this.settings.model))||1,kit.paint)
   this.settings.model=id;this.garage.pick(id,kit.paint);this.garage.outfit(kit.loadout,armed(kit))
   this.audio.voices?.prepare(id)
   txt('country',ORIGINS[id]);el('maker').dataset.region=ORIGINS[id]
   this.refreshShelf()
   this.root.style.setProperty('--accent',m.colors[4])
   txt('name',m.name);txt('carNo',carNumber(id));txt('english',m.english)
   txt('move',m.skill);txt('cooldown','CD '+m.cd+'s');txt('detail',m.description);txt('linkSpec','追击 · '+LINKS[id].name+'　'+LINKS[id].hint)
   el('emblem').innerHTML=icon('s'+id)
   el('meters').innerHTML=[['极速',(m.speed-54)/9.6],['加速',m.thrust/38.3],['操控',m.grip/43]].map(([label,value])=>'<div class="metric"><small>'+label+'</small><i style="--score:'+clamp(Math.round(value*16)*6.25,0,100)+'%"></i></div>').join('')
   for(const item of el('roster').children)item.setAttribute('aria-pressed',String(Number(item.dataset.id)===id))
   if(!initial){
     if(location.protocol.startsWith('http')){
        const url=new URL(location.href)
        if(url.searchParams.has('car')){
           url.searchParams.set('car',BADGES[id].toLowerCase())
           try{history.replaceState(history.state,'',url)}catch{}
        }
     }
     this.focusCar()
     this.save()
   }
 }
 refreshShelf(){
   const s=this.settings
   const cup=s.career.cup,open=cup&&cup.rounds.length<CUP.length
   const rating=stars(s.career.garage[s.model])
   el('kitGrade').textContent=rating+' / 3'
   el('cupResume').hidden=!open
   el('shelfSeries').hidden=!!open
   txt('cupResume',open?'锦标赛 · 继续第 '+(cup.rounds.length+1)+' 站':'')
   el('useKit').hidden=this.shop.mode!=='box'||!s.built[s.model]
   txt('collected','已组装 '+s.built.filter(Boolean).length+' / '+CARS.length)
   for(const item of el('roster').children){
      const i=Number(item.dataset.id)
      item.classList.toggle('owned',s.built[i])
      item.title=CARS[i].name+(s.built[i]?' · 已组装':'')
   }
 }
 inspect(n){
   if(!COMPONENTS[n])return
   this.shop.selected=n
   txt('partName',COMPONENTS[n][0]);txt('partDetail',COMPONENTS[n][1])
   txt('partId',String.fromCharCode(n+65))
   for(const btn of el('partNav').children)btn.setAttribute('aria-pressed',String(+btn.dataset.id===n))
 }
 setBench(mode){
   const home=el('home'),s=this.settings
   this.pit.cancel();this.shop.set(mode);home.dataset.mode=mode
   const box=mode==='box',opening=mode==='opening',tray=mode==='tray',busy=mode==='building',ready=mode==='ready'
   el('partsInfo').hidden=!tray;el('assembly').hidden=!busy
   el('roster').hidden=el('collection').hidden=el('browse').hidden=!box
   el('openKit').hidden=!box;el('buildKit').hidden=!tray
   el('specs').hidden=tray||busy
   el('info').hidden=ready;el('pit').hidden=!ready
   el('returnKit').hidden=el('benchFoot').hidden=box
   el('skipBuild').hidden=!busy
   el('hint').hidden=opening||busy||ready
   const hint=box?'左右滑动选车':ready?'拖动查看车身':tray?'点选零件查看细节':''
   el('hint').innerHTML=(ready?icon('rotate'):box?'<i></i>':'')+hint+(box?'<i></i>':'')
   el('spin').setAttribute('aria-label',hint||'组装赛车')
   if(tray)this.inspect(0)
   if(ready||tray)this.schedulePrep()
   if(ready&&!s.built[s.model]){
      s.built[s.model]=true;this.save()
   }
   this.refreshShelf()
   if(ready){this.shop.equip(s.career.garage[s.model]);this.pit.refresh()}
   const step=box?0:busy?2:ready?3:1
   ;[...el('benchFoot').querySelectorAll('span')].forEach((n,i)=>{n.className=i<step?'done':i===step?'now':''})
   const active=document.activeElement
   if(home.contains(active)&&!active.offsetWidth)this.root.focus({preventScroll:true})
   this.shop.resize()
   if(box)this.focusCar()
 }
 updateBench(dt){
   const change=this.shop.tick(dt,this.settings.reduced)
   if(!change)return
   if(change.mode){this.setBench(change.mode);return}
   txt('step',STAGES[change.step]);txt('fraction',Math.floor(change.progress*100)+'%')
   el('built').style.transform='scaleX('+change.progress+')'
 }
 focusCar(){
   const item=select(this.settings.model)
   const root=el('roster')
   if(!item||root.scrollWidth<=root.offsetWidth+1)return
   root.scrollTo({left:item.offsetLeft-root.offsetWidth/2+item.offsetWidth/2,behavior:this.settings.reduced?'instant':'smooth'})
 }
 selectTrack(id){
   if(!ROUTES[id])return
   this.settings.course=id;this.save()
   if(location.protocol.startsWith('http')){
      const url=new URL(location.href)
      if(url.searchParams.has('course')){
         url.searchParams.set('course',ROUTES[id].bg||'grand')
         try{history.replaceState(history.state,'',url)}catch{}
      }
   }
 }
 goto(state){
   this.state=state;this.root.dataset.screen=state
   const menu=state==='home'
   el('backdrop').hidden=!menu
   el('home').hidden=!menu
   el('race').hidden=menu
   el('wind').hidden=menu
   el('drive').hidden=menu||!this.touch
   el('toast').hidden=true;el('boot').hidden=true
   if(menu){this.audio.stopEngine();this.focusCar();this.shop.resize()}
 }
 touchUI(){
   this.touch=this.settings.input===1||this.settings.input===0&&this.coarse
   this.root.classList.toggle('touch',this.touch)
   this.hud.touch=this.touch
   if(this.world)this.world.keyboard=!this.touch
   if(this.touch)this.hud.guide.queued=-1
   el('drive').hidden=!this.touch||this.state==='home'
 }
 resize(){
   const r=this.root.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height)
   const mode=this.settings.quality
   const cap=mode===1?3920000:mode===2?975000:(this.coarse?1650000:2450000)*this.quality
   const limit=mode===2?1.12:mode===1?2.33:1.86
   const ratio=Math.min(limit,Math.max(.61,Math.sqrt(cap/(w*h))),devicePixelRatio||1)
   this.w=w;this.h=h;this.ratio=ratio
   this.renderer.setPixelRatio(ratio)
   this.renderer.setSize(w,h,false)
   el('wind').width=this.view.width;el('wind').height=this.view.height
   this.needs=true
   if(this.state==='home')requestAnimationFrame(()=>{this.focusCar();this.shop.resize()})
 }
 soundUI(){
   const elmt=document.querySelector('#nav [data-action="sound"]')
   elmt.innerHTML=icon(this.settings.sound?'sound':'muted')
   elmt.setAttribute('aria-pressed',String(this.settings.sound))
   if(!document.fullscreenEnabled&&!document.documentElement.webkitRequestFullscreen)document.querySelector('[data-action="full"]').hidden=true
 }
 toggle(k){
   const s=this.settings
   s[k]=typeof s[k]==='boolean'?!s[k]:(s[k]+1)%(k==='weather'?CLIMATES.length:3)
   if(k==='sound'){if(s.sound)this.audio.enable();else this.audio.mute();this.soundUI()}
   if(k==='voice'&&!s.voice)this.audio.voices?.stop()
   if(k==='music'&&s.music&&!s.musicVolume)s.musicVolume=volumes.musicVolume
   if(k==='reduced'&&this.g)this.g.reduced=s.reduced
   if(this.g&&(s.reduced||!s.replay))this.g.focus=null
   if(k==='quality'){this.quality=1;this.resize()}
   if(k==='input')this.touchUI()
   if(k==='hints'&&s.hints){s.learned=0;this.hud.guide.reset()}
   if(k==='ghost'&&this.g&&!this.g.trial)this.g.ghost=s.ghost?readGhost(this.g.road.id):null
   if(k==='camera'&&this.world)this.world.mode=s.camera
   this.save()
 }
 schedulePrep(){
   if(this.warming||this.world||this.queuedPrep)return
   this.queuedPrep=setTimeout(()=>{
      this.queuedPrep=0
      if(this.state!=='home'||this.busy||this.world||!this.maps||
         !this.club.prepping&&!['tray','ready'].includes(this.shop.mode))return
      this.warming=this.primeTrack().catch(e=>{this.preloadError=e}).finally(()=>{this.warming=null})
   },365)
 }
 async primeTrack(){
   const {model,course,career}=this.settings
   const world=new World(this.renderer,this.env,this.maps)
   this.tr=new Circuit(course)
   world.setup({road:this.tr,model,paint:career.garage[model].paint,loadout:career.garage[model].loadout,weapon:armed(career.garage[model]),p:{x:0}})
   this.world=world
   await this.warmRenderer()
 }
 async warmRenderer(){
   this.renderer.toneMapping=T.ACESFilmicToneMapping
   const studio=this.renderer.compileAsync(this.garage.scene,this.garage.camera)
   const pending=this.world.prepare(this.eco)
   this.renderer.toneMapping=T.ACESFilmicToneMapping
   await Promise.all([studio,pending])
 }
 briefing(model,course,mode,heat,weather){
   const data=ROUTES[course],car=CARS[model],link=LINKS[model]
   const trial=mode==='trial',route=WORLDS[data.worlds[trial?this.plan.start.splits.length>>2:0]]||WORLDS[data.worlds[0]]
   const art=route.bg+(weather===3&&route.bg!=='marina'?'-winter':'')
   const d=el('raceLoad')
   el('firstLoad').hidden=true;d.hidden=false
   this.lights.start('raceLoad',model,this.settings.reduced?0:trial?343:this.started?450:882)
   el('entryScene').src=asset(art+'.webp')
   el('entryCar').src=!trial&&this.settings.career.garage[model].paint?asset('edition-'+model+'.webp'):modelPic(model)
   d.style.setProperty('--tone',link.tone)
   txt('entryEvent',trial?'换车试驾':heat?heat.tag:mode==='ghost'?'挑战个人幽灵':'常规赛')
   txt('entryCode',heat?'CHAMPIONSHIP   /   0'+(CUP.indexOf(heat)+1)+'   OF   03':trial?'TIME TRIAL   /   '+this.plan.reason:mode==='ghost'?'PERSONAL BEST':'SINGLE RACE   /   '+(data.id||'WORLD TOUR'))
   txt('entryCourse',data.title)
   const ace=aceFor(course)
   txt('entryRival','本场劲敌　'+ace.name+'  ·  '+ace.skill)
   el('entryRival').style.setProperty('--colour',ace.tint)
   txt('entryDistance',trial?'20 SEC   /   '+(this.plan.at/1000).toFixed(2)+' KM':courseLength(course)+'   /   '+CLIMATES[weather])
   txt('entryName',car.name+'   /   '+car.english)
   txt('entryMove',!trial&&armed(this.settings.career.garage[model])?
        (this.touch?'主招 ':'F  ')+car.skill+'　　 '+(this.touch?'武器 ':'X  ')+WEAPONS[model].name:(this.touch?'点亮起的大招键':'按 F 或 4')+'释放「'+car.skill+'」')
   txt('entryLink','追击 · '+link.name)
   txt('entryHelp',link.hint)
   txt('loadNote',trial?'正在还原车阵':'正在准备赛道')
 }
 async begin(mode='single',choice){
   const online=mode==='online'
   const s=this.settings,trial=mode==='trial',cup=mode==='cup'?s.career.cup:null
   if(this.busy||trial&&(!this.plan||!CARS[choice]||choice===this.plan.model))return
   const heat=cup?CUP[cup.rounds.length]:null
   if(cup&&!heat)return
   const model=online?choice.self.spec&7:trial?choice:cup?cup.model:s.model
   if(!online&&!trial&&(!s.built[model]||this.shop.mode!=='ready'))return
   const course=online?choice.info.course:trial?this.plan.course:heat?heat.course:s.course
   const best=readGhost(course)
   if(mode==='ghost'&&!best)return
   this.mode=mode
   if(trial)this.loan=choice
   else{this.plan=this.savedRace=this.heatResult=this.loan=null}
   this.busy=true;this.hidePanel()
   this.clear()
   this.goto('grid')
   const weather=online?choice.info.weather:trial?this.plan.start.conditions:heat?heat.weather:mode==='ghost'?best.weather:s.weather
   try{
     this.briefing(model,course,mode,heat,weather)
     if(online){
        txt('entryEvent','好友大奖赛')
        txt('entryCode','ONLINE   /   RACE '+pad(choice.info.heat))
        txt('entryRival',choice.members.length+' 人同场　·　击毁或掉落 1 秒复活')
        el('entryRival').style.setProperty('--colour','#79edff')
     }
     await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
     if(!await this.pending){this.illustrations();if(!await this.pending)throw this.problem}
     this.lights.mark(39)
     const {camera,reduced}=this.settings
     this.audio.voices?.stop()
     if(this.settings.sound&&this.settings.voice)this.audio.voices?.prepare(model)
     if(this.warming)await this.warming
     if(!this.world)this.world=new World(this.renderer,this.env,this.maps)
     if(this.tr?.id!==course)this.tr=new Circuit(course)
     this.world.mode=camera;this.world.keyboard=!this.touch
     const seed=cup?cup.seed:mode==='ghost'?best.seed:Math.floor(Math.random()*0x10000000)
     if(online&&this.club.client!==choice){this.busy=false;return}
     const g=this.g=online?this.club.buildHeat(this.tr):trial?replaySegment(this.plan,model,this.tr,reduced):
        new GrandPrix({circuit:this.tr,course,model,weather,seed,reduced,kit:s.career.garage[model]})
     if(!trial&&!online){
        const kit=s.career.garage[model]
        g.spec=tune(model,kit);g.paint=kit.paint;g.loadout=kit.loadout.slice()
        g.heat=cup?cup.rounds.length+1:0
        if(cup)this.roster=cup.names=g.cars.map(c=>c.elite?TEAM:c.name)
        g.ghost=(mode==='ghost'||s.ghost)?best:null
        g.recorder=new RunTape(g)
     }
     this.garage.pick(g.model,g.paint);this.garage.outfit(g.loadout,g.weapon)
     this.root.style.setProperty('--accent',g.spec.colors[4])
     this.lights.mark(59,trial?'正在还原车阵':'正在准备车阵')
     this.world.setup(this.g)
     if(!this.world.prepared){
        this.lights.mark(71,'正在准备光影和特效')
        await this.warmRenderer()
     }
     this.lights.mark(81)
     this.hud.load(model,this.tr,g.weapon,trial)
     this.audio.beat=0;this.audio.next=0;this.audio.lastKO=-1;this.audio.highestKO=0
     this.finishTime=0;this.lastWreck=-3;this.grid=online?this.club.gridTime():trial?1.9:2.85;this.replayStart=0
     this.draw(0)
     await this.lights.finish('赛车就位')
     this.started=true;this.audio.cue('count')
     this.last=0;this.secs=this.frames=0
     this.busy=false
     el('boot').hidden=true
     this.root.focus({preventScroll:true})
   }catch(e){this.busy=false;fail(e)}
 }
 home(){
   this.hidePanel();this.clear();this.director.hide();this.audio.voices?.stop()
   this.g=null;this.plan=this.loan=this.savedRace=this.heatResult=null;this.mode='single'
   this.pick(this.settings.model,true);this.root.classList.remove('in-cut')
   this.finishTime=0;this.grid=0;this.goto('home');this.setBench('ready')
   this.root.focus({preventScroll:true})
 }
 key(e){
   if(e.ctrlKey||e.metaKey||e.altKey||this.busy||this.club.key(e))return
   const k=e.code
   if(k==='Tab'&&this.modal){
      const btns=[...el('panel').querySelectorAll('button:not([hidden]),input:not([hidden]),select')],first=btns[0],last=btns.at(-1)
      if(e.shiftKey&&[first,el('panel')].includes(document.activeElement)){last?.focus();e.preventDefault()}
      else if(!e.shiftKey&&document.activeElement===last){first?.focus();e.preventDefault()}
      return
   }
   if(k==='KeyM'&&!e.repeat){this.do('sound');e.preventDefault();return}
   if(this.modal){
      if(!e.repeat)trackHotkey(this,e)
      if(!e.repeat&&(k==='Escape'||k==='KeyP'&&this.modal==='pause')){e.preventDefault();this.back()}
      return
   }
   if(this.state==='home'){
     if(k==='Escape'&&!e.repeat&&this.shop.mode!=='box'){this.do('returnKit');e.preventDefault()}
     if(k==='Enter'&&e.target.tagName!=='BUTTON'&&!e.repeat){
        const action={box:'unbox',tray:'assemble',building:'skipBuild',ready:'entry'}[this.shop.mode]
        if(action)this.do(action)
        e.preventDefault()
     }
     if(['ArrowLeft','ArrowRight','KeyA','KeyD'].includes(k)&&!e.repeat){
        e.preventDefault()
        const dir=k==='ArrowLeft'||k==='KeyA'?-1:1
        if(this.shop.mode==='box')this.do(dir>0?'next':'prev')
        else if(this.shop.mode==='tray')this.do('inspect',(this.shop.selected+dir+COMPONENTS.length)%COMPONENTS.length)
        else if(this.shop.mode==='ready')this.shop.spin+=dir*.34
        this.root.focus({preventScroll:true})
     }
     return
   }
   if(direction.includes(k)){
      this.keys.add(k)
      if(!e.repeat&&(k==='KeyE'||k==='KeyJ'))this.driftKey()
      e.preventDefault();return
   }
   if(e.repeat)return
   if(command.has(k)){this.do('cast',command.get(k))}
   else if(k==='Space')this.do('jump')
   else if(k==='KeyR')this.do('rescue')
   else if(k==='Escape'||k==='KeyP')this.do('pause')
   else if(k==='KeyC')this.do('camera')
   else return
   e.preventDefault()
 }
 driftKey(){
   const label=el('driftKey'),e=this.keys.has('KeyE'),j=this.keys.has('KeyJ')
   label.classList.toggle('held',e||j)
   label.firstElementChild.textContent=j&&!e?'J':'E'
 }
 clear(){
   this.hud.guide.queued=-1
   this.keys.clear();this.driftKey();this.pointer=null;this.axis={x:0,y:0}
   this.releaseBrake()
   el('lever').style.transform=''
 }
 releaseBrake(){
   this.braking=null
   el('handbrake').setAttribute('aria-pressed','false')
 }
 input(){
   const held=(a,b)=>this.keys.has(a)||this.keys.has(b)
   return {turn:clamp(this.axis.x+Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft')),-1,1),gas:this.axis.y<-.21||held('KeyW','ArrowUp'),drift:this.braking!=null||held('KeyE','KeyJ'),brake:this.axis.y>.46||held('KeyS','ArrowDown')}
 }
 stick(e){
    if(e.pointerId!==this.pointer)return
    const r=el('stick').getBoundingClientRect()
    const x=e.clientX-r.left-r.width*.5,y=e.clientY-r.top-r.height*.5
    const l=Math.max(1,Math.hypot(x,y)/(r.width*.31))
    const live=n=>Math.sign(n)*clamp((Math.abs(n)-.1)*1.21)
    this.axis={x:live(x/r.width*3.25),y:live(y/r.width*3.25)}
    el('lever').style.transform='translate('+(x/l)+'px,'+(y/l)+'px)'
 }
 listen(){
    window.addEventListener('resize',()=>this.resize())
    new ResizeObserver(()=>this.resize()).observe(this.root)
    window.addEventListener('keydown',e=>this.key(e))
    window.addEventListener('keyup',e=>{
       this.keys.delete(e.code)
       if(e.code==='KeyE'||e.code==='KeyJ')this.driftKey()
    })
    this.root.addEventListener('pointerdown',e=>{
       if(e.pointerType==='touch'&&!this.coarse){this.coarse=true;this.touchUI()}
       this.audio.enable()
       const b=click(e)
       if(!b||b.disabled||this.busy)return
       if(['cast','jump','rescue'].includes(b.dataset.action)){
          e.preventDefault();this.do(b.dataset.action,Number(b.dataset.id))
       }
    })
    this.root.addEventListener('click',e=>{
       if(this.busy)return
       if(e.target===el('modal')){this.back();return}
       const b=click(e)
       if(!b||b.disabled||!b.dataset.action)return
       const k=b.dataset.action
       if(['cast','jump','rescue'].includes(k)&&e.detail)return
       this.do(k,Number(b.dataset.id),b.dataset.setting)
    })
    const button=el('handbrake')
    button.addEventListener('pointerdown',e=>{
       if(this.modal||this.busy||this.braking!=null||this.state!=='run')return
       e.preventDefault()
       this.braking=e.pointerId;button.setPointerCapture(e.pointerId)
       button.setAttribute('aria-pressed','true')
    })
    for(const k of ['lostpointercapture','pointerup','pointercancel'])button.addEventListener(k,e=>{
       if(this.braking===e.pointerId)this.releaseBrake()
    })
    const stick=el('stick')
    stick.addEventListener('pointerdown',e=>{
       e.preventDefault()
       if(this.pointer!=null)return
       this.pointer=e.pointerId;stick.setPointerCapture(e.pointerId);this.stick(e)
    })
    stick.addEventListener('pointermove',e=>this.stick(e))
    for(const k of ['lostpointercapture','pointerup','pointercancel'])stick.addEventListener(k,e=>{
       if(e.pointerId===this.pointer){this.pointer=null;this.axis={x:0,y:0};el('lever').style.transform=''}
    })
    window.addEventListener('blur',()=>this.clear())
    document.addEventListener('visibilitychange',()=>{
       this.clear();this.last=0
       if(document.hidden){
          if(!this.busy&&!this.club.net&&['grid','run'].includes(this.state)&&!this.modal)this.openPanel('pause')
          this.audio.mute()
       }else{
          this.needs=true;this.audio.enable()
       }
    })
    document.addEventListener('fullscreenchange',()=>{
      document.querySelector('#nav [data-action="full"]').innerHTML=icon(document.fullscreenElement?'collapse':'expand')
    })
    this.root.addEventListener('contextmenu',e=>e.preventDefault())
    this.view.addEventListener('webglcontextlost',e=>{
       e.preventDefault()
       if(!this.modal&&this.g&&!this.club.net)this.openPanel('pause')
       this.audio.mute();this.toast('画面恢复中')
    })
    this.view.addEventListener('webglcontextrestored',()=>location.reload())
 }
 do(kind,n,setting){
   if(this.busy)return
   this.audio.enable()
   if(!['jump','cast','rescue','sound','song','audition'].includes(kind))this.audio.cue(kind==='pick'?'pick':'menu')
   if(this.club.take(kind,n))return
   switch(kind){
     case 'go':{
       if(this.modal==='pause')this.begin(this.mode,this.loan)
       else this.begin(this.mode==='ghost'?'ghost':'single')
       break
    }
    case 'swap':this.pit.exchange(n);break
    case 'fitPrize':
       if(this.modal==='results'&&this.g?.award?.weapon&&!this.g.trial){
          this.home();this.openPanel('armory')
       }
       break
    case 'armory':if(this.pit.live)this.openPanel(kind);break
    case 'mountWeapon':
       if(this.modal!=='armory')break
       this.hidePanel();this.pit.toggle();break
    case 'challenges':this.openPanel('tuning');break
    case 'entry':case 'cup':case 'loans':case 'edition':this.openPanel(kind);break
    case 'fitEdition':{
       if(this.modal!=='edition')break
       const s=this.settings,kit=s.career.garage[s.model]
       if(n!==0&&(n!==1||stars(kit)<3))break
       kit.paint=n
       this.hidePanel();this.pick(s.model,true);this.setBench('ready');this.save()
       this.audio.cue('snap',2)
       break
    }
    case 'table':this.tableFrom=this.modal;this.openPanel('table');break
    case 'cupBack':this.openPanel(this.tableFrom||'cup');break
    case 'heat':{
       const s=this.settings
       if(!s.built[s.model]&&!s.career.cup)break
       const cup=newCup(s.career,s.model)
       this.pick(cup.model,true);this.setBench('ready');this.save()
       this.begin('cup')
       break
    }
    case 'hunt':{
       const tape=readGhost(n)
       if(!tape)break
       this.pick(this.settings.built[this.settings.model]?this.settings.model:tape.model,true)
       this.selectTrack(n);this.setBench('ready')
       this.begin('ghost');break
    }
    case 'tryCar':this.begin('trial',n);break
    case 'raceRecord':this.recall();break
    case 'keepLoan':{
       const model=this.loan
       if(model==null)break
       this.home();this.pick(model)
       this.setBench(this.settings.built[model]?'ready':'opening')
       break
    }
    case 'pick':if(this.shop.mode==='box')this.pick(n);break
    case 'prev':case 'next':{
       const d=kind==='prev'?-1:1
       if(this.shop.mode==='box')this.pick(CAR_ORDER[(CAR_ORDER.indexOf(this.settings.model)+CARS.length+d)%CARS.length],false,d)
       break
    }
    case 'inspect':if(this.shop.mode==='tray')this.inspect(n);break
    case 'unbox':if(this.shop.mode==='box')this.setBench('opening');break
    case 'assemble':if(this.shop.mode==='tray')this.setBench('building');break
    case 'returnKit':this.setBench('box');break
    case 'skipBuild':if(this.shop.mode==='building'){this.audio.cue('acquired');this.setBench('ready')}break
    case 'useKit':if(this.settings.built[this.settings.model])this.setBench('ready');break
    case 'choose':case 'shiftTrack':case 'sky':{
       if(this.modal!=='tracks')break
       const s=this.settings
       if(kind==='sky'){
          if(!CLIMATES[n])break
          s.weather=n;this.save()
       }else{
          const pos=ROUTE_ORDER.indexOf(s.course)
          this.selectTrack(kind==='choose'?n:ROUTE_ORDER[(pos+ROUTE_ORDER.length+n)%ROUTE_ORDER.length])
       }
       const keyboard=document.activeElement?.matches('button:focus-visible')
       this.openPanel('tracks')
       if(keyboard)el('content').querySelector('[data-action="'+kind+'"][data-id="'+n+'"]')?.focus({preventScroll:true})
       break
    }
    case 'sound':this.toggle('sound');if(this.modal==='settings')this.openPanel('settings');this.toast(this.settings.sound?'已开启声音':'已静音');break
    case 'full':
      if(document.fullscreenElement)document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)document.documentElement.requestFullscreen().catch(()=>this.toast('当前窗口不支持全屏'))
      else document.documentElement.webkitRequestFullscreen?.()
      break
    case 'song':
       if(!library[n])break
       if(!this.settings.sound)this.toggle('sound')
       this.settings.music=true
       if(!this.settings.musicVolume)this.settings.musicVolume=volumes.musicVolume
       this.audio.mix?.deck.select(n);this.save()
       if(this.modal==='mix'){
          const slider=el('content').querySelector('[data-level=musicVolume]')
          slider.value=this.settings.musicVolume
          slider.dispatchEvent(new Event('input'))
          this.pollMix?.(this.audio.mix?.deck)
       }
       break
    case 'audition':
       if(!this.settings.sound||!this.settings.fxVolume){this.toast('请先开启声音和碰撞音量');break}
       this.audio.audition(n)
       break
    case 'mix':case 'settings':case 'voices':case 'tracks':case 'record':case 'help':this.openPanel(kind);break
    case 'pause':if(this.state==='grid'||this.state==='run')this.openPanel('pause');break
    case 'close':this.back();break
    case 'resume':this.hidePanel();break
    case 'home':this.home();break
    case 'option':this.toggle(setting);this.openPanel('settings');break
    case 'camera':this.toggle('camera');this.toast(names[this.settings.camera]+'镜头');break
    case 'explainWeapon':case 'jump':case 'rescue':case 'cast':
       if(this.modal||!this.g||this.g.ended)break
       if(kind==='explainWeapon'||kind==='cast'&&n===1&&!this.g.weapon){
          const need=2-stars(this.pit.kit),name=WEAPONS[this.g.model].name
          this.toast(this.g.trial?'试驾车使用原厂配置':need>0?'再拿 '+need+' 星解锁「'+name+'」':'回改装盒装备「'+name+'」')
          break
       }
       if(this.state==='grid'&&!this.touch&&kind==='cast'&&this.g.powers[n]?.duration){
          this.hud.guide.queue(n);this.audio.cue('pick')
          break
       }
       if(this.state!=='run')break
       if(kind==='jump')this.g.jump()
       if(kind==='rescue')this.g.rescue()
       if(kind==='cast')this.cast(n)
       break
   }
 }
 cast(i){
   this.hud.guide.queued=-1
   if(this.club.net){
      if(this.g.powers[i]?.duration)this.club.buttons|=128<<i
      if(this.touch)return
   }else if(!this.g.command(i)||this.touch)return
   const s=this.settings
   if(!(s.learned&1<<i)){s.learned|=1<<i;this.save()}
 }
 recall(){
   if(!this.savedRace)return
   this.hidePanel();this.director.hide();this.audio.voices?.stop()
   const {g,mode}=this.savedRace
   this.g=g;this.mode=mode;this.finishTime=1.48;this.grid=0
   this.garage.pick(g.model,g.paint);this.garage.outfit(g.loadout,g.weapon)
   this.root.style.setProperty('--accent',g.spec.colors[4])
   this.world.setup(g);this.hud.load(g.model,g.road,g.weapon)
   this.goto('results');this.draw(0);this.openPanel('results')
 }
 openPanel(kind){
   const s=this.settings,g=this.g
   const prior=this.modal,old=document.activeElement?.dataset?.setting
   if(!prior){this.cameFrom=document.activeElement;this.audio.voices?.pause()}
   if(prior==='voices')this.dubbing.close()
   if(kind==='cup'&&prior!=='table')this.cupFrom=prior
   if(kind==='edition')this.paintFrom=prior
   this.pit.cancel()
   this.modal=kind;this.clear();this.audio.stopEngine()
   this.root.classList.toggle('on-podium',this.state==='results'&&!g?.trial)
   el('home').classList.toggle('entering',this.state==='home'&&['entry','tracks','cup','table'].includes(kind))
   el('home').inert=true;el('race').inert=true;el('modal').hidden=false;el('toast').hidden=true
   const extra=kind==='results'||kind==='trialResult'
   el('close').hidden=extra
   const titles={armory:'武器改装',entry:'选择赛事',edition:'稀有涂装',cup:'三站锦标赛',table:'车手积分榜',loans:'挑一辆试驾车',tuning:'专属挑战',trialResult:kind==='trialResult'?(trialScore(g).won?'挑战成功':trialScore(g).tie?'平分秋色':'再战这段路'):'试驾结果',mix:'配乐与音量',pause:'比赛暂停',voices:'技能语音',settings:'设置',help:'操作指南',record:'赛道纪录',tracks:'选择赛道',results:g?.p.rank===1?'夺得冠军':'比赛结束'}
   txt('title',kind==='results'&&this.heatResult?.final?(this.heatResult.me.rank===1?'锦标赛总冠军':'锦标赛完赛'):titles[kind])
   const data=el('content')
   el('panel').dataset.dialog=kind
   el('panel').classList.toggle('minimal',s.reduced)
   const returns=kind==='tracks'||kind==='cup'&&this.cupFrom==='entry'
   el('close').innerHTML=icon(returns?'back':'close')
   el('close').setAttribute('aria-label',el('close').title=returns?'返回赛事选择':'关闭')
   const car=CARS[g?.model??s.model]
   if(kind==='entry')data.innerHTML=selectEvent(this)
   if(kind==='tuning')data.innerHTML=tuneView(this)
   if(kind==='armory'){
      data.innerHTML=armoryView(this)
      this.armory??=new Armory(this)
      this.armory.enter(this)
   }
   if(kind==='edition')data.innerHTML=editionView(this)
   if(kind==='cup'||kind==='table')data.innerHTML=cupView(this,kind==='table')
   if(kind==='loans')data.innerHTML=loansView(this)
   if(kind==='trialResult')data.innerHTML=trialView(this)
   if(kind==='pause'){
     data.innerHTML='<p>'+ROUTES[g.road.id].title+'　'+g.spec.name+'　'+(g.trial?'换车试驾 '+timer(g.time-g.trial.from):timer(g.time))+'</p><div class="menu-list">'+action('resume','继续比赛','primary')+'<div class="pair">'+action('help','操作指南')+action('settings','设置')+'</div>'+action('go',g.trial?'重新试驾':'重新开始')+(g.trial?action('raceRecord','原比赛结果'):action('home','返回车库'))+'</div>'
   }
   if(kind==='tracks'){
     data.innerHTML=tracksView(this)
     bindTracks(this,data)
   }
   if(kind==='voices')this.dubbing.open(data,s.model)
   if(kind==='mix'){
      this.pollMix=mixPanel(data,s,()=>this.save(),()=>this.audio.adjust())
      this.pollMix(this.audio.mix?.deck)
   }else this.pollMix=null
   if(kind==='settings'){
      data.innerHTML='<div class="setting-list">'+[
       ['sound','声音','引擎、碰撞与技能音效'],
       ['music','背景音乐',library.length?'中日主题曲轮播':'随赛段切换节奏'],
       ['voice','技能语音','播放自己导入的选段'],['camera','跟车镜头','赛中可按 C 切换',names],
       ['weather','天气','下一场生效，港城默认有阵雨',CLIMATES],
       ['replay','击毁慢放','特写跟拍对手解体，减弱动效时自动关闭'],
       ['ghost','个人幽灵车','同一赛道显示你的最快路线'],
       ['quality','画质','卡顿时可以切到流畅模式',qualities],['input','操作方式','触屏模式显示摇杆、漂移和跳跃键',controls],
       ['hints','键盘技能提示','重新开启可重看起跑、追击和防守提示'],
       ['reduced','减弱动效','关闭震屏，缩短大招特写']
      ].map(([id,label,note,options])=>{
         const extra=id==='voice'?action('voices','导入与试听','voice-link'):id==='music'?action('mix','配乐与音量','voice-link'):''
         const value=options?options[s[id]]:s[id]?'开启':'关闭'
         const button='<button data-action="option" data-setting="'+id+'" aria-label="'+label+' '+value+'" class="switch '+(s[id]&&!options?'on':'')+'">'+value+'</button>'
         return '<div class="setting"><div><b>'+label+'</b><small>'+note+'</small></div>'+extra+button+'</div>'
      }).join('')+'</div>'+action('close','完成','primary')
   }
   if(kind==='help'){
     const ace=aceFor(g?.road.id??s.course)
     data.innerHTML='<p class="help-keys">左右滑动选车，打开车盒，点选零件查看细节。组装后在改装盒点选零件，或把零件拖到赛车上。点参赛，选择三站锦标赛或常规赛，常规赛可自选赛道和天气。已组装的车型下次可直接使用。<br><strong>自动前进，率先冲线获胜。</strong><br>'+(this.touch?'用左摇杆转向，上推加速，下拉刹车。右手按住漂移，双箭头跳跃，回转键复位。':'A / D 或左右方向键转向，W 加速，S 刹车，转向时按住 E 漂移，松开 E 喷射。空格跳跃，R 复位，C 换镜头，P 暂停，M 静音。<br><strong>按 F 或 4 放大招</strong>，也可以直接点下方技能。倒数时按键可预备一项技能，起跑立即释放，再按同键取消。')+'<br><strong>大招后追击</strong>　大招结束，原按钮会变成追击键。再按 F 或点亮起的追击键可辅助走线，手动转向优先。穿圈、甩尾、贴墙和切出尾流都可以手动完成。神剑号和蜘蛛王需要手动收招，巨无霸也可用跳跃键。<br><strong>第二绝招</strong>　每辆车拿到两颗星后，在改装盒安装专属武器。按 X、数字 2 或点第二枚技能键释放。两招独立冷却，主招和追击期间不能同时发动第二招。<br><strong>漂移喷射</strong>　留意弯道预告，向弯内转向时按住漂移键，或同时转向和刹车。轮圈依次变为蓝、紫、金色，松开漂移键立即喷射。保持弧线才能蓄到金色，撞墙会丢失蓄能。</p><div class="skill-guide">'+skillSlots(g?.model??s.model,WEAPONS[g?.model??s.model]).map((k,i)=>'<div class="skill-row" style="--color:'+(k.tone||car.colors[4])+'">'+icon(k.id||'s'+(g?.model??s.model))+'<div><b>'+(k.skill||k.name)+'</b><kbd>'+(k.key||'F')+' / '+(i+1)+'</kbd>　'+k.cd+' 秒<p>'+(k.desc||k.description+'<br>追击 · '+LINKS[g?.model??s.model].name+'　'+LINKS[g?.model??s.model].hint)+'</p></div></div>').join('')+'</div><p><strong>劲敌「'+ace.name+'」</strong>　'+ace.skill+'。'+ace.hint+'。也可以按 Q 开启护盾格挡。</p><p>耐久共 3 格。劲敌技能扣 2 格，撞上机械障碍扣 1 格。耐久耗尽后，底盘保持滑行，1.35 秒后满耐久复活，附带护盾与加速。</p><p><strong>击杀与死亡</strong>　只在对手的车被你击毁时计分。4 秒内接力击毁可触发连杀。自己耐久耗尽算一次死亡，连杀中断。掉下断桥和手动复位不计死亡。</p><p><strong>连环破坏</strong>　撞碎蓝玻璃加速，爆破红桶击飞车群，弹飞的轮胎能追击对手。击碎金色补给箱修复 1 格并缩短冷却。跳起或用技能击落悬浮靶机，大招冷却缩短 2 秒。</p><p>金色能量可缩短冷却。蓝色箭头加速，橙色跳台自动起跳。遇到局部断桥，尽早转向或开启磁力护航。</p>'+action('close','知道了','primary')
   }
   if(kind==='record'){
      data.innerHTML='<table class="record-table"><thead><tr><th>赛道</th><th>赛车</th><th>最快时间</th><th>名次</th></tr></thead><tbody>'+ROUTE_ORDER.map(i=>{
        const route=ROUTES[i]
         const a=s.records[i]
         return '<tr><td>'+route.title+'</td><td>'+(a?CARS[a.car].name:'—')+'</td><td>'+(a?timer(a.time):'—')+'</td><td>'+(a?a.rank:'—')+'</td></tr>'
      }).join('')+'</tbody></table><p>每条赛道的最快完赛成绩保存在此浏览器。</p>'+ghostButtons()+action('close','返回车库','primary')
   }
   if(kind==='results'){
      data.innerHTML=raceView(this)
      this.podium??=new Podium(this)
      this.podium.enter(this)
      this.podium.draw(this,0)
   }
   if(prior!==kind)el('panel').scrollTop=0
   const focus=old&&kind==='settings'?data.querySelector('[data-setting="'+old+'"]'):el('panel')
   focus?.focus({preventScroll:true})
 }
 hidePanel(){
   if(this.modal==='voices')this.dubbing.close()
   if(this.settings.sound&&this.settings.voice)this.audio.voices?.resume()
   this.root.classList.remove('on-podium')
   this.modal='';this.pollMix=null;el('modal').hidden=true
   el('home').classList.remove('entering')
   if(this.pit.live)this.pit.refresh()
   el('home').inert=false;el('race').inert=false
   this.last=0;this.needs=true
   if(this.state==='home'&&this.cameFrom?.isConnected)this.cameFrom.focus({preventScroll:true})
   else this.root.focus({preventScroll:true})
 }
 back(){
   if(this.modal==='edition'&&this.paintFrom==='tuning'){this.openPanel('tuning');return}
   if(this.modal==='tracks'||this.modal==='cup'&&this.cupFrom==='entry'){this.openPanel('entry');return}
   if(this.modal==='voices'||this.modal==='mix'){this.openPanel('settings');return}
   if(this.modal==='table'){this.openPanel(this.tableFrom||'cup');return}
   if(this.modal==='loans'){this.openPanel(this.g?.trial?'trialResult':'results');return}
   if(this.modal==='trialResult'){this.recall();return}
   if(this.modal==='results'){this.home();return}
   if(this.modal!=='pause'&&this.state!=='home'&&this.g){this.openPanel('pause');return}
   this.hidePanel()
 }
 finish(){
    const s=this.settings,g=this.g
    this.goto('finish');this.finishTime=0
    this.clear()
    if(g.trial){this.audio.cue(trialScore(g).won?'acquired':'split');return}
    const r=g.road.id,before=s.records[r]
    this.record=!before||g.p.finish<before.time
    if(this.record)s.records[r]={time:g.p.finish,rank:g.p.rank,car:g.model,max:g.stats.speed}
    this.plan=g.recorder?.finish(g)||null
    keepGhost(g)
    grant(s.career,g)
    this.heatResult=g.heat?scoreHeat(s.career,g):null
    this.savedRace={g,mode:this.mode}
    this.save();this.refreshShelf()
 }
 dispatch(){
    const g=this.g
    let confirmed
    if(this.settings.sound)this.audio.impacts?.batch(g,g.events)
    for(const e of g.events){
       if(e.kind==='debris')continue
       if(e.kind==='wreck')confirmed=e
       this.world.event(e);this.hud.event(g,e)
       if(e.kind==='wreck'&&g.time-this.lastWreck>.32){
           this.lastWreck=g.time
           this.audio.cue('wreck')
       }
       if(e.kind==='prop'&&e.byPlayer)this.audio.cue(e.object,g)
       else if(!e.id&&e.byPlayer!==false||e.kind==='volley')this.audio.cue(e.kind,g)
    }
    if(confirmed)this.audio.knockout(confirmed)
    g.events.length=0
 }
 tick(dt){
    if(this.state==='grid'){
       const prev=Math.ceil(this.grid/.95)
       this.grid=this.club.net?this.club.gridTime():Math.max(0,this.grid-dt)
       if(!this.grid){this.goto('run');this.audio.cue('go')}
       else if(Math.ceil(this.grid/.95)!==prev)this.audio.cue('count')
    }else if(this.state==='run'&&this.club.net){
       this.club.drive()
       if(this.club.visible)return
    }else if(this.state==='run'){
       const g=this.g
       if(this.hud.guide.queued>=0)this.cast(this.hud.guide.queued)
       this.dispatch()
       if(g.cut&&g.cut.t===0){
         this.world.draw(g,this.w,this.h,0,{eco:this.eco})
         this.director.capture()
       }
       advanceScene(g,dt,this.input(),this.settings.replay)
       this.dispatch()
       if(g.ended)this.finish()
    }else if(this.state==='finish'){
       this.finishTime+=dt
       if(this.finishTime>=(this.g.trial?.72:1.46)){
          this.goto('results');this.openPanel(this.g.trial?'trialResult':'results')
       }
    }
    this.audio.update(this.g,this.state==='run'||this.state==='grid',this.state==='grid')
 }
 get eco(){return this.settings.quality===2||this.settings.quality===0&&this.quality<.62}
 draw(dt){
    this.needs=false
    if(this.state==='home'){
       this.renderer.toneMapping=T.ACESFilmicToneMapping
       this.updateBench(dt);this.shop.draw(this.w,this.h,this.settings.reduced)
       return
    }
    const g=this.g
    if(!g)return
    this.root.classList.toggle('in-cut',!!g.cut)
    if(g.cut){
       this.director.draw(g,this.w,this.h,this.ratio)
    }else{
       this.director.hide()
       this.world.draw(g,this.w,this.h,dt,{start:this.grid,finish:this.finishTime,eco:this.eco})
       this.hud.update(g,this.state,this.grid,this.finishTime,dt)
       const r=g.rival
       if(this.club.net)this.club.project(this.world.camera)
       else if(!r.wreck&&!r.finish&&!r.fall&&r.s>g.p.s-2.34&&r.s<g.p.s+95){
          const pos=new T.Vector3().copy(g.road.point(r.s,r.x,r.h+1.91)).project(this.world.camera)
          this.hud.rival(pos,g)
       }
      if(!g.ended&&g.time<2.94&&!g.attacking){
         const p=g.p
         const at=new T.Vector3().copy(g.road.point(p.s,p.x,p.h+1.8)).project(this.world.camera)
         this.hud.identify(at,g.time)
      }
    }
 }
 adapt(dt){
   if(this.state!=='run'||this.settings.quality!==0||this.g.cut||dt<.002||dt>.2)return
   this.frames++;this.secs+=dt
   if(this.secs<2.36)return
   const fps=this.frames/this.secs
   if(fps<38&&this.quality>.45){
      this.quality=Math.max(.41,this.quality*.81);this.resize()
   }else if(fps>56&&this.quality<1){
      this.quality=Math.min(1,this.quality+.058);this.resize()
   }
   this.frames=0;this.secs=0
 }
 frame(ms){
   requestAnimationFrame(this.animate)
   if(this.audio.audible)this.audio.mix.sync(this.state,this.modal,this.g)
   if(this.busy||document.hidden||this.club.frame())return
   this.pollMix?.(this.audio.mix?.deck)
   if(this.modal){
      if(this.modal==='results')this.podium.draw(this,ms)
      else if(this.modal==='armory')this.armory.draw(this,ms)
      else if(this.needs)this.draw(0)
      this.last=0;return
   }
   const dt=this.last?Math.max(0,(ms-this.last)/1000):0
   if(this.state==='home'&&this.last&&!this.needs&&!this.shop.pointer&&['box','tray','ready'].includes(this.shop.mode)&&dt<.025)return
   this.last=ms
   if(this.state!=='home')this.tick(Math.min(.092,dt))
   if(this.club.visible)return
   this.adapt(dt)
   this.draw(Math.min(.09,dt))
 }
}
export let app
try{app=new Adventure()}catch(e){fail(e)}
