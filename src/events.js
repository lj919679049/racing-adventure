import {aceFor} from './rivals.js'
import {asset,CARS,ROUTES,ROUTE_ORDER,pad,timer} from './data.js'
import {icon} from './icons.js'
import {CLIMATES} from './conditions.js'
import {Circuit} from './track.js'
import {CUP} from './career.js'
const art=(name,cl='')=>'<img class="'+cl+'" draggable="false" alt="" src="'+asset(name+'.webp')+'">'
const trackName=(id,sky)=>'track-'+id+'-'+(sky||1)
export const trackArt=(id,sky)=>asset(trackName(id,sky)+'.webp')
export function selectEvent(app){
 const s=app.settings,{cup}=s.career
 const resume=cup&&cup.rounds.length<CUP.length
 const car=resume?cup.model:s.model
 const price=resume?'继续第 '+(cup.rounds.length+1)+' 站 · '+CARS[car].name:'三站争夺总冠军 · 24 km'
 const motor=(s.career.garage[s.model].paint?'edition-':'car-')+s.model
 const tile=(id,action,motif,label,sub,scene,prop,code)=>
   '<button id="'+id+'" data-action="'+action+'" class="entry-choice '+motif+'">'+art(scene,'event-view')+
   '<span class="entry-trim"></span>'+art(prop,'event-lead')+
   '<span class="event-lines"><small>'+code+'</small><strong>'+label+'</strong><span>'+sub+'</span></span>'+
   '<i>'+icon('next')+'</i></button>'
 return '<div class="e-grid">'+
    tile('cupCar','cup','gold','锦标赛',price,trackName(2,1),'trophy','CHAMPIONSHIP')+
    tile('route','tracks','blue','常规赛','自选赛道和天气 · 8 km',trackName(3,2),motor,'SINGLE RACE')+
    '</div><button id="onlineEntry" data-action="online">'+icon('drivers')+'多人游戏 <span>好友开房 · 2 至 10 人</span></button>'
}
// An open point-to-point course. Plot every 20 metres along the race line,
// x = forward travel, y = lateral displacement exaggerated to fit the card.
const cache=[]
export function trace(course){
 if(cache[course])return cache[course]
 const road=new Circuit(course),points=[]
 let lo=Infinity,hi=-Infinity,top=0
 for(let s=0;s<=road.length;s+=20){
    const {x,z}=road.at(s)
    const f=-z
    points.push([f,x]);top=Math.max(top,f)
    lo=Math.min(lo,x);hi=Math.max(hi,x)
 }
 const xy=points.map(([f,x])=>[10+(f-points[0][0])/(top-points[0][0])*302,9+(x-lo)/(hi-lo)*69].map(v=>v.toFixed(1)).join(' '))
 const d='M'+xy.join(' L')
 const dot=i=>{const [x,y]=xy[i].split(' ');return '<circle cx="'+x+'" cy="'+y+'" r="5.8" stroke="#08162b" stroke-width="2.1" fill="'+(i?'#fff':'#ffd13d')+'"/>'}
 const path='<path d="'+d+'" stroke="#0b1124" stroke-width="7.8"/><path d="'+d+'" stroke="currentColor" stroke-width="4.1"/>'
 const marker='<circle class="pace-dot" r="5.4" fill="white"><animateMotion path="'+d+'" dur="6s" repeatCount="indefinite"/></circle>'
 const map='<svg aria-hidden="true" viewBox="0 0 322 87" fill="none" stroke-linecap="round" stroke-linejoin="round">'+path+dot(0)+dot(xy.length-1)+marker+'</svg>'
 return cache[course]={map,turns:road.corners.length,hard:Math.max(...road.corners.map(b=>b.degrees)),km:road.length/1000}
}
// Each venue has a distinctive stamp. They stay legible at thumb size.
const crests=[
 'M10 4h20v10a10 10 0 0 1-20 0zM10 8H4v3q0 8 8 8M30 8h6v3q0 8-8 8M20 24v9M13 35h14M17 12l2 2 5-5',
 'M20 4v21H5L20 4Zm4 6 10 15H24ZM5 30h30l-4 5H10z',
 'M2 32l8-13h4l3-11h7l2 8h4l8 16H2ZM14 19l5 4m7-7 1 4m-6 5 1 7',
 'M4 34V17h9v17m0 0V9h8v25m0 0V21h6v13m0 0V13h8v21M3 34h34M16.7 9V3m-8 19v5m22-9v9M17 14v7',
 'M3 31h34M8 35h24M13 31c1-8 3-13 7-19m0 1Q12 5 4 17q7-4 15-3M20 12Q28 7 34 20q-6-6-14-6M20 12Q20 3 29 4l-6 6M20 13Q19 4 10 5l6 6M23 29a7 7 0 1 1 13 0'
]
const colors=['#ffd457','#5affe8','#ff914f','#f899ff','#ffae75']
const stamp=id=>'<svg class="venue" aria-hidden="true" viewBox="0 0 40 40" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.8" fill="none"><path d="'+crests[id]+'"/></svg>'
const focusArt=(s)=>{
 const i=s.course,ace=aceFor(i),route=ROUTES[i],r=s.records[i],{map,turns,hard,km}=trace(i)
 const best=r?'<span class="best-lap">个人最佳　'+timer(r.time)+'</span>':''
 return art(trackName(i,s.weather),'course-shot')+
    '<div class="track-copy"><div class="track-num"><small>COURSE '+pad(ROUTE_ORDER.indexOf(i)+1)+'</small>　'+km+' km</div>'+
    '<h3 id="routeTitle">'+route.title+'</h3><p>'+route.intro+'</p><div class="mini-line">'+map+'</div>'+
    '<span class="turns">'+turns+' 处弯道　最大转角 '+hard+'°</span></div><span class="course-ace" style="--ace:'+ace.tint+'"><b>劲敌　'+ace.name+'</b><small>'+ace.skill+'</small></span>'+best
}
export function tracksView(app){
 const s=app.settings
 const choices=ROUTE_ORDER.map((i,n)=>{
   const selected=i===s.course
   return '<button class="destination" data-action="choose" data-id="'+i+'" aria-pressed="'+selected+'" style="--hue:'+colors[i]+'">'+
     art(trackName(i,s.weather),'swatch')+'<i>'+stamp(i)+'</i><b>'+ROUTES[i].title+'</b><em>'+pad(n+1)+'</em></button>'
 }).join('')
 const sky=CLIMATES.map((v,n)=>'<button data-action="sky" data-id="'+n+'" aria-label="'+v+'" aria-pressed="'+(s.weather===n)+'">'+icon(['shuffle','clear','rain','snow'][n])+'<span>'+(n?v:'随机')+'</span></button>').join('')
 return '<div class="tracks-preview" style="--hue:'+colors[s.course]+'" aria-live="polite">'+focusArt(s)+
    '<div class="track-arrows"><button data-action="shiftTrack" data-id="-1" aria-label="上一条赛道">'+icon('prev')+'</button>'+
    '<button data-action="shiftTrack" data-id="1" aria-label="下一条赛道">'+icon('next')+'</button></div></div>'+
    '<div class="courses" role="group" aria-label="赛道">'+choices+'</div>'+
    '<div class="departure"><div class="sky-switch" role="group" aria-label="比赛天气">'+sky+'</div>'+
    '<button id="launch" class="primary" data-action="go">'+icon('flag')+'发车'+icon('next')+'</button></div>'
}
export function bindTracks(app,view){
 const area=view.querySelector('.tracks-preview')
 let contact
 area.addEventListener('pointerdown',e=>{
   if(e.target.closest('button')||e.button!==0||contact)return
   area.setPointerCapture(e.pointerId)
   contact={id:e.pointerId,x:e.clientX,y:e.clientY}
 })
 area.addEventListener('pointerup',e=>{
   if(!contact||contact.id!==e.pointerId)return
   const dx=e.clientX-contact.x,dy=e.clientY-contact.y
   contact=null
   if(Math.abs(dx)>32&&Math.abs(dx)>Math.abs(dy)*1.17)app.do('shiftTrack',dx<0?1:-1)
 })
 area.addEventListener('lostpointercapture',()=>contact=null)
}
export function trackHotkey(app,e){
 const k=e.code,previous=k==='ArrowLeft'||k==='KeyA',next=k==='ArrowRight'||k==='KeyD'
 if(!previous&&!next&&k!=='Enter')return
 if(k==='Enter'&&(e.target.tagName==='BUTTON'&&e.target.dataset.action!=='choose'||e.repeat))return
 if(app.modal==='entry'&&(previous||next)){
   document.getElementById(previous?'cupCar':'route').focus()
 }else if(app.modal==='tracks'){
   if(k==='Enter')app.do('go')
   else app.do('shiftTrack',previous?-1:1)
 }else return
 e.preventDefault()
}
