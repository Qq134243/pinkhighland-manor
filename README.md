# PinkHighland 庄园云参观

网页上的第一人称欧式庄园参观。从夜色里的前院走上台阶，进一楼大厅，沿螺旋楼梯上二楼长廊画廊、三楼书房与玻璃制表室，也可以从楼梯厅北侧的石阶下到地下室拱顶工坊。墙上的画、玻璃柜里的器物、胸像、天文仪这些都可以对准了点开，看图和介绍。

- 五个区域对照五张参考图：一楼大厅、二楼长廊、三楼书房与制表室、前院、地下室工坊。
- 三楼：书房中央是大办公桌（配棕皮翼背扶手椅），旁边三只古董展柜放着骑士头盔、圣杯、彩陶药罐、圣物匣、沙漏、怀表、长剑和星盘。玻璃制表室的工作台上有钟表匠车床、显微镜、双节台灯，边桌上是罩着玻璃罩的镂空座钟。
- 地下室：7×3 个十字拱顶和石墩。南墙一排是两台皮带车床、钻床、砂轮机、工具板和锻炉；中间是铁砧和主工作台（台钳、扳手、卡尺、齿轮）；北墙是两只工具展柜、扳手陈列板、工具板、胸像和盾徽。扳手、锤子、钳子、卡尺、齿轮、台钳、油壶这些工具是代码生成的 3D 模型（`js/tools3d.js`）。陈设都放在两根石墩之间，不会被柱子挡住。
- 29 个 Lux3D 庄园模型（16 个新生成、13 个复用）全部放进了场景。另外从旧的“16 张场景资源库”里挑了 18 个件（翼背扶手椅、烛台、地球仪、青花瓷、铜罐、古籍、卷轴、斗柜、档案柜、壁架、铜吊灯、铸铁炉灶等），新生成了 17 个（制表仪器、欧洲古董、地下室机器）。墙、地面、天花、拱门、窗、螺旋楼梯、栏杆、玻璃隔断、屋顶由代码生成。
- 二楼展出 Helbron Cedner 的 9 件成品和 6 张手稿（创始人的作品照片）。玻璃柜里有 8 件是 Lux3D 按照片生成的立体件，放在铜座上慢慢转。宝石项链生成后，项链圈中间的红丝绒变成了一整块红色实心圆盘，没有采用，柜子里放的还是照片卡。
- 封面是英式正式邀请函的排法：雕版罗马大写字（Cinzel）配古典意大利斜体（Cormorant Garamond Italic），措辞 “The House of PinkHighland requests the pleasure of your company — An Evening at the Manor”，背景是从场景里渲染的夜色庄园。点 Enter the Manor 进去以后，先弹出参观指南（电脑版讲键位，手机版讲摇杆、拖动、点按），点 Begin the Tour 开始参观。
- 室内是英国鼎盛时期（乔治—摄政—维多利亚）的做法：一楼大厅墙面是深绿丝绸锦缎配金纹，二楼长廊是深红丝绸锦缎（英国画廊的经典配色）。墙下有胡桃木护墙板和鎏金扶手线，檐下有鎏金饰带，墙上有带鎏金柱头的凹槽壁柱和鎏金三烛壁灯，窗间壁挂鎏金框落地镜，藻井梁交叉处有鎏金圆饰。三楼书房是胡桃木墙板配鎏金线条与壁灯。
- 一楼、三楼挂 7 幅公共领域的博物馆藏画，作为参照陈列。面板里写明了不是本馆藏品。
- **参观随身册**（右上角第二排，或按 H）：借鉴 PinkHighland 云展厅的同名板块，空间不变，打开时 3D 参观暂停。
  - **藏馆手册**：只收藏品：Helbron Cedner 的作品照片与手稿、公共领域藏画（有图片的全部保留），以及 3D 的欧洲古董和机械天文仪，共 33 件。工坊、工具、展览说明牌、家徽、照样式新做的陈设家具都不放；影像加载不出来的自动不出现。图片按原比例整张显示（按标题下剩余高度缩放，不用滚动就能看全）；3D 可以拖动旋转；附资料行和“怎么看”，可以“带我去看”。不在手册里的东西，介绍面板只留“问 AI 管家”。
  - **AI 管家**：按当前藏品回答问题（样式、做工、怎么看、在哪一层）。有魔搭令牌时用大模型回答；没有令牌或是静态网页包时，改为“离线讲解”，只引用馆方资料，不编造。
  - **纪念卡**：直接用云展厅的纪念卡版式原图（`assets/brand/card-v2.jpg`），可选的藏品与藏馆手册相同；把藏品影像（照片整张按比例放进影像位、不裁切，或 3D 藏品现拍的一张静像）、名字、观展手记、署名填进预留位，导出 1200×1600 PNG。微信 / QQ 里改为长按保存。
  - **愿望来信**：文字与流程沿用云展厅的“愿望房间”；河改成实时渲染的写实场景：暮色与月亮、对岸一块块带倒角、错缝砌起来的 3D 石砖河堤（压顶石、步道）、维多利亚路灯、3D 的树（树干、枝杈、上千片叶团：意大利柏树 / 圆冠树 / 钻天杨）、远处台地上的 3D 帕拉第奥式庄园（石墙、石板瓦屋顶、四柱门廊、窗套窗棂、一部分窗亮着灯）、芦苇与薄雾；河面有实时倒影、顺流的波纹、月光碎影，纸船周围有涟漪和尾迹。纸船按真实折纸船建模（船底、船帮、翻折的船沿、双层帆），用带横线和手写字迹的信纸做贴图，吃水线一圈是洇湿的深色。鼠标停在船上（手机上手指按住）它就停下、展开那封愿望。公开愿望和云展厅是同一个列表（WorkBuddy 云数据库 `ph_wish_letters`，匿名可读、可投递）。

