// Original lofts for the model kits. Each section is [Z, centre X, half
// width, sill, crown]. All racing, assembly and break-up meshes use these
// coordinates. Paint follows the actual skin, including the wheel arches.
import {span,slab,PI2} from './mesh.js'
import {lerp,clamp,TAU} from './data.js'
const noir=0x090d14,shadow=0x141821,steel=0xa1adbe,ivory=0xf8faff,copper=0xe88526
const S=[-1,1]
function cap(row,u,offset=0){
 const [z,x,w,l,h]=row
 const t=Math.abs(u)
 const f=.014*t+Math.max(0,t-.55)*.087+Math.max(0,t-.82)*.36+Math.max(0,t-.949)*2.08
 return [x+w*u,h-(h-l)*f+offset,z]
}
function shell(b,rows,paint,mat='paint',smooth=false){
 const ribs=smooth?[1,.96,.87,.72,.52,.29,0,-.29,-.52,-.72,-.87,-.96,-1]:[1,.962,.82,.56,0,-.56,-.82,-.962,-1]
 b.add(span(rows,(r)=>{
   const [z,x,w,l,h]=r
   return [[x+w*.91,l,z],[x+w,l+.082*(h-l),z],...ribs.map(s=>cap(r,s)),[x-w,l+.082*(h-l),z],[x-w*.91,l,z]]
 } ),mat,paint)
 return rows
}
function station(rows,z){
 let j=1
 while(j<rows.length-1&&z>rows[j][0])j++
 const a=rows[j-1],d=rows[j],t=clamp((z-a[0])/(d[0]-a[0]))
 return a.map((v,k)=>lerp(v,d[k],t))
}
// Draw a ribbon of varying width following the panel's crown.
function stripe(b,rows,colour,path,offset=.009,side=1,mat='stripe'){
 const keys=[]
 for(let i=0;i<path.length;i++){
   const a=path[i-1],q=path[i]
   if(a)for(const [z] of rows)if(z>a[0]&&z<q[0]){
      const t=(z-a[0])/(q[0]-a[0])
      keys.push([z,lerp(a[1],q[1],t),lerp(a[2],q[2],t)])
   }
   keys.push(q)
 }
 b.add(span(keys,([z,x,w])=>{
   const row=station(rows,z)
   return [1,.5,0,-.5,-1].map(t=>cap(row,clamp(x*side+t*w,-.976,.976),offset))
 },false),mat,colour)
}
function vane(b,outline,y,thick,color,bevel=.014,mat='paint'){
 b.add(slab(outline.map(([x,z])=>[x,-z]),thick,bevel),mat,color,0,y,0,1,1,1,-PI2)
}
function fin(b,x,profile,depth,color,side=1,bevel=.012){
 b.add(slab(profile.map(([z,y])=>[-z*side,y]),depth,bevel),'paint',color,x-side*depth/2,0,0,1,1,1,0,PI2*side)
}
function vents(b,rows,side,x,z,n,width=.194,scale=.1){
 for(let j=0;j<n;j++){
   const a=z+j*scale,mid=x*side
   stripe(b,rows,noir,[[a,mid,width],[a+scale*.67,mid,width]],.018)
   stripe(b,rows,steel,[[a+scale*.66,mid,width],[a+scale*.79,mid,width]],.023)
 }
}
function pipes(b,s,x=.51,y=.415,z=1.803,color=0xff7224){
 for(const [r,l,col,mat,d]of [[.244,.173,0x313747,'trim',.002],[.229,.047,0x788aa4,'trim',.102],
    [.23,.021,steel,'trim',.127],[.192,.013,0x121a29,'matte',.145],[.166,.008,0x592837,'paint',.157],
    [.126,.016,noir,'matte',.164],[.084,.01,color,'bright',.184],[.05,.008,0xffd2ac,'bright',.19]]){
    b.add('cylinder',mat,col,x*s,y,z+d,r,l,r,PI2)
 }
}
function backLamp(b,side,x,y,z,w,colour=0xff1323){
 b.add('box','matte',noir,x*side,y,z,w+.048,.115,.075)
 b.add('box','paint',0x741527,x*side,y,z+.047,w,.086,.023)
 b.add('box','bright',colour,x*side,y,z+.062,w,.047,.01)
 b.add('box','bright',0xff6c49,x*side,y+.015,z+.072,.922*w,.014,.006)
 if(!b.materialOverride){
    for(let j=-2;j<=2;j++){
       b.add('box','bright',0xff542d,(x+w*j*.197)*side,y-.032,z+.069,.134*w,.018,.009)
    }
    b.add('box','trim',steel,x*side,y+.053,z+.058,w*.973,.009,.011)
 }
}
function veil(b,rows,col,frame,low,shine=false){
 shell(b,rows.map(([z,x,w,l,h])=>[z,x,w+.047,l-.025,h-.046]),frame)
 shell(b,rows,col,'glass',true)
 if(shine&&!low)stripe(b,rows,0xffedb9,[[rows[0][0],-.5,0],[rows[2][0],-.52,.042],[rows[3][0],-.49,0]],.007,1,'trim')
}
function sideKit(b,i,c,s,h,low){
 const x=[1.307,1.307,1.307,1.324,1.308,1.353,1.321,1.329][i]
 b.add('box','matte',noir,s*(x-.079),h,.042,.145,.236,1.048)
 b.add('box','paint',i===5||i===6?c[0]:c[1],s*(x-.056),h+.111,.042,.112,.026,1.024)
 if(!low)for(const z of [-.45,.52])b.add('hex','trim',steel,s*(x-.054),h+.14,z,.064,.029,.064)
}
// The gold fascia is a curved lamp assembly. Four inner reflectors and the
// horizontal ribs trace the same arc. Hinges sit behind the lower lip.
function diospadaMask(b,c,low){
 const cols=low?16:42
 const face=(x,t,d=0)=>{
   const a=Math.abs(x),k=clamp((a-.41)/.28)
   const y=lerp(.275+.042*a,.527+.07*a+.196*k+.102*a*a,t)
   return [x*(1+.058*t),y,-2.209+.137*a+.121*a*a+.284*t-d]
 }
 const patch=(start,end,bot,top,delta,color,mat='stripe',n=cols)=>{
    const edges=Array.from({length:n+1},(_,i)=>lerp(end,start,i/n))
    b.add(span([bot,top],f=>edges.map(x=>face(x,typeof f==='function'?f(x):f,delta)),false),mat,color)
 }
 const edge=x=>.247+.086*Math.abs(x)
 const upper=x=>.583+.237*clamp((Math.abs(x)-.358)/.237)
 const xs=Array.from({length:cols+1},(_,j)=>lerp(-1.145,1.145,j/cols))
 b.add(span(xs,x=>{
   const [l,y,z]=face(x,0),[u,h,k]=face(x,1)
   return [[l,y,z+.264],[l,y,z+.041],[l,y+.037,z],[u,h-.049,k-.023],[u,h,k+.025],[u,h+.005,k+.13],[l,h-.058,k+.346],[l,y+.087,z+.399]]
 }), 'paint',c[0])
 patch(-1.034,1.034,x=>edge(x)-.046,x=>upper(x)+.033,.037,0x49170a)
 patch(-1.009,1.009,edge,upper,.044,0xffcd51,'bright')
 // The lens continues below a divided trapezoidal badge on the centre fin.
 const tab=(s,a,d,col)=>{
    const corners=[[.004,.551],[.134*a,.551],[.004,.568+.255*a],[.094*a,.568+.255*a]]
    b.add(span([corners.slice(0,2),corners.slice(2)],r=>r.map(([x,t])=>face(s*x,t,d)),false),'stripe',col)
 }
 for(const s of S){tab(s,1,.072,0x441f08);tab(s,.827,.078,0xffd954)}
 patch(-.012,.012,.569,.818,.086,0x422007,'stripe',2)
 if(!low){
   for(const s of S){
     for(const [center,r] of [[.596,.099],[.804,.071]]){
       const points=[]
       for(let j=0;j<=26;j++){
         const a=j*TAU/26,x=s*(center+Math.cos(a)*r)
         points.push([x,.585+Math.sin(a)*(r>.08?.192:.139)-.517*(Math.abs(x)-center)])
       }
       b.add(span(points,([x,t])=>[face(x,t-.013,.062),face(x,t+.013,.062)],false),'stripe',0x5c2d0d)
     }
     for(let j=0;j<3;j++){
       const a=lerp(.372,.517,j/2),z=lerp(.957,1,j/2)
       patch(s*a,s*z,x=>.411+.133*j,x=>.428+.133*j,.065,0x704214,'stripe',14)
     }
     for(const [x1,x2,h] of [[.328,.521,.744],[.849,.941,.809]]){
       b.add(span([[x1,edge(x1)],[x2,h]],([x,t])=>[face(s*x-.006,t,.068),face(s*x+.006,t,.068)],false),'stripe',0x603008)
     }
   }
   patch(-.39,.39,.385,.408,.071,0x703508,'stripe',16)
   patch(-.955,.955,x=>edge(x)+.039,x=>edge(x)+.062,.067,0xfff3a5,'bright')
 }
}
function spada(b,cabin,wing,c,low,split){
 const body=shell(b,[[-2.009,0,.112,.33,.531],[-1.81,0,.101,.34,.578],[-1.49,0,.086,.267,.634],[-1.12,0,.105,.272,.711],[-.836,0,.203,.26,.791],[-.58,0,.362,.232,.813],[-.229,0,.506,.22,.872],[.19,0,.628,.208,.91],[.719,0,.715,.22,.967],[1.107,0,.711,.26,.857],[1.62,0,.516,.251,.605],[1.87,0,.421,.262,.497]],c[0],'paint',true)
 stripe(b,body,c[1],[[-1.262,0,.129],[-.941,0,.96],[-.19,0,.975],[.83,0,.91],[1.46,0,.56],[1.69,0,.12]])
 stripe(b,body,c[0],[[-1.94,0,.85],[-1.197,0,.81],[-.754,0,.009]],.021)
 const lid=[[-.831,0,.024,.728,.797],[-.58,0,.231,.72,.927],[-.229,0,.387,.723,1.064],[.153,0,.503,.761,1.17],[.51,0,.487,.736,1.196],[.801,0,.419,.787,1.125],[1.08,0,.273,.668,1.022],[1.22,0,.174,.648,.888]]
 veil(cabin,lid,0x100f16,c[1],low)
 stripe(cabin,lid,0xffcd63,[[-.459,0,.008],[-.236,0,.591],[.281,0,.628],[.597,0,.57],[.735,0,.419]],.016,1,'glass')
 stripe(cabin,lid,0x181118,[[.19,0,.004],[.668,0,.498],[.792,0,.58],[1.115,0,.467]],.023)
 stripe(cabin,lid,c[0],[[.631,0,.008],[.887,0,.416],[1.187,0,.739]],.03)
 diospadaMask(b,c,low)
 for(const s of S){
   split(s)
   shell(b,[[-1.804,s*.312,.228,.317,.526],[-1.452,s*.333,.261,.301,.551],[-1.096,s*.402,.307,.273,.629],[-.695,s*.516,.292,.237,.721],[-.36,s*.508,.264,.246,.826]],0x110c15,'matte')
   shell(b,[[-1.733,s*.879,.256,.33,.771],[-1.53,s*.856,.379,.427,.852],[-1.312,s*.878,.348,.638,.858],[-1.206,s*.915,.314,.711,.814],[-1.148,s*.948,.285,.731,.756]],c[0],'paint',true)
   // Narrow opening above the tyre between the front and rear fairings.
   const side=shell(b,[
    [-.784,s*.91,.212,.68,.696],[-.715,s*.798,.339,.538,.728],[-.615,s*.718,.336,.272,.792],[-.49,s*.622,.423,.255,.832],[-.256,s*.647,.446,.262,.871],[.141,s*.722,.441,.25,.915],[.465,s*.749,.462,.27,.948],[.766,s*.787,.439,.556,.982],[1.146,s*.836,.409,.691,.958],[1.53,s*.826,.375,.398,.817],[1.839,s*.835,.305,.25,.578]
   ],c[0],'paint',true)
   if(!low){
      b.add('box','matte',0x111318,s*.709,.613,-.928,.122,.11,.412,-.028)
      for(let j=0;j<3;j++)b.add('box','paint',0x5b111a,s*.683,.693,-1.076+.093*j,.098,.028,.038,-.44)
   }
   stripe(b,side,c[1],[[-.662,-.943,.012],[-.469,-.71,.137],[-.231,-.757,.151],[.198,-.55,.224],[.971,-.06,.008]],.012,s)
   stripe(b,side,ivory,[[-.392,.034,.003],[.071,.336,.121],[.183,.076,.091],[.581,.378,.008]],.022,s)
   stripe(b,side,ivory,[[.047,.072,.012],[.146,.269,.071],[.43,.107,.112],[.795,.313,.014]],.023,s)
   if(!low){
      stripe(b,side,0x9b0714,[[.047,.606,.016],[.573,.78,.05],[1.254,.885,.039],[1.657,.8,.009]],.009,s)
      vents(b,side,s,.63,.419,3,.084,.074)
      pipes(b,s,.466,.398,1.836,c[4])
      b.add('box','trim',0x713033,s*.772,.301,1.849,.441,.059,.065)
      for(let j=0;j<3;j++)b.add('box','matte',0x1b121a,s*(.751+.079*j),.301,1.884,.043,.05,.016,-.31,0,.28*s)
   }
   backLamp(b,s,.843,.47,1.821,.394)
   sideKit(b,6,c,s,.413,low)
 }
 split(0)
 // A swept bridge carries load through the rear haunches, without central struts.
 for(const s of S){
   const arch=shell(wing,[[.583,s*.97,.091,.756,.886],[.852,s*.977,.141,.786,1.058],[1.152,s*.985,.181,.759,1.177],[1.421,s*.978,.19,.806,1.227],[1.686,s*.996,.19,.785,1.253],[1.887,s*1.004,.138,.799,1.23]],c[0])
   if(!low)for(let j=-1;j<2;j++)stripe(wing,arch,noir,[[.889,j*.391,.066],[1.194,j*.391,.098]],.012)
 }
 shell(wing,[[1.268,0,.947,1.059,1.132],[1.367,0,1.116,1.087,1.186],[1.849,0,1.146,1.128,1.256],[1.937,0,1.092,1.181,1.239]],c[0])
 wing.add('box','paint',0x89101d,0,1.133,1.828,1.833,.093,.116,-.136)
 if(!low){
    wing.add('box','trim',0x8b2330,0,1.191,1.935,2.01,.035,.032,-.136)
    wing.add('box','matte',0x230d16,0,1.137,1.892,.619,.049,.028)
    wing.add('box','bright',0xff3722,0,1.141,1.909,.552,.021,.008)
    b.add('box','matte',0x0e1522,0,.364,1.874,.66,.168,.037)
    for(let j=-3;j<4;j++)b.add('box','trim',0x636370,j*.086,.369,1.899,.021,.136,.028,-.17,0,.313)
 }
}

