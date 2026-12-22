import * as T from 'three'
import {spear} from './maneuvers.js'
import {CARS,BADGES,TAU,carNumber,lerp,clamp} from './data.js'
import {radius,track,axles,PANEL_X,WING_H,WING_Z,SHELL_H} from './mounts.js'
import {Parts,span,slab,meshes,texture,radial,PI2} from './mesh.js'

const graphite=0x161d2b, carbon=0x0b1119,alloy=0xb6cbdc, black=0x060913
const bolts=0xe7f2fd
const width=[1.03,.99,.955,1.015,1.02,1.085,.991,1.012]
export const tyreRadius=i=>radius[i]
const smoothMat=(o={})=>new T.MeshStandardMaterial({vertexColors:true,side:T.FrontSide,...o})
export function finishes(studio){
 return {
    paint:studio?new T.MeshPhysicalMaterial({vertexColors:true,metalness:.22,roughness:.23,clearcoat:.94,clearcoatRoughness:.14,envMapIntensity:1.27}):smoothMat({metalness:.18,roughness:.31,envMapIntensity:1.08}),
    glass:smoothMat({metalness:.54,roughness:.097,envMapIntensity:1.5}),
    matte:smoothMat({metalness:.19,roughness:.6}),
    bright:new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}),
    trim:smoothMat({roughness:.28,metalness:.73,envMapIntensity:1.51}),
    stripe:smoothMat({roughness:.29,metalness:.19,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}),
    lite:new T.MeshStandardMaterial({roughness:.36,metalness:.15,vertexColors:true,envMapIntensity:1.05,side:T.DoubleSide})
 }
}
// Each loft row gives longitudinal station, centre, half width, sill, crown.
function coach(rows,roof=.73){
 return span(rows,([z,c,w,lo,hi])=>{
   const h=hi-lo
   return [[c+w*.85,lo,z],[c+w,lo+h*.19,z],[c+w,hi-h*.29,z],[c+w*.92,hi-h*.115,z],[c+w*roof,hi-h*.034,z],
     [c+w*roof*.77,hi,z],[c,hi+h*.009,z],[c-w*roof*.77,hi,z],[c-w*roof,hi-h*.034,z],[c-w*.92,hi-h*.115,z],
     [c-w,hi-h*.29,z],[c-w,lo+h*.19,z],[c-w*.85,lo,z]]
 })
}
function foil(b,rows,offset,half,color,layer=.009){
  const xAt=(v,i)=>Array.isArray(v)?v[i]:v
  b.add(span(rows,([z,c,w,l,h],i)=>{
    const center=xAt(offset,i),a=xAt(half,i)
    return [1,0,-1].map(r=>{
      const f=clamp(center+a*r,-.928,.928)
      const f0=Math.abs(f)
      const drop=(Math.min(.009,f0*.016)+Math.max(0,f0-.56)*.2+Math.max(0,f0-.73)*.25)
      return [c+w*f,h+layer+(.009-drop)*(h-l),z]
    })
  },false),'stripe',color)
}
function fairing(b,points,y,thick,col,bevel=.018,material='paint'){
 const g=slab(points.map(([x,z])=>[x,-z]),thick,bevel)
 b.add(g,material,col,0,y,0,1,1,1,-PI2)
}
function mark(b,material,color,coords){
 const rows=[]
 for(const [x,y,z,w] of coords)rows.push([x,y,z,w])
 b.add(span(rows,([x,y,z,w])=>[[x+w,y,z],[x-w,y,z]],false),material,color)
}
const bodyRows=[
 [[-1.91,0,.18,.25,.43],[-1.6,0,.42,.27,.52],[-1.12,0,.47,.22,.64],[-.54,0,.55,.21,.7],[.22,0,.64,.19,.83],[.88,0,.55,.26,.78],[1.55,0,.61,.23,.59],[1.78,0,.47,.28,.53]],
 [[-1.84,0,.44,.25,.43],[-1.52,0,.5,.26,.53],[-1.21,0,.48,.24,.67],[-.5,0,.56,.25,.77],[.19,0,.62,.19,.85],[.83,0,.6,.26,.86],[1.33,0,.64,.23,.71],[1.71,0,.53,.28,.53]],
 [[-2.04,0,.06,.27,.37],[-1.63,0,.26,.23,.47],[-.98,0,.46,.22,.6],[-.73,0,.51,.21,.63],[.17,0,.61,.21,.79],[.83,0,.57,.25,.84],[1.31,0,.53,.25,.73],[1.83,0,.46,.28,.54]],
 [[-1.91,0,.29,.25,.4],[-1.56,0,.41,.19,.51],[-1.19,0,.53,.25,.66],[-.58,0,.5,.17,.69],[.08,0,.48,.2,.74],[.74,0,.57,.3,.78],[1.43,0,.63,.22,.63],[1.8,0,.43,.29,.55]],
 [[-1.99,0,.11,.23,.41],[-1.61,0,.32,.29,.58],[-1.27,0,.49,.26,.64],[-.66,0,.58,.19,.76],[.28,0,.59,.19,.77],[.96,0,.52,.3,.85],[1.34,0,.67,.26,.66],[1.8,0,.42,.26,.57]],
 [[-1.78,0,.72,.21,.55],[-1.55,0,.69,.19,.65],[-1.02,0,.72,.22,.76],[-.45,0,.71,.19,.92],[.29,0,.66,.22,.99],[.82,0,.7,.3,.87],[1.42,0,.7,.2,.73],[1.9,0,.64,.22,.66]],
 [[-2.04,0,.178,.285,.392],[-1.73,0,.33,.27,.528],[-1.34,0,.422,.24,.579],[-.78,0,.474,.24,.649],[-.18,0,.497,.27,.778],[.611,0,.631,.23,.899],[1.28,0,.72,.26,.751],[1.83,0,.6,.24,.635]],
 [[-1.98,0,.41,.211,.46],[-1.62,0,.48,.245,.512],[-1.15,-.025,.55,.22,.619],[-.67,-.073,.59,.225,.722],[.11,-.102,.72,.249,.826],[.716,-.08,.79,.217,.836],[1.243,0,.72,.25,.67],[1.816,0,.59,.237,.558]]
]

