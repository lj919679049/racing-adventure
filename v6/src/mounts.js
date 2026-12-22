// Car-space coordinates shared by the intact car, assembly and wreckage.
// Local +Z points to the rear. The road coordinate s grows toward the nose.
export const radius=[.358,.367,.374,.36,.36,.402,.375,.377]
export const track=[.971,.943,.956,.972,.985,1.004,.98,.962]
export const axles=[[-1.12,1.13],[-1.09,1.09],[-1.07,1.17],[-1.18,1.08],[-1,1.1],[-1.16,1.23],[-1.19,1.053],[-1.136,1.157]]
export const PANEL_X=.84,WING_H=1.17,WING_Z=1.44,SHELL_H=.57
export const ROLL_Y=.53,GROUND_Y=.56

// Match Pack's rotation order (YXZ) before releasing the mount. A car
// flipping in the vortex must not snap upright at the instant of fracture.
export function detachAt(c){
 const ax=c.pitch,ay=c.yaw+c.spin,az=c.roll
 const cx=Math.cos(ax),sx=Math.sin(ax),cy=Math.cos(ay),sy=Math.sin(ay)
 const cz=Math.cos(az),sz=Math.sin(az)
 const spin=c.loft?c.turnover*7.3:0
 return (q,x,y,z)=>{
    const a=x*cz-(y-ROLL_Y)*sz,b=x*sz+(y-ROLL_Y)*cz
    const rear=b*sx+z*cx
    q.x=c.x+a*cy+rear*sy
    q.s=c.s+a*sy-rear*cy
    q.h=c.h+GROUND_Y+b*cx-z*sx
    q.dx+=q.ax*3.4
    q.dy+=spin
    q.ax=ax;q.ay=ay;q.az=az
    q.elite=!!c.elite
    return q
 }
}

// Project a tyre contact onto the banked road, taking the rotated axle into
// account. Each wheel traces its own path even when the tail steps out.
export function contact(c,side,front=false){
 const a=c.yaw+c.spin,cs=Math.cos(a),sn=Math.sin(a)
 const x=side*track[c.type],z=axles[c.type][front?0:1]
 return {s:c.s+x*sn-z*cs,x:c.x+x*cs+z*sn}
}
