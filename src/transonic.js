import * as T from 'three'
import {ease,clamp,rng} from './data.js'
import {align} from './pool.js'

// A continuous, tileable volume. The wind samples this at three different
// scales. Trilinear filtering and advection keep it coherent through a pan.
function moisture(){
 const n=48,random=rng(711)
 const data=new Uint8Array(n**3)
 for(let i=0;i<data.length;i++)data[i]=Math.floor(256*random())
 const map=new T.Data3DTexture(data,n,n,n)
 map.wrapS=map.wrapT=map.wrapR=T.RepeatWrapping
 map.format=T.RedFormat;map.minFilter=map.magFilter=T.LinearFilter
 map.unpackAlignment=1;map.needsUpdate=true
 return map
}
const vertex=`
 varying vec3 origin,hit;
 void main(){
    origin=transpose(mat3(modelMatrix))*(cameraPosition-modelMatrix[3].xyz);
    hit=position;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const medium=`
 precision highp sampler3D;
 varying vec3 origin,hit;
 uniform sampler3D noiseMap;
 uniform float age,power,beat,level,scaleFX;
 float air(vec3 p){return texture(noiseMap,p/48.).r;}
 float eddy(vec3 p){
    return .52*air(p*1.81)+.31*air(p.yzx*4.97)+.17*air(p.zxy*11.31);
 }
 float random(vec2 co){return fract(52.982*fract(dot(co,vec2(.06711,.00584))));}
