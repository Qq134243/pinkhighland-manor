// 藏品与展品的文字。改展品介绍只需要改这里。
// 规则：作者、年代、出处不知道的就不写，不编造；创始人作品的名称大多是按外观写的描述（带书名号的是手稿上的原名）。
export const FOUNDER = 'Helbron Cedner';

// 创始人作品照片（取自创始人抖音的公开作品）
export const WORKS = {
  'work-gem-necklace': { title: '宝石项链', en: 'Gem necklace', kind: '首饰', text: '红丝绒上的宝石项链：一圈放射状的坠链，正中是一枚城堡窗形的坠饰。作品标签上写着：项链取城堡建筑的元素，全件由 333 颗各色宝石组成。' },
  'work-amethyst-opener': { title: '《紫晶拆信刀》', en: 'Amethyst letter opener', kind: '拆信刀', text: '贝母刀柄末端嵌一粒紫色宝石，刀身在红色织毯前反光。名称取自手稿上的原名。' },
  'work-dagger-pendant-gold': { title: '金色短剑吊坠', en: 'Gold dagger pendant', kind: '吊坠', text: '金色刀身，雕花护手与珠光叶形柄，系在细金链上；短剑的形制缩成可以佩戴的大小。' },
  'work-earstud-opener': { title: '贝母柄拆信刀', en: 'Mother-of-pearl opener with ear stud', kind: '拆信刀', text: '放在手稿上的贝母柄拆信刀，柄端嵌一枚红色耳钉；旁边是火漆印章与金色封签。' },
  'work-mop-pendant': { title: '贝母吊坠', en: 'Mother-of-pearl pendant', kind: '吊坠', text: '红丝绒上的贝母吊坠：椭圆形的珍珠母贝嵌在镂花的银色边框里。' },
  'work-opener-65': { title: '拆信刀 #65', en: 'Letter opener No. 65', kind: '拆信刀', text: '珠光刀柄的拆信刀与它的 1:1 手稿，手稿上有金色封签与签名。每件器物先画一张 1:1 的手稿，做好后与手稿放在一起。' },
  'work-dagger-necklace': { title: '《短剑吊坠项链》', en: 'Dagger pendant necklace', kind: '首饰', text: '叶形贝母柄嵌一粒蓝色宝石，深色刀身。名称取自手稿上的原名。' },
  'work-braided-opener': { title: '编织柄拆信刀', en: 'Braided-handle opener', kind: '拆信刀', text: '金属编织纹的刀柄，与画着盾徽的手稿放在一起。' },
  'work-jewelled-opener': { title: '嵌宝石拆信刀', en: 'Jewelled letter opener', kind: '拆信刀', text: '刀身嵌三粒宝石的拆信刀放在手稿上，旁边是系着麻绳与火漆的包装盒。照片为客户拍摄。' },
  'obj-moonblade': { title: '《月之银刃 · 女巫短剑》手稿', en: 'Moon Blade — drawing', kind: '手稿', year: '2025', medium: '彩铅、铅笔', text: '银色短剑、粉色刀柄与宝石的分解图，旁有手写注记与签名。' },
  'obj-stell': { title: '《STELL 波形刃》手稿', en: 'STELL wave blade — drawing', kind: '手稿', year: '2025', medium: '彩铅、铅笔', text: '波浪形刀刃、粉色卷云护手与火焰纹刀柄。' },
  'obj-amethyst': { title: '《紫晶拆信刀》手稿', en: 'Amethyst opener — drawing', kind: '手稿', year: '2026', medium: '彩铅、铅笔', text: '细长的拆信刀，柄端嵌一粒紫色宝石。成品就挂在同一层。' },
  'obj-padauk': { title: '《Padauk 木杖》与手稿', en: 'Padauk cane, with drawing', kind: '木杖', year: '2025', text: '深色杖身与黄铜球形杖首压在手稿上，手稿绘有盾徽。' },
  'obj-pendant': { title: '《短剑吊坠项链》与手稿', en: 'Dagger pendant, with drawing', kind: '手稿', year: '2026', text: '链子上的蓝色短剑吊坠放在它的手稿上。' },
  'obj-dream': { title: '《About Dream》', en: 'About Dream', kind: '纸本绘画', year: '2025', medium: '圆珠笔', text: '圆珠笔画的河景：石桥、尖顶与河上的小船。' },
  'obj-knives': { title: '古董刀具收藏', en: 'The collection', kind: '收藏', text: '深色木面上排开的数十件古董刀具：珍珠母贝柄、鹿角柄与錾花银柄。新做的刀具里，有一部分部件就取自这些旧物。', by: '创始人收藏' },
  'crest-helbron-cedner': { title: 'Helbron Cedner 家徽', en: 'The crest', kind: '徽章', text: 'PinkHighland 创始人 Helbron Cedner 的家徽。正门门楣上方刻着同一枚。' },
  'obj-table': { title: '手稿与成品', en: 'Drawings on the table', kind: '工作台', text: '桌上并排的手稿，中间一只玻璃杯与一卷古董刀叉。每件器物先有一张 1:1 的手稿。' },
};