function wheel(i,low=false){
  const b=new Parts(),c=CARS[i].colors
  const r=radius[i],w=i===5?.443:.39
  if(low)b.materialOverride='lite'
  function disc(st,mat,col,x,rad,dep){b.add(st,mat,col,x,0,0,rad*2,dep,rad*2,0,0,PI2)}
  disc(low?'post':'cylinder','matte',0x10131c,0,r,w*.93)
  disc(low?'post':'cylinder','matte',0x191b23,0,r*.94,w)
  if(!low){
    for(const x of [-w*.32,0,w*.32])disc('cylinder','matte',0x23252b,x,r*1.004,.018)
    for(let j=0;j<28;j++){
      const a=j*TAU/28
      b.add('box','matte',0x15191e,0,Math.cos(a)*r,Math.sin(a)*r,w*.87,.006,.016,a,0,0)
    }
  }
  const end=w*.5
  disc(low?'post':'cylinder','trim',alloy,end,.72*r,.027)
  disc(low?'post':'cylinder','matte',low?c[3]:black,end+.014,.63*r,.029)
  if(!low){
    disc('cylinder','trim',0x485064,end+.032,.46*r,.012)
    disc('cylinder','matte',black,end+.04,.4*r,.01)
    b.add('rim','paint',c[3],end+.039,0,0,1.35*r,1.35*r,1.35*r,0,PI2)
    b.add('wire','trim',bolts,end+.052,0,0,1.29*r,1.29*r,1.29*r,0,PI2)
    const n=[5,6,3,5,6,4,7,5][i]
    for(let j=0;j<n;j++){
      const a=j*TAU/n
      b.add('box','paint',c[3],end+.048,Math.cos(a)*r*.36,Math.sin(a)*r*.36,.055,r*.56,r*(i===2?.27:.15),a+.18)
      b.add('box','trim',alloy,end+.079,Math.cos(a)*r*.41,Math.sin(a)*r*.41,.008,r*.4,r*.03,a+.18)
    }
    disc('cylinder','paint',c[3],end+.063,.24*r,.07)
    disc('hex','trim',bolts,end+.101,.15*r,.029)
    disc('hex','matte',graphite,end+.12,.082*r,.01)
  }
  return b.build()
}
function roller(b,side,z,x,h,col,low){
 const pos=side*x
 const bearing=(type,mat,color,y,r,d)=>b.add(type,mat,color,pos,y,z,r,d,r)
 bearing(low?'post':'cylinder','matte',graphite,h,.338,.11)
 bearing(low?'post':'cylinder','paint',col,h+.029,.32,.1)
 if(low)return
 bearing('cylinder','trim',alloy,h+.096,.266,.031)
 bearing('cylinder','matte',carbon,h+.12,.199,.018)
 bearing('cylinder','paint',col,h+.14,.144,.027)
 bearing('hex','trim',bolts,h+.17,.079,.05)
 bearing('hex','matte',graphite,h+.2,.04,.013)
 b.add('ring','matte',carbon,pos,h+.055,z,.314,.314,.314,PI2)
 for(let k=0;k<6;k++){
    const a=TAU*k/6
    b.add('box','trim',0x8da1b8,pos+Math.cos(a)*.092,h+.141,z+Math.sin(a)*.092,.063,.011,.033,0,-a)
 }
}
function chassis(b,i,c,low,guards){
  const wide=width[i]
  b.add('box','matte',graphite,0,.194,.04,1.53,.204,3.49)
  if(!low){
    // Separate open battery cradle, bus bars, gearbox covers and screw posts.
    for(const side of [-1,1]){
      const x=side*.253
      b.add('box','matte',carbon,x,.306,-.237,.405,.024,1.426)
      for(const j of [-1,1]){
        b.add('box','trim',0x956331,x,.345,-.237+j*.66,.197,.083,.051)
        b.add('box','trim',0xdfb258,x,.385,-.237+j*.659,.103,.026,.052)
        b.add('box','matte',0x364157,side*.682,.35,1.142*j,.136,.189,.51)
        for(let k=0;k<4;k++)b.add('box','matte',carbon,side*.685,.447,1.142*j+(k-1.5)*.117,.139,.027,.042)
      }
      b.add('box','matte',0x495666,side*.515,.355,-.249,.064,.161,1.443)
      b.add('box','trim',0x8a95a2,side*.712,.354,-.196,.038,.113,1.297)
      for(let j=0;j<6;j++)b.add('box','matte',0x323d50,x,.332,-.723+j*.198,.402,.051,.031)
      for(const z of [-1.561,-.667,.304,1.542]){
        b.add('post','matte',0x2f3b4d,side*.625,.371,z,.201,.163,.201)
        b.add('hex','trim',bolts,side*.625,.456,z,.116,.028,.116)
      }
    }
    b.add('box','matte',graphite,0,.361,.726,1.144,.13,.491)
    b.add('box','matte',0x495563,0,.391,-.251,.055,.169,1.429)
    for(const z of [-1.173,1.213]){
      b.add('box','matte',0x354352,0,.351,z,1.261,.116,.433)
      for(let k=-3;k<=3;k++)b.add('box','matte',carbon,k*.136,.409,z,.081,.027,.336)
    }
    for(const x of [-.354,.354])b.add('box','paint',c[3],x,.415,-1.553,.313,.078,.097)
  }
  b.add('box','trim',0x334356,0,.152,.12,1.62,.13,3.2)
  b.add('box','paint',i===4?c[1]:graphite,0,.232,0,2.29,.14,1.36)
  for(const side of [-1,1]){
    for(const front of [-1,1]){
      const z=front*(front<0?2.03:1.98)
      const x=wide*1.245
      b.add('box','matte',carbon,0,.227,z,2.21,.086,.176)
      b.add('box','trim',0x677782,0,.245,z,.91,.061,.212)
      b.connect('box','matte',0x202436,[side*.38,.232,1.46*front],[side*x,.24,z],.19,.109)
      b.connect('box','matte',0x1a202c,[side*.78,.232,1.52*front],[side*x,.245,z],.093,.135)
      b.connect('box','matte',graphite,[side*.93,.227,z],[side*x,.24,z-.046*front],.22,.117)
      if(!low){
        for(let j=0;j<4;j++){
          b.add('hex','trim',bolts,(.16+.24*j)*side,.284,z,.072,.042,.072)
          b.add('cylinder','matte',black,(.16+.24*j)*side,.315,z,.034,.022,.034)
        }
        for(let j=0;j<3;j++)b.add('box','paint',c[3],side*(.53+.15*j),.237,z+front*.095,.078,.079,.013,0,0,-.37)
      }
      roller(guards,side,z,x,.324,i===6?'#143bff':c[3],low)
    }
    b.add('box','matte',carbon,side*1.106,.247,.065,.298,.15,1.17)
    b.add('box','paint',c[1],side*1.14,.364,.04,.19,.094,1.12)
    if(!low){
      for(let j=0;j<5;j++)
        b.add('box','matte',graphite,side*1.244,.35,-.41+j*.21,.085,.168,.075,-.3)
      b.add('box','trim',alloy,side*.89,.335,.03,.068,.081,1.57)
      for(const z of [-1.92,1.83]){
        b.add('box','matte',carbon,side*.65,.243,z,.16,.21,.39)
        b.add('box','paint',c[1],side*.65,.31,z,.104,.095,.41)
      }
    }
  }
  for(let j=-3;j<=3;j++)
    b.add('box','matte',graphite,j*.184,.223,1.8,.04,.226,.54,.27)
}
function canopy(b,i,c,low){
  const shift=[.02,-.06,.1,.05,.21,.26,.256,-.06][i],w=[.414,.441,.366,.409,.399,.481,.373,.45][i],h=[1.073,1.044,1.127,1.08,1.12,1.21,1.067,1.125][i]
  const rows=[[-.86,0,.24,.62,.67],[-.62,0,.73,.59,.78],[-.26,0,.99,.645,h-.13],[.027,0,1,.71,h-.035],[.24,0,.968,.73,h],[.52,0,.83,.73,h-.04],[.73,0,.47,.72,.889],[.83,0,.17,.72,.781]]
  const glass=rows.map(([z,cx,a,lo,hi])=>[z+shift,cx+(i===7?-.113:0),a*w,lo+(i===5?.117:0),hi+(i===5?.1*(1-a):0)])
  const collar=glass.map(([z,cx,a,lo,hi])=>[z,cx,a+.063,lo-.049,hi-.043])
  b.add(coach(collar,.53),'paint',i===3?c[2]:i===6?'#fde2a3':c[1])
  b.add(coach(glass,.46),'glass',[0x0e3348,0x202537,0x36140c,0x092332,0x260f23,0x241234,0xba8350,0x142c99][i])
  if(!low){
    const cover=glass.slice(4).map(([z,cx,a,lo,hi],j)=>[z+.055,cx,a+.042,lo-.04,hi+.005+(j===1?.044:.018)])
    b.add(coach(cover,.66),'paint',c[0])
    foil(b,cover,0,.12,c[2],.017)
    for(let j=0;j<4;j++){
      const z=shift+.58+j*.088
      b.add('box','matte',black,0,h-.035-j*.044,z,.68-j*.095,.045,.061,.43)
    }
    for(const side of [-1,1]){
      if(i>=6) continue
      b.connect('post','trim',0x8793a4,[side*.242,.717,shift-.63],[side*w*.89,h-.108,shift-.09],.033)
      b.connect('post','paint',c[1],[side*w*.89,h-.108,shift-.09],[side*w*.85,h-.063,shift+.36],.043)
    }
  }
}

