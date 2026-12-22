import * as T from 'three'
import {rng,TAU} from './data.js'
import {Parts,geometry,texture} from './mesh.js'

// The foliage is cut out along its silhouette. Each frond follows a curved,
// folded surface, with a separate sunlit edge, darker underside and stem.
function foliage(pine){
 return texture(384,640,(g,w,h)=>{
   const f=rng(pine?7571:522)
   const point=(x,y)=>g.lineTo(x,y)
   g.translate(w/2,0)
   for(const s of [-1,1])for(let j=0;j<(pine?54:83);j++){
      const u=j/(pine?54:83),y=h*(1-u*.964)
      const r=.12+.88*Math.pow(Math.sin(u*3.126+.011),pine?.621:.711)
      const x=w*.476*r*(.743+f()*.257)*s
      const dy=(pine?98:79)*(.36+.86*f())+u*51
      const a=pine?20:12
      const n=.36+f()*.64
      const col=pine?'rgb('+Math.round(12+n*26)+','+Math.round(41+n*52)+','+Math.round(61+n*47)+')':
         'rgb('+Math.round(35+n*90)+','+Math.round(72+n*72)+','+Math.round(47+n*31)+')'
      if(!pine&&f()>.906)continue
      g.beginPath();g.moveTo(-s*3,y+(pine?11:5))
      g.quadraticCurveTo(x*.52,y-dy*.165,x,y-dy)
      g.quadraticCurveTo(x*.61,y-dy*(pine?.535:.428),-s*3,y-a)
      g.closePath();g.fillStyle=col;g.fill()
      if(!pine){
         g.strokeStyle=f()<.3?'#fbe18858':'#181f203d';g.lineWidth=.84+f()*1.87;g.beginPath()
         g.moveTo(0,y);g.quadraticCurveTo(x*.62,y-dy*.32,x,y-dy);g.stroke()
         continue
      }
      for(let k=0;k<14;k++){
         const t=k/14,r=x*t,z=y-dy*(.617*t+.383*t*t)
         g.beginPath();g.moveTo(r,z)
         g.lineTo(r+s*(3+f()*27),z-18-f()*42)
         g.lineTo(r-s*7,z-2);g.fillStyle=col;g.fill()
      }
      if(f()>.11)for(let k=0;k<12;k++){
         const t=k/12,X=x*t,Y=y-dy*(.5*t+.5*t*t)
         const size=(1-.514*t)*(8+f()*16)
         g.fillStyle=f()>.32?'#d6e6f1':'#8caecb'
         g.beginPath();g.ellipse(X,Y-4,size,size*.72,-s*.68,0,TAU);g.fill()
         g.fillStyle='#f2f8fc'
         g.beginPath();g.ellipse(X,Y-10,size*.893,size*.51,-s*.64,0,TAU);g.fill()
      }
   }
   const col=pine?'#d6eaff':'#afa565'
   g.beginPath();g.moveTo(0,0);point(-6,h);point(1,h);g.fillStyle=col;g.fill()
   point(8,h);g.fillStyle=pine?'#96b2d0':'#5c6130';g.fill()
 })
}
function branch(n){
 const v=[],faces=[],uv=[]
 for(let i=0;i<=n;i++){
    const r=i/n
    for(let j=-1;j<=1;j++){
       v.push(j*.5*(1-.22*r),Math.abs(j)*(-.107-.081*r)-r*r*.275+.062*r,r)
       uv.push(.5+.5*j,r)
    }
    const a=3*i
    if(i)faces.push(a-3,a,a-2,a-2,a,a+1,a-2,a+1,a-1,a-1,a+1,a+2)
 }
 return geometry(v,faces,uv)
}
function fir(){
 const b=new Parts(),f=rng(8),leaf=branch(4)
 b.add('post','solid',0x51392e,0,3.6,0,.614,12.5,.614)
 b.add('post','solid',0x354050,0,9.719,0,.273,5.94,.273)
 b.add('cone','solid',0x324659,0,6.71,0,4.72,11.75,4.72)
 for(let j=0;j<15;j++){
   const t=j/15,y=j*.746+1.533
   const width=4.7*Math.pow(1-t,1.017)+.65
   const count=11-Math.floor(t*4)
   for(let k=0;k<count;k++){
      const a=TAU*(k/count+j*.618)+.25*f(),len=width*(.727+f()*.342)
      const h=y+(f()-.45)*.89
      const sway=(f()-.5)*.54
      const col=[0x89a7bf,0xb4d1e8,0xcce0ee,0xacc6e0][Math.floor(f()*4)]
      b.add(leaf,'bough',col,0,h,0,len*(.674+f()*.34)+.31,len*.81,len,.221+.21*f()-t*.17,a,sway)
      if(j<14&&k%2===1)b.add(leaf,'bough',0x93aecf,0,h-.16,0,len*.919,len,len*.878,.449,a+.216,-sway*.8)
   }
 }
 for(let k=0;k<12;k++)b.add(leaf,'bough',0xc2dcef,0,11.29+(k%3)*.17,0,1.46,1.16,1.59,-.451-(k%5)*.24,k*2.4)
 return b.build()
}
function palm(){
 const b=new Parts(),f=rng(18),leaf=branch(7)
 for(let j=0;j<21;j++){
    const t=j/20,x=1.32*t*t,w=.73-t*.362
    const col=[0x825038,0x946048,0x8b5943,0x7e5541][j%4]
    b.add('post','solid',col,x,t*12-3.21,0,w,.748,w,0,0,-t*.205)
    b.add('post','solid',0x503e36,x,t*12-3.384,0,w*1.046,.081,w*1.046,0,0,-t*.205)
 }
 const fruit=[0x618133,0x664522,0x779132]
 for(let j=0;j<8;j++){
    b.add('rock','solid',fruit[j%3],1.36+.34*Math.sin(j*2.4),8.65+.26*f(),.34*Math.cos(j*2.4),.328,.524,.376)
 }
 for(let j=0;j<23;j++){
    const a=j*2.399963
    const t=j/22
    const len=4.82+1.43*Math.sin(t*Math.PI)+f()*1.14
    const pitch=.658-1.691*t+(f()-.5)*.337
    const tint=new T.Color(0x8b724b).lerp(new T.Color(0xb7dfa1),Math.min(1,t*1.91+f()*.35))
    b.add(leaf,'frond',tint,1.36,9+.17*t,0,len*(.238+.113*f()),6.64,len,pitch,a,1.12*(f()-.5))
 }
 return b.build()
}
function bush(){
 const b=new Parts(),f=rng(93),leaf=branch(3)
 for(let j=0;j<46;j++){
    const a=j*2.4,t=j/46,len=1.68+f()*1.33
    b.add(leaf,'frond',j%3?0xc8d791:0x83987b,.35*Math.sin(a),0,.35*Math.cos(a),len*.53,2,len,.039-1.3*t,a,.91*(f()-.5))
 }
 return b.build()
}
export function plants(p,sky,solid){
 const cut=map=>{
   const m=sky.shade(new T.MeshLambertMaterial({map,vertexColors:true,side:T.DoubleSide,alphaTest:.27,alphaToCoverage:true}))
   const fog=m.onBeforeCompile
   m.customProgramCacheKey=()=>'wind-and-transmission'
   m.onBeforeCompile=shader=>{
     fog(shader)
     shader.vertexShader='uniform float tide,storm; varying float leafLight;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
       #include <begin_vertex>
       vec3 pWorld=(instanceMatrix*vec4(position,1.)).xyz;
       float phase=dot(pWorld,vec3(.216,.173,.085));
       float gust=sin(tide*1.91+phase)+.39*sin(3.6*tide+phase*2.7);
       float wave=gust*(.117+.173*storm)*uv.y*uv.y;
       transformed.xz+=vec2(wave,-.332*wave);
       transformed.y+=.31*wave;
       leafLight=.69+.235*cos(phase*1.632)+.076*gust;`)
     shader.fragmentShader='varying float leafLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
       float tip=smoothstep(.22,.91,vMapUv.y);
       float day=(1.-night*.76)*(1.-storm*.72);
       vec3 toward=normalize(skyRay);
       float sunDot=clamp(dot(toward,normalize(vec3(sin(yawSky-.51),.212,-cos(yawSky-.51)))),.0,1.);
       float back=pow(sunDot,6.)*day*harborLevel;
       vec3 transmitted=vec3(1.,.628,.202)*diffuseColor.g;
       outgoingLight*=.572+.21*tip+.277*leafLight;
       outgoingLight*=mix(vec3(.866,.853,.967),vec3(.66,.62,.843),harborLevel);
       outgoingLight+=transmitted*(.083+tip*.25)*day*leafLight;
       outgoingLight+=vec3(.219,.077,.017)*back*(.32+tip)*leafLight;
       outgoingLight+=vec3(.005,.011,.016)*(1.-night*.67);
       #include <opaque_fragment>`)
   }
   return m
 }
 const mats={solid,bough:cut(foliage(true)),frond:cut(foliage(false))}
 p.bind('palm',palm(),mats,88)
 p.bind('bush',bush(),mats,128)
 p.bind('fir',fir(),mats,88)
}

