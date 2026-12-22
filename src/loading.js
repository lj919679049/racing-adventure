import {asset} from './data.js'
// A tap skips the presentation time, never the asset or shader promises.
export class StartLights{
 constructor(){
   this.boot=document.getElementById('boot')
   this.boot.addEventListener('click',()=>this.skip?.())
   document.addEventListener('keydown',e=>{
     if(this.skip&&!this.boot.hidden&&['Enter','Space','Escape'].includes(e.code)){
        e.preventDefault();e.stopImmediatePropagation();this.skip()
     }
   },true)
 }
 start(id,model,minimum){
   this.card=document.getElementById(id)
   this.card.style.setProperty('--car','url("'+asset('runner-'+model+'.webp')+'")')
   this.card.style.setProperty('--run','3%')
   this.card.classList.remove('roll','finished')
   this.boot.hidden=false
   this.card.getBoundingClientRect()
   this.card.classList.add('roll')
   this.skipped=false
   this.minimum=new Promise(resolve=>{
      const timer=setTimeout(resolve,minimum)
      this.skip=()=>{clearTimeout(timer);this.skipped=true;resolve()}
   })
   this.mark(21)
 }
 mark(n,note){
   this.card.style.setProperty('--run',n+'%')
   if(note)this.card.querySelector('.loading-strip>span').textContent=note
 }
 async finish(note){
   this.mark(88,note)
   await this.minimum
   this.card.classList.add('finished')
   this.mark(100)
   if(!this.skipped)await Promise.race([new Promise(r=>setTimeout(r,166)),new Promise(r=>this.skip=r)])
   this.skip=null
   this.boot.hidden=true
 }
}