// 公共领域的博物馆藏画（不是本馆作品，作为氛围与参照陈列；来源与官网一致）
export const ART = {
  'art-roses': { title: 'Roses in a Bowl', zh: '碗中的玫瑰', by: 'Henri Fantin-Latour', year: '1881', at: '芝加哥艺术博物馆', text: '深褐色背景前，一只碗里的粉色与白色玫瑰。' },
  'art-vanitas': { title: 'A Vanitas Still Life with a Flag, Candlestick, Musical Instruments, Books…', zh: '虚空静物', by: 'Edwaert Collier', year: '1662', at: '芝加哥艺术博物馆', text: '静物：摊开的书、地球仪、烛台、羽毛笔与封蜡。' },
  'art-heirlooms': { title: 'Still Life with Ostrich Egg Cup and the Whitfield Heirlooms', zh: '鸵鸟蛋杯与传家银器', by: 'Pieter Gerritsz. van Roestraeten', year: '约 1670', at: '芝加哥艺术博物馆', text: '深绿桌布上的鸵鸟蛋杯与一组银器。' },
  'art-musicroom': { title: 'Interior. The Music Room, Strandgade 30', zh: '室内：音乐室', by: 'Vilhelm Hammershøi', year: '1907', at: '芝加哥艺术博物馆', text: '灰蓝色的安静室内：一架小键琴、一把椅子与一把大提琴。' },
  'art-nocturne': { title: 'Nocturne: Blue and Gold—Southampton Water', zh: '夜曲：蓝与金', by: 'James McNeill Whistler', year: '1872', at: '芝加哥艺术博物馆', text: '夜色中的水面，远处一轮暗金色的月。' },
  'art-candlelight': { title: 'A Scientist Seated at a Desk by Candlelight', zh: '烛光下的学者', by: 'Anna Dorothea Therbusch', year: '1755', at: '克利夫兰艺术博物馆', text: '烛光下坐在桌前的研究者。' },
  'art-heath': { title: 'Branch Hill Pond, Hampstead', zh: '汉普斯特德的布兰奇山池塘', by: 'John Constable', year: '1828', at: '克利夫兰艺术博物馆', text: '荒原与高地上翻涌的云。' },
};