// Position, width and slant of the silk screen on each wing.
export const wingPrint=[
 [1.18,1.558,2.11,.403,.154],[1.225,1.571,2.161,.476,.19],[1.105,1.521,1.638,.339,.144],
 [1.068,1.545,1.36,.331,.138],[1.194,1.524,1.934,.38,.17],[.735,1.627,1.512,.349,.113],
 [1.197,1.594,1.93,.42,.147],[1.241,1.581,2.189,.413,.157]
]
function plane(wing,i,col,stripeColor,width,depth,y0=.737){
 const [y,z,,,a]=wingPrint[i],h=y-.012
 const thick=i===1?.117:.082
 wing.add('box','paint',col,0,h-thick*.5,z,2*width,thick,depth,-a)
 for(const s of S){
   wing.add('box','paint',col,width*s,h-.042,z,.061,.221,depth+.048,-a,0,-.081*s)
   wing.add('box','paint',stripeColor,width*s,h+.058,z,.082,.031,depth+.052,-a,0,-.081*s)
   fin(wing,width*.58*s,[[z-depth*.51,y0],[z+.091,y0-.091],[z+.106,h-.038],[z-.027,h-.09]],.078,col,s)
 }
 for(const s of S)wing.add('box','paint',stripeColor,0,h-.032+s*depth*.468*Math.sin(a),z+s*depth*.46,2*width,.081,.044,-a)
}
function scroll(b,rows,z,x,s,c){
 const path=[]
 for(let j=0;j<=25;j++){
   const a=j/25*TAU*1.26+.196,r=(1-j/29)*.127
   const q=station(rows,z+Math.sin(a)*r),u=x+.31*Math.cos(a)*(1-j/29)
   const w=.091*(1-j/32)
   path.push([cap(q,u*s+w,.029),cap(q,u*s-w,.029)])
 }
 b.add(span(path,a=>a,false),'stripe',c)
}
function kaiser(b,cabin,wing,c,low,split){
 // Cockpit offset to the left; the mirrored wingman has its own right-hand
 // canopy. The two stay apart enough for both crests to read during a draft.
 const centre=shell(b,[[-1.979,0,.438,.237,.342],[-1.647,0,.477,.232,.45],[-1.324,0,.51,.24,.586],[-.798,0,.553,.223,.719],[-.16,0,.61,.225,.789],[.54,0,.61,.258,.839],[1.161,0,.653,.257,.759],[1.871,0,.562,.234,.553]],c[0])
 stripe(b,centre,0x868396,[[-1.96,0,.51],[-1.773,0,.498],[-1.46,0,.319],[-1.132,0,.163],[-1.099,0,.141]],.013,1,'trim')
 if(!low)vents(b,centre,1,0,-1.946,3,.401,.105)
 stripe(b,centre,0x262531,[[-1.128,0,.273],[-1.058,0,.547],[-.73,0,.521],[-.723,0,.382]],.018)
 shell(b,[[-.66,.304,.112,.545,.764],[-.319,.337,.253,.651,.899],[.091,.39,.254,.569,1.015],[.794,.322,.339,.561,1.083],[1.307,.155,.35,.637,.893],[1.651,.126,.39,.541,.695]],c[0])
 const lid=[[-1.057,-.236,.147,.512,.649],[-.817,-.297,.239,.526,.757],[-.513,-.339,.336,.527,.896],[-.208,-.361,.365,.519,1.058],[.027,-.372,.36,.617,1.139],[.419,-.349,.344,.587,1.151],[.689,-.319,.319,.587,1.044],[1.053,-.19,.298,.681,.899]]
 veil(cabin,lid,0x0c3288,0x3c2616,low)
 stripe(cabin,lid,c[0],[[.441,0,.28],[.581,0,.918],[.98,0,.979]],.019)
 for(const s of S){
   stripe(cabin,lid,c[1],[[-1.027,.66,.121],[-.679,.857,.036],[.46,.893,.035],[.879,.48,.042]],.009,s)
   split(s)
   const rows=shell(b,[[-1.975,s*.754,.375,.231,.403],[-1.634,s*.798,.4,.284,.619],[-1.365,s*.817,.403,.556,.817],[-1.108,s*.843,.392,.742,.871],[-.889,s*.871,.367,.645,.876],[-.56,s*.881,.303,.276,.743],[-.243,s*.967,.191,.25,.641],[.242,s*.88,.264,.274,.726],[.686,s*.833,.349,.496,.897],[1.073,s*.817,.427,.707,.958],[1.255,s*.811,.442,.689,.921],[1.588,s*.812,.408,.31,.739],[1.813,s*.819,.349,.249,.535]],c[0])
   for(const d of S){
     const side=s*d
     stripe(b,rows,c[1],[[-1.964,.706,.059],[-1.405,.743,.069],[-.919,.727,.073],[-.484,.699,.108],[-.189,.526,.118],[.427,.592,.107],[.825,.711,.074],[1.29,.696,.068],[1.642,.747,.076],[1.802,.76,.067]],.009,side,'trim')
     if(!low)stripe(b,rows,c[2],[[-1.96,.521,.02],[-1.109,.536,.024],[-.801,.488,.032],[-.636,.5,0]],.014,side)
   }
   for(const [z,k] of [[-1.646,1],[.602,-1]]){
     const tint=0x692019
     stripe(b,rows,tint,[[z,-.084,.036],[z+.139,.056,.285],[z+.33,-.129,.213],[z+.487,.02,.126],[z+.669,.11,.006]],.014,s*k)
     if(!low){
       stripe(b,rows,0xc65015,[[z-.121,-.17,.009],[z+.088,.163,.075],[z+.206,.112,.085],[z+.342,-.206,.036],[z+.522,.182,.009]],.023,s*k)
       scroll(b,rows,z+.102,.121,s*k,0xfa641e)
       scroll(b,rows,z+.289,.172,-s*k,0xf19b21)
       scroll(b,rows,z+.443,.147,s*k,c[1])
       scroll(b,rows,z+.553,.129,-s*k,0xb54b14)
       stripe(b,rows,0xfaae24,[[z-.08,-.23,.009],[z+.087,-.34,.038],[z+.244,-.041,.061],[z+.361,.017,.016]],.031,s*k)
     }
   }
   if(!low){
      for(const d of S){
        stripe(b,rows,c[1],[[-1.955,.711,.023],[-1.81,.452,.047],[-1.661,.121,.016]],.019,s*d,'trim')
        stripe(b,rows,c[1],[[1.21,.168,.015],[1.358,.39,.035],[1.613,.576,.01]],.017,s*d,'trim')
      }
   }
   // Low gold air splitters with two black intakes below.
   vane(b,[[.5,-.816],[1.258,-.517],[1.311,.416],[.55,1.095]].map(([x,z])=>[x*s,z]),.337,.117,c[1])
   vane(b,[[.461,-.743],[1.195,-.409],[1.248,.43],[.586,1.026]].map(([x,z])=>[x*s,z]),.441,.09,c[0])
   b.add('box','paint',c[1],s*.95,.588,.007,.067,.221,1.09,-.227,s*.18)
   b.add('box','matte',noir,s*.887,.369,-1.944,.397,.104,.086)
   if(!low){
     for(let k=0;k<3;k++)b.add('box','trim',copper,s*.909,.33+k*.031,-1.993,.281,.015,.015)
     pipes(b,s,.49,.39,1.817)
   }
   sideKit(b,7,c,s,.413,low)
   backLamp(b,s,.817,.431,1.797,.455)
 }
 split(0)
 plane(wing,7,c[0],c[1],1.19,.521)
}

