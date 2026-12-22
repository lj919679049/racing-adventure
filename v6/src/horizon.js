import * as T from 'three'
import {WORLDS,asset,clamp,LENGTH,ease,lerp} from './data.js'

const background=`
 uniform sampler2D panoramaA,panoramaB;
 uniform float mixSky,yawSky,pitchSky,storm,cold,night,lightning,harborLevel,tide;
 vec3 weatherSky(vec2 uv){
   vec3 a=texture2D(panoramaA,uv).rgb;
   vec3 base=mix(a,texture2D(panoramaB,uv).rgb,mixSky);
   float haze=dot(base,vec3(.27,.64,.09));
   vec3 overcast=vec3(.226,.317,.475)*haze+base*vec3(.062,.124,.19);
   overcast=mix(overcast,base*vec3(.624,.704,.891),night);
   overcast+=vec3(.033,.049,.086)*(1.-night*.92)+vec3(.45,.68,.85)*lightning;
   return mix(base,overcast,storm);
 }
 varying vec3 skyRay;
 vec3 skySample(){
   vec3 d=normalize(skyRay);
   vec2 uv=vec2(.5+(atan(d.x,-d.z)-yawSky)*.341,pitchSky+asin(d.y)*.712);
   uv.x=1.-abs(mod(uv.x,2.)-1.);
   if(harborLevel<.01)return weatherSky(uv);
   // Sun glints move on the water below the far shoreline. Their scale
   // increases towards the near edge of the frame with the wave period.
   float bay=harborLevel*(1.-smoothstep(.275,.414,uv.y));
   vec2 ripple=vec2(sin(tide*1.75+uv.y*618.+uv.x*66.)+sin(uv.y*543.-tide*1.43),
                    cos(tide*1.9+uv.x*83.+uv.y*756.));
   vec3 col=weatherSky(uv+bay*ripple*vec2(.0037,.0015));
   vec2 ray=(uv-vec2(.326,.544))*vec2(2.14,1.);
   float dusk=1.-night;
   float warmth=harborLevel*dusk*dusk*(1.-storm)*(1.-cold);
   float aura=1./(1.+dot(ray,ray)*374.);
   float glitter=bay*pow(max(0.,.51+.23*ripple.x),8.)/(1.+ray.x*ray.x*168.);
   col+=vec3(.96,.333,.071)*warmth*(aura*.299+glitter*.31);
   return col;
 }`
