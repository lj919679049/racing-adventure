export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export const lerp=(a,b,f)=>a+(b-a)*f
export const ease=x=>(x=clamp(x),x*x*(3-2*x))
export const follow=(a,b,k,t)=>lerp(a,b,1-Math.exp(-k*t))
export const TAU=2*Math.PI
export const STEP=1/120
export const SECTOR=510
export const LENGTH=SECTOR*4
export const COUNT=24
export const pad=n=>String(n).padStart(2,'0')
export function rng(seed=7){return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)}
export function timer(t){
 const v=Math.max(0,Math.floor(t*100+1e-6))
 return pad(Math.floor(v/6000))+':'+pad(Math.floor(v/100)%60)+'.'+pad(v%100)
}
export const asset=name=>globalThis.__RACE_ASSETS__?.[name]||'assets/'+name
export const CARS=[
 {name:'旋风冲锋',english:'CYCLONE MAGNUM',skill:'冲锋龙卷风',move:'TORNADO BREAK',type:'旋风型',tag:'腾空突破',description:'腾空螺旋突进，双股风暴卷飞前车，跨过所有缺口。',colors:['#eff6ff','#1049fc','#f00b2b','#fcdd21','#37e5ff'],speed:62.4,grip:33,thrust:32,cd:26,life:4.75,power:96},
 {name:'飓风音速',english:'HURRICANE SONIC',skill:'音速风刃',move:'SONIC SLICER',type:'急弯型',tag:'风刃连击',description:'两翼连续射出六轮交叉风刃，推开对手，强化过弯。',colors:['#f52c27','#fff8ec','#0d3394','#ffcf39','#ff6043'],speed:60.6,grip:41,thrust:35,cd:23,life:4.85,power:90},
 {name:'新三角箭',english:'NEO-TRIDAGGER ZMC',skill:'烈焰飞墙',move:'BLAZING RIDER',type:'贴壁型',tag:'飞墙强袭',description:'贴着外墙高速飞驰，拖出火焰。落地震开附近的赛车。',colors:['#28344b','#fc4319','#ffc328','#ff8945','#ff9c19'],speed:63.6,grip:31,thrust:30,cd:27,life:4.6,power:101},
 {name:'疾速眼镜蛇',english:'SPIN COBRA',skill:'电光跑法',move:'LIGHTNING SHIFT',type:'闪电型',tag:'闪电穿梭',description:'化作电弧左右穿梭，电流连锁减速前车，自动吸取能量。',colors:['#13a8fb','#f3ffff','#0b2861','#dcff27','#2dfff0'],speed:60.2,grip:43,thrust:38,cd:22,life:4.4,power:92},
 {name:'蜘蛛王',english:'BEAK SPIDER',skill:'真空蜘蛛网',move:'PHANTOM WEB',type:'控场型',tag:'蛛网束缚',description:'张开真空蛛网，缠住前方赛车，切开障碍并加速追击。',colors:['#171927','#eb1429','#fafcff','#ef3859','#fa4fa6'],speed:61.6,grip:36,thrust:35,cd:26,life:5.15,power:88},
 {name:'巨无霸',english:'BROCKEN GIGANT',skill:'重锤震地',move:'GIGANT CRUSH',type:'重装型',tag:'重装碾压',description:'升空后重砸赛道，连续三次震飞对手。重装护盾免疫撞击。',colors:['#582eaf','#ffc62e','#221b42','#9eec34','#b47aff'],speed:62.8,grip:32,thrust:29,cd:28,life:5.5,power:89}
]
export const SKILLS=[
 {key:'Shift',short:'1',id:'boost',name:'氮气加速',tone:'#50f5ff',cd:7.5,life:1.91,desc:'短时加速，可撞碎路障和撞开对手。'},
 {key:'E',short:'2',id:'pulse',name:'脉冲冲击',tone:'#ff965a',cd:9,life:.68,desc:'放出向外扩散的冲击波，推开附近的对手。'},
 {key:'Q',short:'3',id:'slip',name:'磁力护航',tone:'#be9cff',cd:12,life:3.9,desc:'开启能量护盾，抵挡碰撞，悬浮通过断桥并吸引能量。'}
]
export const WORLDS=[
 {title:'蔚蓝海湾',bg:'coast',id:'BAY',tint:'#37e2ff',air:0xa9ddf4,ambient:0xfffbf8,key:0xfff5de,sky:0xbfecff,
  chapters:['港湾起跑线','蓝潮大桥','摩天轮弯道','临海隧道'],intro:'海湾大桥 · 高速长弯'},
 {title:'赤岩峡谷',bg:'mesa',id:'MESA',tint:'#ff9642',air:0xf7ae87,ambient:0xffddc8,key:0xffc375,sky:0xffb88a,
  chapters:['赤砂长坡','风蚀之环','飞越峡谷','落日之门'],intro:'峡谷飞桥 · 连续跳台'},
 {title:'霓虹夜城',bg:'midnight',id:'NIGHT',tint:'#eb75ff',air:0x423677,ambient:0xb6bdfa,key:0x9addff,sky:0x152057,
  chapters:['星河湾区','幻彩隧道','夜幕回旋','终极直道'],intro:'霓虹高架 · 终夜冲刺'}
]
export const ROUTES=[{title:'全境大奖赛',worlds:[0,1,2],intro:'从海湾到夜城 · 12 个赛段'},...WORLDS.map((v,i)=>({...v,worlds:[i]}))]
export const NAMES=['疾风','环海','白夜','银线','极光','蓝焰','深潜','逆鳞','野火','急流','闪点','星火','空速','飞羽','凌空','雷驰','铁壁','风切','暮光','流星','雪隼','余烬','追日']
export const BIG_KEY='F'
export const CUT_TIME=1.22