export function coachwork(b,cabin,wing,i,c,low,shellOnly){
 const split=s=>{if(shellOnly)b.materialOverride=s===0?'wing':s===-1?'port':'starboard'}
 const build=[brothers,brothers,hunters,hunters,hunters,heavy,spada,kaiser][i]
 return build(b,cabin,wing,c,low,split,i)
}

// Separate wheel pods, stepped wings and a vented centre spar, each kit
// retains its own panel profile rather than a recolour of the same fairing.
function brothers(b,cabin,wing,c,low,split,sonic=false){
 const i=sonic?1:0
 const [base,accent,trim]=c,lamp=0xffc933
 const nose=shell(b,[
    [-2.051,0,.047,.261,.394],[-1.904,0,.196,.276,.457],[-1.613,0,.334,.285,.55],[-1.203,0,.488,.278,.65],[-.752,0,.601,.269,.784],[-.278,0,.595,.255,.824],[.197,0,.61,.248,.901],[.668,0,.598,.261,.851],[1.147,0,.519,.249,.663],[1.776,0,.414,.267,.524]
 ],sonic?accent:base)
 stripe(b,nose,sonic?base:accent,[[-1.958,0,.064],[-1.72,0,.629],[-1.398,0,.74],[-.761,0,.636],[-.39,0,.53],[.416,0,.774],[.876,0,.21],[1.643,0,.412]])
 // Narrow swept chevrons on a sloping spine.
 for(const s of S)stripe(b,nose,trim,[[-1.848,.062,.003],[-1.44,.305,.133],[-.851,.572,.157],[-.524,.644,.054],[-.279,.79,.001]],.019,s)
 if(sonic){
   const front=shell(b,[[-1.935,0,.116,.395,.479],[-1.685,0,.331,.427,.582],[-1.39,0,.497,.463,.698],[-1.158,0,.591,.454,.756],[-1.046,0,.667,.525,.783]],steel,'trim')
   stripe(b,front,0x596169,[[-1.894,0,.066],[-1.392,0,.039],[-1.03,0,.019]],.011)
   for(const s of S){
     stripe(b,front,accent,[[-1.856,.69,.231],[-1.427,.813,.161],[-1.005,.89,.042]],.013,s)
     stripe(b,nose,base,[[-.968,.581,.312],[-.762,.53,.304],[-.366,.724,.193],[.164,.87,.048]],.012,s)
   }
 }else{
   for(const s of S)for(let j=0;j<3;j++)b.add('box','trim',steel,s*.448,.362+j*.014,-1.777+j*.119,.501,.078,.061,0,s*.061)
   if(!low)vents(b,nose,1,0,-1.162,3,.269,.062)
 }
 const visor=[[-.862,0,.113,.579,.74],[-.611,0,.279,.639,.832],[-.347,0,.34,.654,.981],[.044,0,.39,.687,1.081],[.316,0,.366,.709,1.089],[.572,0,.279,.704,.998],[.928,0,.161,.674,.833]]
 veil(cabin,visor,sonic?0x09262c:0x0a1633,sonic?base:accent,low)
 const tail=shell(cabin,[[.3,0,.368,.727,1.099],[.572,0,.346,.703,1.071],[.862,0,.242,.652,.906],[1.12,0,.167,.584,.758]],sonic?accent:base)
 stripe(cabin,tail,sonic?base:accent,[[.331,0,.326],[.727,0,.37],[1.07,0,.035]])
 for(const s of S){
   split(s)
   // Low detached front wheel cowls and wraparound lamps.
   const pod=shell(b,[[-1.911,s*.938,.222,.299,.486],[-1.727,s*.872,.328,.288,.649],[-1.439,s*.886,.347,.493,.812],[-1.127,s*.901,.36,.684,.901],[-.864,s*.873,.339,.563,.838],[-.59,s*.842,.318,.278,.686],[-.426,s*.761,.236,.24,.551]],sonic?base:accent)
   stripe(b,pod,0x3c1623,[[-1.871,.44,.012],[-1.737,.214,.436],[-1.523,.022,.526],[-1.16,-.302,.371],[-.878,-.682,.017]],.011,s)
   stripe(b,pod,sonic?accent:lamp,[[-1.829,.382,.006],[-1.708,.163,.362],[-1.528,.024,.462],[-1.167,-.343,.278],[-.942,-.654,.017]],.019,s,'bright')
   stripe(b,pod,sonic?lamp:trim,[[-1.665,.429,.017],[-1.405,.109,.167],[-1.03,-.504,.104],[-.931,-.638,.009]],.026,s)
   if(!low)stripe(b,pod,ivory,[[-1.697,-.169,.038],[-1.42,-.41,.033],[-1.051,-.591,.013]],.031,s)
   const rear=shell(b,[[-.455,s*.693,.132,.23,.486],[-.046,s*.728,.211,.25,.654],[.287,s*.805,.315,.267,.754],[.66,s*.873,.39,.344,.824],[.912,s*.89,.387,.659,.885],[1.121,s*.87,.395,.694,.909],[1.357,s*.856,.381,.579,.883],[1.719,s*.889,.328,.263,.655],[1.828,s*.827,.259,.269,.575]],sonic?accent:base)
   stripe(b,rear,sonic?base:accent,[[-.381,-.421,.008],[.16,.338,.223],[.638,.23,.436],[.977,.02,.195],[1.321,-.16,.179],[1.695,-.46,.53],[1.82,-.28,.478]],.011,s)
   stripe(b,rear,trim,[[-.211,.74,.012],[.345,.727,.071],[.704,.316,.244],[1.042,-.221,.152],[1.293,-.57,.01]],.018,s)
   if(!low){
     vents(b,rear,s,.1,1.065,3,.348,.108)
     pipes(b,s,.46,.395,1.816,c[4])
   }
   vane(b,[[.39,-1.073],[1.159,-.505],[1.266,-.267],[1.144,.531],[.574,1.119]].map(([x,z])=>[s*x,z]),.372,.119,sonic?base:accent)
   if(!sonic){
     fin(b,1.017*s,[[-.319,.473],[.276,.841],[.661,.907],[.573,.581],[.21,.409]],.101,base,s)
     b.add('box','paint',trim,s*1.014,.781,.274,.111,.077,.851,-.39)
   }else{
     fin(b,.644*s,[[-1.183,.414],[-.704,.719],[.161,1.083],[.41,.834],[-.023,.461]],.118,base,s)
     fin(b,.661*s,[[-.634,.662],[.152,.983],[.227,.881],[-.524,.554]],.144,accent,s)
     b.add('box','trim',steel,s*.538,.56,-1.36,.726,.057,.294,0,s*.57)
   }
   backLamp(b,s,.869,.484,1.813,.393)
   sideKit(b,i,c,s,.413,low)
 }
 split(0)
 plane(wing,i,sonic?accent:base,sonic?base:accent,sonic?1.192:1.094,sonic?.581:.52)
 if(sonic){
    wing.add('box','paint',base,0,1.014,1.492,2.21,.062,.399,-.176)
    wing.add('box','paint',accent,0,1.05,1.645,2.21,.052,.093,-.176)
 }else{
    wing.add('box','paint',accent,0,1.087,1.513,2.213,.035,.442,-.15)
    for(const s of S)wing.add('box','paint',trim,s*1.075,1.154,1.552,.115,.185,.549,-.158)
 }
}