function aero(b,i,c,side,low){
 if(i>=6)return europeanAero(b,i,c,side,low)
 const w=width[i],zfront=[-1.85,-1.81,-1.72,-1.96,-1.99,-1.84][i]
 const nose=[.35,.375,.16,.118,.23,.468][i]
 const mid=[.28,.33,.198,.334,.264,.402][i]
 const extra=i===5?.13:0
 const X=v=>side*v*w
 const front=[
   [zfront,X(i===3?.97:.79),nose,.318,.47+extra],
   [zfront+.22,X(.81),Math.max(nose,.371),.31,.64+extra],
   [-1.32,X(.845),.389,.54,.836+extra],
   [-1.055,X(.862),.379,.69,.877+extra],
   [-.79,X(.841),.349,.56,.795+extra],
   [-.495,X(.816),mid,.28,.694+extra],
   [-.046,X(.789),mid*.69,.31,.616+extra]
 ]
 if(i===4){front[1][4]=.736;front[2][4]=.93;front[3][4]=.975;front[4][4]=.942}
 if(i===2){front[0][1]=X(1.108);front[1][1]=X(.916);front[1][2]=.276}
 if(i===5){front[0][1]=X(.772);front[0][4]=.72;front[1][4]=.812}
 const rear=[
   [-.06,X(.807),mid*.64,.27,.606+extra],
   [.42,X(.811),.345,.31,.757+extra],
   [.83,X(.87),.364,.51,.84+extra],
   [1.089,X(.869),.384,.69,.871+extra],
   [1.32,X(.859),.401,.58,.839+extra],
   [1.61,X(.834),.36,.258,.69+extra],
   [1.79,X(.866),.237,.32,.588+extra]
 ]
 b.add(coach(front),'paint',c[0])
 b.add(coach(rear),'paint',i===1?c[1]:c[0])
 foil(b,front,[-.54,-.29,.09,.23,.35,.1,-.4].map(t=>t*side),[.09,.33,.46,.39,.254,.33,.08],c[1])
 foil(b,front,[.66,.51,.62,.53,.31,-.16,-.51].map(t=>t*side),[.15,.21,.102,.06,.21,.21,.078],c[2],.021)
 foil(b,rear,[-.52,-.24,-.21,.07,.23,.33,.59].map(t=>t*side),[.12,.22,.45,.52,.42,.29,.21],i===1?c[0]:c[1])
 if(!low){
   foil(b,rear,[.34,.52,.488,.23,-.41,-.5,.11].map(t=>t*side),[.075,.043,.103,.13,.19,.092,.02],c[2],.018)
   for(let j=0;j<4;j++){
     const z=-1.315+j*.118
     b.add('box','matte',black,X(.694),.865+extra+(i===4?.091:0)-Math.abs(j-1.5)*.012,z,.194,.042,.067,j<2?-.13:.16,-side*.34,.01)
     b.add('box','trim',alloy,X(.694),.89+extra+(i===4?.091:0)-Math.abs(j-1.5)*.012,z+.024,.193,.009,.01,0,-side*.34)
     b.add('box','matte',graphite,X(.916),.858+extra-Math.abs(j-1.8)*.024,1.03+j*.093,.231,.042,.059,.06,side*.2)
   }
   for(let j=0;j<3;j++){
      b.add('box','stripe',c[3],X(1.23),.753+extra,-1.26+j*.125,.018,.067,.061,.19,0,side*-.12)
      b.add('box','matte',carbon,X(1.24),.736+extra,1.07+j*.095,.015,.067,.053,.47)
   }
   b.add('box','trim',carbon,X(.817),.411+extra,zfront-.014,.523,.122,.079)
   b.add('box','bright',i===4?0xff296c:0xbcdffa,X(.818),.434+extra,zfront-.056,.358,.048,.019)
   b.add('box','bright',0xeefaff,X(1.008),.442+extra,zfront-.056,.08,.053,.018)
   b.add('box','bright',0xff2435,X(.866),.46+extra,1.795,.39,.071,.042)
   b.add('box','trim',carbon,X(.813),.39+extra,1.762,.481,.074,.061)
   b.add('post','trim',alloy,X(.609),.385,1.791,.192,.238,.192,PI2)
   b.add('post','matte',black,X(.609),.385,1.914,.142,.016,.142,PI2)
   b.add('cylinder','bright',c[4],X(.609),.385,1.924,.085,.011,.085,PI2)
 }
 const angled=points=>points.map(([x,z])=>[X(x),z])
 fairing(b,angled([[.34,-.92],[.98,-.5],[1.2,-.16],[1.155,.49],[.84,.81],[.36,1.05]]),.397,.094,c[1],low?0:.021)
 fairing(b,angled([[.5,-.75],[1.004,-.31],[1.08,.057],[.787,.43],[.47,.697]]),.516,.054,c[0],low?0:.012)
 if(i===0){
   b.add('box','paint',c[1],X(1.046),.596,.341,.084,.388,.971,-.31,side*-.07)
   b.add('box','stripe',c[2],X(1.046),.811,.551,.094,.044,.494,-.31,side*-.07)
   fairing(b,angled([[.36,-1.23],[.57,-1.54],[1.03,-.52],[.6,-.34]]),.526,.095,c[1])
 }else if(i===1){
   b.add('box','paint',c[1],X(.761),.746,.041,.084,.433,1.39,-.27,.094*side,-.25*side)
   b.add('box','paint',c[0],X(.785),.889,.087,.096,.153,1.14,-.27,.094*side,-.25*side)
   fairing(b,angled([[.11,-1.84],[.71,-1.67],[.78,-1.14],[.46,-.92],[.22,-1.24]]),.362,.12,c[1])
 }else if(i===2){
   b.add('box','paint',c[1],X(.99),.784,.77,.095,.237,1.31,-.37,-.09*side,-.34*side)
   b.add('box','paint',c[1],X(.84),.846,1.35,.077,.42,.81,-.55,-.17*side,-.39*side)
   fairing(b,angled([[.042,-1.987],[.55,-1.19],[.725,-.39],[.46,-.26]]),.48,.09,c[1])
   fairing(b,angled([[.062,-1.97],[.39,-1.24],[.41,-.68],[.19,-1.17]]),.578,.022,c[2])
 }else if(i===3){
   const points=angled([[.55,-.75],[1.29,-.44],[1.355,-.22],[1.064,.747],[.54,.679]])
   fairing(b,points,.588,.095,c[2])
   fairing(b,angled([[.61,-.68],[1.243,-.401],[1.32,-.22],[.94,.64]]),.689,.052,c[0])
   b.add('box','paint',c[3],X(1.22),.764,-.023,.061,.081,.76,.096,.311*side)
 }else if(i===4){
   b.add('box','paint',c[1],X(.79),.747,.134,.082,.22,1.29,-.149,.026*side,-.49*side)
   for(let j=0;j<3;j++){
      const start=[X(.519),.572+j*.04,-.41+j*.345]
      b.connect('post','paint',c[1],start,[X(1.185),.63,.03+j*.292],.038)
   }
   fairing(b,angled([[.11,-1.98],[.61,-1.86],[.73,-1.43],[.33,-1.15]]),.322,.084,c[1])
 }else{
   b.add('box','paint',c[2],X(.772),.69,.03,.61,.32,1.375)
   for(let j=0;j<5;j++)b.add('box','paint',j===2?c[1]:c[0],X(1.217),.602,-.51+j*.226,.189,.543,.125,-.42)
   b.add('box','trim',alloy,X(.71),.448,-1.968,1.04,.35,.113)
   b.add('box','paint',c[1],X(.71),.438,-2.024,.88,.178,.095)
 }
}
function wing(b,i,c,low){
 const y=[1.04,1.13,1.079,.973,1.17,1.04,1.128,1.14][i]
 const z=[1.52,1.508,1.48,1.535,1.484,1.61,1.525,1.542][i]
 const w=[1.118,1.21,.877,1.05,1.192,1.28,1.244,1.221][i]
 const n=[1,2,1,1,3,1,1,1][i],main=i===5?c[2]:i>=4?c[0]:c[1]
 for(const side of [-1,1]){
   b.add('box','matte',graphite,side*.52,y-.24,z-.14,.076,.63,.287,.39)
   b.add('box','paint',main,side*w,y-.047,z,.073,.34,.633,-.18,0,-.11*side)
   b.add('box','paint',i===4||i===7?c[1]:c[0],side*w,y+.119,z,.098,.041,.626,-.18,0,-.11*side)
   if(!low)b.add('hex','trim',bolts,side*w,y+.151,z-.048,.066,.021,.066)
 }
 for(let j=0;j<n;j++){
   const h=y-j*.146,oz=z-.052*j
   b.add('box','paint',main,0,h,oz,2*w,.085,.354-j*.068,-.226)
   b.add('box','paint',i===4?c[1]:c[2],0,h+.054,oz+.143-j*.026,2*w,.069,.072,-.226)
   for(const side of [-1,1])b.add('box','stripe',c[3],side*w*.76,h+.048,oz,.188,.011,.282-j*.069,-.226,side*-.27)
 }
}
function modelParts(i,low,shellOnly=false,c=CARS[i].colors,elite=false){
 const b=new Parts()
 if(low)b.materialOverride='lite'
 const unit=()=>low?b:new Parts()
 const under=unit(),guards=unit(),cabin=unit(),spoiler=unit()
 if(!shellOnly)chassis(under,i,c,low,guards)
 const main=bodyRows[i]
 b.add(coach(main),'paint',c[0])
 const stripe=i===2?c[2]:i===7?0x29293b:c[1]
 foil(b,main,0,[.091,.18,.42,.51,.14,.41,.61,.43],stripe,.012)
 for(const side of [-1,1]){
    foil(b,main,[.72,.58,.36,.52,.69,.42,.60,.38].map(x=>side*x),[.097,.16,.19,.054,.12,.13,.095,.073],c[2],.022)
    // Preserve the painted fairings as separate solids for a collision.
    if(shellOnly)b.materialOverride=side<0?'port':'starboard'
    aero(b,i,c,side,low)
    if(shellOnly)b.materialOverride='lite'
 }
 if(!low){
   for(const side of [-1,1]){
     const {x,y}=pod(i)
     b.add('box','matte',carbon,side*(x-.079),y,.042,.15,.239,1.048)
     b.add('box','paint',i===6?c[0]:c[1],side*(x-.056),y+.111,.042,.112,.026,1.024)
   }
   for(let j=0;j<4;j++){
     const a=lerp(main[1][4],main[2][4],.5+j*.107)
     b.add('box','matte',black,0,a+.021,lerp(main[1][0],main[2][0],.5+j*.107),.26+j*.022,.038,.039,-.152)
   }
   if(i===5)for(let j=0;j<6;j++)b.add('box','matte',carbon,-.44+j*.174,.74,-1.228,.087,.081,.49,-.18)
   b.add('cylinder','trim',alloy,0,.586,1.584,.225,.09,.225)
   b.add('hex','matte',graphite,0,.641,1.584,.125,.033,.125)
 }
 canopy(cabin,i,c,low)
 if(shellOnly)b.materialOverride='wing'
 wing(spoiler,i,c,low)
 if(low&&!shellOnly){
   const r=radius[i]
   for(const side of [-1,1])for(const z of axles[i]){
      b.add('post','lite',0x101521,side*track[i],r,z,r*2,.431,r*2,0,0,PI2)
      b.add('post','lite',c[3],side*(track[i]+.225),r,z,r*1.3,.038,r*1.3,0,0,PI2)
      b.add('post','lite',carbon,side*(track[i]+.246),r,z,r*1.07,.041,r*1.07,0,0,PI2)
      const count=[5,6,3,5,6,4,7,5][i]
      for(let j=0;j<count;j++){
        const a=j*TAU/count
        b.add('box','lite',c[3],side*(track[i]+.27),r*(1+.315*Math.cos(a)),z+.315*r*Math.sin(a),.027,r*.546,r*(count>4?.131:.21),a+.138)
      }
      b.add('hex','lite',alloy,side*(track[i]+.279),r,z,r*.283,.032,r*.283,0,0,PI2)
   }
 }
 if(elite&&!shellOnly){
     for(const side of [-1,1]){
       b.add('box','lite',0x1c142c,side*1.062,1.18,1.41,.082,.617,.786,-.29,0,-.22*side)
       b.add('box','lite',0xff3ac3,side*1.144,1.49,1.555,.094,.079,.821,-.29,0,-.22*side)
       b.add('box','lite',0x941cb5,side*.91,.698,.55,.132,.251,1.46,.063,-.11*side)
       b.add('box','lite',0xfff0d5,side*.68,.601,1.737,.76,.12,.23,-.1,0,-.29*side)
       b.add('box','lite',0xff3569,side*.68,.582,1.762,.69,.083,.243,-.1,0,-.29*side)
       b.add('post','lite',0x232333,side*.53,.449,1.891,.331,.287,.331,PI2)
       b.add('post','lite',0xff63f0,side*.53,.449,1.926,.243,.291,.243,PI2)
     }
   }
   if(low)return {body:b.build()}
 const drive=new Parts(),motor=new Parts()
 transmission(drive,motor,i)
 return {body:b.build(),drive:drive.build(),motor:motor.build(),chassis:under.build(),guards:guards.build(),canopy:cabin.build(),wing:spoiler.build(),tyre:wheel(i)}
}
const caches=new Map()
const falconPaint=[0x201336,0xa31cfd,0xffd5ea,0xff379b,0xd651ff]
export function falconGeometry(){
   if(!caches.has(300))caches.set(300,modelParts(4,true,false,falconPaint,true).body.lite)
   return caches.get(300)
}
export function carGeometry(i,lod=false){
 const key=i+(lod?100:0)
 if(!caches.has(key))caches.set(key,modelParts(i,lod))
 return caches.get(key)
}
export function shellGeometry(i,elite=false){
 const key=elite?301:200+i
 if(!caches.has(key)){
   const mesh=modelParts(i,true,true,elite?falconPaint:CARS[i].colors).body
   // Each detached section spins about its own mounting point.
   mesh.lite.translate(0,-SHELL_H,0)
   mesh.port.translate(PANEL_X,-SHELL_H,0)
   mesh.starboard.translate(-PANEL_X,-SHELL_H,0)
   mesh.wing.translate(0,-WING_H,-WING_Z)
   caches.set(key,{hull:mesh.lite,port:mesh.port,starboard:mesh.starboard,wing:mesh.wing})
 }
 return caches.get(key)
}
const labels=new Map()
function badge(i){
 if(labels.has(i))return labels.get(i)
 const map=texture(512,128,(c,w,h)=>{
   c.textAlign='center';c.textBaseline='middle'
   c.fillStyle=i===1?'#10172a':i===7?'#ffde82':'#ffffff'
   c.save();c.translate(w/2,h/2+2);c.transform(1,0,-.18,1,0,0)
   c.font='1000 96px Arial, sans-serif'
   c.fillText(BADGES[i],0,0,474)
   c.restore()
 })
 const mat=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.15,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
 labels.set(i,mat);return mat
}
export function racingCar(i,materials,decals=true){
 const car=new T.Group(),wheels=[]
 const parts=carGeometry(i)
 const pieces={}
 for(const name of ['chassis','drive','motor','body','canopy','wing','guards']){
    const piece=meshes(parts[name],materials)
    piece.name=name;pieces[name]=piece;car.add(piece)
 }
 car.userData.parts=pieces
 if(i===6)mountSwords(car,pieces.body,materials)
 const r=radius[i]
 for(const side of [-1,1])for(const z of axles[i]){
   const node=meshes(parts.tyre,materials)
   node.position.set(side*track[i],r,z)
   node.scale.x=side
   node.name='wheel'+wheels.length;pieces[node.name]=node;car.add(node);wheels.push(node)
 }
 if(decals){
    const y=[1.04,1.13,1.079,.973,1.17,1.04,1.128,1.14][i]
    const z=[1.52,1.508,1.48,1.535,1.484,1.61,1.525,1.542][i]
    const tag=new T.Mesh(new T.PlaneGeometry(1.06,.253),badge(i))
    tag.rotation.x=-PI2-.226;tag.position.set(0,y+.048,z-.033)
    pieces.wing.add(tag)
    // Each nose has a different slope. Keep the number between the hood
    // vents and the leading edge of the windscreen.
    const [front,rear]=bodyRows[i].slice(2,4)
    const station=[-1.004,-1.073,-.878,-.996,-.957,-.811,-1.05,-.952][i]
    const slope=(rear[4]-front[4])/(rear[0]-front[0])
    const plate=new T.Mesh(new T.PlaneGeometry(.382,.227),numberBadge(i))
    plate.position.set(0,front[4]+(station-front[0])*slope+.031,station)
    plate.rotation.x=-PI2-Math.atan(slope)
    plate.rotateZ(Math.PI)
    pieces.body.add(plate)
    livery(i,pieces)
 }
 car.userData.wheels=wheels
 return car
}

