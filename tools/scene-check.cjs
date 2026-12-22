const {chromium}=require('playwright')
const fs=require('node:fs')
const path=require('node:path')
const base=process.env.OUT||path.join(process.env.CAR_TMP||require('node:os').tmpdir(),'quality')
fs.mkdirSync(base,{recursive:true})
;(async ()=>{
const mac='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const browser=await chromium.launch({executablePath:process.env.CHROME||(fs.existsSync(mac)?mac:undefined),headless:true,args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:process.env.PORTRAIT?{width:390,height:844}:{width:1280,height:720}})
page.on('pageerror',e=>console.error(e.stack));page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log(m.text().slice(-1250))})
await page.goto('http://127.0.0.1:8955/tools/roadview.html?course='+(process.env.COURSE||0)+'&weather='+(process.env.WEATHER||0))
await page.waitForFunction(()=>!!window.show,null,{timeout:17000})
const mode=process.env.VIEW||'show'
if(!['show','cut','fx'].includes(mode))throw new Error('VIEW must be show, cut or fx')
const list=process.argv.length>2?process.argv.slice(2).map(x=>x.split(',').map(Number)):mode!=='show'?Array.from({length:8},(_,i)=>[i]):[[-14.3,0,0,2.8],[-13.9],[52],[162],[370],[618],[892],[1032],[1158],[1329],[1460],[1600],[1853],[2040],[2160],[2306],[2460],[2656],[2883],[3409],[3790],[4080],[4236],[4421],[4662],[4894],[5254],[5770],[6060],[6184],[6423],[6670],[6812],[7148],[7440],[7705],[7900],[7990]]
for(const args of list){
 console.log(args[0],await page.evaluate(([mode,a])=>window[mode](...a),[mode,args]))
 await page.screenshot({type:'jpeg',quality:93,path:base+'/'+(mode==='show'?'s':mode)+(process.env.SEQUENCE?args.join('_'):args[0])+'.jpg'})
}
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exitCode=1})