## 怎么运行

页面是纯静态的，没有构建步骤。因为浏览器不允许从 `file://` 加载模块和模型，所以必须经过一个本地网页服务器打开，不能直接双击 `index.html`。

```bash
cd "Pink Highland云参观"
node serve.mjs            # 需要 Node 18+；然后打开 http://localhost:8080
# 或者：python3 -m http.server 8080
```

推荐桌面版 Chrome / Edge / Safari。手机浏览器也能玩，会自动切到低画质和触屏操作。

手机强制横屏：竖着拿手机时，整个页面会转 90° 按横屏排版，把手机向左横过来看就是正的（手机锁了屏幕方向也能用）。安卓 Chrome 等支持的浏览器，点进参观时还会进入全屏并锁定横屏；iPhone Safari 不支持系统级锁定，靠转页面实现。平板竖屏不转。

### 操作

| 电脑 | 手机 / 平板 |
| --- | --- |
| W A S D / 方向键：走动；按住 Shift 快走 | 左下角常驻摇杆：按住往哪推就往哪走（推到底快走） |
| 鼠标：转视角（点一下画面锁定鼠标，Esc 释放） | 在屏幕其它地方拖动：转视角 |
| 点击 / E：查看准星对准的画作或藏品 | 点按藏品，或点右下角“查看” |
| M：藏品图录与楼层导览（可以直接“前往”某件藏品） | 右上角“图录” |
| T：切换黄昏 / 夜晚 | 右上角“黄昏 / 夜晚” |
| H：参观随身册（藏馆手册 · AI 管家 · 纪念卡 · 愿望来信），Esc 关闭 | 右上角第二排四个按钮 |

如果浏览器不允许锁定鼠标（例如页面嵌在 iframe 里），就改成按住鼠标拖动来转视角，提示行里会写明。右上角“设置”里可以调画质（低 / 中 / 高）、视角灵敏度、显示帧率；“声音”开关环境声。

## 部署

```bash
cd tools && node package.mjs
```

这个命令会生成两个部署包：

- `PinkHighland庄园云参观-静态网页包.zip`：解压后把里面的文件原样传到任意静态托管，例如 Nginx、阿里云 OSS / 腾讯云 COS 静态网站、GitHub Pages、Vercel、Netlify，打开 `index.html` 即可。服务器需要把 `.glb` 当作二进制文件发送（大多数托管默认就是这样），`serve.mjs` 里有 MIME 类型的对照表可参考。
- `PinkHighland庄园云参观-魔搭部署包.zip`：用于魔搭创空间，选 Gradio SDK、CPU 基础配置即可。`app.py` 用一个全屏 iframe 把网页嵌进去，渲染全部在访客的浏览器里完成。如果网页上传后模型变成了 Git LFS 指针，`app.py` 会尝试自动取回原文件。

