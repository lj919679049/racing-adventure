import {clamp,follow,STEP} from './data.js'
import {loadAt} from './corners.js'

export const LEVELS=[0,.28,.61,1]
export const DRIFT_COLORS=[0x4bfaff,0x17ceff,0xb54aff,0xffab12]
export const TURBO_TIME=[0,.69,1.12,1.56]
export const DRIFT_TEXT=['漂移蓄能','蓝焰喷射','紫电喷射','金焰喷射']
export const levelOf=charge=>charge>=1?3:charge>=LEVELS[2]?2:charge>=LEVELS[1]?1:0
export function clearSlip(c){
   c.drift=0;c.sliding=0;c.skid=0;c.release=0;c.turbo=0;c.tier=0;c.bankTime=0;c.driftLock=0
}
// A handbrake tap initiates rear slip. Once the rear breaks away there is a
// short window to unwind the stick before the tyres hook up again. This is
// independent of rendering, including input changes during an impact shot.
export function handbrake(g,c,turn,held,allowed,frame){
   const dt=STEP
   c.turbo=Math.max(0,c.turbo-dt)
   c.driftLock=Math.max(0,c.driftLock-dt)
   if(!allowed||c.v<25||c.driftLock){
      c.skid=0;c.drift=0;c.release=0;c.bankTime=0
      return false
   }
   const steering=Math.abs(turn)
   if(held&&steering>.24){
      const direction=Math.sign(turn)
      if(!c.skid){
         c.vx-=direction*clamp(c.v*.078,2,5)
         c.turbo=0
         g.emit('slide')
      }else if(c.skid!==direction){
         // A flick through centre transfers weight to the other side.
         c.drift*=.76;c.vx*=.51
      }
      c.skid=direction;c.release=.146
   }else if(held&&c.skid&&c.release>0)c.release=Math.max(0,c.release-dt)
   else if(c.skid){
      const tier=levelOf(c.drift)
      if(tier){
         const duration=TURBO_TIME[tier]
         c.tier=tier;c.turbo=duration
         c.pad=Math.max(c.pad,duration)
         c.v=Math.max([0,72,82,94][tier],c.v);c.vx*=.56
         g.stats.drifts++
         if(tier===3)g.stats.goldDrifts++
         g.stats.bestDrift=Math.max(c.bankTime,g.stats.bestDrift)
         g.emit('drift',c,{tier})
      }
      c.skid=0;c.drift=0;c.release=0;c.bankTime=0
   }
   if(!c.skid)return false
   const matched=c.skid*frame.bend>0
   const load=matched?clamp(loadAt(frame.bend)*1.33):0
   const previous=levelOf(c.drift)
   // Weaving on a straight can produce a short blue burst. Purple and
   // gold require carrying speed through actual curvature in the right direction.
   const charge=dt*(.61+load*.31)*clamp(c.v/51,.68,1.2)*(.7+.3*steering)
   c.drift=Math.min(load>.08?1:Math.max(.47,c.drift),c.drift+charge)
   c.bankTime+=dt
   const next=levelOf(c.drift)
   if(next>previous)g.emit('charge',c,{tier:next})
   return true
}

// In the local road frame, a positive bearing change throws the car left.
// Front-axle steer fights that force. Drifting reduces lateral grip at the
// rear and reduces front bite, enabling a sustained arc with a full key press.
export function cornerForce(c,f,drift,gripScale,grip,air,assisted){
   const load=clamp(loadAt(f.bend)),s=Math.sign(f.bend)
   const relief=air?.43:assisted?.17:1
   const outward=clamp(Math.abs(f.bend)*c.v*c.v*(drift?.61:.24+.71*load)-Math.abs(f.bank)*29,0,drift?51:91)
   const bite=drift?1.375:3.43-load*.6
   const authority=(air&&!c.shield?.73:1)*(c.knock?.45:1)
   const effort=c.steer*grip*bite*gripScale*authority
   const friction=(drift?4.47:6.04)*gripScale*gripScale
   c.vx+=(effort-s*outward*relief-c.vx*friction)*STEP
}

export function faceTurn(c,f,drift,turn){
   const slip=drift?c.skid*(.57+.43*Math.abs(turn)):0
   c.sliding=follow(c.sliding,slip,drift?7.9:10.8,STEP)
   const yaw=-Math.atan2(c.vx,Math.max(c.v,32))*.86
      -c.sliding*(.742+clamp(loadAt(f.bend))*.217+c.drift*.151)
      -clamp(f.bend*4.6,-.095,.095)
   c.yaw=follow(c.yaw,clamp(yaw,-1.275,1.275),13,STEP)
}
