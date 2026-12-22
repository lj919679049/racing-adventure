# 赛车大冒险

**[在线试玩](https://lj919679049.github.io/racing-adventure/)**　·　[下载离线版](https://github.com/lj919679049/racing-adventure/releases/download/v1.0.0/racing-adventure-v1.0.0.html)　·　[下载完整项目](https://github.com/lj919679049/racing-adventure/releases/download/v1.0.0/racing-adventure-v1.0.0.zip)　·　[实机演示](https://github.com/lj919679049/racing-adventure/releases/download/v1.0.0/racing-adventure-v1.0.0.mp4)

[备用试玩入口](https://racing-adventure-mini4wd.agileguppy9.chatgpt.site)　·　[六车时停特写](preview/cut-ins.jpg)　·　[触屏布局](preview/mobile-racing.jpg)

从蔚蓝海湾发车，冲过赤岩峡谷，最后在霓虹夜城争夺冠军。全程 6.12 公里，共 12 个赛段。每场 24 辆车同时出发，你控制其中一辆，另外 23 辆由电脑驾驶。只有你的车能释放技能。

![车库和选车界面](preview/garage.jpg)

## 第一次玩

1. 直接打开[公开链接](https://racing-adventure-mini4wd.agileguppy9.chatgpt.site)。电脑也可以双击 **赛车大冒险.html** 离线玩。需要支持 WebGL 2 和 JavaScript 的浏览器。
2. 选一辆车，拖动大模型查看车身，双击恢复角度。点 **全境大奖赛** 可以切成任一条 2.04 公里的单区赛道。
3. 点击 **开始竞赛**。倒数结束自动向前，按住 W 提速。前面车多时按 F 开大，右侧出现缺口时向左转，遇到横跨整条路的断桥就对准橙色跳台。
4. 赛道上的金色能量每颗让普通技能少等 0.23 秒，专属技能少等 0.17 秒。蓝色地带会加速。刹车转弯可以积攒漂移能量，蓄过半格后松开刹车会提速。

## 六辆车与专属技

大招从发车时就可使用。按下后，比赛、计时、已经起跳的赛车和其他技能的冷却一起暂停。横屏特写覆盖约 42% 的画面高度，竖屏约 45%。标准时停持续 1.22 秒，开启减弱动效后缩短至 0.62 秒。特写退出才开始结算大招和冷却。

| 车型 | 专属技能 | 基础冷却 | 适用场合 |
| --- | --- | --- | --- |
| 旋风冲锋 | [冲锋龙卷风](preview/cyclone.jpg) | 26 秒 | 腾空翻滚并卷飞对手，直接越过断桥。 |
| 飓风音速 | [音速风刃](preview/sonic.jpg) | 23 秒 | 赛道拥挤或要入弯时，用车翼连续射出六轮交叉刃。 |
| 新三角箭 ZMC | [烈焰飞墙](preview/blaze.jpg) | 27 秒 | 贴着护栏飞驰并燃烧对手。特写结束前保持转向可选择左右墙面。 |
| 疾速眼镜蛇 | [电光跑法](preview/cobra.jpg) | 22 秒 | 左右穿梭，连锁电击前车，同时吸取附近的能量。 |
| 蜘蛛王 | [真空蜘蛛网](preview/spider.jpg) | 26 秒 | 缠住前方车群，让对手大幅减速，适合落后时追击。 |
| 巨无霸 | [重锤震地](preview/gigant.jpg) | 28 秒 | 连续三次升空砸地，震开周围赛车，同时获得重装保护。 |

## 操作

| 功能 | 键盘 | 手机和平板 |
| --- | --- | --- |
| 左右转向 | A / D 或左右方向键 | 左手摇杆 |
| 加速、刹车 | W / S 或上下方向键 | 摇杆上推、下拉 |
| 跳跃 | 空格 | 双尖角按钮 |
| 回到赛道 | R | 弧形回转按钮 |
| 氮气加速 | Shift 或 1 | 火箭键 |
| 脉冲冲击 | E 或 2 | 冲击波键 |
| 磁力护航 | Q 或 3 | 盾牌键 |
| 车型专属技 | F 或 4 | 最右侧大招键 |
| 切换镜头 | C | 右上角相机 |
| 暂停、继续 | Esc 或 P | 右上角暂停键 |
| 总声音开关 | M | 车库的喇叭或设置菜单 |

- 氮气加速可以撞碎路障，冷却 7.5 秒。脉冲震开周围车辆，冷却 9 秒。磁力护航可悬浮、收集能量并抵挡撞击，冷却 12 秒。
- 触屏可以同时转向和释放技能。支持横屏与竖屏。动画敏感或设备发热时，可从设置里启用减弱动效、切到流畅画质或关闭声音。
- 进度条上标出前三名对手的位置。左上角显示能量数和与前车的距离，排第一时显示领先距离。成绩页列出本场名次、最高时速、技能命中数和最快纪录。
- 选车、选路、偏好和每条路线的最快成绩保存在当前浏览器。公开链接允许别人直接打开游戏，每个人各自和电脑比赛。换浏览器、清除网站数据或移动本地文件，可能读不到原来的成绩。

## 项目和测试

直接游玩无需安装工具。修改代码时使用 Node.js，命令在项目根目录执行。

| 命令 | 用途 |
| --- | --- |
| `node tools/serve.mjs` | 启动[本地开发版](http://127.0.0.1:8955/)，按 Ctrl+C 关闭。 |
| `node tools/build.mjs` | 重新打包离线单文件，内置游戏代码、场景、字体和许可。 |
| `node tools/test.mjs` | 测试时间步、时停、技能、跳跃、断桥、复位和 24 场完赛。 |
| `node tools/clearance.cjs` | 启动本地开发版后运行，检查三种镜头和不同腾空高度下的赛道旁景物遮挡。 |
| `node tools/check.cjs` | 用浏览器验证离线版、键盘、模拟触摸、暂停和刷新存档。 |
| `FULL=1 DETAIL=1 node tools/check.cjs` | 再跑完整大奖赛并逐辆验证六个大招。 |
| `BROWSER=webkit FULL=1 node tools/check.cjs` | 使用 WebKit 执行一次完整流程。 |
| `node tools/check.cjs https://racing-adventure-mini4wd.agileguppy9.chatgpt.site` | 在全新的浏览器上下文里检查线上版。 |
| `python3 tools/pack.py` | 重新构建、测试和打包，校验压缩包内每个文件。 |

浏览器测试可先运行 `npm install` 和 `npx playwright install chromium webkit`。如需指定本机 Chrome 可执行文件，请设置 `CHROME` 环境变量。设置 `SCREENSHOTS` 可保存检查截图。测试用固定帧时钟加快回放，操作通过键盘、鼠标和模拟触摸完成。多指同时转向与放技能使用 Chromium 验证，未在实体手机上测试。

开发服务器开启后，可用 `node tools/scene-check.cjs` 查看 29 个赛道位置，或用 `VIEW=cut node tools/scene-check.cjs` 查看六种特写。`node tools/portraits.cjs` 会从车身模型重新生成六个 WebP 缩略图。用 `OUT` 指定预览图目录。

### 源码导览

- `src/data.js` 定义车型、技能和赛段，`src/race.js` 以 120 Hz 固定步长模拟车群和技能。时停使用独立计时器。
- `src/track.js` 定义路线、护栏弯度、缺口和机关，`src/ribbon.js`、`src/scenery.js`、`src/horizon.js` 和 `src/hazards.js` 绘制环境。
- `src/models.js`、`src/garage.js` 和 `src/mesh.js` 生成赛车模型。赛中特写由 `src/cinema.js` 调用车库的三维模型和独立镜头绘制，`src/effects.js` 负责跟随赛道的风刃、火焰、电弧、蛛网和冲击波。
- `src/main.js` 管理游戏状态、输入、设置和纪录。`src/hud.js` 负责仪表和提示，`src/audio.js` 在浏览器中合成引擎、音乐和技能声音。
- 压缩包内附游戏截图和 SHA256SUMS.txt。演示视频单独提供，避免增加离线包体积。

### 设计与许可

赛车名称参考[田宫迷你四驱模型目录](https://www.tamiya.com/english/products/list.html?genre_item=e_301040)和[中文车型资料](https://zh.wikipedia.org/wiki/%E7%88%86%E8%B5%B0%E5%85%84%E5%BC%9FLet%27s_%26_Go%21%21)。车体、涂装、赛道、演出和音效为本作重新制作。技能数值和规则用于这款独立竞赛游戏，与动画情节可能不同。

- [四张原创场景图及生成提示词](docs/art.md)保存在项目内，[素材目录](assets/)含成品背景和由三维模型渲染的选车缩略图。
- Three.js r187 随附 [MIT 许可证](lib/LICENSE)。
- 标题使用 Noto Sans SC 字体子集，数字与英文使用 Barlow Condensed 字体子集。许可见 [Noto Sans SC](lib/OFL-racing.txt) 和 [Barlow Condensed](lib/OFL-barlow.txt)。