function heavy(b,cabin,wing,c,low,split){
 const m=shell(b,[[-2.018,0,.361,.274,.564],[-1.722,0,.439,.245,.721],[-1.334,0,.437,.243,.789],[-.918,0,.524,.251,.851],[-.368,0,.625,.226,.817],[.397,0,.694,.248,.912],[.962,0,.59,.261,.878],[1.438,0,.52,.229,.676],[1.899,0,.465,.242,.511]],c[0])
 stripe(b,m,c[2],[[-1.724,0,.356],[-1.395,0,.254],[-1.329,0,.289],[-1.314,0,.013]],.011)
 stripe(b,m,c[1],[[-1.56,0,.23],[-1.389,0,.196],[-1.363,0,.154]],.019)
 b.add('box','paint',c[0],0,.438,-2.067,.594,.144,.119)
 b.add('box','matte',c[2],0,.461,-2.131,.36,.049,.019)
 // Transverse front motor housing, with removable bearing caps.
 b.add('cylinder','matte',c[2],0,.827,-.758,.439,1.543,.439,0,0,PI2)
 b.add('cylinder','trim',steel,0,.826,-.755,.46,.777,.461,0,0,PI2)
 b.add('box','matte',shadow,0,.825,-1.072,.826,.188,.304)
 b.add('box','paint',c[0],0,.92,-1.171,.985,.109,.291,-.3)
 if(!low)for(let j=-3;j<=3;j++)b.add('box','matte',noir,j*.117,.797,-1.279,.061,.045,.188,-.246)
 const lid=[[-.525,0,.332,.656,.874],[-.332,0,.453,.71,.986],[.102,0,.481,.781,1.257],[.208,0,.465,.78,1.272],[.458,0,.445,.766,1.195],[.771,0,.304,.752,1.095]]
 veil(cabin,lid,0x122e9f,c[0],low)
 const engine=shell(cabin,[[.157,0,.483,.775,1.288],[.416,0,.492,.711,1.312],[.893,0,.453,.666,1.144],[1.315,0,.381,.556,.856]],c[0])
 if(!low)vents(cabin,engine,1,0,.569,4,.5,.129)
 cabin.add('box','paint',0x9e1919,0,1.283,.413,.429,.078,.349)
 for(const s of S){
   split(s)
   const pod=shell(b,[[-2.017,s*.817,.392,.304,.641],[-1.618,s*.858,.426,.357,.842],[-1.318,s*.887,.41,.646,.958],[-.971,s*.843,.456,.771,1.001],[-.565,s*.837,.393,.556,1.052],[-.384,s*.882,.351,.338,.695],[.232,s*.873,.303,.281,.76],[.747,s*.907,.391,.487,.919],[1.141,s*.873,.42,.766,.996],[1.365,s*.895,.408,.646,.983],[1.791,s*.871,.414,.311,.77],[1.914,s*.927,.319,.269,.545]],c[0])
   for(const path of [
      [[-2.013,-.197,.015],[-1.756,-.132,.113],[-1.48,.086,.079],[-1.455,.05,.145],[-.989,.183,.118],[-.692,.6,.047]],
      [[-1.683,.846,.014],[-1.448,.68,.063],[-1.29,.613,.044],[-.899,.79,.013]],
      [[-.281,-.78,.076],[.168,-.451,.204],[.331,-.417,.116],[.447,-.159,.175],[.908,.048,.056],[1.39,.307,.147],[1.913,.528,.009]],
      [[.669,.667,.036],[1.019,.581,.086],[1.158,.409,.103],[1.409,.468,.052],[1.591,.323,.007]]
   ])stripe(b,pod,c[2],path,.013,s)
   b.add('box','trim',0x4b4a4e,s*.846,1.006,-.768,.524,.093,.542,-.109)
   b.add('box','trim',steel,s*.846,1.063,-.77,.442,.042,.452,-.109)
   b.add('hex','trim',shadow,s*.842,1.085,-.768,.145,.038,.145,-.105)
   if(!low){
      b.add('cylinder','trim',ivory,s*.842,1.105,-.768,.104,.031,.104,-.105)
      for(const d of S)for(const e of S)b.add('hex','matte',noir,s*.842+d*.18,1.089+e*.019,-.769+e*.18,.033,.024,.033)
      for(let j=0;j<3;j++)b.add('box','matte',c[2],s*.494,1.017-j*.078,.496+j*.192,.066,.41,.077,-.269,0,s*.137)
   }
   b.add('box','matte',noir,s*.822,.465,-2.036,.789,.29,.043)
   b.add('box','bright',0xffcd38,s*.822,.471,-2.066,.724,.232,.031)
   if(!low)for(let j=0;j<4;j++)b.add('box','matte',0x75430c,s*.821,.386+j*.056,-2.089,.718,.019,.017)
   b.add('box','paint',c[0],s*1.133,.467,.027,.349,.509,.966)
   for(let j=0;j<3;j++)b.add('box','trim',c[2],s*1.078,.517,-.347+j*.231,.248,.363,.133,-.393)
   for(const z of [-1.169,1.229])b.add('box','paint',c[0],s*1.273,.29,z,.132,.17,1.168)
   sideKit(b,5,c,s,.578,low)
   backLamp(b,s,.897,.454,1.876,.52)
   if(!low)pipes(b,s,.471,.388,1.858,0xff5423)
 }
 split(0)
 // Low rear armour instead of an exposed racing wing.
 wing.add('box','paint',c[0],0,.663,1.646,2.383,.128,.501,-.117)
 wing.add('box','matte',c[2],0,.569,1.854,2.27,.074,.116)
 for(const s of S){
   wing.add('box','paint',c[0],s*1.223,.594,1.627,.081,.203,.56,-.197)
   wing.add('box','trim',steel,s*.77,.373,1.924,.348,.092,.108,-.145)
 }
}

