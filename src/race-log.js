import {clamp} from './data.js'
export const LAST_FRAME=210*120
export const keyState=(input={})=>Math.round(7+7*clamp(input.turn||0,-1,1))|(input.gas?16:0)|(input.brake?32:0)|(input.drift?64:0)
const states=Array.from({length:128},(_,i)=>({turn:((i&15)-7)/7,gas:!!(i&16),brake:!!(i&32),drift:!!(i&64)}))
export const driverControls=mask=>states[mask&127]
const mark=n=>Math.floor(n/4096)
const LIMIT=10080
// Six base-36 characters store an absolute 120 Hz tick and a 12-bit input
// state. Only changes and edge-triggered button presses consume bandwidth.
export class InputJournal{
 constructor(){
   this.lines=Array.from({length:10},()=>[])
   this.retired=Array(10).fill(0);this.ack=Array(10).fill(0)
   this.firstChange=Infinity
 }
 consume(){const k=this.firstChange;this.firstChange=Infinity;return k}
 counts(){return this.lines.map(x=>x.length)}
 sample(slot,tick,input,buttons=0){
    const line=this.lines[slot],last=line.at(-1)??7
    const k=keyState(input)
    if(tick<=this.ack[slot]||tick>LAST_FRAME||line.length>=LIMIT||this.retired[slot])return false
    const acted=buttons&3968
    if(acted||k!==(last&127)&&tick-mark(last)>=3){
       line.push(tick*4096+(k|acted))
       this.firstChange=Math.min(this.firstChange,tick)
       this.ack[slot]=tick
       return true
    }
    this.ack[slot]=tick
    return false
 }
 packet(slot,from=0,max=1980){
    const line=this.lines[slot],end=Math.min(line.length,from+max)
    const delta=line.slice(from,end).map(n=>n.toString(36).padStart(6,'0')).join('')
    const ack=end===line.length?this.ack[slot]:mark(line[end-1])
    return {slot,from,ack,delta}
 }
 merge({slot,from,ack,delta,retired},latest=LAST_FRAME){
    const line=this.lines[slot]
    if(!line||!Number.isInteger(slot)||!Number.isInteger(ack)||ack<0||ack>Math.min(LAST_FRAME,latest)
       ||typeof delta!=='string'||delta.length%6||!Number.isInteger(from)||from<0||from>line.length
       ||from+delta.length/6>LIMIT||!/^[a-z0-9]*$/.test(delta))return false
    const next=[]
    let prev=line.length?mark(line.at(-1)):0
    for(let i=0;i<delta.length;i+=6){
       const n=parseInt(delta.slice(i,i+6),36),j=from+i/6,t=mark(n)
       if(j<line.length){
          if(line[j]!==n)return false
          continue
       }
       if(t<=prev||t>ack||(n&15)===15)return false
       prev=t;next.push(n)
    }
    if(next.length){
       line.push(...next)
       this.firstChange=Math.min(this.firstChange,mark(next[0]))
    }
    if(retired&&Number.isInteger(retired)&&retired>0&&!this.retired[slot]){
       this.retired[slot]=retired;this.firstChange=Math.min(this.firstChange,retired)
    }
    this.ack[slot]=Math.max(ack,this.ack[slot])
    return true
 }
}
export function standings(scores){
 const result=scores.map(([slot,ms,kills,deaths,speed,drifts,objects,falls,gold])=>({slot,ms,kills,deaths,speed,drifts,objects,falls,gold}))
 result.sort((a,b)=>(a.ms||Infinity)-(b.ms||Infinity)||a.slot-b.slot)
 const podium=result.filter(x=>x.ms).slice(0,3)
 const high=Math.max(0,...result.map(x=>x.kills))
 const leaders=high?result.filter(x=>x.kills===high):[]
 return {result,podium,leaders,high}
}