function numberBadge(i){
 const key=100+i
 if(labels.has(key))return labels.get(key)
 const map=texture(256,160,(c,w,h)=>{
   c.fillStyle=i===1?'#101421':'#fff8dc'
   c.beginPath();c.moveTo(34,7);c.lineTo(250,7);c.lineTo(222,153);c.lineTo(6,153);c.fill()
   c.save();c.translate(128,85);c.transform(1,0,-.186,1,0,0)
   c.fillStyle=i===1?'#fff8dc':'#111623'
   c.textAlign='center';c.textBaseline='middle'
   c.font='1000 140px Arial, sans-serif';c.fillText(carNumber(i),0,1,171);c.restore()
 })
 const m=new T.MeshBasicMaterial({map,transparent:true,alphaTest:.22,depthWrite:false})
 labels.set(key,m);return m
}

// The Italian shell is a tapering, flowing pair of arches. The German
// version has a staggered cockpit and two tall, gold-edged air tunnels.
function europeanAero(b,i,c,side,low){
 const it=i===6,X=x=>side*x
 const rows=it?[
  [-1.88,.88,.14,.27,.4],[-1.66,.839,.308,.261,.59],[-1.38,.83,.379,.49,.79],
  [-1.088,.84,.373,.699,.862],[-.844,.807,.373,.57,.839],[-.49,.759,.344,.286,.686],
  [-.136,.728,.323,.226,.593],[.342,.728,.358,.213,.628],[.782,.81,.388,.56,.844],
  [1.11,.816,.414,.689,.909],[1.33,.821,.393,.579,.882],[1.658,.855,.36,.238,.681],[1.846,.798,.302,.25,.528]
 ]:[
  [-1.897,.811,.365,.267,.48],[-1.56,.816,.38,.31,.66],[-1.32,.842,.396,.56,.839],
  [-1.09,.848,.398,.751,.915],[-.86,.855,.38,.598,.85],[-.56,.9,.281,.23,.635],
  [-.109,.86,.241,.28,.629],[.33,.819,.285,.31,.74],[.83,.809,.357,.569,.912],
  [1.169,.851,.411,.726,.946],[1.39,.847,.386,.56,.886],[1.65,.783,.354,.28,.65],[1.791,.776,.375,.277,.538]
 ]
 const shell=rows.map(([z,x,w,l,h])=>[z,X(x),w,l,h])
 b.add(coach(shell,it?.47:.865),'paint',c[0])
 const offset=a=>a.map(X)
 if(it){
   foil(b,shell,offset([-.57,-.48,-.39,-.24,-.09,-.02,.01,-.24,-.45,-.54,-.52,-.41,-.23]),[.022,.052,.122,.199,.226,.21,.18,.135,.2,.14,.092,.047,.004],c[1])
   foil(b,shell,offset([.62,.62,.64,.56,.48,.17,.143,.312,.275,.06,-.09,.06,.39]),[.02,.079,.16,.099,.011,.003,.01,.01,.017,.129,.232,.125,.009],0xffede3,.018)
   fairing(b,[[.18,-1.93],[.57,-1.63],[.761,-1.195],[.543,-.63],[.199,-.806]].map(([a,z])=>[X(a),z]),.354,.094,c[0])
   fairing(b,[[.38,-.63],[1.16,-.55],[1.26,-.31],[1.274,.53],[.72,.92],[.321,.62]].map(([a,z])=>[X(a),z]),.257,.143,c[0])
   for(let j=0;j<3;j++)b.add('box','matte',carbon,X(1.09),.432,.13+j*.098,.229,.039,.054,.18,-side*.47)
   if(!low){
     for(let j=0;j<3;j++){
        b.add('box','stripe',[0x009973,0xffffff,0xfd3622][j],X(.852),.918-(.23-j*.085)**2*.63,.88+j*.085,.249,.015,.085,-.296+j*.095,-.29*side)
     }
   }
   b.add('box','paint',c[0],X(.827),.799,1.38,.081,.479,.811,-.329,-side*.055,-side*.293)
   b.add('box','trim',c[2],X(.853),1.041,1.463,.061,.037,.667,-.316,-side*.055,-side*.293)
 }else{
   for(const k of [-1,1]){
     foil(b,shell,offset([.75,.711,.697,.71,.711,.65,.59,.531,.497,.603,.69,.741,.75].map(a=>a*k)),
          [.053,.115,.08,.095,.127,.156,.163,.155,.127,.088,.079,.126,.08],c[1],.011)
     foil(b,shell,offset([.54,.462,.498,.5,.51,.433,.384,.276,.268,.361,.479,.493,.525].map(a=>a*k)),.029,c[2],.019)
   }
   if(!low){
     // Engraved sunburst pinstriping on both air boxes.
     for(let j=0;j<4;j++){
        const a=.21+j*.072,z=-1.48+j*.066
        b.add('box','stripe',j===2?0xffedd6:c[1],X(.865),.718+j*.048,z,.216-j*.018,.022,.043,-.56,side*a)
     }
     for(let n=0;n<2;n++){
        const line=[]
        for(let j=0;j<38;j++){
          const a=j/37*TAU*1.44,r=.128*(1-j/42)
          const z=1.109+(n-.5)*.276+Math.sin(a)*r
          line.push([X(.856+Math.cos(a)*r*(1-n*2)),.959-.79*(z-1.156)**2,z,.015-j*.00026])
        }
        mark(b,'stripe',n?c[1]:c[2],line)
     }
   }
   const hood=[[-1.764,X(.839),.229,.391,.517],[-1.556,X(.841),.195,.567,.672],[-1.21,X(.839),.13,.743,.872]]
   b.add(coach(hood),'trim',0x443b35);foil(b,hood,0,.3,c[1],.018)
   fairing(b,[[.193,-1.98],[.664,-1.683],[.719,-1.24],[.62,-.23],[.58,.877],[.29,1.11]].map(([a,z])=>[X(a),z]),.29,.146,c[0])
   fairing(b,[[.47,-.709],[1.179,-.511],[1.27,.49],[.52,1.11]].map(([a,z])=>[X(a),z]),.319,.176,c[1])
   fairing(b,[[.41,-.75],[1.19,-.42],[1.28,.442],[.576,1.1]].map(([a,z])=>[X(a),z]),.446,.115,c[0])
   b.add('box','paint',c[1],X(.585),.714,.78,.081,.27,1.045,-.228,side*.173,-side*.62)
   b.add('box','paint',c[0],X(.609),.77,.751,.071,.238,1.084,-.23,side*.173,-side*.62)
   b.add('box','paint',c[1],X(.717),.624,-.36,.086,.297,.864,.319,-side*.036,-side*.258)
   for(let k=0;k<3;k++)b.add('box','trim',c[2],X(.98),.426+k*.051,-1.914,.274,.022,.028,.031,side*.042)
 }
 if(low)return
 for(const f of [-1,1]){
   const z=f<0?-1.899:1.824
   b.add('box','matte',black,X(.82),.397,z,.415,.105,.085,-.1,side*.033)
   b.add('box','bright',f>0?0xff1d1a:it?0xacf1ff:0xff9d1b,X(.83),.421,z+f*.058,.37,.041,.021,0,side*.033)
 }
 for(let j=0;j<3;j++){
    b.add('box','matte',black,X(.706),.842-(it?.041:0)+j*.031,-1.319+j*.084,.185,.019,.044,-.243,-side*.32)
    b.add('box','trim',alloy,X(.761),.867-(it?.035:0)+j*.024,-1.306+j*.084,.185,.009,.011,-.243,-side*.32)
 }
 b.add('cylinder','trim',alloy,X(.588),.422,1.843,.22,.191,.22,PI2)
 b.add('cylinder','matte',black,X(.588),.422,1.945,.162,.034,.162,PI2)
 b.add('cylinder','bright',c[4],X(.588),.422,1.966,.083,.023,.083,PI2)
}