// Strata are stepped independently around each rock. They share a noise
// sample in world space across the cap, all exposed faces and all instances.
function column(seed,mesa=false){
 const f=rng(seed),v=[],c=[],indices=[],n=mesa?19:13
 const radii=Array.from({length:n},(_,k)=>.865+f()*.138+.059*Math.sin(k*3.88))
 const ridges=Array.from({length:n},()=>f()*.085-.045)
 const col=new T.Color()
 const levels=mesa?[
   [-.5,1.05,.51],[-.131,1.003,.74],[.052,.973,.85],[.092,.943,.69],[.127,.934,.63],[.144,.861,.91],
   [.172,.867,.82],[.264,.831,.94],[.278,.872,.69],[.297,.872,1],[.329,.833,.76],[.41,.805,.89],
   [.423,.788,.74],[.437,.81,.95],[.46,.808,.83],[.48,.78,.936],[.497,.736,.86],[.503,.5,.95]
 ]:[[-.49,.9,.64],[-.137,1,.78],[.109,.962,.878],[.298,.908,.812],[.431,.711,.975],[.495,.534,.94]]
 for(let j=0;j<levels.length;j++){
   const [h,r,w]=levels[j]
   for(let k=0;k<n;k++){
      const a=k*TAU/n,y=h+ridges[k]*(mesa?.499:1)+.005*f()
      const scale=(radii[k]+.052*(f()-.5))*r*.506
      const x=Math.cos(a)*scale+.036*h,z=Math.sin(a)*scale
      v.push(x,y,z)
      col.setRGB(w*(.83+f()*.168),w*(.81+f()*.18),w*(.782+f()*.21))
      c.push(col.r,col.g,col.b)
      if(j){
         const u=j*n+k,o=j*n+(k+1)%n
         indices.push(u-n,u,o-n,o-n,u,o)
      }
   }
 }
 const last=v.length/3-n
 for(let j=1;j<n-1;j++)indices.push(last,last+j+1,last+j)
 const g=geometry(v,indices,null,null,c).toNonIndexed()
 g.computeVertexNormals()
 return g
}
function monument(){
 const b=new Parts(),f=rng(451)
 for(let j=0;j<5;j++){
    const h=j===0?1:.48+.413*f(),w=j===0?1:.51+.27*f()
    const a=j*2.4,d=j===0?0:8.06
    b.add(column(302+j,true),'rock',j%2?0xb9512e:0xd46734,Math.cos(a)*d,27.41*h-29,Math.sin(a)*d,25.43*w,55*h,22.6*w,0,a)
 }
 return b.build()
}
export function cliffs(p,sky,aggregate){
 const stone=sky.shade(new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true}))
 const save=stone.onBeforeCompile
 stone.customProgramCacheKey=()=>'weathered-cliffs'
 stone.onBeforeCompile=shader=>{
   save(shader)
   shader.uniforms.strataNoise={value:aggregate}
   shader.vertexShader='varying vec3 pRock; varying float topRock;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      pRock=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      topRock=(normalize(transpose(inverse(mat3(instanceMatrix)))*objectNormal)).y;`)
   shader.fragmentShader='varying vec3 pRock; varying float topRock; uniform sampler2D strataNoise;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 a=vec2(pRock.x*.41+pRock.z*.29,pRock.y);
      vec3 grain=texture2D(strataNoise,a*vec2(.072,.188)).rgb;
      vec3 fold=texture2D(strataNoise,pRock.xz*.059).rgb;
      vec2 loc=vec2(pRock.x*.071-pRock.z*.126,pRock.y*.27);
      vec3 crust=texture2D(strataNoise,loc*vec2(.431,1.481)+fold.r*.053).rgb;
      vec3 stria=texture2D(strataNoise,a*vec2(.017,.091)).rgb;
      float erosion=texture2D(strataNoise,pRock.xz*.032+grain.br*.015).r;
      float veil=abs(fract(erosion*2.03+.24*grain.r+.07*stria.g)-.5);
      float fissure=1.-smoothstep(.002,.067,veil);
      float vein=sin(a.y*4.17+grain.r*2.+fold.r*3.8);
      float edge=.43*smoothstep(.861,1.,vein)+.124*abs(vein);
      float faces=grain.r*.44+fold.r*.56;
      outgoingLight*=.51+faces*.762+(grain.b-.46)*.916+edge*.284;
      outgoingLight*=vec3(.964,.812+.266*faces,.87+.39*fold.b);
      outgoingLight*=.598+.474*crust.r+.331*stria.r-.218*fissure+.261*(crust.g-.49);
      float rust=smoothstep(.28,.772,stria.r+crust.r*.25);
      outgoingLight*=mix(vec3(.721,.737,.799),vec3(1.,.984,.948),rust);
      outgoingLight+=vec3(.025,.014,.019)*(1.-.4*rust);
      outgoingLight=mix(outgoingLight,outgoingLight*vec3(.577,.711,.78),storm*.808+cold*.151);
      float drift=smoothstep(.179,.581,topRock+faces*.592-.346+grain.g*.13);
      vec3 cap=vec3(.631,.735,.874)*(.616+grain.b*.581+fold.r*.21);
      outgoingLight=mix(outgoingLight,cap,cold*drift);
      #include <opaque_fragment>`)
 }
 p.add('sandstone',column(383),stone,310,true)
 p.bind('butte',monument(),{rock:stone},48)
}
