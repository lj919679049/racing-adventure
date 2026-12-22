import * as T from 'three'
import {ease,clamp,lerp,TAU} from './data.js'
import {Parts,slab,PI2} from './mesh.js'

const {sin,cos,PI}=Math
const ice=0x1ffaff,white=0xfffaff,hot=0xff5b09,sun=0xffd654
const shades=[0x16b9ff,0x61ddff,0xff6711,0x1cf6ff,0xff2b7a,0xfa460b,0xff0737,0xffb318]
const random=x=>Math.abs(sin(x*165.3618)*3127.15)%1
const curve=(n,fn)=>Array.from({length:n+1},(_,j)=>fn(j/n))
const directions=[-1,1]
const vertex=`
 varying vec2 face;
 void main(){
    face=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragment=`
 precision highp sampler3D;
 varying vec2 face;
 uniform sampler3D noiseMap;
 uniform float age,fade,mode;
 uniform vec3 color;
 float gas(vec3 p){return texture(noiseMap,p/48.).r;}
 void main(){
   float x=face.x,y=face.y;
   vec3 p=vec3(29.*x+5.*y-6.*age,y*4.-age*3.3,age*2.46);
   float n=.498*gas(p)+.314*gas(2.13*p+1.214)+.188*gas(5.09*p);
   float lip=1.-smoothstep(.052,.826,abs(y-.27+n*.17));
   float r=1.-smoothstep(.071,.638+n*.399,y);
   float skin=exp(-90.*pow(abs(y-.17+.086*n),2.));
   float h=abs(2.*x-1.);
   float opacity=smoothstep(.02,.24,1.-h);
   vec3 c=mix(color*.62,vec3(1.16,1.29,1.37),skin*.868+lip*.14);
   float alpha=r*(.34+.393*n)+skin*.61;
   if(mode==1.){
     float v=sin(41.*y+n*4.711-4.*age+6.*x);
     float u=pow(max(0.,v),9.);
     c=mix(vec3(.27,.511,.674),vec3(1.53,1.69,1.95),n+u*.37);
     alpha=(.14+u*.61+.26*lip)*r+.19*skin;
   }
   if(mode==2.){
     float k=smoothstep(.09,.736,1.-y+.95*(n-.561));
     c=mix(vec3(.28,.014,.004),vec3(1.67,.29,.031),k)+k*k*lip*vec3(.78,.61,.21);
     alpha=smoothstep(.16,.76,k)*(.42+.42*lip);
   }
   if(mode==6.){
     float phase=.5+.5*cos(y*31.+n*2.+3.*x);
     alpha=(.16*r+.82*phase*phase*phase)*r;
     c=color*(.7+1.25*phase)+vec3(.92,.335,.184)*skin;
   }
   gl_FragColor=vec4(c,fade*opacity*alpha);
 }`
// A banked, deformable pressure sheet. Its points come from the attack
// solution for this very frame, including handedness and charge.
class Pressure{
 constructor(scene,map){
    this.u={noiseMap:map,age:{value:0},fade:{value:0},mode:{value:0},color:{value:new T.Color()}}
    const mat=new T.ShaderMaterial({uniforms:this.u,vertexShader:vertex,fragmentShader:fragment,
       side:T.DoubleSide,transparent:true,depthWrite:false})
    mat.forceSinglePass=true
    const geo=new T.PlaneGeometry(1,1,64,9)
    this.pos=geo.attributes.position.setUsage(T.DynamicDrawUsage)
    this.node=new T.Mesh(geo,mat)
    this.node.visible=this.node.frustumCulled=false;this.node.renderOrder=3
    scene.add(this.node)
 }
 draw(g,t,fade,tint,point){
   if(fade<.012)return
   this.node.visible=true
   this.u.mode.value=g.model;this.u.age.value=t;this.u.fade.value=fade
   this.u.color.value.set(tint)
   for(let k=0;k<=64;k++)for(let j=0;j<=9;j++){
      const [s,x,y]=point(k/64,1-j/9)
      const f=g.road.frame(s)
      this.pos.setXYZ(k+j*65,f.x+f.cs*x,f.y+f.bank*x+y,f.z+f.sn*x)
   }
   this.pos.needsUpdate=true
 }
}
// Scalloped, spinning air cutters for Spider. Both copies share one draw.
function edgeDisc(pool){
 const b=new Parts(),blade=slab([[.26,-.12],[1.37,-.18],[1.53,.79],[1.08,.25],[.36,.21]],.053,.018)
 b.materialOverride='disc'
 b.add('cylinder','trim',0x2e1b2d,0,0,0,1.34,.146,1.34)
 b.add('cylinder','trim',0xe5e4fa,0,.09,0,1.111,.156,1.111)
 b.add('hex','trim',0xba1126,0,.203,0,.711,.187,.711)
 for(let i=0;i<9;i++){
   const a=i*TAU/9
   b.world.makeRotationY(a)
   b.add(blade,'trim',i%2?0xfff5f9:0xa3b4c9,0,-.031,0,1,1,1,-PI2)
   b.add('box','trim',0xef144e,.858,.036,-.093,.691,.061,.143)
 }
 const mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.632,roughness:.197,side:T.DoubleSide})
 pool.add('saw',b.build().disc,mat,2)
}
export class WeaponFX{
 constructor(scene,f){
   this.field=new Pressure(scene,f.transonic.u.noiseMap)
   edgeDisc(f.pool)
 }
 update(f,g,other=false){
   this.field.node.visible=false
   if(!g.overdrive)return
   const p=g.p,a=g.special,t=g.time-a.at,fade=a.out*(g.reduced?.64:1)*(1-.67*(g.focus?.weight||0))
   const color=shades[g.model],pool=f.pool
   this.set=(s,x,h)=>pool.at(g.road.frame(s),x,h)
   const point=(s,x,h)=>f.point(p.s+s,p.x+x,h)
   this.set(p.s,p.x,.12)
   pool.put('glare',color,0,0,1.861,5.27*fade,7.17*fade,1,-PI2)
   for(const side of directions){
      const trail=(other?[]:f.tail.slice(0,24)).map(v=>{
         const z=1.534,dx=side*.761*cos(v.yaw)+z*sin(v.yaw)
         const pt=f.point(v.s-z*cos(v.yaw)+side*.761*sin(v.yaw),v.x+dx,v.h+.319)
         pt.a=ease(1-(g.time-v.time)/.199)
         return pt
      })
      f.light.line(trail,.178,color,fade);f.light.line(trail,.049,white,.89*fade)
   }
   const age=g.time-a.last
   const state={a,t,age,fade,p,pool,point,color}
   this[['spring','turbine','vents','relay','vacuum','bite','resonate','twins'][g.model]](f,g,state)
 }
 spring(f,g,{a,t,p,point,pool,age,fade,color}){
   const lift=Math.sqrt(a.peak),m=a.stage===1?1.29:1
   for(const dir of directions){
      const x=dir*1.7
      this.set(p.s,p.x+x,.077)
      pool.put('glare',ice,0,0,0,3.221*m,5.73*m,1,-PI2)
      if(lift<.02)continue
      for(let j=0;j<4;j++){
         const pts=curve(38,v=>{
            const ang=v*11.66-t*12.4+j*1.56
            const r=.23+(1-v)*.787
            return point(-2.26*(1-v)-cos(ang)*r,x+sin(ang)*r,.08+(p.h+.548)*v)
         })
         f.ink.line(pts,.142,j===0?white:color,fade*lift*.55)
         f.light.line(pts,j===0?.117:.04,ice,fade*lift*.91)
      }
      pool.put('glare',ice,0,p.h*.81,.14,2.87*lift,2.756*lift,1)
   }
   if(age>=.44)return
   const d=ease(age/.325)*(a.wave?54:38),s=a.atS+d
   this.field.draw(g,t,fade*ease((.45-age)/.188),color,(u,v)=>{
      const q=u*2-1
      return [s-q*q*7.8-v*3,a.atX+q*14.45,.091+v*4.84*(1-.43*q*q)]
   })
 }
 turbine(f,g,{a,t,p,point,pool,fade,color}){
   const sweep=t%1.794,dir=(Math.floor(t/1.794)%2?-1:1)*a.side
   const start=clamp((sweep-.37)/1.087)
   const alive=fade*Math.abs(a.bank)
   if(alive<.021)return
   const wake=(u,v)=>{
      const k=start-(1-u)*.684,theta=(k-.5)*PI*1.46
      const r=(5.553+7.02*sin(start*PI))*(.477+.523*u)+v*1.649
      return [p.s+r*cos(theta)-v*.763,p.x+dir*r*sin(theta),.064+v*(1.75+4.33*Math.sqrt(u))]
   }
   this.field.draw(g,t,alive,color,wake)
   for(let n=0;n<(f.eco?9:17);n++){
      const v=random(n+31)
      const pts=curve(30,q=>{
         const u=q*.764+.225+.016*sin(q*8.66+t*4.73+v*11.)
         const [s,x,h]=wake(u,v*.791)
         return f.point(s-1.12*v,x+.427*sin(15*q-n+t*9),h+.359*sin(8*u+n+t*9))
      })
      f.light.line(pts,n%3?.046:.081,n%2?white:ice,alive)
   }
   this.set(p.s+a.reach,p.x+a.offset,.3)
   pool.put('glare',0x40bbff,0,1.24,0,7.86*alive,5.91*alive,1)
   this.set(p.s,p.x,.29)
   for(let i=0;i<22;i++){
      const k=(t*2.428+i*.418)%1,r=.54+k*2.42
      pool.put('smoke',i%2?0x91b7d3:0xcedce5,(i%2?1:-1)*.975+p.yaw*3*k,.234+r*random(i+66)*.811,
       1.27+k*8.13,r*alive,r*alive,1)
   }
 }
 vents(f,g,{a,p,pool,point,fade,color,t,age}){
    const k=a.charge
    this.set(p.s,p.x,p.h)
    for(const side of directions){
       const x=side*1.83
       pool.put('glare',hot,x,.56,0,(2.79+k*1.74)*fade,3.69*fade,1)
       for(let j=0;j<16;j++){
          const u=(t*1.838+j*.618)%1,q=.044*(1-u)*fade
          pool.put('core',j%3?hot:sun,x+side*.397*sin(j)+side*u,.49+u*(1+1.89*random(j)),
            1+u*6.683,q,.1,.483*fade,-.2,side*.17)
       }
    }
    if(age>.51)return
    const blast=fade*ease((.564-age)/.248)
    const r=(11.25+11.68*a.strength)*ease(age/.228)
    const wave=(u,v)=>{
       const b=(u-.5)*TAU,z=r+v*(1.25+sin(b*17.56+t*4.879)*.82)
       return [p.s+3+z*cos(b),p.x+z*sin(b),.033+v*(4.79+a.strength*4.42)]
    }
    this.field.draw(g,t,blast,color,wave)
    const edge=curve(52,u=>f.point(...wave(u,0)))
    f.light.line(edge,.644,hot,blast,false)
    f.light.line(edge,.196,sun,blast,false)
 }

 relay(f,g,{a,t,p,pool,fade,color}){
   for(let j=1;j<a.trail.length;j++){
      const start=a.trail[j-1],end=a.trail[j]
      if(end.s<p.s-28)continue
      const k=fade*ease((1.03-g.time+end.time)/.38)
      const at=(q,h=0)=>f.point(lerp(start.s,end.s,q),lerp(start.x,end.x,q),.104+h)
      const wake=curve(40,v=>at(v))
      f.ink.line(wake,1.97,0x1851e4,.533*k)
      f.light.line(wake,.871,color,.581*k)
      f.light.line(wake,.207,white,.938*k)
      const n=f.eco?3:6
      for(let i=0;i<n;i++){
          f.bolt(at(i/n,1.69*random(i+3)),at((i+1)/n,1.42*random(i+5)),ice,t,i*7.61,1.36,.154*k)
      }
      this.set(end.s,end.x,.094)
      pool.put('glare',0x17baff,0,.89,0,5.824*k,8.77*k,1)
      pool.put('glare',ice,0,.09,0,6.771*k,6.711*k,1,-PI2)
      for(const side of directions){
         const pts=curve(18,v=>f.point(end.s+side*sin(v*6.21+t*14)*.267,end.x+side*sin(v*3.18)*1.996,.137+v*4.959))
         f.light.line(pts,.17,ice,k)
      }
   }
   this.set(p.s,p.x,p.h+.463)
   for(const s of directions){
      pool.put('glare',ice,s*1.794,.37,0,2.5*fade,2.5*fade,1)
      if(a.trail.length)f.bolt(f.point(p.s,p.x+s*1.544,.72),f.point(a.trail.at(-1).s,a.trail.at(-1).x,.66),color,t,3*a.wave+s,.868,.086*fade)
   }
 }
 vacuum(f,g,{a,t,p,pool,fade,color,point,age}){
    if(a.wave<0||a.wave!==Math.floor(t/.744)||age>.651)return
    const d=clamp(age/.642)
    const k=fade*ease((d+.025)/.113)*ease((1-d)/.143)
    const span=1+1.141*d
    for(const s of directions){
       const x=s*a.width,z=a.reach,h=.721+.431*sin(5*d+s)
       this.set(p.s+z,p.x+x,h)
       pool.put('saw',undefined,0,0,0,1.671*k*span,1.467*k,1.671*k*span,.193+.177*d,33*t*s,.331*s)
       pool.put('glare',color,0,-h+.146,0,6.16*k,8.1*k,1,-PI2)
       pool.put('glare',0xff046e,0,.147,0,6.117*k,2.313*k,1)
       for(let j=0;j<5;j++){
          const arc=curve(24,v=>{
             const start=TAU*j/5+t*s*16,z=start+v*1.786
             const r=(2.73+v*1.61)*k*span
             return point(a.reach+r*cos(z),x+r*sin(z),h+span*(.697*s*sin(z)+.331*sin(2*z)))
          })
          f.light.line(arc,.31*span,color,k)
          f.light.line(arc,.079*span,white,k)
          f.ink.line(arc,.086,white,k*.937)
       }
       for(let i=0;i<7;i++){
          const path=curve(25,v=>{
             const y=clamp(d-(1-v)*.361),theta=t*27+i+13*v
             return point(3.77+46*y,s*(y-.52)*22+span*2.14*cos(theta),h+.462*sin(theta))
          })
          f.light.line(path,i?.14:.277,i%3?color:0xffaff2,k)
          f.ink.line(path,.29,color,.36*k)
       }
    }
 }
 bite(f,g,{a,p,t,pool,fade,age,point,color}){
    const j=a.jaw
    if(!j)return
    const k=j.out*fade
    const reach=a.reach||4.58
    const glow=j.snap*k
    this.set(p.s,p.x,p.h)
    for(const s of directions){
       pool.put('glare',sun,s*1.57,1.13, -1.83,1.11*k,1.297*k,1)
       pool.put('glare',hot,s*1.17,.3, -4.83,2.88*k,1.41*k,1)
       for(let n=0;n<(f.eco?6:17);n++){
         const v=(t*(1.11+random(n+51))+n*.517)%1
         const x=s*(1.48+v*(.45+1.963*random(12+n)))
         const size=k*(.044+.027*random(n+1))
         pool.put('core',n%3?hot:sun,x,.142+v*.651*sin(PI*v),-3.81+v*8.507,size,size,k*.873,0,s*.23)
       }
    }
    if(a.locked){
       const c=g.cars[a.locked],x=c.x-p.x,d=c.s-p.s
       for(const s of directions)for(const z of directions){
         const pts=[[.67,1],[1,1],[1,.516]].map(([a,b])=>point(d+z*b*2.41,x+s*a*1.638,c.h+.136))
         f.ink.line(pts,.196,0x7c0d04,k,false);f.light.line(pts,.113,sun,k,false)
       }
    }
    if(glow>.001){
       this.set(p.s+reach,p.x+a.offset,p.h+1.264)
       pool.put('glare',hot,0,0,0,9.61*glow,3.47*glow,1)
       pool.put('glare',0xfff4dd,0,.03,0,11.71*glow,.647*glow,1)
    }
 }
 resonate(f,g,{a,t,p,pool,fade,color,age}){
   this.set(p.s,p.x,p.h)
   const c=Math.abs(cos(p.yaw)),s=sin(p.yaw)
   for(const dir of directions){
      const x=dir*1.307*cos(p.yaw)+1.943*s,z=1.94*cos(p.yaw)-dir*1.31*s
      const r=(1.31+a.bank*2.14)*fade
      pool.put('glare',color,x,.84,z,r,r,1)
      pool.put('glare',0xffe3be,x,.76,z,r*.448,r*.387,1)
   }
   if(age>.681||a.wave<0)return
   const k=fade*ease((.66-age)/.213)
   const dir=a.wave%2?1:-1
   const wave=(u,v)=>{
      const x=(u-.5)*a.width*2
      return [p.s+a.reach-dir*(Math.abs(x)*.52+v*4.04),p.x+x,.047+v*(3.333+Math.abs(x)*.127)]
   }
   this.field.draw(g,t,k,color,wave)
   for(let j=0;j<4;j++){
      const ring=curve(38,u=>{
         const [s,x,h]=wave(u,.083+.231*j+.067*sin(14*u+t*5))
         return f.point(s,x,h)
      })
      f.ink.line(ring,.334,color,.744*k)
      f.light.line(ring,.156,j%2?0xff5631:0xff1142,k)
      f.light.line(ring,.045,white,k)
   }
   const flash=fade*ease((.28-age)/.227)
   this.set(p.s,p.x,.107)
   pool.put('glare',color,0,0,dir,12*flash,12*flash,1,-PI2)
 }
 twins(f,g,{a,p,t,pool,fade,color,point}){
   const m=a.mate
   if(!m)return
   const power=m.thrust*fade,cx=(m.x+p.x)*.5
   for(const q of [p,m]){
      this.set(q.s,q.x,q.h+.451)
      const side=q===m?m.side:-m.side
      const k=fade*.452+power*.754
      for(const dir of directions){
         const x=dir*.883
         pool.put('glare',sun,x,.136,2.08,2.6*k,2.03*k,1)
         pool.put('glare',color,x,-.371,2.918,2.33*k,8.173*k,1,-PI2)
         for(let j=0;j<5;j++){
             const z=(t*3.4+.21*j)%1
             pool.put('core',j%2?sun:white,x+dir*z*.263,.069+.074*sin(z*TAU),2.023+z*2.811,
               (1-z)*k*.572,k*.361*(1-z),1.84*k)
         }
      }
      for(let j=0;j<(f.eco?5:11);j++){
         const arc=curve(32,v=>{
            const r=1.156+v*1.111+random(j+4)*.639
            const z=9.919-v*16.615,rot=v*5.86+j*2.356-t*7.64
            const x=lerp(cx,q.x,ease(.07+v*2.27))+side*(1+sin(rot)*.33)*r
            const pt=f.point(p.s+z,x,.76+q.h+r*.423*cos(rot))
            pt.a=.247+.682*power
            return pt
         })
         f.light.line(arc,.076,j%3?sun:white,k)
         f.ink.line(arc,.214,color,.498*k)
      }
   }
   this.field.draw(g,t,power*.88,color,(u,v)=>{
      const x=(u-.5)*15.63
      return [p.s+6+13.31*m.thrust-.89*Math.abs(x)-v*6.2,cx+x,.069+v*2.84+Math.abs(x)*.097]
   })
 }
}