export async function skies(root=''){
 const loader=new T.TextureLoader()
 return Promise.all([...WORLDS,...WORLDS.slice(0,3).map(w=>({bg:w.bg+'-winter'})),{bg:'marina-dusk'}].map(async w=>{
   const map=await loader.loadAsync(root+asset(w.bg+'.webp'))
   map.colorSpace=T.SRGBColorSpace
   map.wrapS=T.MirroredRepeatWrapping
   map.generateMipmaps=false;map.minFilter=T.LinearFilter
   return map
 }))
}
export class Horizon{
 constructor(scene,art){
   this.maps=art;this.scene=scene
   this.uniforms={panoramaA:{value:art[0]},panoramaB:{value:art[0]},mixSky:{value:0},yawSky:{value:0},pitchSky:{value:.49},harborLevel:{value:0},tide:{value:0},storm:{value:0},cold:{value:0},night:{value:0},lightning:{value:0}}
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
   scene.add(this.sky,this.ambient,this.sun,this.rim,this.sun.target)
   const shadows=this.sun.shadow
   shadows.mapSize.set(1536,1536);shadows.bias=-.00036;shadows.normalBias=.062;shadows.radius=2.34
   Object.assign(shadows.camera,{near:6,far:176,left:-34,right:34,top:32,bottom:-32});shadows.camera.updateProjectionMatrix()
   this.sun.castShadow=true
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
 update(camera,road,s,economy,g){
   const sec=road.zone(s+110)
   const prev=road.zone(s-110)
   const {rain,snow}=g.weather
   const a=road.map[prev],b=road.map[sec]
   const u=this.uniforms,t=prev===sec?0:ease((s+110-sec*LENGTH)/220)
   const dusk=road.dusk(s),harbor=lerp(+(a===3),+(b===3),t)
   const lookup=name=>this.a.set(WORLDS[a][name]).lerp(this.b.set(WORLDS[b][name]),t)
   const dark=(a===2?1-t:0)+(b===2?t:0)+dusk*.862
   const f=road.frame(s+5)
   const tunnel=road.tunnel(s)
   const shade=tunnel?ease(Math.min((s-tunnel.a)*.039,(tunnel.b-s)*.039)):0
   this.sky.position.copy(camera.position)
   const choose=(x,i)=>x!==3&&g.climate.order[i]===2?this.maps[WORLDS.length+x]:this.maps[x]
   u.panoramaA.value=choose(a,prev);u.panoramaB.value=road.id===4?this.maps[7]:choose(b,sec);u.mixSky.value=road.id===4?dusk:t
   const m=(g.time+g.climate.phase)%9.42
   const flash=g.reduced?0:(Math.exp(-m*12)*.274+Math.exp(-Math.abs(m-.169)*28)*.23)*rain*(1-shade)
   u.lightning.value=flash;u.storm.value=rain;u.cold.value=snow;u.night.value=dark
   const aim=road.point(s+12)
   this.sun.target.position.copy(aim)
   const sunRay=f.angle*.61-.578
   u.harborLevel.value=harbor;u.tide.value=g.time
   this.sun.position.set(aim.x+lerp(-48,Math.sin(sunRay)*62,harbor),aim.y+57-harbor*38,aim.z+lerp(36,-Math.cos(sunRay)*62,harbor))
   u.yawSky.value=f.angle*.61-.068
   u.pitchSky.value=.517-f.grade*.41-.039*harbor
   this.ambient.color.copy(lookup('ambient')).lerp(this.b.set(0x859ad9),dusk).lerp(this.b.set(0x93c9ff),.45*shade)
   this.ambient.groundColor.set(0x8a8496).lerp(this.b.set(0x9858db),dark)
   this.ambient.color.lerp(this.b.set(0xb6ceeb),rain*.67+snow*.291)
   this.ambient.intensity=1.731+.259*dark-.382*shade-.203*rain+flash
   this.sun.color.copy(lookup('key')).lerp(this.b.set(0xcbdff5),rain*.93+snow*.517)
   this.ambient.groundColor.lerp(this.b.set(0x526678),rain*.83).lerp(this.b.set(0xc5dcf7),snow*.792)
   this.ambient.color.lerp(this.b.set(0xa8c7f0),rain*.68)
   this.ambient.intensity+=.291*snow+.076*rain-.235*harbor*(1-dark)*(1-rain)
   this.sun.shadow.intensity=.81-.338*rain-.155*snow
   this.sun.intensity=(2.465-1.155*dark-1.231*shade)*(1-.868*rain-.429*snow)+flash*2.6
   this.rim.color.set(0xc5eaff).lerp(this.b.set(0xff8be7),dark)
   this.rim.color.lerp(this.b.set(0x9acaff),rain*.77)
   this.rim.intensity=lerp(.83,1.837,dark)+shade*.65+snow*.19+rain*.185+flash*2
   this.scene.fog.color.copy(lookup('air')).lerp(this.b.set(0x9657a2),dusk).lerp(this.b.set(0x356490),shade)
   this.scene.fog.color.lerp(this.b.set(dark>.56?0x284571:0x6585a3),rain*.82).lerp(this.b.set(dark>.56?0x7491bb:0xd3e8fa),snow*.79)
   this.scene.fog.near=(economy?49:67)-rain*25-snow*31
   this.scene.fog.far=(economy?193:252)-rain*48-snow*53
   this.scene.environmentIntensity=.951-.218*dark-.127*rain+.105*snow
 }
}
