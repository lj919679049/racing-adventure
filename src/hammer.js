import * as T from 'three'
import {Parts,meshes,slab,PI2} from './mesh.js'
import {clamp,ease,TAU} from './data.js'

const iron=0x212634,dark=0x0e111c,steel=0xafc6d6,red=0xcc1513,brass=0xf9a823,yellow=0xffce38
let stock
// Each moving joint has a shared set of finishes. Origin is the strike
// plate so the piston can be telescoped independently of the rocker arm.
function press(){
 if(stock)return stock
 const b=new Parts()
 const cut=([x,y,k])=>slab([[-x+k,-y],[x-k,-y],[x,-y+k],[x,y-k],[x-k,y],[-x+k,y],[-x,y-k],[-x,-y+k]],.91,.029)
 const deck=cut([.739,.946,.214]),core=cut([.62,.846,.231])
 const tier=(shape,m,col,y,h)=>b.add(shape,m,col,0,y,0,1,1,h/.91,-PI2)
 tier(deck,'trim',iron,.015,.237)
 tier(deck,'bright',0xff4c0c,.247,.058)
 tier(deck,'trim',0x738195,.305,.128)
 tier(core,'matte',dark,.432,.465)
 tier(core,'paint',red,.751,.326)
 tier(core,'trim',0x3f4b66,1.084,.067)
 for(const dir of [-1,1]){
    b.add('box','paint',brass,0,.586,dir*.874,.856,.295,.08)
    for(let i=-1;i<=1;i++)b.add('box','matte',dark,i*.245,.591,dir*.923,.122,.339,.018,0,0,-.44)
    b.add('box','trim',iron,dir*.61,.761,0,.09,.602,1.02)
    for(let i=-2;i<=2;i++){
       b.add('box','trim',steel,dir*.656,.774,.185*i,.04,.44,.057)
       b.add('box','bright',0xff6712,dir*.649,.763,.193*i,.006,.261,.146)
    }
    for(const x of [-1,1]){
       b.add('hex','trim',steel,.446*x,.699,.62*dir,.153,.861,.155)
       b.add('hex','trim',iron,.446*x,1.127,.62*dir,.188,.132,.188)
       b.add('hex','trim',steel,.446*x,1.2,.62*dir,.104,.047,.104)
       b.add('box','paint',red,x*.526,.528,.703*dir,.193,.482,.243,0,x*dir*.57)
    }
 }
 for(const [r,y,h,c] of [[.821,1.172,.108,dark],[.762,1.24,.142,brass],[.711,1.36,.121,iron],[.593,1.45,.14,steel]])b.add('cylinder','trim',c,0,y,0,r,h,r)
 b.add('cylinder','bright',0xff7013,0,1.215,0,.791,.07,.791)
 const pad=b.build()
 b.add('cylinder','trim',steel,0,.499,0,.351,1,.351)
 for(const side of [-1,1])b.add('post','trim',0x6b7d8b,side*.323,.5,0,.071,.982,.071)
 const piston=b.build()
 for(const [r,y,h,c] of [[.772,0,.166,iron],[.708,.162,.246,red],[.687,.337,.115,steel],[.629,.468,.194,iron],[.738,.582,.089,yellow],[.823,.722,.224,iron],[.632,.889,.136,red]]){
   b.add('cylinder',c===red?'paint':'trim',c,0,y,0,r,h,r)
 }
 for(let i=0;i<8;i++){
    const a=TAU*i/8
    b.add('box','bright',0xffba21,.34*Math.cos(a),.147,.34*Math.sin(a),.092,.167,.076,0,-a)
    b.add('hex','trim',steel,.213*Math.cos(a),.971,.213*Math.sin(a),.064,.049,.064)
 }
 b.add('cylinder','bright',0xff5416,0,.962,0,.244,.04,.244)
 const collar=b.build()
 const link=(shape,c,y,h,z,d)=>b.add(shape,'trim',c,.5,y,z,1,h,d)
 link('box',dark,0,.25,0,.465)
 link('box',red,.156,.13,0,.473)
 for(const s of [-1,1]){
    link('box',steel,-.112,.063,s*.203,.098)
    link('box',brass,.047,.055,s*.241,.022)
    b.add('cylinder','trim',iron,.949,.038,s*.281,.183,.176,.39,PI2)
    b.add('hex','trim',steel,.949,.038,s*.384,.083,.067,.18,PI2)
 }
 const arm=b.build()
 stock={pad,piston,collar,arm}
 return stock
}
export function mountPress(car,mat){
 const group=new T.Group(),geo=press()
 const rams=[]
 for(const side of [-1,1]){
    const rig=new T.Group(),parts={}
    for(const [name,geometry] of Object.entries(geo)){
       parts[name]=meshes(geometry,mat);rig.add(parts[name])
    }
    rig.scale.x=side
    group.add(rig);rams.push({...parts,rig,side})
 }
 group.visible=false;car.add(group)
 car.userData.press={group,rams}
}
// Pose follows the same clock as the tyres' lift. The strike plates
// bottom out at 0.59, 2.28, 3.97s. A short rebound exposes the chrome rod.
export function ramPose(t){
 const cycle=t%1.69
 const lift=t<5.07?ease(cycle/.268)*ease((.587-cycle)/.126):0
 const after=cycle-.59
 const hit=t<5.07&&after>=0?ease((.53-after)/.46):0
 return {lift,hit,cycle,after}
}
export function pressPose(car,reach=0,lift=0,hit=0,cut=false){
 const press=car.userData.press
 if(!press)return
 press.group.visible=reach>.012
 if(!press.group.visible)return
 for(const h of press.rams){
    const scale=cut?.677:1
    h.rig.position.set(h.side*.854,.655,.086)
    h.rig.scale.set(h.side*scale,scale,scale).multiplyScalar(.3+.7*reach)
    const extend=(cut?2.06:2.16)+lift*.193+hit*.194
    const sole=(-.508+.974*lift-.238*hit)+(cut?.48:0)
    const end=1.36+lift*.983-.197*hit
    const dx=extend-.064,dy=end-.267
    h.arm.position.set(.062,.204,-.061)
    h.arm.rotation.z=Math.atan2(dy,dx)
    h.arm.scale.set(Math.hypot(dx,dy),1,1)
    h.collar.position.set(extend,end-.441,-.062)
    h.pad.position.set(extend,sole,-.062)
    h.pad.rotation.set(.055*lift,0,-.127*lift)
    h.piston.position.set(extend,sole+1.37,-.062)
    h.piston.scale.y=Math.max(.049,end-.356-sole-1.37)
    h.rig.rotation.y=.117+.211*lift
 }
}
export function drivePress(car,g){
 if(!car.userData.press)return
 if(g.powers[3].active){
    const t=g.time-g.special.at,{lift,hit}=ramPose(t)
    pressPose(car,ease((t+.16)/.34)*ease(g.powers[3].active/.464),lift,hit)
 }else if(g.link.running){
    const l=g.link
    pressPose(car,ease(l.age/.18)*ease(l.left/.362),ease(g.p.h/2.6),l.landed?ease((l.landAt+.36-l.age)/.31):0)
 }else pressPose(car)
}
const ember=0xff570a,hot=0xffd244
const hsh=i=>Math.abs(Math.sin(i*52.183)*27781.61)%1
export function engineFX(f,g,t,fade){
 const p=f.pool,q=g.p,{lift,hit}=ramPose(t)
 p.at(g.road.frame(q.s),q.x,q.h)
 for(const side of [-1,1]){
    const x=side*(2.997+.16*lift)
    p.put('glare',ember,x,.537+.941*lift,-.36,2.74*fade,1.56*fade,1)
    p.put('glare',0xff8a0c,x,2.624+lift*.948,-.4,1.53*fade,1.28*fade,1)
    p.put('glare',0xff3712,side*.501,.369,1.862,1.01*fade,.94*fade,1)
    // Show the striking surfaces and a pulsing heat stain as they descend.
    p.at(g.road.frame(q.s),q.x,.032)
    const width=(2.12+2.7*lift+1.84*hit)*fade
    p.put('glare',ember,x,.08,-.381,width*1.279,width*1.402,1,-PI2)
    p.put('soft',hot,x,.13,-.381,width,1.41*width,1,-PI2)
    p.at(g.road.frame(q.s),q.x,q.h)
    for(let k=0;k<(f.eco?9:26);k++){
       const seed=hsh(k*side+81),z=(t*(1.65+seed)+.561*k)%1
       const w=.041*(1-z)*fade
       const a=seed*TAU
       p.put('core',k%3?ember:hot,x+.62*Math.cos(a)+side*z*(.7+1.6*seed),
         .32+.937*lift+z*(.124+seed*1.76)+.131*Math.sin(a),.39+z*(5.63+seed*3.54),
         w,w*.88,.082+fade*.669*(1-z),-.128,.277*side)
    }
 }
}
// A fast moving fracture front and a slower curling dust berm. Both hug
// the road as it turns. The physical fragments are handled by Damage.
export function shockFront(f,g,e,a){
 const p=f.pool
 const life=1-ease((a-.243)/.44)
 if(life<.01)return
 const d=ease(a/.316)*62,base=e.s+d
 const cx=e.x*(1-ease(a/.316))
 const width=g.road.at(base).w
 const line=[]
 for(let i=-26;i<=26;i++){
    const x=i/26,s=base-6.4*x*x+.96*hsh(i+76)
    const y=clamp(cx+x*12,-width,width)
    const pt=f.point(s,y,.113)
    pt.a=life*(1-x*x)
    line.push(pt)
    if(i%2!==0)continue
    const heat=.36+hsh(i+115)
    const h=(.84+1.95*heat)*life
    p.at(g.road.frame(s),y,.084)
    p.put('glare',i%6?ember:hot,0,.093,0,1.77*h,.94*h,1)
    p.put('soft',ember,0,.086,1.741,1.71*h,6*h,1,-PI2)
    if(i%4===0||!f.eco){
       const angle=TAU*hsh(75+i)
       p.put('smoke',i%4?0xa97755:0x635346,.531*Math.sin(angle),.561*h,-.42+Math.sin(3*a+angle),h*1.91,h*1.77,1)
       p.put('smoke',0x987056,-.41*Math.cos(angle),.84*h,.82,h*2.6,h*1.37,1)
    }
    for(let k=0;k<(f.eco?2:5);k++){
       const seed=hsh(k+i*354+88),r=(a*(6.3+seed)+seed)%1
       const x=(hsh(11+k*54+i)-.513)*3
       const pt=.028+.056*seed
       p.put('core',k%3?hot:0xff4b06,x*r,(.77+seed*2.43)*r*h,.126+1.71*r,
          pt,2.26*(1-r)*life,pt,.61,0,-x*.37)
    }
 }
 f.light.line(line,.63,ember,life,false);f.light.line(line,.172,0xffeca3,life,false)
 fissures(f,g,e,a,life)
}

