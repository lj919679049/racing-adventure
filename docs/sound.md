# 四驱大冒险的声音

## 在游戏里试听

第一次点击车盒、按左右键选车或进入设置后，浏览器才会开始播放。点「设置 → 配乐与音量」可试听碰撞与击毁，也可以分别调节背景音乐、碰撞与技能、引擎与路噪。比赛中按 P 暂停，再点「设置」。按 M 可整体静音。

| 声部 | 默认位置 | 比赛中的处理 |
| --- | --- | --- |
| 背景音乐 | 100% | 默认先播《抬头望望天》。进比赛时略收低。切入大招、慢镜头、重击和自选语音时自动压低，之后渐回。 |
| 碰撞与技能 | 85% | 车身接触按速度分为轻擦、强撞。另有护栏摩擦、悬挂落地、弹飞零件落地、油桶、轮胎、玻璃和机械障碍。 |
| 引擎与路噪 | 68% | 转速跟车速，轮胎噪声跟车速、离地状态与湿度。强撞瞬间给冲击声留空间。 |

旧版默认的 22% 会在首次读取时升级至 100%。其他已保存的音量和静音状态会保留。100% 是音乐推子的标称值，仍保留混音余量。

车身撞击的低频来自车内撞击录音与合成的冲量，中高频叠加车外撞击、金属形变、玻璃和碎片。每种声音受发声间隔和同时发声数量限制。声像按左右位置分配，远处收掉部分高频。隧道增加两个方向不同的短回声。第一次反弹的碎片会用接地前的竖直速度决定响度，轮胎和承重部件的第二次落地更轻。

## 本地曲目

双曲版采用本机准备的《抬头望望天》和《ウィニング・ラン！ -風になりたい-》。两首歌轮播，进入比赛延续车库进度。可在配乐页点选任意一首从头播放。总静音或切到其他标签页时记录播放位置，恢复后在该处继续。退出页面再进入时从第一首开始。

资源准备脚本以 FFmpeg 测量综合响度，只施加固定增益，保留原录音的动态。输出为 44.1 kHz、立体声、192 kbps MP3。相邻段有 80 毫秒的重叠，换歌淡入淡出约 1.65 秒。Web Audio 以声音时钟预排下一段，通常只需保留两个解码段。

如需重新生成，以下两处输入路径换成本机可解码的音频文件。原文件保持原样。

```sh
python3 tools/soundtrack.py "/本机/抬头望望天.ogg" "/本机/風になりたい.ogg"
node tools/build.mjs --music
```

- 生成的 `audio-local/`、`四驱大冒险-双曲版.html` 和个人演示视频均留在本机。双曲版单文件包含两首完整录音，离线打开即可。
- `node tools/serve.mjs` 在本机回环地址启动开发版，若能读到本地曲库就加载它。
- 常规构建与源码压缩包使用程序生成的电子配乐，包含通用碰撞音库。两首主题曲和自行导入的技能语音均不在常规包中。

## 碰撞实录与处理

`tools/foley.py` 以固定随机种子处理原始录音，合成 16 类共 47 个片段。产物 `assets/impacts.mp3` 和 `src/impact-bank.js` 已随项目提供。下表列出原素材页面，许可均标为 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)。没有提取其他游戏的音效。

| 录音作者 | 所用素材 | 在本作中的用途 |
| --- | --- | --- |
| PauliusI | [车内撞击](https://freesound.org/people/PauliusI/sounds/346300/) 和 [车外撞击](https://freesound.org/people/PauliusI/sounds/346299/) | 车身闷响、外壳形变、撞击慢放 |
| MalikArsYasakani | [金属敲击](https://freesound.org/people/MalikArsYasakani/sounds/876237/) | 触碰瞬间的脆响 |
| SamsterBirdies | [金属零件坠落](https://freesound.org/people/SamsterBirdies/sounds/587443/) | 散件和翻滚尾音 |
| qubodup | [碰撞](https://freesound.org/people/qubodup/sounds/332058/) | 破碎与二次撞击 |
| magnuswaker | [金属刮擦](https://freesound.org/people/magnuswaker/sounds/530075/) | 护栏摩擦、刀刃掠过 |
| LordForklift | [金属滑动](https://freesound.org/people/LordForklift/sounds/448408/) | 机械障碍与护栏 |
| RangoAnimations | [窗玻璃破裂](https://freesound.org/people/RangoAnimations/sounds/613879/) | 破窗冲击与击毁细节 |
| avrahamy | [玻璃破裂](https://freesound.org/people/avrahamy/sounds/141563/) | 玻璃扩散音 |
| LPHypeR | [厚玻璃碎裂](https://freesound.org/people/LPHypeR/sounds/660214/) | 材料变化 |
| C_Rogers | [玻璃片反弹](https://freesound.org/people/C_Rogers/sounds/203378/) | 碎片落地与慢放尾声 |

重建音库时，将上表音频的 Ogg 预览按素材编号命名，例如 `346300.ogg`。安装 FFmpeg 及 Python 的 NumPy、SciPy、SoundFile 后执行 `python3 tools/foley.py /本机/音效目录`。时间点以所用 Ogg 版本为准，替换录音前请校准起音。

## 验证

- `node tools/audio-check.cjs` 通过离线音频上下文渲染音效和实际比赛事件，核对 47 个片段、方向、静音、连撞限流和峰值。
- `BROWSER=webkit RATE=48000 node tools/audio-check.cjs --music` 额外核对两首本地录音的解码、静音续播、换曲、完整循环和预载段数。可省略环境变量改用 Chromium 和 44.1 kHz。
- `SOUND=1 node tools/check.cjs` 使用实际按键、点击、触摸检查音量、预备技能、取消、实战提示和学习状态。可在命令最后提供双曲版的本地文件网址。
- `SOUND=1 CLIP=1 OUT=/tmp/racing-audio-film node tools/film.cjs` 录制本机双曲演示。可按章节播放开盒、改装、连漂、八种武器、冲线与换车试驾。音频由游戏的 Web Audio 实际输出，包含私人曲目。