**AI 管家的令牌**：管家走魔搭 API-Inference（OpenAI 兼容接口），令牌只放在服务器上，不进网页。在创空间“设置 → 环境变量”里加 `MODELSCOPE_API_KEY`（类型选“密钥”；魔搭账号要先绑定阿里云，否则接口返回 401）。可选 `LLM_MODEL`（逗号分隔的模型链，前一个限流或下线就换下一个，默认见 `butler.json`）。管家的口吻和规则写在 `butler.json`，由服务器拼进提示词，网页只能送“问题 + 当前藏品资料”，改不了规则。没配令牌时页面自动用“离线讲解”。本地试 AI：`MODELSCOPE_API_KEY=… node serve.mjs 8090`。静态网页包没有服务器，管家始终是离线讲解。

首次打开要下载约 26 MB（模型约 23 MB，画作照片约 3 MB）；背景音乐另外边听边加载，加载页显示进度。全部下载完才能进入，进去以后不会再因为加载而卡顿。

## 目录

```
index.html          页面与界面结构
css/style.css       界面样式
js/main.js          入口：渲染器、画质档、加载流程、分区显示、昼夜、输入、主循环
js/world.js         庄园布局：外墙与立面、楼板天花、三层陈设、院子、螺旋楼梯（坐标说明在文件开头）
js/arch.js          建筑构件生成：带门窗洞的墙、拱门套、窗、藻井、楼板、螺旋楼梯、栏杆
js/physics.js       碰撞与行走：可走地面 + 阻挡体、第一人称控制器（平滑加减速、步高平滑、头部晃动）
js/fx.js            氛围特效：天空 / 星月、火焰、烛火与灯晕、喷泉、浮尘、萤火虫、灯串、光束、灯光池
js/basement.js      地下室工坊：十字拱顶、石墩、楼梯井、机器、工作台、工具陈列
js/tools3d.js       代码生成的 3D 工具：扳手、活动扳手、锤子、钳子、卡尺、齿轮、台钳、油壶等
js/cases.js         二楼作品展柜的内容（立体件 / 照片卡）
js/models.js        模型加载、实例化、自动碰撞体与接触阴影
js/merge.js         静态几何合并（减少绘制次数）
js/audio.js         环境声（现场合成：水声、炉火、虫鸣、脚步）
js/content.js       所有展品的文字介绍、楼层导览点：改介绍只改这里
js/regency.js       英式奢华装饰层：护墙板、鎏金扶手线与饰带、壁柱、壁灯、落地镜、亚当式大理石壁炉
js/facade.js        帕拉第奥式正立面：科林斯巨柱、刻字檐部、三角山花、屋檐石栏杆、隅石、窗楣
js/antiques.js      十八、十九世纪大宅陈设（代码搭建）：落地座钟、三角钢琴、竖琴、台球桌、瓷器 / 银器 / 珍奇陈列柜、象棋桌、帆船模型、望远镜、浑天仪、挂毯、小摆件
js/orient.js        手机强制横屏（转页面 + 触摸坐标换算 + 安卓全屏锁横屏）
js/ui.js            封面、参观指南、提示、介绍面板（图片 / 可拖动旋转的 3D）、图录、设置、触屏摇杆
js/companion.js     参观随身册：藏馆手册、AI 管家（含离线讲解）、纪念卡、愿望来信
js/wishriver.js     愿望来信里的河：写实河面（实时倒影 + 流动波纹 + 涟漪尾迹）、信纸折的纸船、天空与路灯
js/riverbank.js     愿望来信的河岸（全部真 3D）：石砖河堤、树、庄园
js/cloud-config.js  云展厅的公开云配置（只有可公开的 publishable key）
css/companion.css   参观随身册的样式
assets/brand/card-v2.jpg  纪念卡版式（从云展厅原样复制）
vendor/workbuddy-cloud.global.js  WorkBuddy 云 SDK（愿望来信读写公开愿望）
butler.json         AI 管家的规则提示词与默认模型链（服务器读，不对外发）
js/textures.js      程序生成的贴图（巴斯石 / 粗面石外墙、波特兰石、大理石地面、凡尔赛拼花、同色暗花丝绸、亚当式天花、波斯地毯…）
assets/models/      压缩后的模型（29 个庄园模型 + 作品立体件）
assets/models.json  模型清单（由管线生成）
assets/works3d.json 作品立体件清单（由管线生成）
assets/works/       作品照片、手稿、参照画作、家徽（WebP）
vendor/three/       three.js r170 与用到的扩展（本地自带，不依赖外网）
serve.mjs           本地静态服务器（带 /api/butler）
app.py              魔搭创空间入口（带 /site/api/butler：限流、只用服务器端规则）
tools/              开发工具（网页运行不需要）
```

