import * as T from 'three'
import {WORLDS,asset,clamp,LENGTH,ease,lerp} from './data.js'

const background=`
 uniform sampler2D panoramaA,panoramaB;
 uniform float mixSky,yawSky,pitchSky;
 varying vec3 skyRay;
 vec3 skySample(){
   vec3 d=normalize(skyRay);
   vec2 uv=vec2(.5+(atan(d.x,-d.z)-yawSky)*.341,pitchSky+asin(d.y)*.712);
   uv.x=1.-abs(mod(uv.x,2.)-1.);
   return mix(texture2D(panoramaA,uv).rgb,texture2D(panoramaB,uv).rgb,mixSky);
 }`
export async function skies(){
 const loader=new T.TextureLoader()
 return Promise.all(WORLDS.map(async w=>{
   const map=await loader.loadAsync(asset(w.bg+'.webp'))
   map.colorSpace=T.SRGBColorSpace
   map.wrapS=T.MirroredRepeatWrapping
   map.generateMipmaps=false;map.minFilter=T.LinearFilter
   return map
 }))
}
export class Horizon{
 constructor(scene,art){
   this.maps=art;this.scene=scene
   this.uniforms={panoramaA:{value:art[0]},panoramaB:{value:art[0]},mixSky:{value:0},yawSky:{value:0},pitchSky:{value:.49}}
   this.sky=new T.Mesh(new T.SphereGeometry(350,38,24),new T.ShaderMaterial({
     uniforms:this.uniforms,side:T.BackSide,depthWrite:false,depthTest:false,
     vertexShader:`
       varying vec3 skyRay;
       void main(){skyRay=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
     fragmentShader:background+`
       void main(){
        gl_FragColor=vec4(skySample(),1.);
        #include <colorspace_fragment>
       }`
   }))
   this.sky.frustumCulled=false;this.sky.renderOrder=-10
   this.sun=new T.DirectionalLight(0xfff1dc,2)
   this.sun.position.set(-41,64,28)
   this.ambient=new T.HemisphereLight(0xeffaff,0x818baa,2.1)
   this.rim=new T.DirectionalLight(0xe9fbff,1.1);this.rim.position.set(15,14,-28)
   scene.add(this.sky,this.ambient,this.sun,this.rim)
   scene.fog=new T.Fog(0xa9ddf4,62,243)
   this.a=new T.Color();this.b=new T.Color()
 }
 // Fade distant solid objects into the ray behind them. The last visible
 // section can then retire from the draw list without cutting off towers.
 shade(m){
   if(m.transparent)return m
   m.customProgramCacheKey=()=>'circuit-horizon-1'
   m.onBeforeCompile=shader=>{
     Object.assign(shader.uniforms,this.uniforms)
     shader.vertexShader='varying vec3 skyRay;\n'+shader.vertexShader.replace('#include <fog_vertex>',
       '#include <fog_vertex>\n skyRay=mvPosition.xyz*mat3(viewMatrix);')
     shader.fragmentShader=background+'\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
        #ifdef USE_FOG
         float haze=smoothstep(fogNear,fogFar,vFogDepth);
         gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.58*haze);
         if(haze>.16)gl_FragColor.rgb=mix(gl_FragColor.rgb,linearToOutputTexel(vec4(skySample(),1.)).rgb,smoothstep(.16,1.,haze));
        #endif`)
   }
   return m
 }
 update(camera,road,s,economy){
   const sec=road.zone(s+80)
   const prev=road.zone(s-50)
   const a=road.map[prev],b=road.map[sec]
   const u=this.uniforms,t=a===b?0:ease((s+80-sec*LENGTH)/130)
   const lookup=name=>this.a.set(WORLDS[a][name]).lerp(this.b.set(WORLDS[b][name]),t)
   const dark=(a===2?1-t:0)+(b===2?t:0)
   const f=road.frame(s+5)
   const tunnel=road.tunnel(s)
   const shade=tunnel?ease(Math.min((s-tunnel.a)*.039,(tunnel.b-s)*.039)):0
   this.sky.position.copy(camera.position)
   u.panoramaA.value=this.maps[a];u.panoramaB.value=this.maps[b];u.mixSky.value=t
   u.yawSky.value=f.angle*.61-.068
   u.pitchSky.value=.517-f.grade*.41
   this.ambient.color.copy(lookup('ambient')).lerp(this.b.set(0x93c9ff),.45*shade)
   this.ambient.groundColor.set(0x8a8496).lerp(this.b.set(0x9858db),dark)
   this.ambient.intensity=2.12+.34*dark-.46*shade
   this.sun.color.copy(lookup('key'))
   this.sun.intensity=2.13-.41*dark-1.25*shade
   this.rim.color.set(0xc5eaff).lerp(this.b.set(0xff8be7),dark)
   this.rim.intensity=lerp(.99,2.43,dark)+shade*.6
   this.scene.fog.color.copy(lookup('air')).lerp(this.b.set(0x356490),shade)
   this.scene.fog.near=economy?49:67
   this.scene.fog.far=economy?193:252
   this.scene.environmentIntensity=1.04-.17*dark
 }
}
