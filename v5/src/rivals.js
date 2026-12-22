// Circuit indices are permanent. Menus use a separate presentation order.
// The rotating team shares one championship entry, never a second AI car.
export const TEAM='王牌车队'
export const ACES=[
 {name:'夜隼',skill:'裂空脉冲',code:'FALCON',type:4,pace:67.8,tint:'#fc52d8',
  paint:[0x201336,0xa31cfd,0xffd5ea,0xff379b,0xd651ff],
  light:0xbc37fc,flare:0xff226f,width:3.482,height:1.82,cd:9.77,
  hint:'红线锁定后换道，或跳跃躲过脉冲'},
 {name:'苍鲨',skill:'双潮夹击',code:'TIDAL',type:1,pace:68.6,tint:'#59fff3',
  paint:[0x008594,0x082656,0xcffaff,0x18f6e0,0x45fee0],
  light:0x08befc,flare:0x35fff2,width:2.34,height:1.54,cd:10.52,
  hint:'两道潮头同时推进，避开两条亮带'},
 {name:'熔岩犀',skill:'裂地重锤',code:'FAULT',type:5,pace:68.1,tint:'#ffb65e',
  paint:[0xf3540a,0x32232c,0xffdb7b,0xffb221,0xff8622],
  light:0xff6313,flare:0xffc24c,width:4.98,height:1.12,cd:11.41,
  hint:'地面冲击范围宽，临近时起跳'},
 {name:'霓电',skill:'交叉雷轨',code:'CIRCUIT',type:3,pace:69.3,tint:'#bdb5ff',
  paint:[0x4826d7,0x031237,0x79fee2,0x56e9ff,0xba8bff],
  light:0x8452ff,flare:0x64efff,width:2.66,height:2.26,cd:10.26,
  hint:'避开交叉点，雷轨命中会让赛车失速'},
 {name:'原始战神',skill:'后置空气炮',code:'PROTO',type:0,pace:69.8,tint:'#ff867c',
  paint:[0x232a60,0xe1233d,0xf8f3e7,0xe31c29,0xff3e38],
  light:0x7dbbff,flare:0xff3931,width:3.95,height:2.07,cd:9.4,
  hint:'先抢到前方再开尾炮，绕过尾翼或开盾'}
]
export const aceFor=course=>ACES[course]||ACES[0]
export function lanes(id,x,side=1){
 // The second breaker attacks the neighbouring lane nearer the road centre.
 if(id===1)return [x,x+side*6.98]
 return [x]
}
export const covered=(id,aim,side,x)=>lanes(id,aim,side).some(l=>Math.abs(l-x)<=aceFor(id).width)
