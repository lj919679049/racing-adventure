export const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n))
export const lerp=(a,b,f)=>a+(b-a)*f
export const ease=x=>(x=clamp(x),x*x*(3-2*x))
export const follow=(a,b,k,t)=>lerp(a,b,1-Math.exp(-k*t))
export const TAU=2*Math.PI
export const STEP=1/120
export const SECTOR=500
export const LENGTH=SECTOR*4
export const COUNT=24
export const pad=n=>String(n).padStart(2,'0')
export function rng(seed=7){
 const next=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 next.read=()=>seed>>>0
 next.restore=n=>{seed=n>>>0}
 return next
}
export function timer(t){
 const v=Math.max(0,Math.floor(t*100+1e-6))
 return pad(Math.floor(v/6000))+':'+pad(Math.floor(v/100)%60)+'.'+pad(v%100)
}
export const asset=name=>globalThis.__RACE_ASSETS__?.[name]||'assets/'+name
export const CARS=[
 {name:'旋风冲锋',english:'CYCLONE MAGNUM',skill:'冲锋龙卷风',move:'TORNADO BREAK',type:'旋风型',tag:'腾空突破',description:'加速冲上风眼，卷起车群并掀飞路障。后方气壁阻挡追兵，直至主招结束。',colors:['#f2f6ff','#133bb7','#e3181b','#82cf28','#37e5ff'],speed:62.4,grip:33,thrust:32,cd:26,life:4.75,power:125},
 {name:'飓风音速',english:'HURRICANE SONIC',skill:'音速风刃',move:'SONIC SLICER',type:'急弯型',tag:'超音速突防',description:'加力喷射突破音障，六道激波掀翻两侧赛车，击碎正前方的车阵。',colors:['#dc141d','#fffafa','#075244','#ffcf29','#ff6043'],speed:60.6,grip:41,thrust:35,cd:23,life:4.85,power:90},
 {name:'新三角箭',english:'NEO-TRIDAGGER ZMC',skill:'烈焰飞墙',move:'BLAZING RIDER',type:'贴壁型',tag:'飞墙强袭',description:'贴壁疾行，沿护栏引燃车阵。落地时炸碎前方路障。',colors:['#212737','#f7440f','#ffc328','#c61f1a','#ff9c19'],speed:63.6,grip:31,thrust:30,cd:27,life:4.6,power:101},
 {name:'疾速眼镜蛇',english:'SPIN COBRA',skill:'电光跑法',move:'LIGHTNING SHIFT',type:'闪电型',tag:'闪电穿梭',description:'闪电穿梭，连锁电击让前车失速，过载摧毁机械障碍。',colors:['#0d4ac2','#ffbd14','#e4411c','#e3e8ef','#2dfff0'],speed:60.2,grip:43,thrust:38,cd:22,life:4.4,power:92},
 {name:'蜘蛛王',english:'BEAK SPIDER',skill:'真空蜘蛛网',move:'PHANTOM WEB',type:'控场型',tag:'蛛网束缚',description:'蛛丝收拢，将前车拖向网心。拉紧的钢丝切开路障。',colors:['#11151c','#d9061c','#cadfec','#d81014','#fa4fa6'],speed:61.6,grip:36,thrust:35,cd:26,life:5.15,power:88},
 {name:'巨无霸',english:'BROCKEN GIGANT',skill:'重锤震地',move:'GIGANT CRUSH',type:'重装型',tag:'重装碾压',description:'液压双锤连续三次砸地，碾碎近车，掀起路面追击前车。',colors:['#d52219','#ffc62e','#231a20','#ffd01c','#ff8018'],speed:62.8,grip:32,thrust:29,cd:28,life:5.5,power:89},
 {name:'神剑号',english:'DIOSPADA',skill:'死亡之舞',move:'DANCE OF DEATH',type:'强袭型',tag:'五刃突刺',description:'五刃展开突刺，卷起赤色旋风，绞碎近身赛车和机械障碍。',colors:['#d4151f','#11121c','#fff5e9','#f6f5ef','#ff425b'],speed:63.2,grip:37,thrust:33,cd:29,life:5.15,power:96},
 {name:'铁狼号',english:'BERGKAISER',skill:'合体气流',move:'SLIPSTREAM UNION',type:'编队型',tag:'狼群合流',description:'召唤双翼僚车，三股金色气流汇合。排开车群，击穿路障。',colors:['#12121c','#e2a32e','#ffdf85','#efb825','#ffcc57'],speed:64,grip:35,thrust:32,cd:27,life:5.6,power:99}
]
// Presentation order is independent of save keys, artwork IDs and race powers.
export const CAR_ORDER=[0,6,7,1,2,3,4,5]
export const carNumber=id=>pad(CAR_ORDER.indexOf(id)+1)
export const ROUTE_ORDER=[0,4,1,2,3]
export const ORIGINS=['日本','日本','日本','日本','日本','德国','意大利','德国']
export const BADGES=['CYCLONE','SONIC','ZMC','COBRA','SPIDER','GIGANT','DIOSPADA','BERGKAISER']
export const SKILLS=[
 {key:'Shift',short:'1',id:'boost',name:'氮气加速',tone:'#50f5ff',cd:7.5,life:1.91,desc:'短时加速，可撞碎路障和撞开对手。'},
 {key:'Q',short:'3',id:'slip',name:'磁力护航',tone:'#be9cff',cd:12,life:3.9,desc:'开启能量护盾，抵挡碰撞，悬浮通过断桥并吸引能量。'}
]
// The optional X weapon owns slot 2. Q and F retain their established
// number shortcuts and their original progress/cooldown indices.
export const skillSlots=(id,weapon=null)=>[SKILLS[0],weapon,SKILLS[1],CARS[id]]
export const WORLDS=[
 {title:'蔚蓝海湾',bg:'coast',id:'BAY',tint:'#37e2ff',air:0xa9ddf4,ambient:0xfffbf8,key:0xfff5de,sky:0xbfecff,
  chapters:['港湾起跑线','蓝潮大桥','摩天轮弯道','临海隧道'],intro:'海湾大桥 · 高速长弯'},
 {title:'赤岩峡谷',bg:'mesa',id:'MESA',tint:'#ff9642',air:0xf7ae87,ambient:0xffddc8,key:0xffc375,sky:0xffb88a,
  chapters:['赤砂长坡','风蚀之环','飞越峡谷','落日之门'],intro:'峡谷飞桥 · 连续跳台'},
 {title:'霓虹夜城',bg:'midnight',id:'NIGHT',tint:'#eb75ff',air:0x423677,ambient:0xb6bdfa,key:0x9addff,sky:0x152057,
  chapters:['星河湾区','幻彩隧道','夜幕回旋','终极直道'],intro:'霓虹高架 · 终夜冲刺'},
 {title:'日落港城',bg:'marina',id:'PALMA',tint:'#ff9b6e',air:0xf8b194,ambient:0xffe6cb,key:0xffc786,sky:0xf9965b,
  chapters:['棕榈大道','跨海公路','游艇码头','滨海酒店街'],intro:'棕榈海岸 · 从落日到蓝调时刻'}
]
export const ROUTES=[{title:'全境大奖赛',worlds:[0,1,3,2],intro:'海湾、峡谷、港城、夜城 · 16 段'},...WORLDS.map((v,i)=>({...v,worlds:[i,i,i,i]}))]
export const LAP_GROUPS=[
 ['海湾','外岛','海崖','港口'],
 ['赤岩','风谷','熔丘','台地'],
 ['夜城','北环','星港','中城'],
 ['西岸','群岛','南湾','东港']
]
export const DISTANCE=LENGTH*4
export const NAMES=['疾风','环海','白夜','银线','极光','蓝焰','深潜','逆鳞','野火','急流','闪点','星火','空速','飞羽','凌空','雷驰','铁壁','风切','暮光','流星','雪隼','余烬','追日']
export const BIG_KEY='F'
export const CUT_TIME=1.22