function transmission(b,m,i){
 const axle=axles[i],r=radius[i]
 const gear=(x,z,rad,teeth,col)=>{
   b.add('cylinder','paint',col,x,r,z,2*rad,.073,rad*2,0,0,PI2)
   b.add('cylinder','matte',graphite,x+.043,r,z,rad*1.38,.021,rad*1.38,0,0,PI2)
   b.add('hex','trim',bolts,x+.06,r,z,rad*.61,.032,rad*.61,0,0,PI2)
   for(let k=0;k<teeth;k++){
     const a=k*TAU/teeth
     b.add('box','paint',col,x,r+Math.cos(a)*rad,z+Math.sin(a)*rad,.075,.037,.039,a)
   }
 }
 for(const z of axle){
   b.add('cylinder','trim',alloy,0,r,z,.082,2.077,.082,0,0,PI2)
   for(const side of [-1,1]){
     b.add('cylinder','trim',0xe7bb67,.731*side,r,z,.184,.122,.184,0,0,PI2)
     b.add('post','matte',carbon,.657*side,r,z,.164,.078,.164,0,0,PI2)
   }
   gear(.52,z,.159,14,0xe7a626)
 }
 b.add('cylinder','trim',bolts,.615,.417,.035,.061,2.17,.061,PI2)
 gear(.512,axle[1]-.275,.11,9,0xe84b24)
 const z=.71
 m.add('cylinder','trim',0xbac9ca,0,.451,z,.395,.86,.395,0,0,PI2)
 for(const side of [-1,1]){
    m.add('post','paint',0x1664b1,.398*side,.451,z,.407,.173,.407,0,0,PI2)
    m.add('hex','trim',0xe6ac31,.48*side,.451,z,.18,.073,.18,0,0,PI2)
    m.add('box','trim',0xc7863c,.291*side,.38,.375,.111,.084,.333)
 }
 for(let j=-2;j<=2;j++)m.add('box','matte',black,j*.112,.643,z,.049,.024,.117)
 for(const side of [-1,1]){
   m.add('cylinder','paint',side>0?0xfaac20:0x214a88,side*.249,.42,-.243,.305,1.315,.305,PI2)
   m.add('cylinder','trim',bolts,side*.249,.42,-.886,.31,.097,.31,PI2)
   m.add('cylinder','trim',0xc18738,side*.249,.42,.297,.305,.151,.305,PI2)
 }
}