function net(b,rows,col,side,low){
 for(const x of [-.68,-.13,.45]){
   stripe(b,rows,col,[[-1.847,x-.097,.024],[-1.277,x*.923,.028],[-.892,x+.128,.026],[-.569,x+.273,.029],[-.29,x+.349,.018]],.012,side)
 }
 for(let j=0;j<(low?3:5);j++){
   const z=-1.756+j*(low?.51:.325)
   const arc=[]
   for(let k=0;k<=16;k++){
      const u=(k/16-.5)*1.91
      const spoke=(u+1)*1.74
      const w=z+.058*Math.sin((spoke-Math.floor(spoke))*Math.PI)+.073*u
      arc.push([cap(station(rows,w-.012),u,.017),cap(station(rows,w+.013),u,.017)])
   }
   b.add(span(arc,n=>n,false),'stripe',col)
 }
}
function hunters(b,cabin,wing,c,low,split,i){
 const spider=i===4,bolt=i===3,zmc=i===2
 const [colour,accent,detail]=c
 const mid=shell(b,[[-2.017,0,spider?.41:.105,.27,.425],[-1.684,0,.461,.26,.537],[-1.187,0,.558,.257,.64],[-.599,0,.621,.243,.799],[-.246,0,.628,.247,.878],[.416,0,.66,.241,.893],[.906,0,.661,.259,.797],[1.463,0,.574,.273,.627],[1.804,0,.539,.275,.55]],colour)
 if(spider){
   net(b,mid,detail,1,low)
   b.add('box','matte',noir,0,.333,-2.026,1.975,.152,.122)
 }else if(bolt){
   for(let j=0;j<5;j++){
     for(const s of S)b.add('box','trim',steel,s*(.151+.018*j),.604+.041*j,-1.467+j*.127,.476+j*.038,.096,.126,-.309,-s*.448,.04)
   }
 }else{
   stripe(b,mid,0x3a4151,[[-1.988,0,.758],[-1.632,0,.573],[-1.306,0,.591],[-.594,0,.687],[.281,0,.481]],.01)
   stripe(b,mid,accent,[[-1.769,0,.024],[-.969,0,.036],[-.613,0,.015]],.017)
   if(!low)vents(b,mid,1,0,-1.631,4,.484,.158)
 }
 const top=spider?1.124:bolt?1.151:1.153
 const shade=spider?0xc7842a:bolt?0x95cde6:0xffba28
 const lid=[[-.691,0,.134,.658,.806],[-.452,0,.278,.657,.957],[-.173,0,.376,.707,top-.054],[.199,0,.409,.73,top],[.509,0,.357,.716,top-.054],[.767,0,.225,.695,.987],[1.026,0,.119,.633,.808]]
 veil(cabin,lid,shade,spider?noir:bolt?0x082160:colour,low,true)
 const ridge=shell(cabin,[[.507,0,.372,.716,top-.031],[.671,0,.355,.699,top-.044],[.966,0,.27,.606,.96],[1.331,0,.22,.618,.776]],colour)
 stripe(cabin,ridge,accent,[[.65,0,.427],[.928,0,.336],[1.264,0,.05]])
 for(const s of S){
    split(s)
    const pod=shell(b,[
     [spider?-2.008:bolt?-1.962:-1.811,s*(zmc?1.024:.838),zmc?.134:.314,.278,spider?.521:.476],[-1.561,s*.86,.391,.328,spider?.883:.744],[-1.31,s*.872,.396,.56,spider?.957:.862],[-1.069,s*.871,.384,.731,spider?.998:.921],[-.834,s*.845,.394,.58,spider?.966:.859],[-.452,s*.78,.313,.26,.724],[-.228,s*.804,.256,.263,.692],[.219,s*.838,.286,.284,.67],[.561,s*.847,.39,.364,.773],[.86,s*.889,.406,.631,.882],[1.156,s*.886,.384,.699,.905],[1.426,s*.878,.387,.484,.847],[1.768,s*.826,.326,.26,.578],[1.886,s*.791,.264,.24,.476]
    ],colour)
    if(spider){
       net(b,pod,detail,s,low)
       stripe(b,pod,accent,[[-.422,.13,.024],[.101,.068,.051],[.39,.333,.137],[.705,.091,.073],[1.168,.215,.187],[1.369,-.149,.239],[1.72,-.577,.021]],.012,s)
       stripe(b,pod,accent,[[.533,-.609,.012],[.977,-.497,.067],[1.46,.246,.154],[1.826,.588,.053]],.012,s)
       b.add('box','bright',0xec0f1c,s*.863,.396,-2.016,.471,.073,.05)
       fin(b,s*.756,[[-.139,.586],[.346,.912],[.937,1.092],[1.13,.726],[.091,.487]],.086,accent,s)
       fin(b,s*.769,[[.037,.673],[.471,.932],[1.135,1.112],[1.176,.843],[.21,.661]],.097,colour,s)
    }else if(zmc){
       stripe(b,pod,accent,[[-1.809,-.052,.033],[-1.536,.29,.101],[-1.432,.251,.203],[-1.321,.167,.089],[-1.094,.106,.28],[-.906,-.251,.211],[-.53,-.556,.008]],.012,s)
       stripe(b,pod,accent,[[-1.535,-.102,.004],[-1.256,-.143,.077],[-1.051,-.319,.156],[-.856,-.114,.023],[-.698,-.14,.003]],.012,s)
       stripe(b,pod,accent,[[.147,.614,.009],[.552,.136,.102],[.793,.015,.199],[.987,.168,.098],[1.223,-.162,.207],[1.431,-.171,.064],[1.681,-.484,.04]],.014,s)
       fin(b,s*.908,[[.272,.597],[1.094,1.025],[1.543,1.243],[1.864,1.004],[1.43,.735]],.079,colour,s)
       fin(b,s*.918,[[.502,.749],[1.102,.974],[1.64,1.192],[1.472,.918],[1.114,.849]],.089,accent,s)
       b.add('box','trim',noir,s*.684,.397,-1.739,.512,.174,.133,0,s*.137)
       if(!low)for(let k=0;k<3;k++)b.add('box','bright',0xf7651e,s*(.533+.12*k),.394,-1.823+.016*k,.061,.096,.021,-.12,s*.137)
    }else{
       stripe(b,pod,0x122349,[[-1.947,.33,.086],[-1.699,.117,.488],[-1.457,.05,.516],[-1.164,-.031,.197],[-1.09,.01,.001]],.011,s)
       stripe(b,pod,0xbaefff,[[-1.873,.267,.022],[-1.699,.147,.389],[-1.457,.079,.42],[-1.267,.043,.228],[-1.177,.011,.009]],.018,s,'glass')
       for(const z of [-1.07,.332]){
         stripe(b,pod,accent,[[z,-.722,.026],[z+.232,.37,.223],[z+.282,.011,.112],[z+.398,.075,.103],[z+.586,-.602,.191],[z+.61,-.086,.07],[z+.869,.507,.016]],.016,s)
         stripe(b,pod,detail,[[z+.13,-.49,.008],[z+.199,-.214,.079],[z+.29,-.379,.035],[z+.432,-.668,.019]],.017,s)
       }
       fin(b,s*.667,[[.191,.638],[.722,.996],[1.328,1.493],[1.092,.826],[.52,.608]],.058,colour,s)
       fin(b,s*.678,[[.452,.718],[.757,.948],[1.164,1.337],[.948,.911]],.066,accent,s)
       b.add('box','trim',steel,s*1.019,.655,.078,.427,.117,.892,-.124,s*-.169)
    }
    vane(b,[[.468,-.818],[1.287,-.435],[1.316,.083],[.954,.824],[.519,.757]].map(([x,z])=>[x*s,z]),.361,.127,spider?accent:colour)
    sideKit(b,i,c,s,.413,low)
    backLamp(b,s,.82,.409,1.862,.36)
    if(!low)pipes(b,s,.527,.395,1.83,c[4])
 }
 split(0)
 plane(wing,i,zmc?0x2a313d:colour,bolt?0x102262:accent,spider?1.2:zmc?.886:.872,spider?.518:.442)
 if(spider)for(const s of S){
   fin(wing,s*1.122,[[1.052,.881],[1.342,1.268],[1.807,1.384],[1.794,.873]],.082,colour,s)
   wing.add('box','paint',accent,s*1.129,1.28,1.497,.104,.047,.493,-.188)
 }
}