// Charred lips on either side of an irregular break. Each fork is seeded
// by its position in the road, so nothing crawls as the head advances.
function fissures(f,g,e,t,life){
 const limit=ease(t/.316)*62,lanes=f.eco?5:7
 const edge=(pts,w,heat)=>{
   f.ink.line(pts,w*1.62,0x191018,.96)
   f.ink.line(pts,w,0x471814,.88)
   f.light.line(pts,w*.364,0xff5008,heat)
   if(heat>.56)f.light.line(pts,w*.128,0xffdc85,heat*.86)
 }
 for(let i=0;i<lanes;i++){
    const z=2*i/(lanes-1)-1,pts=[]
    const start=1.61*hsh(29+i)
    const count=f.eco?37:62
    for(let n=0;n<count;n++){
       const seed=i*1143+n+e.s
       const d=start+n*61/count+.52*hsh(seed+7)
       if(d>limit)break
       const s=e.s+d,frame=g.road.at(s)
       const spine=e.x*(1-ease(d/16))+z*(2.6+8.7*ease(d/17))
       const x=clamp(spine+(hsh(seed)-.5)*2.37+.751*Math.sin(.57*d+i*5),-frame.w,frame.w)
       const v=f.point(s,x,.064)
       v.a=life*(.18+.769*hsh(seed+42))*(.61+.39*ease((d-limit+24)/21))
       pts.push(v)
       if(hsh(seed+13)>.688){
          const side=hsh(seed+49)>.5?-1:1
          const split=[v]
          for(let j=1;j<5;j++){
             const a=side*j*(.672+hsh(seed+8)*.58)
             const tw=f.point(s+.44*j+hsh(seed+j),x+a,.068)
             tw.a=(1-j*.168)*life
             split.push(tw)
          }
          edge(split,.192+.163*hsh(seed+103),.656)
       }
    }
    edge(pts,.44+.299*hsh(i+59),.811+.139*hsh(i))
 }
}
