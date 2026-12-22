// IDs follow the chassis, never the current shelf order. The mounted kit
// is optional. Unarmed cars have no X action.
const kits=[
 ['龙式弹簧','冲锋炸弹','MAGNUM DYNAMITE','#78eeff','#1764ed',31,3.98,97,
  '两段压簧起跳，落地震碎车阵。第二次反弹更高、更远。','借用后继车型跃动冲锋的龙式悬挂。'],
 ['矢量风舵','飓风强漂','HURRICANE POWER DRIFT','#8bfaff','#0970dd',27,3.86,94,
  '左右甩尾卷起回旋气墙，连续扫开对手。转向可以调整横扫位置。','由飓风强力漂移改编。'],
 ['ZMC 护甲','爆压反震','ZMC OVERPRESSURE','#ffdd65','#ef4809',29,4.27,87,
  '装甲顶开敌车，三次泄压震碎周围目标。撞碎障碍和格挡会强化下一击。','根据 ZMC 车壳与排气结构设计的原创招式。'],
 ['雷电飞轮','雷霆漂移','THUNDER DRIFT','#a4fff4','#1554ff',27,3.74,96,
  '高速折返留下交叉电轨，穿过电轨的赛车会被击穿，机械障碍过载破裂。','由眼镜蛇的雷电漂移跑法改编。'],
 ['真空切轮','空气刀','VACUUM EDGE','#ffb8e5','#d30e58',29,3.92,94,
  '五轮双刃沿赛道交叉切割。瞄准车阵中心，让两侧刀锋同时命中。','从蜘蛛王制造空气刃的设定延伸。'],
 ['破碎颚钳','大钢牙','BROCKEN FANG','#ffdf72','#f62a0f',32,4.68,93,
  '钢颚从车头伸出，咬住前车再夹碎。连续三次开合，也能咬穿重型路障。','由巨无霸的夹击机构改编。'],
 ['后轮共振器','乱流震爆','SHOCK RESONATOR','#ffadb1','#db0639',28,4.04,95,
  '后轮转向，蓄力甩尾。交替向后、向前放出扇形冲击波，震碎包围圈。','以神剑号后轮转向和冲击波攻击为原型。'],
 ['镜像火箭','双联火箭','ZWEIRAKETE','#ffea82','#db7606',32,4.42,108,
  '镜像僚车贴身并排，双车锁合后两次火箭点火。直线切入车群最有效。','参考铁狼号左右镜像车的双火箭跑法。']
]
export const WEAPONS=kits.map(([part,name,move,tone,accent,cd,life,power,desc,origin],i)=>({
   id:'w'+i,key:'X',short:'2',part,name,move,tone,accent,cd,life,power,desc,origin
}))
