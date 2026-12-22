import {Vector3} from 'three'
import {el,txt} from './hud.js'
import {icon} from './icons.js'
import {pad} from './data.js'
import {RoomClient,cleanCode,codeOK,remembered,invitation,validDriver,issue} from './room-service.js'
import {doors,roster,coursePanel,lounge,meeting,results,finishLine,liveTimes} from './room-views.js'
import {NetworkHeat,selectSpec} from './network-heat.js'

const nicknames=['夜航','火花','银翼','青空','疾风','赤星','流光','飞鱼','雷霆','飞驰','阿橙','铆钉','白浪','阿零','火箭','雪豹']
const moniker=()=>nicknames[Math.floor(Math.random()*nicknames.length)]+pad(Math.floor(Math.random()*99)+1)
const actions=['online','closeOnline','createRoom','joinRoom','rename','netCourse','netWeather','copyLink','hideLink',
    'leaveAsk','kickAsk','kickNow','dismiss','quitRoom','startPrep','again','backToPit','heatMenu']
const shortened=n=>Array.from(n).slice(0,6).join('')
const clockTag=n=>n>0?Math.max(1,Math.ceil(n/1000)):0
export class RaceClub{
 constructor(app){
    this.app=app;this.point=new Vector3();this.panel=el('club')
    this.buttons=0;this.view='';this.previous=''
    this.originalLabel=el('start').innerHTML
    try{this.alias=localStorage.getItem('gene-pilot');this.direct=localStorage.getItem('gene-rtc')!=='0'}catch{}
    if(!validDriver(this.alias)||this.alias==='null'||this.alias==='undefined')this.alias=moniker()
 }
 get visible(){return !this.panel.hidden}
 get prepping(){return this.client?.info.phase==='prep'}
 get net(){return this.heat&&this.app.g===this.heat.g&&this.client?.racing}
 get spec(){
    const s=this.app.settings
    return selectSpec(s.model,s.career.garage[s.model])
 }
 launch(){
    const params=new URLSearchParams(location.hash.slice(1)),q=new URLSearchParams(location.search)
    const code=cleanCode(params.get('room')||q.get('room'))
    if(!code&&q.get('mode')!=='online')return
    this.open(codeOK(code)?code:'')
    const saved=codeOK(code)&&remembered(code)
    if(saved&&/^[0-9a-f]{32}$/.test(saved.key))this.connect('resume',saved)
 }
 setURL(code){
    if(location.protocol==='file:')return
    const url=new URL(location.href)
    if(code)url.hash='room='+code
    else{
       if(url.hash.startsWith('#room='))url.hash=''
       url.searchParams.delete('room');url.searchParams.delete('mode')
    }
    try{history.replaceState(null,'',url)}catch{}
 }
 show(view,content,focus=''){
    const a=this.app,p=this.panel
    if(a.modal)a.hidePanel()
    this.view=view;p.dataset.view=view;p.hidden=false
    this.lastSeats=this.lastMap=''
    el('home').inert=true;el('race').inert=true
    a.clear();p.innerHTML=content;p.scrollTop=0
    ;(focus&&el(focus)||p).focus({preventScroll:true})
 }
 hide(){
    this.panel.hidden=true;this.panel.innerHTML='';this.view=''
    el('home').inert=false;el('race').inert=false
    this.app.root.focus({preventScroll:true})
    this.app.last=0;this.app.needs=true
 }
 open(code=''){
    this.show('connect',doors(this.alias,code,this.direct),code?'joinRoom':'')
    el('inviteInput').addEventListener('paste',e=>{
       const code=cleanCode(e.clipboardData?.getData('text/plain'))
       if(codeOK(code)){
          e.preventDefault();el('inviteInput').value=code;this.panel.classList.add('invited')
       }
    })
    el('inviteInput').addEventListener('input',()=>{
       const inp=el('inviteInput')
       if(!inp.matches(':focus')||inp.selectionStart===inp.value.length)inp.value=inp.value.toUpperCase()
       this.panel.classList.toggle('invited',codeOK(cleanCode(inp.value)))
    })
    this.panel.classList.toggle('invited',!!code)
 }
 notice(message){
    if(this.view==='connect'){
       txt('joinNotice',message);el('joinNotice').classList.add('problem')
    }else this.app.toast(message)
 }
 async connect(op,params){
    if(this.pending)return
    const data=params||{},s=this.app.settings
    if(!params){
       const name=el('driverName').value.trim(),code=cleanCode(el('inviteInput').value)
       if(!validDriver(name)){this.notice('车手名限 1 至 10 个汉字、字母或数字');el('driverName').focus();return}
       if(op==='join'&&!codeOK(code)){this.notice('请输入邀请链接中的 8 位房间号');el('inviteInput').focus();return}
       this.alias=name;this.direct=el('useRTC').checked
       try{localStorage.setItem('gene-pilot',name);localStorage.setItem('gene-rtc',this.direct?'1':'0')}catch{}
       Object.assign(data,{name,spec:this.spec,course:s.course,weather:s.weather})
       if(op==='join')data.code=code
    }
    this.pending=true
    el('createRoom').disabled=el('joinRoom').disabled=true
    el('joinNotice').classList.remove('problem')
    txt('joinNotice',op==='open'?'正在开房…':op==='resume'?'正在返回房间…':'正在加入…')
    const client=this.client=new RoomClient({rtc:params?.rtc??this.direct,
        change:old=>{if(this.client===client)this.changed(old)},
        notice:text=>this.notice(text),
        closed:msg=>this.lost(msg)})
    try{
       await client.connect(op,data)
       if(this.client===client)this.setURL(client.id)
    }catch(e){
       if(this.client!==client)return
       this.client=null
       if(op==='resume'&&['missing','removed','dropped','conflict'].includes(e.message))try{sessionStorage.removeItem('gene-heat-'+data.code)}catch{}
       if(this.view==='connect'){
          el('createRoom').disabled=el('joinRoom').disabled=false
          this.notice(issue[e.message]||issue.offline)
       }else{console.error(e);this.lost('未能进入房间')}
    }finally{this.pending=false}
 }
 lost(message){
    this.close(false)
    this.open()
    this.notice(message)
 }
 close(leave=true){
    const a=this.app
    if(leave)this.client?.leave()
    else this.client?.stop(false)
    this.client=null;this.pending=false
    this.setURL('');this.hide();this.markPit(false)
    if(a.g?.net||a.mode==='online'){
       a.busy=false;el('boot').hidden=true;a.home();a.setBench('box')
    }
    this.resetRace()
    el('playOnline').focus({preventScroll:true})
 }
 resetRace(){
    this.heat=null;this.finishing=0;this.published=false;this.buttons=0;this.timing=0
    this.returnView='';this.hover='';this.renderStamp=0
    el('driverTags').replaceChildren();el('roomNote').hidden=true
    el('rankTotal').textContent='/ 24'
    this.app.root.classList.remove('club-race')
    const button=el('live-menu').querySelector('[data-action=pause]')
    button.title='暂停 P';button.setAttribute('aria-label','暂停')
 }
 markPit(on){
    el('garageClock').hidden=!on
    el('home').classList.toggle('net-bench',on)
    el('start').innerHTML=on?icon('check')+'确认就绪':this.originalLabel
 }
 changed(old){
    const r=this.client,a=this.app,phase=r.info.phase
    if(phase==='lobby'){
       if(old.phase!=='lobby'||!this.view){
          if(a.g?.net){a.home();a.setBench('box')}
          this.markPit(false);this.resetRace()
          this.show('lobby',lounge(r))
          a.audio.cue('ready')
       }
       if(this.view==='lobby')this.refresh()
    }else if(phase==='prep'){
       if(old.phase!=='prep'){
          this.hide()
          if(a.modal)a.hidePanel()
          a.setBench('box');this.markPit(true)
          this.lastSpec=this.spec;this.requested=false;this.lastBell=31
          if(old.phase==='none'&&r.self.spec!==this.spec)a.pick(r.self.spec&7)
          a.schedulePrep();a.audio.cue('go')
       }
       if(r.self.ready&&!this.view&&!this.changing)this.show('ready',lounge(r,true))
       if(!r.self.ready&&!this.requested)this.changing=false
       if(this.view==='ready')this.refresh()
       this.clock()
    }else if(phase==='race'){
       if(old.phase!=='race'){
          this.markPit(false);this.hide();this.resetRace()
          this.app.root.classList.add('club-race')
          this.app.begin('online',r)
       }
    }else if(phase==='result'&&old.phase!=='result'){
       a.audio.stopEngine();a.audio.voices?.stop();a.director.hide();a.root.classList.remove('in-cut')
       a.audio.cue('acquired');this.show('result',results(r))
    }
 }
 buildHeat(road){
    const r=this.client
    this.heat=new NetworkHeat(r.info,r.members,r.seat,r.logs,road)
    const g=this.heat.g
    g.reduced=this.app.settings.reduced
    el('rankTotal').textContent='/ '+g.cars.length
    const menu=el('live-menu').querySelector('[data-action=pause]')
    menu.title='比赛菜单 P';menu.setAttribute('aria-label','比赛菜单')
    const places=el('driverTags')
    this.tags=g.cars.map(c=>{
       if(!c.id)return null
       const node=document.createElement('div')
       node.className='pilot-label';node.hidden=true
       node.style.setProperty('--dress',c.accent)
       node.innerHTML='<i></i><span></span><b></b>'
       node.querySelector('span').textContent=shortened(c.name)
       places.appendChild(node);return node
    })
    return g
 }
 refresh(){
    const r=this.client,m=r.members,prep=this.prepping,lock=prep||!r.host
    const {course,weather}=r.info
    const seats=m.map(s=>[s.name,s.slot,s.spec,s.ready,s.seen<r.now-6500].join('/')).join('|')
    if(this.lastSeats!==seats){
       this.lastSeats=seats
       txt('seatCount',m.length+' / 10')
       el('clubSeats').innerHTML=roster(r)
    }
    const key=course+'-'+weather+'-'+lock
    if(this.lastMap!==key){
       this.lastMap=key;el('clubTracks').innerHTML=coursePanel(course,weather,!lock)
    }
    const connected=r.lines.fast
    txt('roomPing',(connected?'好友直连':m.length===1?'已连接':'房间中转')+' · '+r.rtt+' ms')
    if(prep){
       txt('clubGuide',m.filter(x=>x.ready).length+' / '+m.length+' 已就绪 · 全部就绪后提前发车')
       txt('backToPit',r.self.ready?'取消就绪，继续改装':'返回整备')
    }else{
       txt('clubGuide',r.host?m.length<2?'至少需要两位车手。复制邀请链接，叫上好友一起跑。':'开始后锁定参赛名单。30 秒内选车、组装并改装。':'房主选好赛道和天气后，全员有 30 秒组装和改装。')
       if(r.host)el('startPrep').disabled=m.length<2
    }
 }
 clock(){
    const r=this.client
    const sec=clockTag(r.left),pilots=r.members
    txt('pitSeconds',pad(sec))
    if(this.view==='ready')txt('readySeconds',pad(sec))
    txt('readyTotal',pilots.filter(x=>x.ready).length+' / '+pilots.length)
    const clock=el('garageClock')
    clock.classList.toggle('urgent',sec<=5)
    clock.style.setProperty('--wait',Math.min(1,r.left/30000))
    if(sec<=5&&sec>0&&sec<this.lastBell)this.app.audio.cue('count')
    this.lastBell=sec
    if(!this.requested&&this.spec!==this.lastSpec&&sec){
       this.lastSpec=this.spec;r.request('kit',{spec:this.lastSpec,ready:false})
    }
 }
 async share(){
    const link=invitation(this.client.id)
    try{
       await navigator.clipboard.writeText(link)
       this.app.toast('已复制邀请链接')
       const button=el('copyInvite')
       if(button){
          button.innerHTML=icon('check')+'已复制链接'
          setTimeout(()=>{button.innerHTML=icon('duplicate')+'复制邀请链接'},2100)
       }
    }catch{
       if(navigator.share)try{await navigator.share({title:'四驱大冒险',url:link});return}catch{}
       const box=el('manualLink')
       if(!box)return
       box.hidden=false;const input=box.querySelector('input')
       input.value=link;input.focus();input.select()
       if(document.execCommand?.('copy'))this.app.toast('已复制邀请链接')
    }
 }
 confirm(type,n){
    if(this.view!=='ask')this.returnView=this.view
    this.choice=type;this.target=n
    const r=this.client,m=r.members.find(p=>p.slot===n)
    this.targetHandle=m?.handle
    this.show('ask',meeting(r,m?'确定让「'+m.name+'」离开房间？':'',type),'stayRoom')
 }
 dismiss(){
    const r=this.client
    if(r.info.phase==='result')this.show('result',results(r))
    else if(this.returnView==='watch')this.watch()
    else if(r.info.phase==='lobby'||this.prepping){
       this.show(this.prepping?'ready':'lobby',lounge(r,this.prepping));this.refresh()
    }else this.hide()
 }
 take(kind,n){
    const r=this.client,a=this.app
    if(!actions.includes(kind)){
       if(this.prepping){
          if(kind==='entry'){
             if(a.shop.mode==='ready'&&!this.requested&&r.left){
                this.requested=true;this.changing=false
                r.request('kit',{spec:this.spec,ready:true})
                this.show('ready',lounge(r,true));this.refresh()
             }
             return true
          }
          if(['cup','go','heat','hunt','record','tracks','settings','help','useLoan'].includes(kind))return true
       }
       if(this.net){
          if(kind==='pause'){this.confirm('pause');return true}
          if(kind==='rescue'){a.toast('掉落后 1 秒自动复活');return true}
          if(kind==='jump'&&a.state==='run'){this.buttons|=2048;return true}
       }
       return this.visible
    }
    switch(kind){
       case 'online':
          if(!this.client){if(a.modal)a.hidePanel();this.open()}
          break
       case 'closeOnline':this.close();break
       case 'rename':el('driverName').value=moniker();break
       case 'createRoom':this.connect('open');break
       case 'joinRoom':this.connect('join');break
       case 'netCourse':case 'netWeather':{
          if(!r.host||r.info.phase!=='lobby')break
          const course=kind==='netCourse'?n:r.info.course,weather=kind==='netWeather'?n:r.info.weather
          Object.assign(r.info,{course,weather});this.refresh()
          r.request('set',{course,weather});break
       }
       case 'copyLink':this.share();break
       case 'hideLink':el('manualLink').hidden=true;break
       case 'startPrep':
          if(r.host&&r.members.length>1){
             el('startPrep').disabled=true
             r.request('prep',{course:r.info.course,weather:r.info.weather})
          }
          break
       case 'heatMenu':this.show('ready',lounge(r,true));this.refresh();this.clock();break
       case 'backToPit':
          this.requested=false;this.changing=true
          r.request('kit',{spec:this.spec,ready:false})
          this.hide();break
       case 'kickAsk':this.confirm('kick',n);break
       case 'kickNow':{
          const m=r.members.find(p=>p.slot===this.target)
          if(r.host&&m&&m.handle===this.targetHandle)r.request('kick',{slot:m.slot,handle:m.handle,link:m.link})
          this.dismiss();break
       }
       case 'leaveAsk':this.confirm('exit');break
       case 'quitRoom':this.close();break
       case 'dismiss':this.dismiss();break
       case 'again':if(r.host)r.request('again');break
    }
    return true
 }
 key(e){
    if(this.prepping&&!this.visible&&!this.app.modal&&e.code==='Escape'&&this.app.shop.mode==='box'){
       e.preventDefault();this.take('heatMenu');return true
    }
    if(!this.visible)return false
    if(e.isComposing)return true
    if(e.code==='Escape'){
       if(e.repeat)return true
       e.preventDefault()
       if(this.view==='connect')this.close()
       else if(this.view==='ask')this.dismiss()
       else if(this.view==='ready'&&!this.client.self.ready)this.take('backToPit')
       else this.confirm('exit')
    }else if(e.code==='Tab'){
       const all=Array.from(this.panel.querySelectorAll('button,input,[tabindex="0"]')).filter(n=>!n.disabled&&n.getClientRects().length)
       if(all.length){
          if(e.shiftKey&&[all[0],this.panel].includes(document.activeElement)){e.preventDefault();all.at(-1).focus()}
          else if(!e.shiftKey&&all.at(-1)===document.activeElement){e.preventDefault();all[0].focus()}
       }
    }else if(this.view==='connect'&&e.key==='Enter'&&!e.repeat&&e.target.tagName!=='BUTTON'){
       e.preventDefault();this.connect(el('inviteInput').value?'join':'open')
    }
    return true
 }
 project(camera){
    const heat=this.heat,r=this.client,g=heat.g,p=g.p,q=this.point
    const labels=[]
    for(const c of g.cars){
       if(!c.id)continue
       const node=this.tags[c.id],ds=c.s-p.s
       if(c.finish||c.wreck||c.fall||ds< -2.2||ds>104){node.hidden=true;continue}
       q.copy(g.road.point(c.s,c.x,c.h+2.4)).project(camera)
       if(q.z<=0||q.z>1||Math.abs(q.x)>.98||q.y>1||q.y<-.62){node.hidden=true;continue}
       const x=Math.round((q.x+1)*this.app.w/2)
       let y=Math.round((1-q.y)*this.app.h/2)
       const scale=Math.max(.71,Math.min(1.12,1.1-ds*.0032))*(this.app.w<630?.89:1)
       for(let i=0;i<4;i++){
          if(!labels.some(b=>Math.abs(x-b.x)<111*scale&&Math.abs(y-b.y)<29*scale))break
          y-=Math.round(31*scale)
       }
       if(y<this.app.h*.17){node.hidden=true;continue}
       labels.push({x,y});node.hidden=false
       node.style.transform='translate3d('+x+'px,'+y+'px,0) scale('+scale+') translate(-50%,-100%)'
       const rank=String(c.rank),effect=c.casting?c.strike:c.shield?'护盾':''
       if(node.firstChild.textContent!==rank)node.firstChild.textContent=rank
       if(node.lastChild.textContent!==effect)node.lastChild.textContent=effect
       node.classList.toggle('danger',c.casting)
    }
    const note=el('roomNote'),hit=heat.feed.at(-1),pending=r.now-r.lastUpdate>5000
    const lead=heat.first&&heat.remaining<24.8
    const message=pending?'同步中 · 请保持网络连接':lead?'冲线倒计时　'+Math.ceil(heat.remaining)+' s':
       hit&&heat.tick-hit.t<246&&hit.from!==p.slot&&hit.to!==p.slot?
       shortened(heat.seats[hit.from].p.name)+'  击毁  '+shortened(heat.seats[hit.to].p.name):''
    note.hidden=!message
    if(message)txt('roomNote',message)
 }
 watch(){
    const a=this.app
    a.clear();a.audio.stopEngine();a.audio.voices?.stop()
    a.director.hide();a.root.classList.remove('in-cut')
    this.show('watch',finishLine(this.client))
    this.updateTimes()
 }
 updateTimes(){
    const heat=this.heat
    txt('myFinish',heat.g.p.finish?'第 '+heat.g.p.rank+' 名冲线':'本场结束')
    txt('raceWait',heat.complete?'正在核对全场成绩…':'等待其他车手冲线 · 剩余 '+Math.ceil(heat.remaining)+' 秒')
    el('liveTimes').innerHTML=liveTimes(heat)
    this.timing=performance.now()+190
 }
 frame(){
    if(this.prepping)this.clock()
    const frozen=this.visible&&!this.net
    if(frozen)return true
    // The live timing sheet and the leave dialog never pause the heat.
    if(this.net&&this.visible&&this.app.state==='run'){
       this.drive()
       return true
    }
    return false
 }
 gridTime(){return Math.min(2.85,Math.max(0,this.client.left*.00095))}
 drive(){
    const a=this.app,r=this.client,heat=this.heat,g=heat.g
    if(!r?.racing)return
    const frame=r.frame
    if(a.hud.guide.queued>=0)a.cast(a.hud.guide.queued)
    if(frame>heat.tick){
       const input=g.ended?{}:a.input()
       r.sample(frame,input,g.ended?0:this.buttons);this.buttons=0
    }
    const prior=!!g.cut
    heat.runThrough(frame)
    if(g.cut&&!prior&&!this.visible){
       a.world.draw(g,a.w,a.h,0,{eco:a.eco});a.director.capture()
    }
    if(!this.visible)a.dispatch()
    else g.events.length=0
    if(heat.complete||g.ended){
       if(this.view!=='watch'&&this.view!=='ask'){a.audio.cue('finish');this.watch()}
       if(this.view==='watch'&&performance.now()>this.timing)this.updateTimes()
    }else if(this.view==='watch'){this.hide()}
    r.idleRace=g.ended
    if(!heat.complete){this.finishing=0;return}
    if(!r.host||this.published&&r.now-this.published<6200)return
    if(!this.finishing){this.finishing=r.now;this.checkAt=heat.tick;r.request()}
    const settled=r.members.every(m=>m.retired||Math.max(m.ack,r.logs.ack[m.slot])>=this.checkAt-1)
    if((settled&&r.now-this.finishing>560)||r.now-this.finishing>4600){
       this.published=r.now;r.request('done',{scores:heat.scores()})
    }
 }
}
