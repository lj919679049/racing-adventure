import * as T from 'three'
import {rng,lerp,clamp} from './data.js'

// Four scales of periodic noise. Red locates shallow puddles, green is
// the micro-normal, blue locates compacted snow and the wavy ice margin.
function aggregate(){
 const size=384,out=new Uint8Array(size*size*4),random=rng(462)
 const octave=n=>{
   const grid=Array.from({length:n*n},()=>random())
   const val=(x,y)=>grid[(y%n)*n+(x%n)]
   const smooth=x=>x*x*(3-2*x)
   return (u,v)=>{
     const x=Math.floor(u*n),y=Math.floor(v*n)
     const a=smooth(u*n-x),b=smooth(v*n-y)
     return lerp(lerp(val(x,y),val(x+1,y),a),lerp(val(x,y+1),val(x+1,y+1),a),b)
   }
 }
 const [large,mid,fine,grit]=[6,14,42,108].map(octave)
 for(let y=0,k=0;y<size;y++)for(let x=0;x<size;x++,k+=4){
   const s=x/size,t=y/size,a=large(s,t),b=mid(s,t),c=fine(s,t),d=grit(s,t),e=random()
   out[k]=255*(.52*a+.261*b+.174*c+.045*d)
   out[k+1]=255*(.59*d+.32*e+.09*c)
   out[k+2]=255*(.19*b+.27*c+.3*d+.24*e)
   out[k+3]=255
 }
 const noise=new T.DataTexture(out,size,size)
 noise.wrapS=noise.wrapT=T.RepeatWrapping
 noise.magFilter=T.LinearFilter;noise.minFilter=T.LinearMipmapLinearFilter
 noise.generateMipmaps=true;noise.needsUpdate=true
 return noise
}
const header=`
uniform sampler2D aggregateMap,roadMirror;
uniform float wetness,iceLevel,clockRoad,mirrorEnabled,carLane,carS,headLights;
uniform mat4 reflectedPV;
varying vec3 roadVertex;`
const shale=`
 vec2 u=vMapUv;
 vec3 dust=texture2D(aggregateMap,u*vec2(1.02,.82)).rgb;
 vec3 grit=texture2D(aggregateMap,u*vec2(2.26,2.31)).rgb;
 float laneDist=abs(u.x-.5)*2.;
 float s=u.y*26.;
 float x=(u.x-.5)*26.;
 vec3 viewDir=normalize(cameraPosition-roadVertex);
 float viewAngle=pow(1.-clamp(abs(viewDir.y),0.,1.),2.);
 float rough=(dust.g-.5)*.93+(grit.b-.5)*.44;
 float edgeAO=1.-.44*smoothstep(.796,1.,laneDist);
 float line=clamp((diffuseColor.r+diffuseColor.g+diffuseColor.b-.365)*2.35,0.,1.);
 float lamps=clamp(1.-abs(sin(s*.0981748-.62)),0.,1.);
 float beam=pow(max(.001,lamps),.44)*smoothstep(.3,1.,laneDist);
 vec3 curbs=mix(vec3(.199,.682,.969),vec3(1.,.216,.027),smoothstep(.54,.56,u.x));
 curbs=mix(curbs,mix(vec3(.95,.036,.452),vec3(.059,.712,1.),step(.5,u.x)),night);
 vec3 road=outgoingLight*(.91+rough*.317+grit.r*.092)*edgeAO;
 road+=curbs*beam*(.023+night*.136)*(.76+dust.b*.66);
 road+=vec3(.046,.052,.068)*viewAngle*(1.-storm*.7)*dust.g;
 if(harborLevel>.01){
    vec2 sunlight=vec2(sin(yawSky-.51),-cos(yawSky-.51));
    float golden=pow(max(0.,dot(normalize(-viewDir.xz),sunlight)),20.);
    float tail=pow(viewAngle,1.42)*(.72+rough+grit.b*.36);
    road+=vec3(.283,.109,.051)*tail*harborLevel*golden*(1.-night)*(1.-storm)*(1.-iceLevel);
    road+=harborLevel*night*beam*(.25+grit.g)*vec3(.092,.039,.062);
 }
 if(iceLevel>.002){
    float banks=smoothstep(.47,.997,laneDist+.671*(dust.r-.47)+.21*(grit.b-.5));
    float grooves=pow(abs(sin(17.05*u.x+dust.r*.315)),5.);
    float tracks=.14+.845*smoothstep(.205,.793,dust.r+(grit.b-.5)*.38)-grooves*.18;
    float layer=clamp(.382+tracks*.518+banks*.56,0.,1.);
    float cracks=1.-smoothstep(.0,.018,abs(dust.r-.465+rough*.03));
    vec3 frost=mix(vec3(.616,.743,.894),vec3(.234,.315,.458),night);
    frost*=.831+rough*.312+grit.r*.23;
    frost+=vec3(.213,.23,.273)*banks+curbs*beam*.2;
    frost=mix(frost* .86,vec3(.128,.243,.382),clamp(grooves*.16+.43*(1.-layer),0.,.9));
    frost+=vec3(.055,.056,.064)*(cracks+grit.b-.321);
    road=mix(road,frost,iceLevel*layer*(1.-line*.711)*(1.-.431*smoothstep(.85,.92,laneDist)));
 }
 if(wetness>.002){
    float pond=smoothstep(.31,.631,dust.r+.086*(grit.b-.5));
    float water=clamp(pond*.68+.291+.276*viewAngle,0.,1.);
    float rip=sin(453.*u.y+clockRoad*3.81+grit.g*5.4);
    vec2 ripple=(vec2(rough,dust.b-.51)+.09*rip)*(.032-.021*pond);
    vec3 reflection=weatherSky(vec2(.5+.87*(u.x-.5)+ripple.x,.649+.26*abs(viewDir.y)+ripple.y));
    if(mirrorEnabled>.1){
       vec4 pt=reflectedPV*vec4(roadVertex,1.);
       vec2 st=.5+.5*pt.xy/max(.001,pt.w);
       float limit=smoothstep(.0,.073,min(min(st.x,1.-st.x),min(st.y,1.-st.y)));
       vec3 ref=texture2D(roadMirror,st+ripple).rgb;
       ref+=texture2D(roadMirror,st+ripple+vec2(.0007,.0046)).rgb;
       ref+=texture2D(roadMirror,st+ripple-vec2(.0007,.0046)).rgb;
       reflection=mix(reflection,ref/3.,limit);
    }
    vec3 damp=road*(.43+.11*dust.b)+reflection*water*(.52+viewAngle*.275)*(1.-line*.61);
    damp+=curbs*beam*(.225+night*.197)*(.53+grit.g);
    damp+=vec3(.05,.078,.112)*viewAngle*pond;
    road=mix(road,damp,wetness);
 }
 if(headLights>.01){
    float ds=s-carS;
    float dist=clamp(ds*.033,0.,1.);
    float delta=abs(abs(x-carLane)-(.92+dist*2.51));
    float front=smoothstep(1.4,4.2,ds)*(1.-smoothstep(9.,38.,ds));
    float power=exp(-delta*delta/(1.25+55.*dist*dist))*(.452-.26*dist);
    road+=vec3(.684,.822,.953)*power*headLights*front*(.5+rough*.33+line*.25);
 }
 outgoingLight=road;
`
export class Surface{
 constructor(){
   const noise=aggregate()
   this.uniforms={aggregateMap:{value:noise},roadMirror:{value:noise},reflectedPV:{value:new T.Matrix4()},
       clockRoad:{value:0},mirrorEnabled:{value:0},wetness:{value:0},iceLevel:{value:0},
       carS:{value:0},carLane:{value:0},headLights:{value:0}}
   this.camera=new T.PerspectiveCamera()
   this.plane=new T.Plane();this.forward=new T.Vector3();this.n=new T.Vector3()
   this.clip=new T.Vector4();this.q=new T.Vector4()
 }
 pave(mat){
   const before=mat.onBeforeCompile
   mat.customProgramCacheKey=()=>'dynamic-weather-surface-2'
   mat.onBeforeCompile=shader=>{
      before(shader)
      Object.assign(shader.uniforms,this.uniforms)
      shader.vertexShader='varying vec3 roadVertex;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\n roadVertex=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader=header+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',shale+'\n#include <opaque_fragment>')
   }
   return mat
 }
 update(g,world,eco){
   const u=this.uniforms,p=g.p,sky=world.sky.uniforms
   u.clockRoad.value=g.time;u.wetness.value=g.weather.wet;u.iceLevel.value=g.weather.ice
   u.carLane.value=p.x*13/g.road.at(p.s).w;u.carS.value=p.s
   u.headLights.value=clamp(.89*sky.night.value+.74*g.weather.roof+g.weather.wet*.538+g.weather.ice*.24)
   u.mirrorEnabled.value=0
   if(eco||g.weather.wet<.11)return
   this.reflect(world,g.road.frame(p.s+3.2))
 }
 reflect(world,f){
   const {camera:eye,renderer,scene}=world
   const cam=this.camera,n=this.n,u=this.uniforms
   const aspect=eye.aspect
   const width=Math.round(582*Math.min(1,aspect)),height=Math.round(582/Math.max(1,aspect))
   if(!this.target)this.target=new T.WebGLRenderTarget(width,height,{depthBuffer:true})
   if(this.target.width!==width||this.target.height!==height)this.target.setSize(width,height)
   // Mirror the eye about the current banked tangent, not a world-up plane.
   n.set(-f.cs*f.bank-f.sn*f.grade,1,f.cs*f.grade-f.sn*f.bank).normalize()
   this.plane.set(n,-n.dot(f))
   const d=this.plane.distanceToPoint(eye.position)
   if(d<=.12)return
   cam.position.copy(eye.position).addScaledVector(n,-2*d)
   cam.up.set(0,1,0).applyQuaternion(eye.quaternion).reflect(n)
   eye.getWorldDirection(this.forward).reflect(n).add(cam.position)
   cam.lookAt(this.forward);cam.updateMatrixWorld()
   cam.projectionMatrix.copy(eye.projectionMatrix)
   u.reflectedPV.value.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
   // Clip everything beneath the mirror plane to keep the ocean and bridge
   // foundations from appearing in front of reflected traffic.
   this.plane.applyMatrix4(cam.matrixWorldInverse)
   const a=this.plane.normal,v=this.clip.set(a.x,a.y,a.z,this.plane.constant+.194)
   const m=cam.projectionMatrix.elements
   this.q.set((Math.sign(v.x)+m[8])/m[0],(Math.sign(v.y)+m[9])/m[5],-1,(1+m[10])/m[14])
   v.multiplyScalar(2/v.dot(this.q))
   m[2]=v.x;m[6]=v.y;m[10]=v.z+1;m[14]=v.w
   cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert()
   const previous=renderer.getRenderTarget(),shadows=renderer.shadowMap.autoUpdate
   // Asphalt, weather and particles are excluded from this pass by layer.
   cam.layers.set(1)
   renderer.setRenderTarget(this.target)
   renderer.shadowMap.autoUpdate=false
   try{renderer.render(scene,cam)}
   finally{renderer.setRenderTarget(previous);renderer.shadowMap.autoUpdate=shadows}
   u.roadMirror.value=this.target.texture
   u.mirrorEnabled.value=1
 }
}
