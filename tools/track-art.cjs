// Photograph the track selector with the same cars, lighting and race
// geometry as the player will see. Start tools/serve.mjs before shooting.
const {chromium}=require('playwright'),sharp=require('sharp')
const fs=require('node:fs'),path=require('node:path')
const out=process.env.OUT||path.resolve(__dirname,'../assets')
const base=process.env.BASE||'http://127.0.0.1:8956'
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const scan=!!process.env.PROOFS
const models=[0,1,2,3,6]
const camera=[
  [933,1.95,-1.74,2.41,6.59,.37,1.28,4.79,-.126],
  [158,1.9,-2.43,2.04,6.88,.07,1.22,4.33,.059],
  [1462,5.67,2.51,1.83,6.73,3.86,1.24,4.24,.078],
  [158,2.07,-2.42,1.85,6.67,.03,1.34,4.3,.116],
  [780,2,-2.62,2.03,6.56,.44,1.34,4.91,-.086]
]
function photograph({model,angle,weather}){
 const {world,g,renderer}=window.test
 const p=g.p,tr=g.road
 const [s,x,dx,y,r,tx,ty,ds,tilt]=angle
 Object.assign(p,{s,x,v:86,type:model,rotation:s*1.36})
 g.time=s/67;g.model=model
 g.climate.order.fill(weather-1);g.climate.sample(s,g.weather)
 world.setup(g)
 g.cars.slice(1).forEach((c,i)=>{
    c.s=s+([2.7,1.6,6.83,9.73,11.78,14.5,16.01,22.8][i]??25+(i-8)*4.41)
    c.x=[-6.39,7.1,-1.73,5.31,-7.093,1.59,8,4.17][i]??8.357*Math.cos(i*2.77)
    if(model===2&&i===1)c.x=-2.37
    c.v=67;c.yaw=-tr.frame(c.s).bend*3.7
 })
 world.follow=()=>{
   const cam=world.camera,a=tr.point(s-r,dx,y),b=tr.point(s+ds,tx,ty)
   cam.aspect=innerWidth/innerHeight;cam.fov=55
   cam.position.copy(a);cam.lookAt(b.x,b.y,b.z)
   cam.rotateZ(tilt);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 for(let n=0;n<4;n++)world.draw(g,innerWidth,innerHeight,1/60)
}
async function podium(){
 // The cup is machined from a turned shell with stepped rings, handles,
 // a racing crest and a lacquered foot. Use the garage's light studio.
 const T=await import('three')
 const env=window.test.world.scene.environment||window.test.world.pack.player.children[0]?.material?.envMap
 const r=window.test.renderer
 const studio=new T.Scene(),cam=new T.PerspectiveCamera(19,1,.1,45)
 const {environment}=await import('../src/garage.js')
 studio.environment=env||environment(r).texture
 studio.environmentIntensity=1.15
 const group=new T.Group()
 studio.add(group)
 const glossy=(color,metalness=1,roughness=.218)=>new T.MeshStandardMaterial({metalness,roughness,color,side:T.DoubleSide})
 const gold=glossy(0xffb230),edge=glossy(0xffdf7b,.934,.199),tint=glossy(0xcc751e),black=glossy(0x0b1422,.3,.264),red=glossy(0x900e09,.768,.307)
 const put=(geo,m,x=0,y=0,z=0)=>{
   const mesh=new T.Mesh(geo,m);mesh.position.set(x,y,z);group.add(mesh);return mesh
 }
 const lathe=(pts,m=gold)=>put(new T.LatheGeometry(pts.map(([x,y])=>new T.Vector2(x,y)),128),m)
 const ring=(rad,thick,y,m=edge)=>put(new T.TorusGeometry(rad,thick,14,96),m,0,y).rotation.x=Math.PI/2
 const round=(r,h,y,m)=>put(new T.CylinderGeometry(r,r,h,80),m,0,y)
 lathe([[.01,.52],[.678,.52],[.712,.63],[.453,.72],[.291,.822],[.245,.93],[.186,1.128],[.274,1.226],[.415,1.254],[.452,1.406],[.579,1.458],[.782,1.565],[.945,1.692],[1.064,1.864],[1.132,2.08],[1.185,2.392],[1.286,2.824],[1.322,2.931],[1.303,3.071],[1.227,3.02],[1.119,2.54],[1.06,2.04],[.924,1.78],[.593,1.581],[0,1.48]])
 lathe([[0,0],[.938,0],[.986,.061],[.942,.206],[.804,.288],[.808,.609],[0,.609]],black)
 ;[[.971,.035,.084],[.876,.026,.258],[.817,.025,.558],[.753,.048,.639],[.283,.054,.922],[.383,.047,1.278],[.44,.04,1.412],[1.122,.017,2.028],[1.278,.03,2.8],[1.34,.057,3.01]].forEach(v=>ring(...v))
 round(.821,.229,.396,gold);round(.83,.132,.394,black)
 ring(1.317,.08,2.908,tint);ring(1.294,.042,2.841,gold)
 for(let j=0;j<48;j++){
    const a=j*Math.PI/24
    const p=put(new T.SphereGeometry(1,12,12),j%2?gold:edge,.868*Math.sin(a),1.713,.868*Math.cos(a))
    p.scale.set(.047,.311,.109);p.rotation.order='YXZ';p.rotation.y=a;p.rotation.x=.878
 }
 const tube=(pts,radius,m)=>put(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x,y,z])=>new T.Vector3(x,y,z||0))),52,radius,11,false),m)
 for(const side of [-1,1]){
   const line=[[1.138,2.618],[1.631,2.838],[1.962,2.821],[1.898,2.435],[1.68,2.083],[1.22,1.809],[.959,1.681]].map(([x,y])=>[x*side,y])
   tube(line,.091,gold);tube(line.map(([x,y])=>[x,y+.028,.058]),.037,edge)
   tube([[side*1.235,2.491],[side*1.601,2.623],[side*1.759,2.59],[side*1.562,2.227],[side*1.079,1.87]],.053,gold)
   for(let i=0;i<3;i++){
      const a=put(new T.BoxGeometry(.483,.073,.067),i===1?tint:edge,side*(1.698-i*.035),2.762-i*.1,.072)
      a.rotation.z=.169*side
   }
 }
 const medal=(rad,thick,z,m)=>{const v=put(new T.CylinderGeometry(rad,rad,thick,60),m,0,2.308,z);v.rotation.x=Math.PI/2+.203}
 medal(.529,.108,1.164,tint);medal(.493,.126,1.197,edge);medal(.439,.124,1.217,black);medal(.393,.133,1.237,red)
 const shape=new T.Shape()
 for(let j=0;j<10;j++){
   const rad=j%2?.157:.346,a=j*Math.PI/5
   shape[j?'lineTo':'moveTo'](rad*Math.sin(a),rad*Math.cos(a))
 }
 shape.closePath()
 put(new T.ExtrudeGeometry(shape,{depth:.075,bevelEnabled:true,bevelSize:.022,bevelThickness:.024}),edge,0,2.309,1.318).rotation.x=.199
 for(const [x,y,z,color,power] of [[-6,5,3,0xfff9e9,4.11],[1.32,6,-4,0xffe0ac,4.38],[3,-1,3,0xfff1d8,1.86],[-2,2,4,0xfff4d6,1.12]]){
   const light=new T.DirectionalLight(color,power);light.position.set(x,y,z);studio.add(light)
 }
 group.rotation.z=-.121;group.rotation.y=-.25
 cam.position.set(0,4.98,13.08);cam.lookAt(.147,1.694,0)
 r.setSize(724,724);r.setClearColor(0,0)
 r.toneMapping=T.ACESFilmicToneMapping;r.toneMappingExposure=1.16
 r.render(studio,cam)
 return r.domElement.toDataURL()
}
async function shoot(){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME||(fs.existsSync(mac)?mac:undefined),args:['--enable-unsafe-swiftshader']})
 try{
   fs.mkdirSync(out,{recursive:true})
   const page=await browser.newPage({viewport:{width:scan?824:1480,height:scan?412:740}})
   page.on('pageerror',e=>{throw e})
   for(let i=0;i<5;i++){
     if(process.env.ONLY&&i!==Number(process.env.ONLY))continue
     await page.goto(base+'/tools/roadview.html?course='+i+'&weather=1')
     await page.waitForFunction(()=>!!window.test)
     if(!scan&&i===0){
        const data=await page.evaluate(podium)
        await sharp(Buffer.from(data.split(',')[1],'base64')).resize(601).webp({quality:91}).toFile(path.join(out,'trophy.webp'))
        await page.reload()
        await page.waitForFunction(()=>!!window.test)
     }
     const shots=scan?[94,158,262,315,460,607,780,933,1211,1462,1613,1810]:[camera[i][0]]
     for(const s of shots)for(const weather of (scan?[1]:[1,2,3])){
        const angle=camera[i].slice();angle[0]=s
        await page.evaluate(photograph,{model:models[i],angle,weather})
        const name=scan?'p'+i+'-'+s:'track-'+i+'-'+weather
        const capture=await page.screenshot({type:'png'})
        const img=sharp(capture).resize({width:scan?368:1184})
        await (scan?img.jpeg({quality:87}):img.webp({quality:86})).toFile(path.join(out,name+(scan?'.jpg':'.webp')))
     }
   }
 }finally{await browser.close()}
}
shoot().catch(e=>{console.error(e);process.exitCode=1})
