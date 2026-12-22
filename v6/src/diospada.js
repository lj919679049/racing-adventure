// Adapted from the supplied overhead shell and three-quarter kit views.
// +Z points aft. The nose, cockpit and rear bridge are separate mouldings.
import {span,PI2} from './mesh.js'
import {TAU,lerp,clamp,ease} from './data.js'
const black=0x090a12,white=0xfffdfa
const sides=[-1,1]
const run=(n,a=0,b=1)=>Array.from({length:n+1},(_,j)=>lerp(a,b,j/n))
function station(rows,z){
 let i=1
 while(i<rows.length-1&&rows[i][0]<z)i++
 const a=rows[i-1],b=rows[i],t=clamp((z-a[0])/(b[0]-a[0]))
 return a.map((x,j)=>lerp(x,b[j],t))
}
// Subdivide curved mouldings without overshooting the tight wheel cut-outs.
function fair(rows,n){
 const knots=[]
 for(let k=0;k<rows.length-1;k++){
    const a=rows[k],b=rows[k+1],left=rows[k-1]||a,right=rows[k+2]||b
    const slope=(s,t)=>s*t<=0?0:2*s*t/(s+t)
    for(let j=0;j<n;j++){
       const t=j/n
       knots.push(a.map((x,i)=>{
          if(!i)return lerp(x,b[i],t)
          const d=b[i]-x
          return lerp(x,b[i],ease(t))+(t*(1-t))*((1-t)*slope(x-left[i],d)-t*slope(d,right[i]-b[i]))
       }))
    }
 }
 knots.push(rows.at(-1))
 return knots
}
function stripe(p,rows,map,m,col,low){
 const knots=[]
 for(let j=0;j<rows.length-1;j++){
    const a=rows[j],b=rows[j+1],n=low?1:Math.ceil((b[0]-a[0])/.055)
    for(let k=0;k<n;k++)knots.push(a.map((v,i)=>lerp(v,b[i],k/n)))
 }
 knots.push(rows.at(-1))
 const rib=run(low?3:8,1,0)
 p.add(span(knots,([z,left,right])=>rib.map(u=>map(z,lerp(left,right,u))),false),m,col)
}
function bridge(b,c,low){
 const line=x=>{
    const a=Math.abs(x),k=ease((a-.227)/.643)
    return [-2.224+.078*a+.132*a*a,-1.612+.076*a+.401*k,.594+.061*a+.196*ease((a-.32)/.563)]
 }
 const face=(x,t,d=0)=>{
    const [z,,h]=line(x)
    return [x*(.972+t*.028),.244+.032*Math.abs(x)+(h-.26)*t,z+(.326+.137*ease((Math.abs(x)-.27)/.61))*t-.047*Math.sin(t*Math.PI)-d]
 }
 const xs=run(low?20:68,-1.128,1.128)
 b.add(span(xs,x=>{
    const [z,rear,h]=line(x),a=Math.abs(x),p=face(x,0),t=face(x,1)
    const y=h-.026*ease((a-1.016)/.12)
    const cut=clamp((a-.443)/.262)
    return [[x*.976,.275+cut*.202,z+.249],p,face(x,.094),face(x,.47),face(x,.841),
      [x,y-.018,t[2]-.012],[x,y+.006,t[2]+.029],[x,y+.013,rear-.064],[x,y-.022,rear],
      [x*.987,.351+cut*(y-.413),rear-.007],[x*.943,.263+.192*cut,z+.376]]
 }), 'paint',c[0])
 // A thin lower rubber lip follows the same continuous arc as the lamp.
 b.add(span(xs,x=>{
    const [z]=line(x)
    return [[x*.955,.187,z+.173],[x*.964,.183,z+.007],[x*.975,.238,z-.004],[x*.977,.303,z+.1]]
 }), 'matte',black)
 const patch=(a,bx,start,end,d,col,mat='stripe',n=low?11:49)=>{
    const edges=run(n,bx,a)
    b.add(span(run(low?1:4),t=>edges.map(x=>{
       const lo=typeof start==='function'?start(x):start,hi=typeof end==='function'?end(x):end
       return face(x,lerp(lo,hi,t),d)
    }),false),mat,col)
 }
 const lo=x=>.206+.112*Math.abs(x)
 const hi=x=>.404+.401*ease((Math.abs(x)-.354)/.361)+.114*(1-ease((Math.abs(x)-.11)/.09))
 patch(-1.016,1.016,x=>lo(x)-.041,x=>hi(x)+.034,.009,0x2a0a12)
 patch(-.999,.999,lo,hi,.015,0xffd628,'bright')
 patch(-.011,.011,.346,.514,.023,0x49250c,'stripe',1)
 if(low)return
 patch(-.99,.99,x=>lo(x)+.052,x=>lo(x)+.073,.024,0x742a0e,'stripe',39)
 for(const s of sides){
    const ring=(a,r,d,col,off=0)=>{
       const pts=run(36,0,TAU)
       b.add(span(pts,phi=>[r,r-.01].map(u=>{
         const x=a+u*Math.cos(phi)
         return face(s*x,.57+off+u*Math.sin(phi)*1.87-.338*(x-a),d)
       }),false),'stripe',col)
    }
    ring(.685,.1,.026,0x431f10)
    ring(.861,.061,.027,0x431f10)
    ring(.685,.078,.027,0xfff5bc)
    patch(s*.358,s*.99,x=>.366+ease((Math.abs(x)-.37)/.39)*.074,x=>.385+ease((Math.abs(x)-.37)/.39)*.074,.027,0x45250d,'stripe',20)
    patch(s*.58,s*.99,.587,.604,.026,0x48210c,'stripe',16)
    patch(s*.952,s*.98,.344,.772,.029,0xff8b17,'bright',2)
    for(const x of [.531,.919])patch(s*x,s*(x+.007),lo,hi,.033,0x48210c,'stripe',2)
 }
}
// Section: z, outer half width, ridge height, shoulder drop, sill,
// half width of the black spine, and rise along its centre line.
const deck=[
 [-1.947,.265,.588,.034,.336,.205,.014],[-1.863,.421,.618,.052,.326,.348,.028],
 [-1.721,.424,.634,.048,.31,.371,.061],[-1.583,.341,.65,.059,.303,.256,.073],
 [-1.354,.302,.68,.098,.319,.222,.086],[-1.145,.325,.724,.094,.312,.237,.083],
 [-.936,.392,.763,.099,.321,.257,.079],[-.745,.538,.814,.139,.32,.287,.063],
 [-.604,.749,.869,.15,.308,.309,.046],[-.509,.927,.897,.137,.27,.338,.054],
 [-.399,.996,.914,.126,.246,.373,.073],[-.226,1.023,.937,.112,.231,.427,.111],
 [.067,1.024,.96,.125,.222,.538,.174],[.278,1.008,.978,.141,.234,.596,.217],
 [.421,.946,.969,.136,.26,.601,.241],[.558,.812,.957,.129,.282,.568,.249],
 [.726,.681,.928,.119,.308,.503,.236],[.915,.557,.917,.14,.326,.426,.194],
 [1.093,.464,.898,.126,.321,.35,.149],[1.289,.402,.871,.121,.337,.304,.124],
 [1.433,.376,.744,.143,.352,.251,.128],[1.637,.343,.612,.085,.333,.182,.034],
 [1.776,.293,.528,.076,.324,.078,.024]
]
const shoulder=(r,x)=>{
 const u=clamp((Math.abs(x)-r[5])/(r[1]-r[5]))
 return r[2]-r[3]*(.417*u+.237*u*u+.351*u**6)
}
const roof=(r,x)=>r[2]+r[6]*(1-Math.min(1,Math.abs(x)/r[5])**2.37)**.706
function backbone(b,lid,path,c,low,split){
 const curve=run(low?8:22,1,-1)
 b.add(span(path,r=>{
    const [z,,,,sill,k]=r,w=k+.03,h=r[2]
    return [[w*.831,sill,z],[w,sill+.041,z],[w,h-.047,z],[w*.96,h-.031,z],[0,h-.014,z],[-w*.96,h-.031,z],[-w,h-.047,z],[-w,sill+.041,z],[-w*.831,sill,z]]
 }), 'paint',c[0])
 lid.add(span(path,r=>{
    const z=r[0],w=r[5],y=r[2]-.076
    return [[w*.952,y,z],...curve.map(u=>[w*u,roof(r,w*u)+.006,z]),[-w*.952,y,z]]
 }), 'paint',c[1])
 const follow=(d=0)=>(z,x)=>[x,roof(station(path,z),x)+.014+d,z]
 stripe(lid,[[-1.945,-.128,.128],[-1.844,-.104,.104],[-1.634,-.068,.068],[-1.253,-.036,.036],[-.831,-.018,.018],[-.781,0,0]],follow(), 'paint',c[0],low)
 if(!low)stripe(lid,[[-1.944,-.136,-.121],[-1.54,-.069,-.054],[-.814,-.018,-.014]],follow(.007),'trim',0xff7654,false)
 // The gold visor has two rear lobes, divided by the black intake tongue.
 const visor=[[-.321,0,.003],[-.158,0,.132],[.109,0,.305],[.34,0,.411],[.392,0,.418],[.402,.069,.419],[.431,.107,.421],[.479,.134,.425],[.561,.153,.421],[.714,.173,.399],[.86,.193,.342],[.95,.219,.298],[.98,.244,.278],[.985,.254,.261]]
 for(const s of sides){
    const tint=(rows,offset,col,mat)=>stripe(lid,rows.map(([z,a,d])=>[z,...(s>0?[a,d]:[-d,-a])]),follow(offset),mat,col,low)
    const rim=visor.map(([z,a,d],j)=>[z-(j===0?.128:j===1?.015:0),Math.max(0,a-.033),d+(j===0?0:.057)])
    tint(rim,0,0xe5ddd2,'trim')
    tint(visor.map(([z,a,d],j)=>[z+(j>10?.009:0),Math.max(0,a-.025),d+.026]),.009,0x3b1b00,'stripe')
    tint(visor,.019,0xe5920d,'glass')
    if(!low){
       const inner=visor.map(([z,a,d],k)=>[z,Math.min(d,a+(a?.026:0)),Math.max(a,d-.046)])
       tint(inner,.024,0xf4b51c,'glass')
    }
    if(!low)tint([[.132,.31,.314],[.382,.392,.403],[.684,.365,.38],[.89,.29,.292]],.03,0xffe385,'trim')
 }
 stripe(lid,[[.892,0,0],[1.072,-.081,.081],[1.244,-.197,.197],[1.424,-.25,.25],[1.719,-.072,.072]],follow(.029),'paint',c[0],low)
 for(const s of sides){
    split(s)
    const edge=low?[1,.86,.51,0]:[1,.984,.921,.82,.614,.391,.198,.081,0]
    b.add(span(path,r=>{
       const [z,width,,,sill,spine]=r,w=width,surf=shoulder(r,w)
       const cross=[[w*.882,sill,z],[w*.979,sill+.029,z],[w,sill+.072,z],[w+.002,surf-.084,z],[w-.004,surf-.026,z],
        ...edge.map(u=>{const x=lerp(spine-.013,w-.018,u);return [x,shoulder(r,x),z]}),[spine-.033,r[2]-.076,z],[spine-.039,sill,z]]
       return s>0?cross:cross.reverse().map(([x,y,z])=>[-x,y,z])
    }), 'paint',c[0])
    const panel=(z,x,d=.011)=>[s*x,shoulder(station(path,z),x)+d,z]
    const accent=(rows,d,col)=>stripe(b,rows,(z,x)=>panel(z,x,d),'stripe',col,low)
    // Two overlapping darts make the sharply folded shoulder bolt.
    const leading=[[-.294,.643,.643],[-.057,.709,.828],[.118,.739,.941],[.166,.765,.918]]
    const trailing=[[.014,.613,.622],[.169,.692,.814],[.287,.776,.883],[.553,.752,.759]]
    for(const bolt of [leading,trailing]){
       if(!low)accent(bolt.map(([z,a,d])=>[z,a-.018,d+.018]),.012,0x280c11)
       accent(bolt,.022,white)
    }
    // A small moulded inlet at the outer edge of each shoulder.
    const ix=(x,y,z)=>[x*s,y,z]
    const hole=[ix(.737,.538,-.611),ix(.941,.573,-.517),ix(.893,.762,-.53)]
    b.add(span([0,1],v=>v?[hole[2],hole[2]]:[hole[0],hole[1]],false),'stripe',black)
    if(!low){
       b.connect('cylinder','paint',c[0],hole[0],hole[1],.021)
       for(let k=0;k<3;k++)b.add('box','matte',0x220d14,s*(.52+.058*k),.537,.969,.042,.108,.334,-.252)
    }
 }
}
function rear(wing,b,c,low){
 const deck= fair([[1.474,1.027,1.094,1.174],[1.506,1.111,1.092,1.212],[1.641,1.163,1.094,1.234],
      [1.899,1.149,1.154,1.282],[1.937,1.136,1.182,1.284],[1.967,1.094,1.204,1.251]],low?1:4)
 wing.add(span(deck,([z,w,y,h])=>[[w-.042,y,z],[w,y+.044,z],[w,h-.043,z],[w-.066,h,z],[0,h,z],[-w+.066,h,z],[-w,h-.043,z],[-w,y+.044,z],[-w+.042,y,z]]),'paint',c[0])
 // The overhanging side returns enclose air, not a full rear fender.
 for(const s of sides){
   const legs=fair([[.715,.834,1.127,.814,.866],[.761,.787,1.144,.78,.924],[.884,.769,1.151,.784,.976],
     [1.073,.77,1.158,.821,1.021],[1.24,.773,1.166,.926,1.09],[1.391,.737,1.171,1.021,1.165],
     [1.519,.61,1.178,1.075,1.211],[1.716,.69,1.177,1.101,1.253],[1.897,.783,1.151,1.145,1.268],[1.947,.823,1.079,1.192,1.246]],low?1:3)
   wing.add(span(legs,([z,l,r,y,h])=>{
     const line=[[r-.034,y,z],[r,y+.028,z],[r,h-.056,z],[r-.059,h-.004,z],[r-.13,h,z],[l+.038,h,z],[l,h-.03,z],[l,y+.023,z],[l+.036,y,z]]
     return s>0?line:line.reverse().map(([x,y,z])=>[-x,y,z])
   }), 'paint',c[0])
   for(let j=0;j<3;j++){
     const x=.853+.087*j
     const groove=(z,v)=>[s*v,station(legs,z)[4]+.003,z]
     stripe(wing,[[.799,x-.019,x+.019],[1.01,x-.019,x+.019],[1.075,x-.016,x+.016]],groove,'stripe',0x3a060e,low)
     if(!low)stripe(wing,[[.809,x+.018,x+.024],[1.065,x+.016,x+.023]],groove,'stripe',0xf5776c,low)
   }
   wing.add('box','matte',0x370815,s*.797,1.112,1.858,.462,.113,.132,-.16)
   wing.add('box','bright',0xff2914,s*.797,1.139,1.927,.408,.044,.013)
   for(const [r,d,z,m,tint] of [[.235,.183,1.72,'trim',0x65616b],[.186,.038,1.812,'matte',black],[.106,.018,1.835,'bright',c[4]]]){
       b.add('cylinder',m,tint,s*.259,.381,z,r,d,r,PI2)
   }
 }
 // Single red dorsal blade linking the rear tongue to the bridge.
 wing.add(span([[.907,1.104,1.178,.011],[1.092,.965,1.208,.023],[1.387,.829,1.189,.026],[1.583,.906,1.173,.039]],
   ([z,y,h,r])=>[[r,y,z],[r,h-.011,z],[0,h,z],[-r,h-.011,z],[-r,y,z]]),'paint',c[0])
 if(!low){
   b.add('box','matte',0x141928,0,.508,1.77,.612,.097,.032)
   for(let j=-3;j<=3;j++)b.add('box','trim',0x474354,j*.071,.502,1.792,.016,.089,.027,0,0,.212)
 }
}
export function diospada(b,cabin,wing,c,low,split){
 const profile=fair(deck,low?1:4)
 bridge(b,c,low)
 backbone(b,cabin,profile,c,low,split)
 split(0)
 rear(wing,b,c,low)
}