// 庄园里可以近看的器物（3D 模型），介绍只描述看得见的设计；作者年代不明的不写
export const OBJECTS = {
  N08: { title: '黄铜机械天文仪', en: 'Brass armillary', kind: '机械藏品', text: '层叠黄铜环架围绕细密的机械零件，底座将复杂轮廓稳定托起。放在三楼制表室的玻璃罩里，可以近距离看它的环架与齿轮。' },
  N10: { title: '持罐女神像', en: 'Figure with an urn', kind: '石雕', text: '身着长衣的女性站像以垂直衣褶拉长身形，双手持暖色罐体。立在前院入口台阶旁。' },
  N15: { title: '落地古董地球仪', en: 'Floor globe', kind: '陈设', text: '浅色球体置于深木落地支架上，金属经圈和横向圆环围合出古董地球仪的轮廓。地图纹理仅作装饰，不是准确的地图。' },
  R05: { title: '白石肖像胸像', en: 'Marble bust', kind: '雕塑', text: '白色人物胸像以面部、头发和衣褶形成柔和起伏，配深色石展台，陈设在窗侧与画廊。' },
  R12: { title: '五臂黄铜烛台', en: 'Five-branch candelabrum', kind: '金属器', text: '五支烛臂从中央柱向外伸展，暖金色金属与浅色蜡烛形成清楚的对比。' },
  N05: { title: '粗石拱口壁炉', en: 'Fieldstone fireplace', kind: '建筑陈设', text: '浅色石块围成拱形炉口，宽檐与厚实台基构成大厅的视觉重心。炉火终夜不熄。' },
  N09: { title: '三级石雕喷泉', en: 'Three-tier fountain', kind: '庭院', text: '三层浅色石质水盘围绕中央立柱逐层展开，最下层的宽池承接整体，水声是前院的底色。' },
  R01: { title: '水晶黄铜吊灯', en: 'Crystal chandelier', kind: '灯具', text: '多层黄铜灯臂向外展开，垂挂的水晶串形成密集闪烁的轮廓。' },
  CHIMNEY: { title: '大理石壁炉', en: 'Marble chimneypiece', kind: '建筑陈设', text: '白色雕像级大理石壁炉架：两侧爱奥尼小柱，中央饰板上刻着垂穗花环，炉膛四周镶一圈黑色大理石，里面是铸铁炉背和炉篦。照十八世纪罗伯特·亚当一路的英国大宅壁炉做的，是庄园里新做的陈设，不是古董。' },
  CLOCK: { title: '制表室挂钟', en: 'Workshop clock', kind: '钟表', text: '罗马数字钟面，指针与你的电脑时间同步走动。' },
  R03: { title: '大办公桌', en: 'The great desk', kind: '书房家具', text: '宫廷式胡桃木书桌，抽屉与中央腿部空间保留着雕花木作。桌上摊着一本古籍，旁边是绿罩台灯与烛台，后面是棕皮翼背扶手椅。' },
  // 第八轮添置的陈设：都是照十八、十九世纪欧洲大宅的样式新做的，不是古董原件
  LONGCASE: { title: '落地座钟', en: 'Longcase clock', kind: '陈设 · 钟表', text: '桃花心木箱体，拱顶黄铜表盘，罩顶两侧立小圆柱，顶上是天鹅颈山花和三只铜顶饰——十八世纪英国落地钟常见的样子。指针和你的电脑时间同步走。新做的陈设，不是古董。' },
  PIANO: { title: '三角钢琴', en: 'Grand piano', kind: '陈设 · 乐器', text: '深色玫瑰木琴身，琴盖撑开能看到金色铁架和琴弦；三条车削琴腿，琴下是竖琴形踏板架。照十九世纪三角钢琴的样式做的，不能弹。' },
  HARP: { title: '踏板竖琴', en: 'Pedal harp', kind: '陈设 · 乐器', text: '鎏金前柱、弯曲的琴颈和向后斜的共鸣箱，底座前面排着七个踏板。旁边立着一只乐谱架。照十九世纪踏板竖琴的样式做的陈设。' },
  BILLIARD: { title: '英式台球桌', en: 'Billiard table', kind: '陈设 · 游戏桌', text: '桃花心木台身、八条车削桌腿、绿呢台面和六个皮兜袋，台上放着三颗球和一支球杆——英式比利亚德是三球玩法。头顶是三盏绿罩台球灯。十九世纪的英国乡村大宅常有专门的台球室；这张是照那时的样式新做的。' },
  VIT_PORCELAIN: { title: '瓷器陈列柜', en: 'Porcelain cabinet', kind: '藏品柜', text: '桃花心木玻璃柜，背板是丝绒。里面有天蓝、宝蓝釉的带盖瓶，绘边瓷盘、描金杯、两尊小瓷人和一把茶壶。釉色照十八世纪法国塞夫尔瓷的配色做，器物是新做的陈设，不对应真实的馆藏。' },
  VIT_SILVER: { title: '银器陈列柜', en: 'Silver cabinet', kind: '藏品柜', text: '深蓝丝绒背板前排着银质点心架、一对烛台、高脚杯、带柄酒杯和立着的银盘。是照英国大宅银器柜的样子摆的陈设。' },
  VIT_CURIO: { title: '珍奇柜', en: 'Cabinet of curiosities', kind: '藏品柜', text: '十七、十八世纪欧洲贵族流行收藏“珍奇柜”：把珊瑚、贝壳、矿物晶簇、化石这些稀罕东西排在一起看。这只柜子里有红珊瑚枝、鎏金座鸵鸟蛋、大海螺、紫晶和水晶晶簇、孔雀石、菊石、扇贝和一卷羊皮纸。都是做出来的陈设。' },
  CHESS: { title: '国际象棋桌', en: 'Chess table', kind: '陈设 · 游戏桌', text: '三足单柱的桃花心木小桌，桌面嵌着枫木和胡桃木的棋盘；象牙色和乌木色的车削棋子摆在开局位置，两边各一把扶手椅。' },
  SHIP: { title: '三桅帆船模型', en: 'Ship model', kind: '陈设 · 模型', text: '玻璃罩里的三桅帆船，船身两侧有一道金线，帆张开，船首斜桅挂着三角帆。英国大宅常在书房和长廊里摆这类船模。新做的陈设。' },
  TELESCOPE: { title: '黄铜望远镜', en: 'Brass telescope', kind: '陈设 · 仪器', text: '三脚木架上的黄铜折射望远镜，镜筒朝着窗外。十九世纪书房里常见的摆设。' },
  ARMILLARY: { title: '落地浑天仪', en: 'Armillary sphere', kind: '陈设 · 仪器', text: '几道黄铜圆环套在一起，分别代表子午圈、地平圈、赤道和黄道，中间是一颗蓝色小球。立在车削木柱上。' },
  TAPESTRY: { title: '绿叶挂毯', en: 'Verdure tapestry', kind: '陈设 · 织物', text: '大片卷叶、远处的树林和城堡，前景有两只鸟，四周是深红底的花果边框。照十七世纪佛兰德“绿叶挂毯”的样式画的，是新做的，不是古代织物。' },
  URN: { title: '带盖大瓶', en: 'Lidded vase', kind: '陈设 · 瓷器', text: '宝蓝釉的带盖瓶，瓶足、腰、肩各一道描金，顶上是金钮，立在黑色大理石方柱上。照十八世纪法国塞夫尔瓷的样式做的陈设。' },
  // 三楼古董展柜（Lux3D 新件）
  'X-A01': { title: '中世纪骑士头盔', en: 'Knight\'s helm', kind: '欧洲古董 · 甲胄', text: '钢制的封闭式头盔，面甲上开着观察窄缝与透气孔，边缘有铆钉。' },
  'X-A02': { title: '带鞘长剑', en: 'Sword and scabbard', kind: '欧洲古董 · 兵器', text: '十字护手的长剑与它的剑鞘，平放在丝绒上。' },
  'X-A03': { title: '镀金圣杯', en: 'Gilt chalice', kind: '欧洲古董 · 金器', text: '高足镀金杯，杯身与足座上镶着彩色宝石。' },
  'X-A04': { title: '黄铜星盘', en: 'Brass astrolabe', kind: '欧洲古董 · 仪器', text: '刻着刻度与星位的黄铜圆盘，立在小支架上。' },
  'X-A05': { title: '古董沙漏', en: 'Hourglass', kind: '欧洲古董 · 计时', text: '木与黄铜框架里的玻璃沙漏。' },
  'X-A06': { title: '打开的怀表', en: 'Pocket watch', kind: '欧洲古董 · 钟表', text: '表盖打开的金色怀表，连着一段表链。' },
  'X-A07': { title: '珐琅镀金圣物匣', en: 'Enamel reliquary', kind: '欧洲古董 · 金器', text: '屋顶形的小匣子，镀金框架里镶着彩色珐琅。' },
  'X-A08': { title: '锡釉彩陶药罐', en: 'Majolica albarello', kind: '欧洲古董 · 陶器', text: '腰身内收的圆筒形药罐，锡釉白地上画着蓝色与黄色的纹样。' },
  // 三楼展柜里来自旧资源包的器物
  O_A04: { title: '多臂黄铜烛台', en: 'Brass candelabrum', kind: '金属器', text: '中央立柱分出几支烛臂，雕花底座。' },
  B058: { title: '青花瓷花瓶', en: 'Blue-and-white vase', kind: '瓷器', text: '白地青花的长颈瓶，瓶身满绘缠枝花纹。' },
  B008: { title: '青花瓷茶壶', en: 'Blue-and-white teapot', kind: '瓷器', text: '圆腹茶壶，壶身绘青花花叶。' },
  B088: { title: '羊皮纸卷轴', en: 'Parchment scroll', kind: '文书', text: '半展开的羊皮纸卷，两端是木轴。' },
  B046: { title: '古铜大水罐', en: 'Copper ewer', kind: '金属器', text: '锤纹铜罐，带弯把与倾口。' },
  A10: { title: '黄铜古董地球仪', en: 'Brass globe', kind: '陈设', text: '黄铜子午圈托着球体，木座。地图纹理只作装饰。' },
  B069: { title: '古籍堆', en: 'Old books', kind: '书籍', text: '一摞皮面古书，书脊上有烫金。' },
  B134: { title: '打开的古籍与书托', en: 'Book on a stand', kind: '书籍', text: '雕花木书托上摊开一本厚书。' },
  // 三楼制表仪器
  W01: { title: '钟表匠微型车床', en: 'Watchmaker\'s lathe', kind: '制表仪器', text: '小型车床：主轴、尾座和刀架装在一条短床身上，用来车削表轴与小零件。' },
  W02: { title: '黄铜双节工作台灯', en: 'Bench lamp', kind: '制表仪器', text: '两节可折的黄铜灯臂，灯罩压低照在工作台上。' },
  W03: { title: '钟表匠显微镜', en: 'Microscope', kind: '制表仪器', text: '黄铜镜筒与载物台，看清细小的齿轮和游丝。' },
  W05: { title: '镂空座钟', en: 'Skeleton clock', kind: '钟表', text: '不加表盘外壳的座钟，齿轮与擒纵机构一眼看得见，罩在玻璃罩里。' },
  // 地下室工坊
  B01: { title: '铸铁皮带车床', en: 'Belt-driven lathe', kind: '工坊 · 机床', text: '铸铁床身上装着主轴箱和尾座，上方的皮带轮带动主轴。用来车削刀柄、护手这类圆形部件。' },
  B02: { title: '立式钻床', en: 'Pillar drill', kind: '工坊 · 机床', text: '铸铁立柱上的钻头可以上下进给，下方工作台托住工件。' },
  B03: { title: '铁砧与树墩', en: 'Anvil on a stump', kind: '工坊 · 锻打', text: '铁砧安放在整段树墩上，锻打刀身时用。' },
  B04: { title: '脚踏磨刀砂轮机', en: 'Treadle grinder', kind: '工坊 · 磨削', text: '砂轮装在木架上，用来开刃与修磨。' },
  A06: { title: '铸铁炉灶', en: 'Cast-iron stove', kind: '工坊', text: '铸铁铜饰的老式炉灶，炉膛里烧着火。' },
};

// 楼层导览（传送点）：[名称, x, y, z, 朝向 yaw]
export const STOPS = [
  { id: 'yard', name: '前院', en: 'Forecourt', pos: [-1.5, 0, 21], yaw: 0.05 },
  { id: 'f1', name: '一楼 · 大厅', en: 'Great Hall', pos: [0, 0.9, -2.2], yaw: 0 },
  { id: 'f2', name: '二楼 · 长廊画廊', en: 'Long Gallery', pos: [9.6, 7.5, -4.2], yaw: Math.PI / 2 },
  { id: 'f3', name: '三楼 · 书房与制表室', en: 'Library & Workshop', pos: [9.8, 14.1, -4.6], yaw: Math.PI / 2 },
  { id: 'stair', name: '螺旋楼梯厅', en: 'Stair Hall', pos: [16, 0.9, -1.8], yaw: 0.2 },
  { id: 'b1', name: '地下室 · 工坊', en: 'Workshop', pos: [10.2, -5.1, -12.8], yaw: 1.45 },
];
