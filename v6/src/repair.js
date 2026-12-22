import {ease} from './data.js'
import {REBUILD} from './duel.js'

// The core stays on the road while the four wheels, panels and wing
// detach from and magnetically reseat on their original mounting points.
export function repairPose(car,g){
 const data=car.userData,c=g.p
 if(!data.repair&&!c.rebuild)return
 data.repair=!!c.rebuild
 const f=1-c.rebuild/(g.net?1:REBUILD)
 const amount=when=>ease(f/.23)*ease((when-f)/.39)*(g.reduced?.32:1)
 for(const [id,piece] of Object.entries(data.parts)){
    const rest=piece.userData.home??=piece.position.clone()
    piece.position.copy(rest)
    piece.rotation.set(0,0,0)
    if(id.startsWith('wheel')){
       const side=Math.sign(rest.x),v=amount(.732)
       piece.position.x+=side*1.42*v
       piece.position.y+=(.85+rest.z*.35)*v
       piece.position.z+=rest.z*.37*v
       piece.rotation.z=side*.52*v
    }else if(id==='body'){
       const v=amount(.835)
       piece.position.y=1.53*v;piece.rotation.z=.23*v
       piece.rotation.x=.32*v
    }else if(id==='canopy'){
       const v=amount(.892)
       piece.position.set(.46*v,2.42*v,-.61*v);piece.rotation.z=-.37*v
    }else if(id==='wing'){
       const v=amount(.991)
       piece.position.set(-1.28*v,1.45*v,.93*v);piece.rotation.set(-.63*v,.34*v,-.47*v)
    }else if(id==='guards')piece.position.y=.69*amount(.68)
 }
}
