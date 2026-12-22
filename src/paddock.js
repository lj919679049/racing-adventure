import {CARS,ROUTES,CAR_ORDER,ROUTE_ORDER,asset,pad,timer} from './data.js'
import {CLIMATES} from './conditions.js'
import {icon} from './icons.js'
import {PARTS,EDITIONS,CUP,board,tune,stars,objectives,permit,pointsFor} from './career.js'
import {LINKS} from './follow-up.js'
import {trialScore,readGhost} from './telemetry.js'
const carPic=(id,finish=0)=>'<img loading="eager" draggable="false" alt="" src="'+asset((finish?'edition-':'car-')+id+'.webp')+'">'
const button=(key,label,cls='secondary',id='')=>'<button class="'+cls+'" data-action="'+key+'" data-id="'+id+'">'+label+'</button>'
const pair=(a,b)=>'<div class="pair">'+a+b+'</div>'
const rankLine=(kit)=>'<span class="grade" aria-label="完成 '+stars(kit)+' 项挑战">'+'★'.repeat(stars(kit))+'<i>'+'★'.repeat(3-stars(kit))+'</i></span>'
const km=s=>(Math.max(0,s)/1000).toFixed(2)+' km'
const small=(k,v)=>'<div><small>'+k+'</small><b>'+v+'</b></div>'
const label=(text,second)=>'<div class="strip-title"><b>'+text+'</b><small>'+second+'</small></div>'
export function editionView(app){
 const i=app.settings.model,kit=app.settings.career.garage[i],finish=EDITIONS[i]
 const ready=stars(kit)===3
 const tasks=objectives(i).map(([name,goal],j)=>{
    const ok=kit.badges&(1<<j)
    return '<div class="task-line'+(ok?' claimed':'')+'"><i>'+(ok?'✓':'◇')+'</i><b>'+name+'</b><span>'+goal+'</span></div>'
 }).join('')
 const switchKit=ready?button('fitEdition',kit.paint?'换回原色':'装上涂装','primary',kit.paint?0:1):''
 return '<div class="showpaint" style="--coat:'+finish[5]+'"><small>LIMITED  /  '+CARS[i].english+'</small>'+
    carPic(i,1)+'<h3>'+finish[0]+'</h3><span>'+CARS[i].name+'　'+rankLine(kit)+'</span></div>'+
    label('专属挑战',ready?kit.paint?'已装备':'已获得':'再完成 '+(3-stars(kit))+' 项即可解锁')+
    '<div class="kit-tasks">'+tasks+'</div>'+
    (ready?pair(button('tuning','返回改装'),switchKit):button('tuning','返回改装','primary'))
}
export function tuneView(app){
 const i=app.settings.model,kit=app.settings.career.garage[i],m=tune(i,kit),base=CARS[i],set=EDITIONS[i]
 const stat=(label,k)=>{
   const d=m[k]-base[k]
   return '<div><small>'+label+'</small><b>'+m[k].toFixed(1)+'</b><span class="'+(d<0?'minus':d>0?'plus':'')+'">'+(Math.abs(d)<.01?'原厂':(d>0?'+':'')+d.toFixed(1))+'</span></div>'
 }
 const rows=PARTS.map(({name,choices},slot)=>{
    return '<div class="slot"><strong>'+name+'</strong>'+choices.map(([item,v,a,t],j)=>{
       const ready=permit(kit,slot,j),on=j===kit.loadout[slot]
       const sub=['极速','加速','操控'].map((s,k)=>{
          const d=[v,a,t][k];return d?s+(d>0?'+':'')+d:''
       }).filter(Boolean).join(' ')
       return '<button data-action="part" data-id="'+(slot*3+j)+'" aria-pressed="'+on+'"'+(ready?'':' disabled')+'>'+item+
           '<small>'+(ready?sub||'均衡':(slot?2:1)+' 星解锁')+'</small></button>'
    }).join('')+'</div>'
 }).join('')
 const missions=objectives(i).map(([title,note],j)=>{
   const done=kit.badges&(1<<j)
   return '<div class="task-line'+(done?' claimed':'')+'"><i>'+(done?'✓':'◇')+'</i><b>'+title+'</b><span>'+note+'</span></div>'
 }).join('')
 const can=stars(kit)===3
 const paint=(idx,name,colors)=>'<button data-action="paint" data-id="'+idx+'" aria-pressed="'+(kit.paint===idx)+'"'+(idx&&!can?' disabled':'')+'><i style="--one:'+colors[0]+';--two:'+colors[1]+';--three:'+colors[2]+'"></i>'+name+'</button>'
 return '<div class="spec-top">'+button('edition',carPic(i,kit.paint)+'<em>预览稀有涂装 ›</em>','see-paint')+'<div><strong>'+m.name+' '+rankLine(kit)+'</strong><p>完赛 '+kit.races+'　冠军 '+kit.wins+'　追击 '+kit.links+'</p></div></div>'+
    '<div class="garage-stats">'+stat('极速','speed')+stat('加速','thrust')+stat('操控','grip')+'</div>'+
    '<div class="part-grid">'+rows+'</div>'+
    '<div class="paint-wrap">'+paint(0,'经典原色',base.colors)+paint(1,set[0]+(can?' · 稀有':' · 3 星解锁'),set.slice(1,4))+'</div>'+
    label('专属挑战','每项 1 星 · 正式比赛计入')+
    '<div class="kit-tasks">'+missions+'</div>'+
    '<p class="kit-tip">'+LINKS[i].name+'　'+LINKS[i].hint+'。每台车独立解锁零件和涂装。</p>'+
    button('close','返回车库','primary')
}
function agenda(cup){
 const done=cup?.rounds.length||0
 return '<div class="calendar">'+CUP.map((event,i)=>{
    const route=ROUTES[event.course]
    return '<div class="round '+(done>i?'completed':done===i?'next':'')+'" style="--img:url(&quot;'+asset(route.bg+(event.weather===3?'-winter':'')+'.webp')+'&quot;)">'+
         '<small>ROUND '+pad(i+1)+'</small><b>'+route.title+'</b><span>'+(done>i?'第 '+cup.rounds[i][0]+' 名　+'+pointsFor(cup.rounds[i][0])+' 分':'8 km　'+CLIMATES[event.weather])+'</span></div>'
 }).join('')+'</div>'
}
function standings(cup,names,all=false){
 if(!cup?.rounds.length)return ''
 const ranking=board(cup)
 const rows=ranking.filter(r=>all||r.rank<=3||!r.id||r.id===5)
 return '<div class="leader-list"><table><thead><tr><th>总排名</th><th>车手</th><th>一站</th><th>二站</th><th>三站</th><th>积分</th></tr></thead><tbody>'+rows.map(r=>{
   return '<tr class="'+(!r.id?'driver':r.id===5?'boss':'')+'"><td>'+pad(r.rank)+'</td><td>'+(r.id===0?'你':r.id===5?'夜隼':names?.[r.id]||'车手 '+pad(r.id))+'</td>'+
        [0,1,2].map(n=>'<td>'+(r.places[n]?pointsFor(r.places[n]):'—')+'</td>').join('')+'<td>'+r.points+'</td></tr>'
 }).join('')+'</tbody></table></div>'
}
export function cupView(app,all=false){
 const s=app.settings,c=s.career,cup=c.cup,n=cup?.rounds.length||0
 const model=cup&&n<3?cup.model:s.model
 const table=standings(cup,cup?.names||app.roster,all)
 if(all)return agenda(cup)+table+button('cupBack','返回','secondary')
 const me=n?board(cup).find(r=>!r.id):null
 const info=n===3?'上届第 '+me.rank+' 名 · '+me.points+' 分':n?'当前第 '+me.rank+' 名 · '+me.points+' 分':'三站共 24 km'
 return '<div class="spec-top">'+carPic(model,s.career.garage[model].paint)+'<div><strong>'+CARS[model].name+'</strong><p>'+info+'</p></div></div>'+
    agenda(cup)+label('车手积分榜','总冠军 '+c.titles+'　领奖台 '+c.podiums)+
    (table?table+button('table','查看全部 24 位车手','small-link'):'')+
    '<p class="kit-tip">每站前十依次获得 25、18、15、12、10、8、6、4、2、1 分。同分先比获胜场数，再比三站名次之和、末站名次。首站发车后锁定车型，每站结束自动保存。</p>'+
    button('heat',n===3?'开启下一届':cup?'继续第 '+(n+1)+' 站':'参加锦标赛','primary')
}
function trialInvite(app){
 const a=app.plan
 if(!a)return ''
 const id=app.loan??a.mark
 return '<div class="rematch">'+
       '<div><small>换车试驾　20 秒</small><b>'+a.reason+' · '+km(a.at)+'</b></div>'+
       button('tryCar',carPic(id)+'<span>试驾'+CARS[id].name+'</span>','race-it',id)+button('loans','换车','select-loan')+'</div>'
}
export function loansView(app){
 const a=app.plan
 return '<p>'+a.reason+'　'+km(a.at)+' · 选择赛车直接重跑 20 秒</p><div class="loans">'+CAR_ORDER.filter(i=>i!==a.model).map(i=>
     button('tryCar',carPic(i)+'<span><b>'+CARS[i].name+'</b><small>'+LINKS[i].name+'</small></span>'+icon('next'),'loan-car',i)
   ).join('')+'</div><p class="kit-tip">含未组装车型。满耐久、原厂配置出发，青色幽灵是你上次的路线。试驾不影响纪录、解锁或锦标赛积分。</p>'+button('raceRecord','返回比赛结果')
}
export function trialView(app){
 const g=app.g,q=trialScore(g),i=g.model
 const compare=Math.abs(q.metres)<.5?'距离持平':(q.metres>0?'领先原车 ':'落后原车 ')+Math.abs(q.metres).toFixed(1)+' m'
 const delta=q.rank===0?'持平':(q.rank>0?'上升 ':'下降 ')+Math.abs(q.rank)+' 位'
 return '<div class="spec-top">'+carPic(i)+'<div><small>'+CARS[i].name+'　'+q.elapsed.toFixed(2)+' 秒</small><strong class="'+(q.won?'plus':'')+'">'+compare+'</strong></div></div>'+
    '<div class="results">'+small('试驾里程',Math.round(q.distance)+' m')+small('原车里程',Math.round(q.original)+' m')+small('名次对比',delta)+'</div>'+
    '<p>'+LINKS[i].name+'　'+LINKS[i].hint+'。本次追击 '+g.stats.chases+' 次，击毁 '+g.stats.wrecks+' 辆。</p>'+
    pair(button('tryCar','再跑一次','secondary',i),button('loans','再换一辆','primary'))+
    pair(button('raceRecord','原比赛结果'),button('keepLoan',app.settings.built[i]?'回车库用这辆':'去组装这辆车'))
}
export function raceView(app){
 const g=app.g,s=app.settings,a=g.stats,r=g.road.id,kit=s.career.garage[g.model]
 const crown=app.heatResult
 const next=crown?button('heat',crown.final?'开启下一届':'下一站','primary'):button('go',app.mode==='ghost'?'再战幽灵':'再来一场','primary')
 const title=crown?(crown.final?'锦标赛总排名':'锦标赛 · 第 '+g.heat+' 站'):''
 const award=g.award
 const unlock=award?.prizes.length?'解锁 '+award.prizes.map(name=>name==='稀有涂装'?EDITIONS[g.model][0]:name).join('、'):
    objectives(g.model).find((o,i)=>!(kit.badges&1<<i))?.[1]||'全部专属挑战已完成'
 const stats=[['完赛时间',timer(g.p.finish)],['最高时速',Math.round(a.speed*3.6)+' KM/H'],['追击成功',a.chases+' / '+a.offers],
     ['击杀 / 死亡',a.wrecks+' / '+a.deaths],['最高连杀',a.bestMulti],['击破夜隼',a.aceKills],
     ['收集能量',a.cells],['专属技次数',a.casts[3]],['大招命中',a.special],['漂移加速',a.drifts],['单命最高击杀',a.bestStreak],
     ['金焰喷射',a.goldDrifts],['摧毁障碍',a.broken],['碎片追击',a.ricochets],['最高连破',a.bestChain],['复活次数',a.revives],
     ['完美追击',a.perfect],['追击击毁',a.chaseWrecks]]
 const final=crown?.final,place=final?crown.me.rank:g.p.rank
 const emblem=place<=3?'<div class="podium-stamp" aria-hidden="true">'+icon('cup')+'</div>':''
 const course=ROUTES[r].title+(final?' · 本站第 '+g.p.rank+' 名':'　8.00 KM')
 return '<div class="summary'+(place<=3?' podium-banner':'')+'" data-place="'+place+'"><div><b>'+place+'</b><small> / 24</small><strong>'+g.spec.name+'　'+rankLine(kit)+'</strong></div>'+emblem+carPic(g.model,g.paint)+'</div>'+
    '<div class="item"><b>'+course+'</b><b class="plus">'+(app.record?'新纪录':'最快 '+timer(s.records[r].time))+'</b></div>'+
    (crown?button('table','<span>'+title+'　+'+crown.points+' 分</span><b>总分 '+crown.me.points+'　总排 '+crown.me.rank+'  ›</b>','cup-score'):'')+
    '<div class="prize-line'+(award?.prizes.length?' prize-earned':'')+'"><span>'+((award?.prizes.length)?'挑战达成':'专属挑战')+'</span><b>'+unlock+'</b></div>'+
    trialInvite(app)+
    '<div class="results">'+stats.slice(0,6).map(v=>small(...v)).join('')+'</div>'+
    '<details class="full-stats"><summary>完整战绩　'+(g.p.rank<g.rival.rank?'领先夜隼':'落后夜隼')+'</summary><div class="results">'+stats.slice(6).map(v=>small(...v)).join('')+'</div><div class="outcome"><span>反制 '+a.counters+'　闪避 '+a.dodges+'　格挡 '+a.parries+'</span></div></details>'+
    pair(button('home','返回车库'),next)
}
export function ghostButtons(){
 const rows=ROUTE_ORDER.map(j=>{
   const r=ROUTES[j]
   const a=readGhost(j)
   if(!a)return ''
   return button('hunt','<span>'+r.title+' · '+CARS[a.model].name+'</span><b>'+timer(a.time)+' ›</b>','cup-score',j)
 }).join('')
 return rows?label('挑战个人幽灵','复用当时的天气和车手')+rows:''
}