## 画质与性能

| 画质 | 像素比上限 | 实时点光源 | 泛光 / 暗角 | 院子阴影 | 环境光遮蔽 |
| --- | --- | --- | --- | --- | --- |
| 低（手机默认） | 1.0 | 4 | 无 | 无 | 无 |
| 中（4 核及以下电脑默认） | 1.25 | 6 | 有 | 无 | 无 |
| 高（其余电脑默认） | 1.5 | 8 | 有 | 有 | 有（墙角、线脚、家具脚下的柔和阴影） |

性能上做了这些处理：

- 窗口照进来的光束和地面光斑已经去掉（看起来太假）。
- 场景里有一百多盏灯，但只把离你最近、最亮的几盏换成真正的点光源，切换时淡入淡出。其余灯靠发光点和地面光斑表现。
- 重复摆放的家具、栏杆柱、托檐石用实例化绘制。所有静态建筑构件按材质合并。中 / 低画质每个画面约 100–310 次绘制、0.5–2.1 百万三角形；高画质的环境光遮蔽要再画一遍法线，绘制次数和三角形翻倍。
- 1280×720 下每帧 GPU 时间：高画质约 7–10 毫秒（环境光遮蔽约占 2 毫秒），中画质约 5–6 毫秒，低画质约 3.5–6 毫秒。
- 按所在区域只画看得见的部分（院子、一楼、二楼、三楼、楼梯厅、地下室）。建筑外墙与窗单独一组，在哪儿都画，所以从地下室或楼梯井也看不到外面的天空。
- 帧率连续低于 40 时自动降低分辨率，回升后再慢慢恢复。
- 场景是静态的，阴影只在开场和切换昼夜、画质时各画一次，不会周期性地卡一下。

以上数字是在本机（Apple 芯片、Chrome 无头模式）测得的。手机真机、Windows 集成显卡还没有实测过。

## 建筑与装饰参考（英国鼎盛时期的大宅）

外观和室内按 18 世纪中后期乔治 / 帕拉第奥—亚当风格做，参考了这些公开资料里描述的做法：