function mountSwords(car,shell,mats){
 const geo=new Parts()
 // A bevelled, two-tone spear with an illuminated central fuller.
 geo.add(coach([[-2.24,0,.003,-.006,.006],[-1.36,0,.106,-.048,.056],[-.31,0,.145,-.079,.083],[0,0,.084,-.081,.078]],.17),'trim',0xc9d5ec)
 fairing(geo,[[0,-2.23],[.024,-.27],[.187,-.49],[.139,-1.17]],0,.006,0xf0f9ff,0,'bright')
 fairing(geo,[[0,-2.22],[-.024,-.24],[-.179,-.49],[-.137,-1.17]],.003,.008,0x72829d,0,'paint')
 geo.add('box','bright',0xff193c,0,.068,-.831,.047,.033,1.164,-.03)
 geo.add('box','paint',graphite,0,.008,-.208,.296,.157,.316)
 geo.add('cylinder','paint',0xf22534,0,.096,-.248,.134,.056,.134)
 geo.add('hex','trim',bolts,0,.138,-.248,.084,.034,.084)
 const shape=geo.build(),swords=[]
 for(let k=-2;k<=2;k++){
   const pivot=meshes(shape,mats)
   pivot.name='spada'+(k+2)
   shell.add(pivot);swords.push(pivot)
 }
 car.userData.swords=swords
 deploySwords(car,0)
}
export function deploySwords(car,reach,spread=reach,phase=0){
 if(!car?.userData.swords)return
 car.userData.swords.forEach((blade,j)=>{
   const k=j-2,{x,s,u,length,yaw}=spear(k,reach,spread)
   blade.visible=u>.006
   blade.scale.set(.95,1,length)
   blade.position.set(x,.355+.035*Math.abs(k),-s)
   blade.rotation.set(.046+.023*Math.sin(phase*13+j),yaw,-.08*k)
 })
}