`
// March only the five-metre volume immediately around the car. Air gets
// denser across the compression front then boils away in a lower pressure
// wake. The sightline along the centre is left clear for the driver.
const vapor=medium+`
 void main(){
    vec3 dir=normalize(hit-origin);
    vec3 edge=mix(vec3(-6.,-1.28,-2.86),vec3(6.,5.8,4.48),step(vec3(0.),dir));
    vec3 last=(edge-hit)/dir;
    float stepSize=min(last.x,min(last.y,last.z))/(level>.5?16.:8.);
    float offset=random(gl_FragCoord.xy);
    vec3 color=vec3(0.);float remain=1.;
    float arc=.067*sin(9.*age)+.067*beat;
    vec2 eye=origin.xy-dir.xy*((origin.z+.12)/min(-.00001,dir.z));
    float sight=smoothstep(1.31,2.33,length(eye*vec2(1.,1.05)))
      *mix(.068+.167*beat,1.,smoothstep(.62,2.88,abs(eye.x)));
    if(sight<.01||origin.z<.15)discard;
    for(int i=0;i<16;i++){
      if((level<.5&&i>=8)||remain<.03)break;
      vec3 p=hit+dir*stepSize*(float(i)+offset);
      float z=p.z+2.86;
      float r=length(p.xy*vec2(1.,1.16));
      float cone=z*(.83+arc)-.033*z*z+.21;
      float gap=r-cone;
      if(gap>1.29||gap< -1.76||r<.94)continue;
      float clear=smoothstep(1.1,2.36,r)*smoothstep(-1.28,-.68,p.y)
        *smoothstep(0.,1.76,4.48-p.z)*smoothstep(0.,.95,6.-abs(p.x));
      vec3 a=vec3(p.xy*(1.-.062*z),z*.37-age*6.4);
      float n=eddy(a+vec3(.71*sin(1.7*p.y+age*3.),.34*cos(p.x*2.-age*2.),age*2.7));
      float u=gap+(n-.5)*2.67;
      float lip=exp(-17.*u*u);
      float rho=smoothstep(-1.51,-.23,u)*(1.-smoothstep(.03,.53,u))*(.274+.608*beat)
         *clear*(.367*lip+1.76*smoothstep(.39,.73,n));
      vec3 shade=mix(vec3(.09,.173,.34),vec3(1.14,1.23,1.29),clamp(n*1.2+p.y*.039+.139*u,0.,1.));
      shade+=vec3(1.,1.17,1.34)*(.167+.61*beat)*lip;
      shade+=vec3(1.25,.37,.09)*pow(max(0.,-.37*p.x+.04)*.44,3.)*n;
      float absorb=1.-exp(-rho*stepSize*1.56);
      color+=remain*shade*absorb;
      remain*=1.-absorb;
    }
    float alpha=(1.-remain);
    gl_FragColor=vec4(color/max(alpha,.001),alpha*power*sight*(.76+.146*beat));
 }`
// Turbulent twin exhausts with alternating expansion cells. Integrate a
// radial section on the eye ray, instead of placing strips in screen space.
const afterburner=medium+`
 void main(){
    vec3 ray=normalize(hit-origin);
    vec3 end=mix(vec3(-.64,-.64,0.),vec3(.64,.64,5.64),step(vec3(0.),ray));
    vec3 d=(end-hit)/ray;
    float stepSize=min(d.x,min(d.y,d.z))*.1;
    float off=random(gl_FragCoord.xy);
    vec3 c=vec3(0.);
    for(int i=0;i<10;i++){
      vec3 p=hit+ray*stepSize*(float(i)+off);
      float z=p.z;
      float n=air(vec3(4.*p.xy,2.59*z-33.*age));
      float cell=.5+.5*cos(9.3*z-.42*z*z+.267*sin(age*37.));
      float radius=(.216+.062*sin(7.41*z))*(1.-.08*z)+.107*(n-.5);
      float x=length(p.xy)/radius;
      float fade=1.-smoothstep(.18,5.64,z);
      vec3 core=mix(vec3(.035,.45,2.6),vec3(2.92,1.72,.54),cell*fade*fade);
      c+=fade*(exp(-3.19*x*x)*core*(.86+2.56*cell)+
        exp(-.66*x*x)*vec3(.029,.391,1.5)*n+
        exp(-13.*x*x)*vec3(2.6,3.37,3.8)*cell*cell);
    }
    gl_FragColor=vec4(c*stepSize*1.99,power*(.8+.39*beat));
 }`
// The outer face of each shock propagates at exactly the same position as
// the racing simulation. No billboard or always-on ring at the back.
const shock=medium+`
 void main(){
   vec2 v=hit.xy*vec2(.79,1.37);
   float r=length(v);
   float n=eddy(vec3(v*.81,age*7.6));
   float d=r-scaleFX+.97*(n-.5);
   float k=smoothstep(-1.16,-.31,hit.y);
   float mist=exp(-.57*d*d)*smoothstep(.11,.86,n);
   float front=exp(-29.*d*d);
   float aft=exp(-12.*(d+.71)*(d+.71));
   vec3 light=vec3(.166,.53,.91)*mist+vec3(.76,1.19,1.54)*front+vec3(.39,.76,1.52)*aft;
   gl_FragColor=vec4(light,k*power*.68);
 }`
export class Transonic{
 constructor(scene){
   const uniforms=this.u={noiseMap:{value:moisture()},age:{value:0},beat:{value:0},power:{value:0},level:{value:1},scaleFX:{value:1}}
   const make=(g,shader,order,add=true)=>{
     const m=new T.Mesh(g,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
       blending:add?T.AdditiveBlending:T.NormalBlending,vertexShader:vertex,fragmentShader:shader}))
     m.renderOrder=order;m.visible=false
     scene.add(m);return m
   }
   this.cloud=make(new T.BoxGeometry(12,7.08,7.34).translate(0,2.26,.81),vapor,5,false)
   this.bow=make(new T.PlaneGeometry(39,20),shock,4)
   this.engines=[-1,1].map(()=>make(new T.BoxGeometry(1.28,1.28,5.64).translate(0,0,2.82),afterburner,6))
   this.local=new T.Vector3()
 }
 update(fx,g){
   const q=g.p,main=g.model===1&&g.powers[3].active
   const on=!!(main&&!q.rebuild&&!q.fall)
   this.cloud.visible=this.bow.visible=this.engines[0].visible=this.engines[1].visible=on
   if(!on)return
   const a=g.time-g.special.at,phase=a%.81,front=g.road.frame(q.s)
   const fade=ease(main/.37)*ease((a+.026)/.145)*(1-.79*(g.focus?.weight||0))
   const beat=ease((.38-phase)/.31)
   const u=this.u
   u.age.value=a;u.power.value=fade*(g.reduced?.69:1)
   u.beat.value=beat;u.level.value=fx.eco?0:1
   const cloud=align(this.cloud,front,q.x,q.h+.611)
   cloud.rotateY(q.yaw*.81)
   align(this.bow,g.road.frame(q.s+5+phase*74),q.x*(1-ease(phase/.39)),.71)
   u.scaleFX.value=1.67+14*ease(phase/.81)
   for(const [i,engine] of this.engines.entries()){
     engine.quaternion.copy(cloud.quaternion)
     engine.position.copy(cloud.position).add(this.local.set((2*i-1)*.728,-.095,1.736).applyQuaternion(cloud.quaternion))
     engine.rotateY((2*i-1)*.048)
   }
   const p=fx.pool
   p.at(front,q.x,q.h+.48)
   for(const side of [-1,1]){
      p.put('glare',0x12a6ff,.79*side,.06,2.11,2.97*fade,1.84*fade,1)
      p.put('glare',0xffab58,.79*side,.06,2.13,1.1*fade,.84*fade,1)
      p.put('glare',0x088eff,.97*side,-q.h-.371,3.37,2.36*fade,7.74*fade,1,-Math.PI/2)
      // Vortex filaments caught as the rarefaction passes the fenders.
      for(let j=0;j<(fx.eco?7:17);j++){
         const line=[],seed=j*2.399,v=(a*1.283+j*.617)%1
         for(let k=0;k<=15;k++){
            const t=clamp(v-k*.023),z=t*7.4,rot=seed+z*.94-a*8.23
            const r=1.16+(.19+.11*Math.sin(seed))*z+.19*Math.cos(rot)
            const x=q.x+side*r+q.yaw*(z-1.51)
            const h=q.h+.73+.106*z+(.17+.119*z)*Math.sin(rot)
            const pt=fx.point(q.s+1.47-z,x,h)
            pt.a=Math.sin(t*Math.PI)*(.53+.45*Math.sin(rot)**2)
            line.push(pt)
         }
         fx.ink.line(line,j%3?.044:.082,0xe9f9ff,.46*fade)
         fx.light.line(line,j%3?.016:.041,0x98dfff,.56*fade)
      }
   }
 }
}