- 正立面：一楼带状粗面石做基座，上面两层光面琢石；中央四根科林斯巨柱撑起檐部和三角山花，屋檐一圈宝瓶石栏杆、转角石瓶，墙角隅石，主楼层窗上三角 / 弧形窗楣交替。参考 [Georgian architecture](https://www.doc.surf/wiki/georgian-architecture)、[Country Life · Anglo-Classical Architecture](https://www.countrylife.co.uk/out-and-about/theatre-film-music/anglo-classical-architecture-35358)。
- 室内：罗伯特·亚当式的淡彩石膏浮雕天花（珠串边框、中心放射花饰、垂穗花环）、白色大理石壁炉、壁柱与鎏金柱头，参考 [Kedleston Hall](https://en.wikipedia.org/wiki/Kedleston_Hall)、[Britannica · The Adam style](https://www.britannica.com/biography/Robert-Adam/The-Adam-style)、[V&A · Robert Adam](https://www.vam.ac.uk/articles/robert-adam-neoclassical-architect-and-designer)。
- 软装：同色暗花丝绸锦缎墙面、窗间壁鎏金框落地镜，参考 [Country Life · Houghton Hall](https://www.countrylife.co.uk/out-and-about/theatre-film-music/houghton-hall-norfolk-ii-a-seat-of-the-marquess-of-cholmondeley-by-john-cornforth-7087)、[Bowood drawing room pier mirror](https://www.ronaldphillipsantiques.co.uk/artworks/9521-the-bowood-pier-mirror-english-circa-1765)。
- 地面：大厅是暗色调——抛光黑色大理石大方砖、铜条分缝、暗红小菱块，配更深的绿色丝绸墙、黑色大理石壁柱和深色护墙板；长廊凡尔赛拼花橡木，书房人字拼胡桃木；地毯是古董色波斯纹样，带手染色带和流苏。
- 陈设：城堡和大宅里常见的玻璃陈列柜（瓷器、银器、珍奇柜）、落地座钟、三角钢琴、踏板竖琴、英式台球桌、国际象棋桌、帆船模型、望远镜、浑天仪、佛兰德式绿叶挂毯、塞夫尔式带盖瓶。都是照十八、十九世纪的样式用代码新做的，介绍里写明不是古董原件。

以上都是照风格新做的场景，不是某座真实庄园的复刻。

## 碰撞（不穿模）

没有用物理引擎，规则如下：

- 可走的地面是一组区域，包括平地、台阶坡面和螺旋楼梯面。每一步都要求脚下有地面，而且高度差在“可迈上 0.5 m / 可走下 0.75 m”以内，否则这一步不走。所以既掉不进楼梯井，也走不出护栏。
- 墙、窗、柱、栏杆、家具、展柜、玻璃隔断都登记成平面阻挡体，各自带高度范围。人可以从楼梯下面走过，但会被桌子挡住。家具的阻挡体按模型包围盒自动生成。
- 人的半径 0.3 m，镜头近裁剪面 0.05 m，靠墙站时镜头不会钻进墙里。

`tools/walk.mjs` 会模拟真人走完全程：院子 → 台阶 → 大厅 → 拱门 → 螺旋楼梯 → 二楼 → 三楼 → 制表室。它还会逐项撞一遍墙、窗、壁炉、书柜、楼梯井、栏杆、喷泉、雕像、展柜、玻璃隔断，以及钢琴、陈列柜、象棋桌、船模桌、台球桌、落地钟，确认都挡得住。

## 改内容

- **展品文字**：`js/content.js`。作者、年代、出处不知道的就留空，不要编造。
- **挂画位置**：`js/world.js` 里的 `hang('作品名', { x, y, z, rot, h })`。
- **换照片**：放进 `assets/works/`（WebP），并在 `world.js` 顶部的 `IMG` 里登记宽高。`tools/prep-images.mjs` 可以把 JPG 批量转成 WebP。
- **模型精度**：改 `tools/build-assets.mjs` 里的 `BUDGET`（三角面数、贴图大小），再运行 `cd tools && node build-assets.mjs`。源文件默认读 `~/Desktop/haochenz/Lux3D_庄园云参观_四区手绘资源/交付资源包`，可以用环境变量 `MANOR_SRC` 改路径。
- **第二批新道具**：原始文件在 `tools/lux3d/models/batch2/`，`node build-props3d.mjs` 压缩并按真实尺寸登记到 `assets/props3d.json`。场景里有 `X-编号` 模型就用模型，没有就用代码搭的替身。
- **旧资源包的件**：在 `build-assets.mjs` 的 `BUDGET` 里用 `O(目录, 真实高度, 面数)` 登记。
- **作品立体件**：Lux3D 原始文件在 `tools/lux3d/models/`。运行 `node build-works3d.mjs` 重新压缩登记；`--skip=作品名` 可以把效果不好的那件撤回成照片卡。

## 自测工具（tools/，需要本机装有 Chrome）

先在项目根目录运行 `node serve.mjs 8090`，然后在 `tools/` 里运行：

- `node walk.mjs`：走路与碰撞测试
- `node keys.mjs`：真实键盘、鼠标输入，面板、图录、传送、昼夜切换
- `node views.mjs <目录> [high|medium|low]`：在 20 多个机位截图，并打印绘制次数、三角形数
- `node uitest.mjs <目录>`：介绍面板、3D 查看、图录、夜景、手机竖屏截图
- `node mobile.mjs <目录>`：手机端（触屏模拟）：竖屏时页面是否转成横屏、摇杆 / 拖视角 / 点按查看的坐标是否正确、横过来后是否恢复
- `node cover-shots.mjs <目录>`：封面与参观指南在电脑、小窗口、手机横屏、手机竖拿四种尺寸下的截图
- `node cover.mjs x y z yaw pitch night <输出>`：从场景里重新拍封面背景（现在用的是夜色正立面全景）
- `node pose.mjs <目录> high '名字:x,y,z,yaw,pitch;…'`：任意机位截图；`node grid.mjs out.jpg a.jpg b.jpg …` 拼成对比图
- `tools/models.html`：在浏览器里逐个检查模型的朝向和尺寸
- `node companion.mjs <目录> [宽 高]`：参观随身册四个板块：手册 3D、管家（离线讲解的古董 / 位置 / 越界问题）、纪念卡出图、河上纸船悬停停下、愿望寄出（测试里不真寄，换成假数据库）、介绍面板跳转
- `tools/river.html` + `node river.mjs <目录> [秒] [js]`：单独看愿望之河，调景用

## 素材与说明

- 庄园模型：Lux3D（资源包 `欧式庄园_29个核心模型_完整资源包`），已压缩为网页版本，原始文件未改动。
- 作品照片：Helbron Cedner 的抖音公开作品（与官网“器物”页同一批）。抖音的作品列表现在要登录才能看到，所以只取到了最近 15 条里的作品。要加更早的作品，可以直接把图片发过来。
- 第二批新模型：Lux3D 文生 3D，17 件，实际花费 277 积分（批准上限 290）。砂轮机的砂轮生成成了偏白色，沙漏的玻璃偏乳白。工具盘、墙挂工具板、铁艺环形吊灯没有生成（容易糊成一片），由代码搭建或用旧资源包的铜吊灯代替。这些都是庄园陈设模型，不是实物藏品，面板里写明了没有考证年代与来历。
- 作品立体件：Lux3D 图生 3D（9 件共报价 180 积分，用户批准后提交），按照片生成，细节以照片为准。贝母吊坠的银框生成成了金色。嵌宝石拆信刀的照片里刀尖被裁掉了，所以立体件的刀身偏短。宝石项链没有采用。
- 参照画作：芝加哥艺术博物馆、克利夫兰艺术博物馆的公共领域作品（CC0），面板里写明了作者、年代和收藏机构。
- 背景音乐（`assets/music/`，`js/music.js`）：五首弦乐 / 小提琴录音，全部是美国军乐团弦乐团的演奏。属于美国联邦政府作品，在 Wikimedia Commons 上标为公有领域（Public domain），可以免费商用、不需要署名。曲目：
  1. Edward Elgar：Serenade for Strings，United States Army Strings（Commons: `Serenade for Strings -mvt-1- Elgar.ogg`）
  2. J. S. Bach：Air，United States Air Force Strings（`Air - Air Force Strings - United States Air Force Band.mp3`）
  3. Johann Pachelbel：Canon in D，United States Air Force Strolling Strings（`Canon (2004) - Strolling Strings - United States Air Force Band.mp3`）
  4. G. F. Handel：Water Music · Sarabande，United States Marine Band Chamber Orchestra（`Handel's Water Music - 16. Sarabande - Chamber Orchestra - United States Marine Band.opus`）
  5. J. S. Bach：Violin Concerto in A minor · Andante，United States Marine Band Chamber Orchestra（`Violin Concerto No.1 in A minor - II. Andante - Chamber Orchestra - United States Marine Band.mp3`）

  第一次走进大厅时开始，随机顺序循环；在院子里音量很小，室内正常。左下角会短暂显示曲名。右上角“声音”可以全部静音，设置里也可以单独关掉背景音乐。文件做过响度统一和首尾淡入淡出，按需流式加载，不占加载页时间（共约 26 MB）。
- 字体：Cinzel、Cormorant Garamond（SIL OFL，随站自带在 `assets/fonts/`，许可文本同目录），不依赖境外字体服务。
- three.js（MIT 许可，见 `vendor/three/LICENSE`）。
- 地毯、石墙、地板、壁纸等贴图，以及火焰、水、烛光、天空，都由代码现场生成，没有外部素材。
