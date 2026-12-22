const {chromium,webkit}=require('playwright')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const base=process.argv[2]||'http://127.0.0.1:8955/'
const folder=process.env.SCREENSHOTS
const chromePath=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browsers=[],errors=[],pages=[]
const targets=[[1440,810],[390,844],[844,390],[320,568],[1024,768],[1366,768],[800,600],[768,1024],[667,375]]
async function launch(safari=false){
 const b=await (safari?webkit:chromium).launch({headless:true,...(safari?{}:{
  executablePath:fs.existsSync(chromePath)?chromePath:undefined,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})})
 browsers.push(b);return b
}
async function player(b,s,tag,nick,link=false){
 const [width,height]=targets[s],phone=[1,2,3,7,8].includes(s)
 const p=await b.newPage({viewport:{width,height},isMobile:phone,hasTouch:phone})
 p.setDefaultTimeout(20000)
 const fail=e=>{console.log('ERROR',tag,e.slice(0,185));if(errors.length<6)errors.push(e.slice(0,185))}
 p.on('pageerror',e=>{if(errors.length<5)fail(String(e.stack||e))})
 p.on('console',m=>{if(m.type()==='error'&&errors.length<5)fail(m.text())})
 p.on('requestfailed',r=>{if(!r.url().startsWith('data:')&&!r.url().includes('blob:'))console.log('Request failed',tag,r.url().slice(0,122),r.failure()?.errorText)})
 await p.addInitScript(()=>{
    try{if(!localStorage.getItem('mini4wd-save-v3'))localStorage.setItem('mini4wd-save-v3',JSON.stringify({sound:false,quality:2,reduced:true}))}catch{}
 })
 pages.push(p);p.tag=tag
 p.hit=sel=>phone?p.locator(sel).tap():p.locator(sel).click()
 p.see=sel=>p.locator(sel).waitFor({state:'visible'})
 p.snap=async name=>{if(!folder)return;fs.mkdirSync(folder,{recursive:true});await p.screenshot({path:folder+'/'+tag+'-'+name+'.jpg',quality:91,timeout:14000})}
 p.read=sel=>p.locator(sel).innerText()
 p.size=async i=>{const [width,height]=targets[i];await p.setViewportSize({width,height});await p.waitForTimeout(170)}
 p.geometry=async label=>{
  const dims=await p.evaluate(()=>{
   const bounds=n=>{const r=n.getBoundingClientRect();return [Math.round(r.x),Math.round(r.y),Math.round(r.right),Math.round(r.bottom)]}
   const panel=document.querySelector('#club')
   const excess=[...document.querySelectorAll('#club button,#club input,#club .cp-seat,#club .cp-course,#club h2,#club .cp-feats b,#club .cp-mvp,#club .cp-rows')].filter(n=>n.offsetWidth&&(n.getBoundingClientRect().right>innerWidth+1||n.getBoundingClientRect().left<0)).map(n=>[n.id||n.className,bounds(n)])
   return {panel:panel.scrollHeight-innerHeight,excess,nav:bounds(document.querySelector('#nav')),brand:bounds(document.querySelector('.brand'))}
  })
  if(dims.excess.length||dims.panel>2||dims.nav[0]<dims.brand[2]&&dims.nav[2]>0)console.log('Layout',label,JSON.stringify(dims))
 }
 const url=typeof link==='string'?link:base+(link?'?mode=online':'')
 await p.goto(url,{waitUntil:'domcontentloaded',timeout:85000})
 await p.waitForFunction(()=>document.querySelector('#game')?.dataset.screen==='home'&&document.querySelector('#boot').hidden,null,{timeout:79000})

 await p.evaluate(async()=>{window.a=(await import(location.protocol==='file:'?'mini4wd/src/main.js':'./src/main.js')).app})
 if(!link)await p.hit('#playOnline')
 await p.see('#driverName')
 assert(!['null','undefined',''].includes(await p.inputValue('#driverName')))
 if(process.env.RELAY)await p.uncheck('#useRTC')
 if(nick)await p.fill('#driverName',nick)
 return p
}
async function end(){
 if(errors.length)console.log(errors.slice(0,3))
 for(const p of pages)await p.evaluate(()=>window.a?.club?.client?.leave()).catch(()=>{})
 for(const b of browsers)await b.close().catch(()=>{})
}
const run=async work=>{
 try{await work();assert.deepEqual(errors,[])}
 catch(e){
   for(const p of pages)try{
     console.log(p.tag,await p.evaluate(()=>[window.a?.state,window.a?.modal,window.a?.shop.mode,window.a?.club.view,window.a?.club.client?.info.phase,window.a?.club.client?.left,window.a?.g?.time,document.body.innerText.slice(0,105)]))
     await p.snap('error')
   }catch{}
   throw e
 }finally{await end()}
}
module.exports={assert,base,launch,player,run,errors,targets}
