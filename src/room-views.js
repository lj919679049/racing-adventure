// Room views only interpolate validated seat names and numeric selectors.
import {asset,CARS,ROUTES,ROUTE_ORDER,pad} from './data.js'
import {icon} from './icons.js'
import {CLIMATES} from './conditions.js'
import {trackArt,trace} from './events.js'
import {codeText} from './room-service.js'
import {standings} from './race-log.js'

const escape=s=>String(s).replace(/[&<>"']/g,k=>'&#'+k.charCodeAt(0)+';')
export const portrait=spec=>asset(((spec&512)?'edition-':'car-')+(spec&7)+'.webp')
const pic=(spec,cl='')=>`<img class="${cl}" src="${portrait(spec)}" alt="" draggable="false">`
const button=(action,caption,cl='',id='')=>`<button class="${cl}" data-action="${action}" ${id?'id="'+id+'"':''}>${caption}</button>`
const header=(title,en,right)=>`<header class="cp-head"><div><small>${en}</small><h2 id="clubName">${title}</h2></div>${right}</header>`
const exit=()=>button('leaveAsk',icon('back')+'离开房间','cp-minor')
const metric=ms=>pad(Math.floor(ms/60000))+':'+pad(Math.floor(ms/1000)%60)+'.'+String(ms%1000).padStart(3,'0')
export function doors(nick,code,rtc){
 return `<div class="cp-frame cp-home">
   ${header('多人游戏','ONLINE   /   GRAND PRIX',button('closeOnline',icon('back')+'返回车库','cp-minor'))}
   <div class="cp-front">
     <div class="cp-promo">
       <img class="cp-scene" src="${trackArt(4,1)}" alt="">
       <div class="cp-streaks"></div>
       <div class="cp-tag"><b>02 — 10</b> 人同场</div>
       <h3>好友<span>大奖赛</span></h3>
       ${pic(7,'cp-wolf')+pic(6,'cp-red')}
       <div class="cp-feats"><b>30 <em>秒整备</em></b><b>8 <em>公里竞速</em></b><b>1 <em>秒复活</em></b></div>
     </div>
     <section id="joinDesk">
       <label for="driverName">车手名 <small>显示在车顶和成绩榜</small></label>
       <div class="cp-field"><input id="driverName" maxlength="10" spellcheck="false" autocorrect="off" autocomplete="off" placeholder="输入车手名" value="${escape(nick)}"><button type="button" data-action="rename" aria-label="随机车手名">${icon('shuffle')}</button></div>
       ${button('createRoom',icon('flag')+'开游戏房间','cp-cta','createRoom')}
       <div class="cp-or"><span>${code?'收到邀请':'或加入好友的房间'}</span></div>
       <div class="cp-join">
          <input id="inviteInput" aria-label="8 位房间号" maxlength="12" autocapitalize="characters" autocorrect="off" spellcheck="false" placeholder="8 位房间号" value="${escape(code)}">
          ${button('joinRoom','加入房间','cp-alt','joinRoom')}
       </div>
       <p id="joinNotice" role="status">${code?'确认车手名后即可加入':'开房后复制链接，发给好友一起比赛。'}</p>
       <label class="cp-direct"><input id="useRTC" type="checkbox" ${rtc?'checked':''}>优先直连 <small>直连双方可见网络地址，失败时自动中转。</small></label>
     </section>
   </div>
 </div>`
}
export function roster(r){
 const prep=r.info.phase==='prep',members=r.members
 const slots=Array.from({length:10},(_,k)=>members.find(m=>m.slot===k))
 return slots.map((p,i)=>{
    if(!p)return `<div class="cp-seat free"><i>${pad(i+1)}</i><span>空位</span></div>`
    const me=r.seat===i,host=i===0,bad=r.now-p.seen>6500
    const state=bad?'重连中':prep?p.ready?'已就绪':'整备中':host?'房主':'已加入'
    const remove=r.host&&!host&&!prep?`<button aria-label="移出${escape(p.name)}" data-action="kickAsk" data-id="${i}">${icon('close')}</button>`:''
    return `<div class="cp-seat ${me?'own':''} ${p.ready?'checked':''}">
       <i>${pad(i+1)}</i>${pic(p.spec)}
       <div><strong>${escape(p.name)}${me?'<em>我</em>':''}</strong>
        <small><b>${state}</b> ${CARS[p.spec&7].name}</small>
       </div>${remove}</div>`
 }).join('')
}
export function coursePanel(id,sky,host){
 const road=trace(id),scene=trackArt(id,sky)
 const item=(i,name,action,art,on)=>`<button data-action="${action}" data-id="${i}" aria-pressed="${on}" ${host?'':'disabled'}>${art}<span>${name}</span></button>`
 return `<section class="cp-cover"><img src="${scene}" class="cp-scene" alt="">
    <div class="cp-outline">${road.map}</div><div class="cp-course-title"><small>8.00 KM　 /　${road.turns} 个主弯</small>
    <h3>${ROUTES[id].title}</h3></div></section>
   <div class="cp-venues">${ROUTE_ORDER.map(i=>item(i,ROUTES[i].title,'netCourse','<img alt="" src="'+trackArt(i,sky)+'">',id===i)).join('')}</div>
   <div class="cp-skies">${CLIMATES.map((name,i)=>item(i,name,'netWeather',icon(['shuffle','clear','rain','snow'][i]),sky===i)).join('')}</div>`
}
export function lounge(r,prep=false){
 const banner=prep?'车队整备':'好友房间'
 const copy=prep?'<div class="cp-lobby-timer"><strong id="readySeconds">30</strong> 秒后发车</div>':
   `<div class="cp-share"><div>房间号<b id="roomCode">${codeText(r.id)}</b></div>${button('copyLink',icon('duplicate')+'复制邀请链接','cp-alt','copyInvite')}</div>`
 return `<div class="cp-frame cp-lobby">
   ${header(banner,prep?'TEAM   /   PIT LANE':'PRIVATE   /   ROOM',copy+exit())}
   <div class="cp-body">
     <article class="cp-course" id="clubTracks"></article>
     <article class="cp-list">
        <div class="cp-split"><h3>${icon('drivers')}参赛车手 <b id="seatCount"></b></h3><small id="roomPing"></small></div>
        <div id="clubSeats"></div>
     </article>
   </div>
   <footer class="cp-actions">
      <p id="clubGuide"></p>
      ${prep?button('backToPit','返回改装','cp-alt','backToPit'):
      r.host?button('startPrep',icon('tools')+'开始整备 · 30 秒','cp-cta','startPrep'):
      '<strong class="cp-wait">等待房主开始</strong>'}
   </footer>
   <div id="manualLink" hidden><input readonly aria-label="邀请链接"><button data-action="hideLink" aria-label="收起链接">${icon('close')}</button></div>
 </div>`
}
const closest=(r,slot)=>r.members.find(m=>m.slot===slot)
export function meeting(r,question,choice='exit'){
 const host=r.host,removing=choice==='kick',pause=choice==='pause'
 const title=removing?'移出车手':pause?'比赛菜单':host?'解散房间？':'退出房间？'
 const text=removing?question:pause?'多人比赛会继续计时。离开此页不会暂停其他车手的比赛。':host?'房主退出会结束当前房间，其他车手也会返回车库。':r.racing?'中途退出将记为退赛。':'你将离开当前的好友房间。'
 return `<div class="cp-confirm"><small>${ROUTES[r.info.course].title}　 /　${codeText(r.id)}</small>
   <h2>${title}</h2><p>${escape(text)}</p><footer>
   ${button(pause?'leaveAsk':removing?'kickNow':'quitRoom',pause?'退出房间':removing?'确认移出':host?'解散房间':'确认退出','cp-minor')}
   ${button('dismiss',pause?'继续比赛':'取消','cp-cta','stayRoom')}</footer></div>`
}
function trophies(r,podium){
 if(!podium.length)return '<div class="cp-empty">本场没有车手完成比赛</div>'
 const order=podium.length===3?[1,0,2]:podium.length===2?[0,1]:[0]
 return order.map(index=>{
   const row=podium[index],m=closest(r,row.slot)
   return `<section class="cp-trophy p${index+1}"><div class="cp-stand">
     ${index===0?icon('cup'):''}
     <b>${escape(m.name)}</b><span>${metric(row.ms)}</span>
     <div class="cp-chassis">${pic(m.spec)}</div>
     <strong>${index+1}</strong></div></section>`
 }).join('')
}
export function liveTimes(heat){
 const entries=heat.g.order.map((car,i)=>{
    const m=heat.seats[car.slot],done=car.finish
    return `<li class="${car.slot===heat.seat?'local':''}">
      <b>${pad(i+1)}</b>${pic(m.model+(m.paint<<9))}
      <span>${escape(car.name)}</span>
      <i><em style="width:${Math.max(0,car.s/80)}%"></em></i>
      <strong>${done?metric(Math.round(car.finish*1000)):car.retired?'退赛':Math.max(0,car.s/1000).toFixed(2)+' km'}</strong>
    </li>`
 })
 return entries.join('')
}
export function finishLine(room){
 return `<div class="cp-frame cp-timing">
   ${header('冲线计时','LIVE   /   FINISH',exit())}
   <div class="cp-liveRace"><h3 id="myFinish"></h3><p id="raceWait"></p></div>
   <ol id="liveTimes"></ol></div>`
}
export function results(r){
 const {result,podium,leaders,high}=standings(r.info.scores)
 const mine=result.findIndex(x=>x.slot===r.seat)
 const me=result[mine]
 const personal=me?.ms?'第 '+(mine+1)+' 名　'+metric(me.ms):'未完赛'
 const top=leaders.map(x=>escape(closest(r,x.slot).name)).join('、')
 const star=leaders.length>1?'并列击杀王':'击杀王'
 const best=Math.max(...result.map(a=>a.speed))
 const margin=podium.length>1?((podium[1].ms-podium[0].ms)/1000).toFixed(3):''
 const extra=result.length<=4?'<div class="cp-summary">'+[['极速','speed'],['漂移','drifts'],['破坏','objects']].map(([title,key])=>{
    const high=Math.max(...result.map(p=>p[key])),q=result.find(p=>p[key]===high)
    const label=high?result.filter(p=>p[key]===high).length>1?'并列领先':closest(r,q.slot).name:'—'
    return `<div><span><em>${title}</em><b>${escape(label)}</b></span><strong>${high}</strong></div>`
 }).join('')+'</div>':''
 const line=(x,i)=>{
    const m=closest(r,x.slot),self=x.slot===r.seat
    return `<tr class="${self?'local':''}"><td>${x.ms?pad(i+1):'—'}</td>
    <th scope="row"><div>${pic(m.spec)}<span>${escape(m.name)}${self?'<em>我</em>':''}<small>${CARS[m.spec&7].name}</small></span></div></th>
    <td>${x.ms?metric(x.ms):m.retired?'退赛':'未完赛'}</td>
    <td class="${x.kills===high&&high?'gold':''}">${x.kills}</td><td>${x.deaths}</td><td>${x.falls}</td>
    <td class="${x.speed===best?'cyan':''}">${x.speed}</td><td>${x.drifts}</td><td>${x.gold}</td><td>${x.objects}</td></tr>`
 }
 return `<div class="cp-frame cp-result${extra?' cp-short':''}">
   ${header('好友大奖赛','RACE RESULTS   /   '+pad(r.info.heat),'<span class="cp-result-track">'+ROUTES[r.info.course].title+'　·　8 km</span>')}
   <div class="cp-recital">
    <div class="cp-laurels">
       <div class="cp-podium">${trophies(r,podium)}</div>
       <div class="cp-mvp">${icon('cup')}<div><small>${top?star:'零击杀'}</small><b>${top||'本场无人击杀'}</b></div><strong>${top?high+' 击杀':''}</strong></div>
    </div>
    <div class="cp-stat"><h3>全场成绩 <small>${margin?'冠亚军相差 '+margin+' 秒':'用时从短到长'}</small></h3>
      <div class="cp-personal"><span>我　${personal}</span><span>${me?.kills||0} 击杀　${me?.deaths||0} 死亡</span></div>
      <div class="cp-rows" tabindex="0" aria-label="成绩表，可上下左右滑动">
      <table><thead><tr><th>名次</th><th>车手</th><th>用时</th><th>击杀</th><th>死亡</th><th>掉落</th><th>极速</th><th>漂移</th><th>金焰</th><th>破坏</th></tr></thead>
      <tbody>${result.map(line).join('')}</tbody></table></div>
      ${extra}<p>极速单位为 km/h。掉落计入死亡，击杀只算击毁对手。</p>
    </div>
   </div>
   <footer class="cp-actions">${button('leaveAsk','返回车库','cp-minor')}
     ${r.host?button('again',icon('reset')+'再来一局','cp-cta','raceAgain'):'<strong class="cp-wait">等待房主开启下一局</strong>'}
   </footer>
 </div>`
}