const pod=i=>({x:[1.307,1.307,1.307,1.324,1.308,1.353,1.321,1.329][i],y:i===5?.578:.413})
function livery(i,pieces){
 // Small screen-printed numbers, striping and a maker's mark on the side pods.
 const key=200+i
 if(!labels.has(key)){
   const map=texture(512,128,(c,w,h)=>{
     const col=CARS[i].colors
     c.fillStyle=i===6?'#a1081e':i===7?'#1b1425':'#121724'
     c.beginPath();c.moveTo(0,h);c.lineTo(50,0);c.lineTo(w,0);c.lineTo(w-40,h);c.fill()
     c.fillStyle=col[3];c.fillRect(36,4,472,7);c.fillRect(1,117,475,7)
     c.fillStyle='#fff';c.textBaseline='middle';c.font='italic 1000 76px Arial, sans-serif'
     c.fillText(BADGES[i],45,68,338)
     c.fillStyle=col[3];c.font='italic 1000 63px Arial, sans-serif';c.fillText(carNumber(i),396,68,73)
   })
   labels.set(key,new T.MeshBasicMaterial({map,transparent:true,alphaTest:.3,depthWrite:false,side:T.DoubleSide,toneMapped:false}))
 }
 for(const side of [-1,1]){
   const m=new T.Mesh(new T.PlaneGeometry(.986,.236),labels.get(key))
   m.rotation.y=side*PI2
   m.position.set(side*pod(i).x,pod(i).y,.042)
   pieces.body.add(m)
 }
}
