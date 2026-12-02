// 庄园布局（单位米）。坐标：x 向东，z 向南（院子在 z>0），y 向上。
// 建筑外轮廓 x∈[-22,24]、z∈[-16,0]；外墙厚 0.6。主厅区 x∈[-21.4,11.8]，螺旋楼梯厅 x∈[12.2,23.4]。
// 楼层地面 y：一楼 0.9 / 二楼 7.5 / 三楼 14.1；天花：6.9 / 12.9 / 19.5。
// 每个构件都登记碰撞；家具碰撞按模型包围盒自动生成（models.js）。
import * as THREE from 'three';
import * as T from './textures.js';
import * as A from './arch.js';
import { makeFire, makeFountain, makeMotes, stringLights, lightShaft, floorDecal, Glows } from './fx.js';
import { WORKS, ART, OBJECTS } from './content.js';
import { buildBasement, setBasementPhys, FB, SZ1 } from './basement.js';
import { decorate, chimneypiece } from './regency.js';
import { buildFacade } from './facade.js';
import { furnish } from './antiques.js';

export const F = [0.9, 7.5, 14.1], C = [6.9, 12.9, 19.5];
export const HELIX = { cx: 18, cz: -8, r0: 1.3, r1: 3.8, a0: Math.PI, rise: 6.6, turns: 2 };
const PI = Math.PI;

// 图片宽高（像素）——挂画前就要知道比例
const IMG = {
  'art-candlelight': [1035, 1280], 'art-heath': [1280, 989], 'art-heirlooms': [1280, 1087], 'art-musicroom': [1080, 1280],
  'art-nocturne': [1280, 847], 'art-roses': [843, 703], 'art-vanitas': [1280, 964], 'obj-amethyst': [903, 1280],
  'obj-dream': [1280, 1056], 'obj-knives': [700, 930], 'obj-moonblade': [959, 1280], 'obj-padauk': [794, 970],
  'obj-pendant': [672, 970], 'obj-stell': [874, 1280], 'obj-table': [800, 533], 'work-amethyst-opener': [854, 1280],
  'work-braided-opener': [960, 1280], 'work-dagger-necklace': [854, 1280], 'work-dagger-pendant-gold': [960, 1280],
  'work-earstud-opener': [960, 1280], 'work-gem-necklace': [910, 1280], 'work-jewelled-opener': [960, 1280],
  'work-mop-pendant': [854, 1280], 'work-opener-65': [916, 1280], 'crest-helbron-cedner': [518, 560],
};

// 场景里用到的全部 3D 模型（加载页一次下载完，进场后不再卡）
export const MODEL_IDS = ['N01', 'N02', 'N03', 'N04', 'N06', 'N07', 'N08', 'N09', 'N10', 'N11', 'N12', 'N13', 'N14', 'N15', 'N16',
  'R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', 'R08', 'R09', 'R10', 'R11', 'R12', 'R13',
  'B065', 'A04', 'A10', 'A11', 'B058', 'B008', 'B046', 'B134', 'B088', 'B069', 'B064', 'B056', 'B045', 'B062', 'A16', 'B030', 'B017', 'A06', 'B132', 'B011'];

export function buildWorld(ctx) {
  const { scene, phys, models: M, pool } = ctx;
  const G = ctx.groups = { ext: new THREE.Group(), f1: new THREE.Group(), f2: new THREE.Group(), f3: new THREE.Group(), stair: new THREE.Group(), b1: new THREE.Group(), shell: new THREE.Group() };
  for (const [k, g] of Object.entries(G)) { g.name = k; scene.add(g); }
  const glows = ctx.glows = new Glows();
  ctx.inspect = []; ctx.fx = { motes: [], fireflies: null, shafts: [], patches: [] };
  const texLoader = new THREE.TextureLoader();
  const loadTex = (url) => { const t = texLoader.load(url, () => ctx.onTex && ctx.onTex()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ctx.aniso || 4; ctx.texCount = (ctx.texCount || 0) + 1; return t; };

  // ── 材质
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const ash = T.stoneAshlar(0), ash2 = T.stoneAshlar(1), rus = T.stoneAshlar(2);
  const dmG = T.damask('#122019', '#23392c'), dmR = T.damask('#4e1317', '#6e2229');
  const mf = T.marbleFloor(true), pv = T.parquetVersailles(), pq = T.parquet();
  const mats = ctx.mats = {
    // 外墙：蜂蜜色巴斯石琢石；一楼是带状粗面石（摄政时期大宅的做法）
    stone: std({ map: ash.map, bumpMap: ash.bump, bumpScale: 1.4, roughness: 0.9 }),
    rustic: std({ map: rus.map, bumpMap: rus.bump, bumpScale: 2.2, roughness: 0.92 }),
    stoneDark: std({ map: ash2.map, bumpMap: ash2.bump, bumpScale: 1.6, roughness: 0.93, color: 0xf2eadc }),
    trim: std({ map: T.portland().map, roughness: 0.78 }),
    trimInt: std({ map: T.marble(false).map, roughness: 0.5, color: 0xe6dccb }),
    // 英式丝绸锦缎墙布：一楼深绿配金纹，二楼画廊深红配暗金（经典英国画廊色）
    // 同色暗花丝绸锦缎：花纹靠缎面光泽显出来（roughnessMap），走动时会随角度闪
    wp1: std({ map: dmG.map, roughnessMap: dmG.rough, roughness: 1, metalness: 0.0, envMapIntensity: 1.3 }),
    wp2: std({ map: dmR.map, roughnessMap: dmR.rough, roughness: 1, metalness: 0.0, envMapIntensity: 1.3 }),
    wood3: std({ map: T.woodPanels().map, roughness: 0.62 }),
    olive: std({ map: T.plaster('#6d7048').map, roughness: 0.9 }),
    stairWall: std({ map: ash.map, bumpMap: ash.bump, bumpScale: 0.5, roughness: 0.8, color: 0xfff4e4 }),
    ceil: std({ map: T.plaster('#efe3cb').map, roughness: 0.95, color: 0xc4b294 }),
    beam: std({ map: T.plaster('#f3e9d6').map, roughness: 0.9, color: 0xd6c6aa }),
    gold: std({ color: 0xb48a43, metalness: 0.85, roughness: 0.33 }),
    brass: std({ color: 0xc19a52, metalness: 0.9, roughness: 0.28 }),
    iron: std({ color: 0x141211, metalness: 0.75, roughness: 0.45 }),
    walnut: std({ color: 0x3a2214, roughness: 0.5 }),
    walnutDark: std({ color: 0x24150c, roughness: 0.55 }),
    // 一楼大厅：抛光黑色大理石 + 铜条 + 暗红菱块（暗色调）；二楼长廊：凡尔赛拼花橡木；三楼书房：人字拼胡桃木
    floor1: std({ map: mf.map, bumpMap: mf.bump, bumpScale: 0.8, roughness: 0.12, envMapIntensity: 1.25 }),
    floor2: std({ map: pv.map, bumpMap: pv.bump, bumpScale: 0.8, roughness: 0.3, envMapIntensity: 0.9 }),
    parquet: std({ map: pq.map, bumpMap: pq.bump, bumpScale: 0.8, roughness: 0.32, envMapIntensity: 0.85 }),
    checker: std({ map: T.checker().map, roughness: 0.22, envMapIntensity: 0.9 }),
    marbleDark: std({ map: T.marble(true).map, roughness: 0.25, envMapIntensity: 1 }),
    cobbles: std({ map: T.cobbles().map, bumpMap: T.cobbles().bump, bumpScale: 3, roughness: 0.9 }),
    slate: std({ map: T.slate().map, roughness: 0.75, metalness: 0.1 }),
    hedge: std({ map: T.foliage().map, roughness: 1, color: 0x9fb090 }),
    ivy: std({ map: T.foliage(true).map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1 }),
    grass: std({ color: 0x141c10, roughness: 1 }),
    tread: std({ map: T.stairTread().map, roughness: 0.9 }),
    frame: std({ color: 0x2a1c14, roughness: 0.6 }),
    glassIn: std({ map: T.leadedGlass().map, transparent: true, depthWrite: false, roughness: 0.05, metalness: 0, envMapIntensity: 1.2 }),
    glassOut: new THREE.MeshBasicMaterial({ map: T.leadedGlass('rgba(255,176,96,0.78)').map, transparent: true, depthWrite: false, color: 0xffc080 }),
    glassOutF1: new THREE.MeshBasicMaterial({ map: T.leadedGlass('rgba(255,176,96,0.42)').map, transparent: true, depthWrite: false, color: 0xffc080 }),
    clearGlass: std({ color: 0xdfeaf0, transparent: true, opacity: 0.12, roughness: 0.03, depthWrite: false, envMapIntensity: 1.5, side: THREE.DoubleSide }),
    canvasBack: std({ color: 0x1b140f, roughness: 0.9 }),
    velvet: std({ color: 0x4a0f14, roughness: 0.95 }),
    plaque: std({ color: 0x2b2018, roughness: 0.7 }),
  };
  mats.frame.userData.sillMat = mats.trimInt;
  mats.stoneEdge = mats.trim;
  // 把带 metersPerTile 的材质按米平铺
  const mpt = (m, s) => { for (const k of ['map', 'bumpMap', 'roughnessMap']) if (m[k]) m[k].repeat.set(1 / s, 1 / s); };
  // 墙体 UV 已按米：贴图 repeat 设为 1/每张米数（wall() 里 scaleUV 统一用 tile=1）
  mpt(mats.stone, 4); mpt(mats.rustic, 4); mpt(mats.stoneDark, 4);
  for (const m of [mats.wp1, mats.wp2]) for (const t of [m.map, m.roughnessMap]) t.repeat.set(1 / 0.53, 1 / 0.8); mpt(mats.olive, 3);
  mats.wood3.map.repeat.set(1 / 1.6, 1 / 2.4); mpt(mats.trim, 1.5); mpt(mats.trimInt, 1.5); mpt(mats.ceil, 1); mpt(mats.beam, 1);
  mpt(mats.floor1, 1.8); mpt(mats.floor2, 2); mpt(mats.parquet, 2); mpt(mats.checker, 1); mpt(mats.cobbles, 1); mpt(mats.slate, 3); mpt(mats.hedge, 1.5);
  for (const m of [mats.glassIn, mats.glassOut, mats.glassOutF1]) m.map.repeat.set(1 / 0.42, 1 / 0.56);
  mpt(mats.marbleDark, 1);

  const W = (group, o) => A.wall(group, phys, { tile: { a: 1, b: 1 }, ...o });
  const winMat = (k) => ({ frameMat: mats.frame, glassIn: mats.glassIn, glassOut: k === 0 ? mats.glassOutF1 : mats.glassOut });

  // ════════ 建筑外壳 ════════
  const yBase = [0, 7.5, 14.1], yTop = [7.5, 14.1, 20.4];
  const winSpec = [
    { w: 2.2, h: 4.2, v0: 1.6 }, { w: 2.0, h: 3.6, v0: 0.8 }, { w: 1.8, h: 3.2, v0: 0.8 },
  ];
  const stairWin = [{ w: 2.0, h: 4.4, v0: 1.8 }, { w: 1.8, h: 3.6, v0: 0.9 }, { w: 1.8, h: 3.6, v0: 0.9 }];
  const inner = [mats.wp1, mats.wp2, mats.wood3];
  const hallGroups = [G.f1, G.f2, G.f3];
  // 一面外墙：line=[x0,z0,x1,z1]（法线朝外）；opens=[{u,...}]；windows 也做窗框玻璃和外窗套
  const extWall = (k, line, opens, skinIn, group) => {
    const [x0, z0, x1, z1] = line;
    // 外墙与窗都放在 ext 组：从院子里看得见每一层（室内陈设才按楼层分组）
    W(G.shell, { x0, z0, x1, z1, y0: yBase[k], h: yTop[k] - yBase[k], t: 0.6, openings: opens, skins: { a: k === 0 ? mats.rustic : mats.stone, b: skinIn, edge: mats.trimInt } });
    for (const op of opens) {
      A.archTrim(G.shell, { x0, z0, x1, z1, y0: yBase[k], u: op.u, w: op.w, h: op.h, v0: op.v0, border: op.pass ? 0.46 : 0.24, depth: op.pass ? 0.9 : 0.74, mat: mats.trim, keystone: true });
      if (!op.pass) A.windowUnit(G.shell, { x0, z0, x1, z1, y0: yBase[k], u: op.u, w: op.w, h: op.h, v0: op.v0, ...winMat(k), mullions: 1 });
    }
  };
  for (let k = 0; k < 3; k++) {
    const hg = hallGroups[k], ws = winSpec[k], ss = stairWin[k];
    // 南立面（主厅段 x -22..12；u = x + 22）
    const sx = k === 0 ? [-18, -13.5, -9, -4.5, 4.5, 9] : [-18, -13.5, -9, -4.5, 0, 4.5, 9];
    const sOpen = sx.map((x) => ({ u: x + 22, ...ws, arch: true }));
    if (k === 0) sOpen.push({ u: 22, w: 3.2, h: 4.6, v0: 0.9, arch: true, pass: true });
    extWall(k, [-22, -0.3, 12, -0.3], sOpen, inner[k], hg);
    // 南立面（楼梯厅段 x 12..24；u = x - 12）
    extWall(k, [12, -0.3, 24, -0.3], [15, 21].map((x) => ({ u: x - 12, ...ss, arch: true })), mats.stairWall, G.stair);
    // 北墙（楼梯厅段，从 x=24 到 12；u = 24 - x）
    extWall(k, [24, -15.7, 12, -15.7], [15, 21].map((x) => ({ u: 24 - x, ...ss, arch: true })), mats.stairWall, G.stair);
    // 北墙（主厅段，从 x=12 到 -22；u = 12 - x）。三楼分两段：制表室（-4..12）是橄榄绿墙
    if (k === 2) {
      extWall(k, [12, -15.7, -4, -15.7], [4, 8].map((x) => ({ u: 12 - x, ...ws, arch: true })), mats.olive, hg);
      extWall(k, [-4, -15.7, -22, -15.7], [], inner[k], hg);
    } else {
      const nx = k === 0 ? [-16, 8.5] : [];
      extWall(k, [12, -15.7, -22, -15.7], nx.map((x) => ({ u: 12 - x, ...ws, arch: true })), inner[k], hg);
    }
    // 西墙（z 从 -15.4 到 -0.6；u = z + 15.4）
    extWall(k, [-21.7, -15.4, -21.7, -0.6], [-12, -8, -4].map((z) => ({ u: z + 15.4, ...ws, arch: true })), inner[k], hg);
    // 东墙（楼梯厅；z 从 -0.6 到 -15.4；u = -0.6 - z）
    extWall(k, [23.7, -0.6, 23.7, -15.4], [-3, -13].map((z) => ({ u: -0.6 - z, ...ss, arch: true })), mats.stairWall, G.stair);
  }
  // 立面横向线脚、勒脚、顶部檐口
  const band = (y, h, out, mat = mats.trim) => {
    const geos = [
      new THREE.BoxGeometry(46 + out * 2, h, out).translate(1, y + h / 2, out / 2),
      new THREE.BoxGeometry(46 + out * 2, h, out).translate(1, y + h / 2, -16 - out / 2),
      new THREE.BoxGeometry(out, h, 16).translate(-22 - out / 2, y + h / 2, -8),
      new THREE.BoxGeometry(out, h, 16).translate(24 + out / 2, y + h / 2, -8),
    ];
    const m = new THREE.Mesh(mergeGeos(geos), mat); m.receiveShadow = true; G.ext.add(m);
  };
  band(0, 0.9, 0.18, mats.stoneDark); band(7.35, 0.3, 0.14); band(13.95, 0.3, 0.14); band(20.1, 0.5, 0.42);
  // 台阶前的勒脚会挡门：门洞那段不要勒脚——用一段石台阶平台覆盖（见院子部分）

  // 屋顶（孟莎式：陡坡石板 + 顶部平缓）
  buildRoof(G.ext, mats, glows);
  // 正门：门扇、门楣徽章、两侧壁灯
  buildEntrance(ctx, mats, loadTex);
  // 帕拉第奥式正立面：巨柱、山花、屋檐石栏杆、隅石、窗楣
  buildFacade(ctx, mats);

  // ════════ 楼板与天花 ════════
  // 一楼主厅地面（地毯）与楼梯厅地面（棋盘大理石）
  A.slab(G.f1, rectPts(-21.4, -15.4, 11.8, -0.6), null, F[0], 0.2, mats.floor1, null, null, 1, 1);
  // 楼梯厅一楼地面：北侧留出通往地下室的楼梯口（x 13–22.4，z -15.4–SZ1）
  A.slab(G.stair, [[12.2, -15.4], [13, -15.4], [13, SZ1], [22.4, SZ1], [22.4, -15.4], [23.4, -15.4], [23.4, -0.6], [12.2, -0.6]], null, F[0], 0.2, mats.checker, null, null, 1, 1);
  // 门洞、拱洞的地面
  A.slab(G.f1, rectPts(-1.6, -0.7, 1.6, 0.05), null, F[0], 0.1, mats.trimInt, null, null, 1, 1);
  for (let k = 0; k < 3; k++) A.slab(hallGroups[k], rectPts(11.75, -10.6, 12.25, -5.4), null, F[k] + 0.004, 0.1, k === 2 ? mats.parquet : mats.trimInt, null, null, 1, 1);
  // 二楼、三楼主厅地面（下面同时是下层天花的基底）
  A.slab(G.f2, rectPts(-21.4, -15.4, 11.8, -0.6), null, F[1], 0.6, mats.floor2, null, null, 1, 1);
  A.slab(G.f3, rectPts(-21.4, -15.4, 11.8, -0.6), null, F[2], 1.2, mats.parquet, null, null, 1, 1);
  // 楼梯厅楼板（中间开圆洞），底面是下层天花
  for (const k of [1, 2]) {
    A.slab(G.stair, rectPts(12.2, -15.4, 23.4, -0.6), [A.circlePath(HELIX.cx, HELIX.cz, 3.9)], F[k], F[k] - C[k - 1], mats.checker, mats.ceil, mats.trimInt.clone(), 1, 1);
  }
  // 天花（藻井）：每格是亚当式淡彩石膏浮雕——一楼淡青绿、二楼淡玫瑰、三楼象牙、楼梯厅韦奇伍德淡蓝
  const adam = (ground) => { const t = T.adamPanel(ground); return new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: 2.2, roughness: 0.88 }); };
  const pan = [adam('#c3cfbd'), adam('#e2cdc2'), adam('#e6d9bf'), adam('#c7d2d8')];
  A.cofferedCeiling(G.f1, [-21.4, -15.4, 11.8, -0.6], C[0], { panelMat: pan[0], mat: mats.ceil, beamMat: mats.beam, gold: mats.gold, cell: 4.1, rosettes: [[-4.8, -7.6, 1.2], [-15.5, -8, 0.8], [5.5, -8, 0.8]] });
  A.cofferedCeiling(G.f2, [-6.55, -15.4, 11.8, -0.6], C[1], { panelMat: pan[1], mat: mats.ceil, beamMat: mats.beam, gold: mats.gold, cell: 3.7, rosettes: [[2, -8, 1], [-14.6, -8, 1]] });
  A.cofferedCeiling(G.f2, [-21.4, -15.4, -6.95, -0.6], C[1], { panelMat: pan[1], mat: mats.ceil, beamMat: mats.beam, gold: mats.gold, cell: 3.7, rosettes: [[-14.6, -8, 1]] });
  A.cofferedCeiling(G.f3, [-21.4, -15.4, 11.8, -0.6], C[2], { panelMat: pan[2], mat: mats.ceil, beamMat: mats.beam, gold: mats.gold, cell: 3.9, rosettes: [[-6, -6, 0.9], [-15, -5, 0.8]] });
  A.cofferedCeiling(G.stair, [12.2, -15.4, 23.4, -0.6], C[2], { panelMat: pan[3], mat: mats.ceil, beamMat: mats.beam, gold: mats.gold, cell: 3.7, rosettes: [[HELIX.cx, HELIX.cz, 1.4]] });
  // 楼梯厅一楼、二楼天花只在圆洞外：由楼板底面提供
  // 檐口与踢脚（沿房间内轮廓）
  const cornice = [[0.16, 0.12, -0.08], [0.1, 0.22, -0.21], [0.06, 0.3, -0.29]];
  const skirt = [[0.22, 0.03, 0.11]];
  for (let k = 0; k < 3; k++) {
    A.moulding(hallGroups[k], [-21.4, -15.4, 11.8, -0.6], C[k], cornice, mats.beam);
    A.moulding(G.stair, [12.2, -15.4, 23.4, -0.6], C[k], cornice, mats.beam);
  }

  // ════════ 内墙 ════════
  // 主厅 / 楼梯厅之间的隔墙 x=12，每层一个拱洞（z=-8）。u = -0.6 - z
  const arch = [{ w: 5, h: 5.0 }, { w: 4.4, h: 4.4 }, { w: 3.6, h: 4.2 }];
  const partBase = [F[0], C[0], C[1]], partTop = [C[0], C[1], C[2]];
  for (let k = 0; k < 3; k++) {
    const op = { u: 7.4, w: arch[k].w, h: arch[k].h, v0: F[k] - partBase[k], arch: true, pass: true };
    if (k === 2) {
      // 三楼：南段（木墙板）与北段（制表室绿墙）
      W(hallGroups[k], { x0: 12, z0: -0.6, x1: 12, z1: -10.2, y0: partBase[k], h: partTop[k] - partBase[k], t: 0.4, openings: [op], skins: { a: mats.stairWall, b: mats.wood3, edge: mats.trimInt } });
      W(hallGroups[k], { x0: 12, z0: -10.2, x1: 12, z1: -15.4, y0: partBase[k], h: partTop[k] - partBase[k], t: 0.4, openings: [], skins: { a: mats.stairWall, b: mats.olive, edge: mats.trimInt } });
    } else {
      W(hallGroups[k], { x0: 12, z0: -0.6, x1: 12, z1: -15.4, y0: partBase[k], h: partTop[k] - partBase[k], t: 0.4, openings: [op], skins: { a: mats.stairWall, b: inner[k], edge: mats.trimInt } });
    }
    A.archTrim(hallGroups[k], { x0: 12, z0: -0.6, x1: 12, z1: -15.4, y0: partBase[k], u: 7.4, w: arch[k].w, h: arch[k].h, v0: F[k] - partBase[k], border: 0.42, depth: 0.7, mat: mats.trimInt });
  }
  // 二楼画廊中间的拱墙 x=-8
  W(G.f2, { x0: -6.75, z0: -0.6, x1: -6.75, z1: -15.4, y0: F[1], h: C[1] - F[1], t: 0.4, openings: [{ u: 7.4, w: 4.4, h: 4.6, v0: 0, arch: true, pass: true }], skins: { a: mats.wp2, b: mats.wp2, edge: mats.trimInt } });
  A.archTrim(G.f2, { x0: -6.75, z0: -0.6, x1: -6.75, z1: -15.4, y0: F[1], u: 7.4, w: 4.4, h: 4.6, v0: 0, border: 0.42, depth: 0.7, mat: mats.trimInt });
  // 踢脚线（简单：沿房间四周，门洞处被拱洞地面盖住看不出）
  for (let k = 0; k < 3; k++) A.moulding(hallGroups[k], [-21.4, -15.4, 11.8, -0.6], F[k], skirt, mats.walnutDark);
  for (const k of [1, 2]) A.moulding(G.stair, [12.2, -15.4, 23.4, -0.6], F[k], skirt, mats.trimInt);

  // ════════ 碰撞：地面 ════════
  // 院子
  phys.addFlat(-30, 0, 30, 38, 0, { name: 'yard' });
  // 正门台阶：平台 z∈[-0.7,1.2] 高 0.9；台阶 z∈[1.2,4.2] 做成坡面
  phys.addFlat(-1.6, -0.75, 1.6, 0.1, F[0]);
  phys.addFlat(-4, 0, 4, 1.2, F[0]);
  phys.addRamp(-4, 1.2, 4, 3.75, 'z', 1.2, F[0], 3.75, 0);
  // 主厅各层
  for (let k = 0; k < 3; k++) phys.addFlat(-21.4, -15.4, 11.8, -0.6, F[k], { name: 'hall' + k });
  for (let k = 0; k < 3; k++) phys.addFlat(11.6, -8 - arch[k].w / 2 + 0.3, 12.4, -8 + arch[k].w / 2 - 0.3, F[k]);
  // 楼梯厅一楼：去掉螺旋楼梯实心底座（北半圈）
  const H = HELIX;
  phys.addFlat(12.2, -15.4, 23.4, -0.6, F[0], { holes: [(x, z) => { const r = Math.hypot(x - H.cx, z - H.cz); return r > H.r0 - 0.02 && r < H.r1 + 0.05 && z < H.cz; }, (x, z) => x > 13 && x < 22.4 && z < SZ1] });
  for (const k of [1, 2]) phys.addFlat(12.2, -15.4, 23.4, -0.6, F[k], { holes: [(x, z) => Math.hypot(x - H.cx, z - H.cz) < 3.88] });
  phys.addHelix(H.cx, H.cz, H.r0, H.r1 + 0.15, H.a0, F[0], H.rise, H.turns);

  // 院子边界、建筑外墙在院子一侧的阻挡已由墙体登记；再加院子四周
  phys.aabb(-31, 0, -30, 38, -1, 5, 'wall'); phys.aabb(30, 0, 31, 38, -1, 5, 'wall'); phys.aabb(-31, 38, 31, 39, -1, 5, 'wall');
  // 台阶两侧石栏
  for (const sx of [-1, 1]) { phys.aabb(sx * 4.0, -0.1, sx * 4.6, 4.5, -1, 1.6, 'wall'); }

  // ════════ 螺旋楼梯 ════════
  buildStair(ctx, mats);

  // ════════ 院子 ════════
  buildYard(ctx, mats);
  // ════════ 各层陈设 ════════
  const hang = makeHanger(ctx, mats, loadTex);
  buildF1(ctx, mats, hang);
  buildF2(ctx, mats, hang);
  buildF3(ctx, mats, hang, loadTex);
  buildStairDress(ctx, mats, hang);
  decorate(ctx, F, C);
  furnish(ctx, F, C);
  setBasementPhys(phys);
  buildBasement(ctx, { hang, bust, inspectBox });
  M.flush();

  // 浮尘（每层一团）
  for (let k = 0; k < 3; k++) {
    const m = makeMotes(new THREE.Box3(new THREE.Vector3(-20, F[k] + 0.4, -14), new THREE.Vector3(10, C[k] - 0.5, -2)), 260, { size: 0.018 });
    hallGroups[k].add(m); ctx.fx.motes.push(m);
  }
  const bm = makeMotes(new THREE.Box3(new THREE.Vector3(-20, FB + 0.4, -14), new THREE.Vector3(11, FB + 4.5, -2)), 300, { size: 0.02 }); G.b1.add(bm); ctx.fx.motes.push(bm);
  const sm = makeMotes(new THREE.Box3(new THREE.Vector3(13, 1.5, -14), new THREE.Vector3(23, 18, -2)), 260, { size: 0.02 }); G.stair.add(sm); ctx.fx.motes.push(sm);
  const ff = makeMotes(new THREE.Box3(new THREE.Vector3(-28, 0.4, 2), new THREE.Vector3(28, 3.5, 34)), 140, { color: 0xd8ff8a, size: 0.035, speed: 0.15, firefly: true });
  G.ext.add(ff); ctx.fx.fireflies = ff;

  // （窗口光束与地面光斑已去掉：用户觉得窗帘透进来的光太假）
  scene.add(glows.build());
  return ctx;
}

const mergeGeos = (g) => _merge(g);
import { mergeGeometries as _merge } from 'three/addons/utils/BufferGeometryUtils.js';
const rectPts = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// ── 屋顶、塔楼、烟囱、老虎窗
function buildRoof(g, mats, glows) {
  const y0 = 20.6, y1 = 24.2, ins = 2.2;
  const x0 = -22.4, x1 = 24.4, z0 = -16.4, z1 = 0.4;
  const v = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0 + ins, y1, z0 + ins], [x1 - ins, y1, z0 + ins], [x1 - ins, y1, z1 - ins], [x0 + ins, y1, z1 - ins]];
  const faces = [[3, 2, 6, 7], [2, 1, 5, 6], [1, 0, 4, 5], [0, 3, 7, 4], [7, 6, 5, 4]];
  const pos = [], uv = [], idx = [];
  for (const f of faces) {
    const b = pos.length / 3; const [a, bb, c, d] = f.map((i) => v[i]);
    pos.push(...a, ...bb, ...c, ...d);
    const L = Math.hypot(bb[0] - a[0], bb[2] - a[2]), Hs = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
    uv.push(0, 0, L / 3, 0, L / 3, Hs / 3, 0, Hs / 3);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const sl = mats.slate.clone(); sl.map = mats.slate.map.clone(); sl.map.repeat.set(1, 1); sl.map.needsUpdate = true;
  g.add(new THREE.Mesh(geo, sl));
  // 屋脊上的铁花
  const crest = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0 - ins * 2, 0.5, 0.06), mats.iron); crest.position.set((x0 + x1) / 2, y1 + 0.25, (z0 + z1) / 2); g.add(crest);
  // 老虎窗（南坡）
  for (const x of [-17.5, -12, 12, 18]) { // 中间让给山花
    const d = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.2, 1.6), mats.stone); body.position.y = 1.1; d.add(body);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.4, 4, 1), sl); roof.rotation.y = PI / 4; roof.position.y = 2.9; roof.scale.set(1, 1, 0.8); d.add(roof);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.4), mats.glassOut); win.position.set(0, 1.1, 0.81); d.add(win);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.6, 0.06), mats.trim); fr.position.set(0, 1.1, 0.78); d.add(fr); fr.renderOrder = 1; win.renderOrder = 2;
    d.position.set(x, y0 + 0.3, z1 - 1.0); g.add(d);
    glows.add(new THREE.Vector3(x, y0 + 1.4, z1 - 0.1), 0.7, 0xffb060, 2);
  }
  // 后面两角的圆塔
  for (const [x, z] of [[-23.2, -17.2], [25.2, -17.2]]) {
    const t = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.2, 23, 24, 1, true), mats.stone); body.position.y = 11.5; t.add(body);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.6, 7.5, 24), sl); cone.position.y = 23 + 3.75; t.add(cone);
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1.6, 6), mats.iron); fin.position.y = 31.2; t.add(fin);
    for (const yy of [8.5, 15, 20]) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.7), mats.glassOut); w.position.set(0, yy, 2.12); t.add(w); }
    t.position.set(x, 0, z); g.add(t);
  }
  // 烟囱
  for (const [x, z] of [[-5, -13.6], [-17, -2.2], [16, -14.4]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(1.6, 6.5, 1.2), mats.stoneDark); c.position.set(x, 23.6, z); g.add(c);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.25, 1.5), mats.trim); cap.position.set(x, 26.9, z); g.add(cap);
  }
}

// ── 正门
function buildEntrance(ctx, mats, loadTex) {
  const g = ctx.groups.ext, phys = ctx.phys;
  // 两扇门向内开
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x3a2014, roughness: 0.55 });
  for (const sx of [-1, 1]) {
    const leaf = new THREE.Group();
    const p = new THREE.Mesh(new THREE.BoxGeometry(1.55, 3.6, 0.1), doorMat); p.position.set(-sx * 0.775, 1.8, 0); leaf.add(p);
    for (const [yy, hh] of [[0.9, 1.1], [2.5, 1.5]]) { const pn = new THREE.Mesh(new THREE.BoxGeometry(1.1, hh, 0.04), mats.walnutDark); pn.position.set(-sx * 0.775, yy, 0.06); leaf.add(pn); const pn2 = pn.clone(); pn2.position.z = -0.06; leaf.add(pn2); }
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), mats.brass); knob.position.set(-sx * 1.4, 1.7, 0.09); leaf.add(knob);
    leaf.position.set(sx * 1.55, F[0], -0.62); leaf.rotation.y = sx * -1.75;
    ctx.groups.f1.add(leaf);
    const ang = leaf.rotation.y, cx = sx * 1.55 + Math.cos(ang) * -sx * 0.775, cz = -0.62 - Math.sin(ang) * -sx * 0.775;
    phys.box(cx, cz, 0.78, 0.08, ang, F[0], F[0] + 3.6, 'wall');
  }
  // 门楣扇形窗（拱顶部分）
  const fan = new THREE.Shape(); fan.absarc(0, 0, 1.55, 0, PI, false); fan.lineTo(-1.55, 0);
  const fg = new THREE.ShapeGeometry(fan, 24);
  const fo = new THREE.Mesh(fg, mats.glassOutF1); fo.position.set(0, F[0] + 4.6 - 1.6 + 0.02, -0.28); g.add(fo);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.12, 0.14), mats.frame); bar.position.set(0, F[0] + 3.0, -0.3); g.add(bar);
  for (let i = 1; i < 6; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.5, 0.06), mats.frame); const a = PI * i / 6; r.position.set(Math.cos(a) * 0.78, F[0] + 3.0 + Math.sin(a) * 0.78, -0.3); r.rotation.z = a - PI / 2; g.add(r); }
  // 门楣上方的家徽（石刻盾牌底 + 徽章图）
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.2, 32, 1, false, 0, PI * 2), mats.trim); shield.rotation.x = PI / 2; shield.position.set(0, 8.6 - 1.6, 0.12); shield.scale.set(1, 1, 1.25);
  g.add(shield);
  const crestTex = loadTex('assets/works/crest-helbron-cedner.webp');
  const crest = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.62), new THREE.MeshStandardMaterial({ map: crestTex, transparent: true, roughness: 0.8, color: 0xe8dcc4, alphaTest: 0.1 }));
  crest.position.set(0, 7.0, 0.23); g.add(crest);
  // 门两侧壁灯（黑铁灯笼挂在支架上）
  for (const sx of [-1, 1]) {
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.6), mats.iron); br.position.set(sx * 2.75, 4.3, 0.3); g.add(br);
    ctx.models.place('R11', { pos: [sx * 2.75, 3.5, 0.55], scale: 1.4, group: g });
    const p = new THREE.Vector3(sx * 2.75, 3.85, 0.55);
    ctx.glows.add(p, 0.32, 0xffbe6a, 0); ctx.glows.add(p, 1.6, 0xffa850, 2);
    ctx.pool.add(p, { intensity: 5, distance: 9, zone: 'ext', flicker: 0.08 });
  }
}

// ── 螺旋楼梯：踏步、实心底座、中井栏杆、外侧栏杆、楼板圆洞栏杆、中井吊灯
function buildStair(ctx, mats) {
  const { phys, groups: G } = ctx, H = HELIX, TAU = PI * 2;
  const hs = A.helixStair(G.stair, { cx: H.cx, cz: H.cz, r0: H.r0, r1: H.r1, a0: H.a0, y0: F[0], rise: H.rise, turns: H.turns, n: 36, treadMat: mats.tread, stoneMat: mats.trimInt, solidUntil: PI });
  const P = (r, u, dy = 0) => new THREE.Vector3(H.cx + r * Math.cos(H.a0 + u), F[0] + u * H.rise / TAU + dy, H.cz + r * Math.sin(H.a0 + u));
  const hAt = (u) => F[0] + u * H.rise / TAU;
  // 栏杆曲线点（立杆底座 = 踏面高度，取每级中点让立杆落在踏面上）
  const railPts = (r, ua, ub) => { const pts = []; const n = Math.ceil((ub - ua) / 0.12); for (let i = 0; i <= n; i++) { const u = ua + (ub - ua) * i / n; const step = Math.floor(u / hs.dth); pts.push(P(r, u, (step + 1) * hs.dh - u * H.rise / TAU)); } return pts; };
  const smooth = (r, ua, ub) => { const pts = []; const n = Math.ceil((ub - ua) / 0.12); for (let i = 0; i <= n; i++) pts.push(P(r, ua + (ub - ua) * i / n, 0.1)); return pts; };
  // 内圈（中井）栏杆：全程
  A.balustrade(G.stair, smooth(H.r0 + 0.08, 0.05, H.turns * TAU - 0.02), { postMat: mats.iron, railMat: mats.walnut, height: 0.95, spacing: 0.16 });
  // 外圈栏杆：避开三个出入口
  const gap = 0.45;
  A.balustrade(G.stair, smooth(H.r1 - 0.08, gap, TAU - gap), { postMat: mats.iron, railMat: mats.walnut, height: 0.95, spacing: 0.16 });
  A.balustrade(G.stair, smooth(H.r1 - 0.08, TAU + gap, 2 * TAU - gap), { postMat: mats.iron, railMat: mats.walnut, height: 0.95, spacing: 0.16 });
  // 碰撞：内外栏杆做成一串短线段，高度跟着楼梯走
  const railCol = (r, ua, ub) => { const n = Math.ceil((ub - ua) / 0.1); for (let i = 0; i < n; i++) { const u0 = ua + (ub - ua) * i / n, u1 = ua + (ub - ua) * (i + 1) / n; const a = P(r, u0), b = P(r, u1); phys.seg(a.x, a.z, b.x, b.z, 0.08, hAt(Math.min(u0, u1)) - 0.25, hAt(Math.max(u0, u1)) + 1.1, 'rail'); } };
  railCol(H.r0 + 0.08, 0.05, H.turns * TAU);
  railCol(H.r1 - 0.08, gap, TAU - gap); railCol(H.r1 - 0.08, TAU + gap, 2 * TAU - gap);
  // 实心底座（北半圈）外壁与端面：一楼地面上的人碰得到
  { const n = 30; for (let i = 0; i < n; i++) { const u0 = gap + (PI - gap) * i / n, u1 = gap + (PI - gap) * (i + 1) / n; for (const r of [H.r0, H.r1]) { const a = P(r, u0), b = P(r, u1); phys.seg(a.x, a.z, b.x, b.z, 0.1, F[0] - 0.1, hAt(u1), 'wall'); } }
    const a = P(H.r0, PI), b = P(H.r1, PI); phys.seg(a.x, a.z, b.x, b.z, 0.12, F[0] - 0.1, hAt(PI) - 0.45, 'wall'); }
  // 楼板圆洞的护栏（二楼、三楼），出入口留缺口
  for (const k of [1, 2]) {
    const ua = k === 1 ? gap : 0.02, ub = TAU - gap; // 用相对 a0 的角度；三楼只在楼梯到达一侧留口
    const pts = []; const n = 120;
    for (let i = 0; i <= n; i++) { const u = ua + (ub - ua) * i / n; pts.push(new THREE.Vector3(H.cx + 3.95 * Math.cos(H.a0 + u), F[k], H.cz + 3.95 * Math.sin(H.a0 + u))); }
    A.balustrade(G.stair, pts, { postMat: mats.iron, railMat: mats.walnut, height: 1.0, spacing: 0.16 });
    for (let i = 0; i < n; i++) phys.seg(pts[i].x, pts[i].z, pts[i + 1].x, pts[i + 1].z, 0.08, F[k] - 0.2, F[k] + 1.1, 'rail');
  }
  // 楼梯起步的柱头
  const nw = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 1.2, 12), mats.trimInt); const p0 = P(H.r1 - 0.08, 0.02); nw.position.set(p0.x, F[0] + 0.6, p0.z); G.stair.add(nw);
  phys.circle(p0.x, p0.z, 0.16, F[0], F[0] + 1.2, 'rail');
  // 中井底部的地面拼花（罗盘）
  const rose = new THREE.Mesh(new THREE.CircleGeometry(H.r0 - 0.05, 48), new THREE.MeshStandardMaterial({ map: compassTex(), roughness: 0.3 }));
  rose.rotation.x = -PI / 2; rose.position.set(H.cx, F[0] + 0.008, H.cz); G.stair.add(rose);
  // 中井大吊灯（从顶层天花垂下）
  ctx.models.place('R01', { pos: [H.cx, 13.7, H.cz], scale: 1.45, group: G.stair });
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, C[2] - 15.8, 6), mats.brass); chain.position.set(H.cx, (C[2] + 15.8) / 2, H.cz); G.stair.add(chain);
  const cp = new THREE.Vector3(H.cx, 14.6, H.cz);
  ctx.glows.add(cp, 2.0, 0xffc27a, 2);
  ctx.pool.add(cp, { intensity: 30, distance: 22, zone: 'stair' });
  ctx.pool.add(new THREE.Vector3(H.cx, 4.5, H.cz), { intensity: 18, distance: 12, zone: 'stair' });
  ctx.inspect.push(inspectBox(ctx, 'object', 'R01', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(H.cx, 14.9, H.cz), new THREE.Vector3(2.2, 2.4, 2.2)), 'stair'));
}

function compassTex() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#e4dccb'; g.fillRect(0, 0, S, S);
  g.translate(S / 2, S / 2);
  for (const [r, col] of [[250, '#1f1a16'], [236, '#c9a45a'], [226, '#e4dccb'], [120, '#7a1f1c'], [108, '#e4dccb']]) { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, 6.3); g.fill(); }
  for (let k = 0; k < 16; k++) { g.save(); g.rotate(k * PI / 8); g.fillStyle = k % 2 ? '#2a2420' : '#7a1f1c'; g.beginPath(); g.moveTo(0, -(k % 4 ? 150 : 220)); g.lineTo(18, 0); g.lineTo(-18, 0); g.fill(); g.restore(); }
  g.fillStyle = '#c9a45a'; g.beginPath(); g.arc(0, 0, 22, 0, 6.3); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ── 院子
function buildYard(ctx, mats) {
  const { groups: G, models: M, phys, glows, pool } = ctx, g = G.ext;
  // 卵石地面与外围草地
  const cob = new THREE.Mesh(new THREE.PlaneGeometry(60, 38), mats.cobbles); cob.rotation.x = -PI / 2; cob.position.set(0, 0, 19);
  cob.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * (i % 2 ? 38 / 3 : 60 / 3); }); cob.receiveShadow = true; g.add(cob);
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), mats.grass); grass.rotation.x = -PI / 2; grass.position.y = -0.03; g.add(grass);
  // 正门台阶：6 级踏步 + 平台
  const steps = [];
  for (let i = 0; i < 5; i++) steps.push(new THREE.BoxGeometry(8, 0.15 * (5 - i), 0.5).translate(0, 0.075 * (5 - i), 1.2 + 0.25 + i * 0.5));
  steps.push(new THREE.BoxGeometry(8, 0.9, 1.25).translate(0, 0.45, 0.6));
  const st = new THREE.Mesh(_merge(steps), mats.trim); st.receiveShadow = true; st.castShadow = true; g.add(st);
  // 两侧石栏（台阶颊墙）+ 顶上的石花盆与球形修剪灌木
  for (const sx of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.5, 4.6), mats.stoneDark); cheek.position.set(sx * 4.3, 0.75, 2.2); g.add(cheek);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.12, 4.7), mats.trim); cap.position.set(sx * 4.3, 1.56, 2.2); g.add(cap);
    M.place('R10', { pos: [sx * 4.3, 1.62, 4.0], scale: 0.95, group: g });
    const topi = new THREE.Mesh(new THREE.SphereGeometry(0.55, 20, 14), mats.hedge); topi.position.set(sx * 4.3, 1.62 + 0.8 + 0.42, 4.0); g.add(topi);
    // 台阶边的落地风灯
    for (const [x, z] of [[sx * 3.6, 0.45], [sx * 4.9, 5.0]]) {
      const y = z < 1.2 ? F[0] : 0;
      M.many('N16', { pos: [x, y, z], scale: 1.7, group: g });
      const p = new THREE.Vector3(x, y + 0.36, z); glows.add(p, 0.16, 0xffc070, 0); glows.add(p.clone(), 0.12, 0xffc070, 0); glows.add(p, 0.9, 0xffa040, 2);
      pool.add(p, { intensity: 2.2, distance: 5, zone: 'ext', flicker: 0.15 });
      phys.circle(x, z, 0.22, y, y + 0.8);
    }
  }
  // 喷泉（三层水盘）+ 外围矮树篱圈
  const fx = -7, fz = 14, fs = 1.5;
  M.place('N09', { pos: [fx, 0, fz], scale: fs, group: g, phys, solid: 'circle', pad: 0.98, shadow: false });
  g.add(makeFountain(new THREE.Vector3(fx, 0, fz), [
    { y: 0.36 * fs, pool: 1.3 * fs },
    { y: 1.5 * fs, r: 0.62 * fs, pool: 0.58 * fs, fall: 0.64 * fs, drop: 1.14 * fs },
    { y: 1.98 * fs, r: 0.4 * fs, pool: 0.36 * fs, fall: 0.41 * fs, drop: 0.48 * fs, spout: 2.25 * fs },
  ]));
  const ringG = new THREE.Mesh(new THREE.TorusGeometry(3.1, 0.42, 10, 56), mats.hedge); ringG.rotation.x = PI / 2; ringG.position.set(fx, 0.3, fz); ringG.scale.set(1, 1, 1.4); g.add(ringG);
  const curb = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.12, 6, 64), mats.trim); curb.rotation.x = PI / 2; curb.position.set(fx, 0.08, fz); g.add(curb);
  phys.circle(fx, fz, 3.55, -0.5, 1.2, 'fountain');
  // 喷泉水下的暖色射灯
  for (let i = 0; i < 4; i++) { const a = i * PI / 2 + 0.4; glows.add(new THREE.Vector3(fx + Math.cos(a) * 1.6, 0.6, fz + Math.sin(a) * 1.6), 1.2, 0xffc070, 2); }
  pool.add(new THREE.Vector3(fx, 0.9, fz + 2.6), { intensity: 5, distance: 9, zone: 'ext' });
  ctx.inspect.push(inspectBox(ctx, 'object', 'N09', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(fx, 1.9, fz), new THREE.Vector3(4.5, 3.8, 4.5)), 'ext'));

  // 持罐女神像 + 方形石台
  const sxp = 8.6, szp = 4.6;
  const ped = new THREE.Group();
  for (const [w, h, y] of [[1.3, 0.25, 0], [1.0, 1.0, 0.25], [1.25, 0.18, 1.25]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats.trim); b.position.y = y + h / 2; ped.add(b); }
  ped.position.set(sxp, 0, szp); g.add(ped);
  phys.aabb(sxp - 0.65, szp - 0.65, sxp + 0.65, szp + 0.65, 0, 3.6, 'prop');
  M.place('N10', { pos: [sxp, 1.43, szp], scale: 1.1, rot: -0.35, group: g });
  ctx.inspect.push(inspectBox(ctx, 'object', 'N10', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(sxp, 2.4, szp), new THREE.Vector3(1.3, 2.4, 1.3)), 'ext'));
  pool.add(new THREE.Vector3(sxp + 0.8, 0.6, szp + 1.2), { intensity: 4, distance: 6, zone: 'ext' });
  glows.add(new THREE.Vector3(sxp, 0.3, szp + 0.9), 0.8, 0xffc070, 2);

  // 帐篷、地毯、餐桌椅、灯笼
  const tx = -20, tz = 11;
  M.place('N11', { pos: [tx, 0, tz], scale: 1.15, rot: 0.55, group: g, phys, solid: 'circle', pad: 0.55 });
  const tentGlow = new THREE.Vector3(tx, 1.2, tz); glows.add(tentGlow, 3.5, 0xffb060, 2);
  pool.add(tentGlow, { intensity: 10, distance: 9, zone: 'ext', flicker: 0.05 });
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 3.2), rugMat(3, 0, 1.5));
  rug.rotation.x = -PI / 2; rug.rotation.z = 0.2; rug.position.set(-14.5, 0.012, 15.5); g.add(rug);
  M.place('N14', { pos: [-14.5, 0, 15.5], rot: 0.2, group: g, phys, shadow: true, floorY: 0 });
  for (const [dx, dz, r] of [[-0.55, 0.75, PI], [0.55, 0.75, PI], [-0.55, -0.75, 0], [0.55, -0.75, 0]]) {
    const c = Math.cos(0.2), s = Math.sin(0.2);
    M.many('N13', { pos: [-14.5 + c * dx + s * dz, 0, 15.5 - s * dx + c * dz], rot: 0.2 + r + (dz > 0 ? 0 : 0), group: g, phys, shadow: true, floorY: 0 });
  }
  M.place('R08', { pos: [-14.5, 0.75, 15.5], scale: 0.8, group: g });
  for (const [dx, dz] of [[-0.45, 0.1], [0.5, -0.05]]) { const p = [-14.5 + dx, 0.75, 15.5 + dz]; M.many('N16', { pos: p, scale: 0.8, group: g }); glows.add(new THREE.Vector3(p[0], 0.92, p[2]), 0.1, 0xffc070, 0); glows.add(new THREE.Vector3(p[0], 0.92, p[2]), 0.6, 0xffa040, 2); }
  pool.add(new THREE.Vector3(-14.5, 1.4, 15.5), { intensity: 4, distance: 7, zone: 'ext', flicker: 0.1 });
  for (const [x, z] of [[-17.4, 13.4], [-11.8, 17.6], [-17.2, 17.8], [-12.2, 13.0], [-22.5, 13.8], [-18.4, 8.4]]) {
    M.many('N16', { pos: [x, 0, z], scale: 1.6, group: g }); const p = new THREE.Vector3(x, 0.34, z);
    glows.add(p, 0.15, 0xffc070, 0); glows.add(p, 1.0, 0xffa040, 2); phys.circle(x, z, 0.2, 0, 0.8);
  }
  // 树
  for (const [x, z, s, r] of [[-27, 3.5, 1.0, 0], [-27.5, 27, 1.1, 1.2], [26.5, 27, 1.05, 2.1], [27, 4, 0.95, 3], [-3, 34, 0.9, 0.7], [15, 33.5, 0.85, 4]]) {
    M.many('R09', { pos: [x, 0, z], scale: s, rot: r, group: g });
    phys.circle(x, z, 0.7 * s, 0, 6);
  }
  // 灯柱（铁杆 + 悬挂灯笼），沿着通往正门的路
  for (const [x, z] of [[-5.6, 9], [5.6, 9], [-5.6, 19], [5.6, 19], [-24, 19]]) {
    const post = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.08, 3.3, 8), mats.iron); pole.position.y = 1.65; post.add(pole);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.35, 8), mats.iron); base.position.y = 0.17; post.add(base);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.04, 0.04), mats.iron); arm.position.set(0.3, 3.2, 0); post.add(arm);
    post.position.set(x, 0, z); post.rotation.y = x > 0 ? PI : 0; g.add(post);
    const lx = x + (x > 0 ? -0.6 : 0.6);
    M.many('R11', { pos: [lx, 2.62, z], scale: 1.1, group: g });
    const p = new THREE.Vector3(lx, 2.92, z); glows.add(p, 0.25, 0xffbe6a, 0); glows.add(p, 1.6, 0xffa850, 2);
    pool.add(p, { intensity: 5, distance: 9, zone: 'ext', flicker: 0.06 });
    phys.circle(x, z, 0.18, 0, 3.4);
  }
  // 灯串：帐篷顶 → 灯柱 / 树
  stringLights(g, glows, [
    [new THREE.Vector3(tx, 3.9, tz), new THREE.Vector3(-5.6, 3.25, 9)],
    [new THREE.Vector3(tx, 3.9, tz), new THREE.Vector3(-25.5, 4.2, 25.5)],
    [new THREE.Vector3(tx, 3.9, tz), new THREE.Vector3(-25.8, 4.4, 4.8)],
    [new THREE.Vector3(-25.5, 4.2, 25.5), new THREE.Vector3(-5.6, 3.25, 19)],
  ], { sag: 0.7 });
  // 绣球：沿立面、院子边
  const bushes = [];
  for (const x of [-20, -17.5, -15, -12.5, -10, -7.2, 6.4, 11, 13.5, 16, 18.5, 21, 23]) bushes.push([x, 1.0]);
  for (const z of [7, 13, 19, 31]) { bushes.push([-28.6, z]); bushes.push([28.6, z]); }
  for (const x of [-18, -9, 9, 18]) bushes.push([x, 36.6]);
  bushes.push([7.2, 3.4], [10.1, 3.6], [-9, 20.5], [-5, 20.6]);
  for (const [x, z] of bushes) { const s = 0.9 + ((x * 7 + z * 3) % 5) / 12; M.many('N12', { pos: [x, 0, z], scale: s, rot: (x + z) % 6, group: g }); phys.circle(x, z, 0.42 * s, 0, 1); }
  // 院子外围树篱 + 南面铁门
  const hedgeBox = (x0, z0, x1, z1, h = 2.2) => { const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), mats.hedge); m.position.set((x0 + x1) / 2, h / 2, (z0 + z1) / 2); g.add(m); };
  hedgeBox(-30.8, -18, -29.4, 38); hedgeBox(29.4, -18, 30.8, 38); hedgeBox(-30.8, 37.6, -2.4, 39); hedgeBox(2.4, 37.6, 30.8, 39);
  for (const sx of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.2, 0.7), mats.trim); p.position.set(sx * 2.6, 1.6, 38.3); g.add(p); }
  const gate = []; for (let i = 0; i <= 24; i++) gate.push(new THREE.CylinderGeometry(0.02, 0.02, 2.6 + Math.sin(i / 24 * PI) * 0.5, 5).translate(-2.25 + i * 0.1875, 1.3 + Math.sin(i / 24 * PI) * 0.25, 38.3));
  gate.push(new THREE.BoxGeometry(4.5, 0.06, 0.06).translate(0, 0.4, 38.3), new THREE.BoxGeometry(4.5, 0.06, 0.06).translate(0, 2.1, 38.3));
  g.add(new THREE.Mesh(_merge(gate), mats.iron));
  // 立面上的常春藤
  for (const [x, w, h] of [[-20.6, 3, 9], [-11.25, 2.2, 6.5], [13.5, 2.6, 11], [22.8, 2.8, 14]]) { const iv = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mats.ivy); iv.position.set(x, h / 2, 0.05); g.add(iv); }
}

// ── 挂画：画框（R04 按比例拉伸）+ 画布 + 画灯 + 墙面洗光；登记可查看
function makeHanger(ctx, mats, loadTex) {
  const { models: M } = ctx;
  const fb = M.localBox('R04');
  const fw = fb.max.x - fb.min.x, fh = fb.max.y - fb.min.y, fd = fb.max.z - fb.min.z;
  const OPEN = 0.74; // 画框中间开口占外框的比例
  return function hang(key, { x, y, z, rot = 0, h = 1.2, group, zone, light = true }) {
    const [pw, ph] = IMG[key]; const ih = h, iw = h * pw / ph;
    const ow = iw / OPEN + 0.06, oh = ih / OPEN + 0.06;
    const sx = ow / fw, sy = oh / fh;
    const c = Math.cos(rot), s = Math.sin(rot);
    const at = (lx, ly, lz) => [x + c * lx + s * lz, y + ly, z - s * lx + c * lz];
    // 画框贴墙：框背面 = 墙面
    const zf = -fb.min.z * 1.0;
    M.many('R04', { pos: at(0, -oh / 2 - fb.min.y * sy, zf), rot, scale: [sx, sy, 1], group });
    const tex = loadTex(`assets/works/${key}.webp`);
    const cm = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.75, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.22 });
    const cv = new THREE.Mesh(new THREE.PlaneGeometry(iw * 1.04, ih * 1.04), cm);
    cv.position.set(...at(0, 0, zf + fb.min.z + fd * 0.35)); cv.rotation.y = rot; group.add(cv);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(ow * 0.96, oh * 0.96), mats.canvasBack); back.position.set(...at(0, 0, 0.012)); back.rotation.y = rot; group.add(back);
    if (light) {
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.min(0.8, ow * 0.6), 8), mats.brass);
      lamp.rotation.z = PI / 2; lamp.rotation.y = rot; lamp.position.set(...at(0, oh / 2 + 0.12, 0.2)); group.add(lamp);
      const armL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.2), mats.brass); armL.position.set(...at(0, oh / 2 + 0.12, 0.1)); armL.rotation.y = rot; group.add(armL);
      ctx.glows.add(new THREE.Vector3(...at(0, oh / 2 + 0.08, 0.22)), 0.35, 0xffd9a0, 1);
      const wash = new THREE.Mesh(new THREE.PlaneGeometry(ow * 1.5, oh * 1.25), new THREE.MeshBasicMaterial({ map: T.radial(), color: 0xffcf96, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending }));
      wash.position.set(...at(0, oh * 0.12, 0.02)); wash.rotation.y = rot; group.add(wash);
    }
    const kind = key.startsWith('art') ? 'art' : 'work';
    const box = new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(...at(0, 0, 0.1)), new THREE.Vector3(Math.abs(c) * ow + Math.abs(s) * 0.3, oh, Math.abs(s) * ow + Math.abs(c) * 0.3));
    ctx.inspect.push(inspectBox(ctx, kind, key, box, zone, { facing: new THREE.Vector3(s, 0, c) }));
    return { ow, oh };
  };
}

// 可查看对象（不可见的拾取盒）
export function inspectBox(ctx, type, key, box, zone, extra = {}) {
  // X-A04 = 新生成的星盘（文字在 A04）；旧包的 A04 是烛台（文字在 O_A04）；A06 同理（新：怀表，旧：炉灶 → 仍用 A06 文字给炉灶）
  let model = null;
  if (type === 'object' && key.startsWith('X-')) { model = key; if (!OBJECTS[key]) key = key.slice(2); }
  else if (type === 'object' && key === 'A04') { model = 'A04'; key = 'O_A04'; }
  const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const m = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), new THREE.MeshBasicMaterial({ visible: false }));
  m.position.copy(c); ctx.scene.add(m); m.updateMatrixWorld();
  const data = type === 'object' ? OBJECTS[key] : type === 'art' ? ART[key] : WORKS[key];
  return { type, key, mesh: m, center: c, zone, data, ...(model ? { model3d: model } : {}), ...extra };
}

// 黑色大理石胸像展台
function pedestal(g, phys, x, y, z, mats) {
  for (const [w, h, yy] of [[0.62, 0.12, 0], [0.46, 0.9, 0.12], [0.58, 0.1, 1.02]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, w), mats.marbleDark); b.position.set(x, y + yy + h / 2, z); g.add(b); }
  phys.aabb(x - 0.31, z - 0.31, x + 0.31, z + 0.31, y, y + 1.8, 'prop');
  return y + 1.12;
}
export function bust(ctx, mats, g, zone, x, y, z, rot) {
  const top = pedestal(g, ctx.phys, x, y, z, mats);
  ctx.models.many('R05', { pos: [x, top, z], rot, scale: 0.95, group: g });
  ctx.inspect.push(inspectBox(ctx, 'object', 'R05', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y + 1.4, z), new THREE.Vector3(0.8, 1.4, 0.8)), zone));
}
// 地毯材质：流苏用 alphaTest 镂空，绒面用 bump
function rugMat(seed, pal, aspect, extra = {}) {
  const r = T.persianRug(seed, pal, aspect);
  return new THREE.MeshStandardMaterial({ map: r.map, bumpMap: r.bump, bumpScale: 1.5, roughness: 1, alphaTest: 0.5, ...extra });
}
function rugAt(g, x, y, z, w, d, seed, pal, rot = 0) {
  const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), rugMat(seed, pal, Math.round(w / d * 2) / 2, { polygonOffset: true, polygonOffsetFactor: -1 }));
  r.rotation.x = -PI / 2; r.rotation.z = rot; r.position.set(x, y + 0.008, z); r.receiveShadow = true; g.add(r);
}
// 台灯（放在桌面上）+ 光
function lamp(ctx, g, zone, x, y, z, I = 5) {
  ctx.models.many('N04', { pos: [x, y, z], group: g });
  const p = new THREE.Vector3(x, y + 0.5, z);
  ctx.glows.add(p, 0.5, 0xffd49a, 1); ctx.glows.add(p, 1.4, 0xffb868, 2);
  ctx.pool.add(p, { intensity: I, distance: 7, zone });
}
function candelabra(ctx, g, zone, x, y, z, rot = 0) {
  ctx.models.many('R12', { pos: [x, y, z], rot, group: g });
  // 五支蜡烛的烛火位置（按模型比例估计）
  const c = Math.cos(rot), s = Math.sin(rot);
  for (const [dx, dy] of [[0, 0.64], [-0.085, 0.56], [0.085, 0.56], [-0.06, 0.5], [0.06, 0.5]]) ctx.glows.add(new THREE.Vector3(x + c * dx, y + dy, z - s * dx), 0.05, 0xffb050, 0);
  ctx.glows.add(new THREE.Vector3(x, y + 0.58, z), 0.7, 0xffa040, 2);
  ctx.pool.add(new THREE.Vector3(x, y + 0.7, z), { intensity: 2, distance: 4, zone, flicker: 0.2 });
}
function chandelier(ctx, g, zone, x, ceilY, z, s) {
  const H = 1.455 * s;
  ctx.models.many('R01', { pos: [x, ceilY - 0.55 - H, z], scale: s, group: g });
  const ch = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 6), ctx.mats.brass); ch.position.set(x, ceilY - 0.3, z); g.add(ch);
  const p = new THREE.Vector3(x, ceilY - 0.55 - H * 0.45, z);
  ctx.glows.add(p, 1.5 * s, 0xffc27a, 2); ctx.glows.add(p, 0.55 * s, 0xffe0b0, 1);
  ctx.pool.add(p, { intensity: 16 * s, distance: 15, zone });
  floorDecal(g, x, ceilY - 6 < 0 ? 0 : (zone === 'f1' ? F[0] : zone === 'f2' ? F[1] : F[2]), z, 7 * s, 7 * s, 'glow', 0xffc48a, 0.18);
}
function curtains(ctx, g, line, us, ws, y0, wh) {
  // line: 墙内表面所在线（从 a 到 b），us: 窗中心 u，室内一侧的法线方向 = -n
  const [x0, z0, x1, z1] = line, L = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / L, uz = (z1 - z0) / L;
  const nx = -uz, nz = ux; // 墙的外法线
  const rot = Math.atan2(-nx, -nz); // 窗帘正面（+z）朝室内
  for (const u of us) {
    const h = wh + 0.55, sY = h / 4.261, sX = (ws + 0.9) / 4.221;
    const x = x0 + ux * u - nx * 0.42, z = z0 + uz * u - nz * 0.42;
    ctx.models.many('R06', { pos: [x, y0, z], rot, scale: [sX, sY, 0.42], group: g, phys: ctx.phys, pad: 0.95 });
  }
}

// ════════ 一楼：大厅 ════════
function buildF1(ctx, mats, hang) {
  const { groups: G, models: M, phys } = ctx, g = G.f1, y = F[0], z1 = 'f1';
  const S = (id, x, z, rot = 0, o = {}) => M.many(id, { pos: [x, o.y ?? y, z], rot, group: g, phys, shadow: o.shadow !== false, floorY: y, ...o });
  // 壁炉：烟囱墙（同墙面丝绸）+ 白色雕像级大理石壁炉架（亚当式：爱奥尼小柱、中央浮雕板、黑色大理石炉膛边）+ 铸铁炉膛 + 火
  chimneypiece(ctx, g, -5, y, -14.7, { zone: z1, breastMat: mats.wp1, breastDepth: 0.7, breastW: 4.8, breastH: C[0] - y });
  phys.aabb(-7.4, -15.4, -2.6, -14.7, y, C[0], 'wall');
  phys.aabb(-6.35, -14.75, -3.65, -13.85, y, y + 1.75, 'wall');
  g.add(makeFire(new THREE.Vector3(-5, y + 0.12, -14.52), 0.62, 1));
  ctx.pool.add(new THREE.Vector3(-5, y + 0.7, -13.7), { color: 0xff8a3a, intensity: 13, distance: 9, zone: z1, flicker: 0.35 });
  ctx.glows.add(new THREE.Vector3(-5, y + 0.4, -14.35), 1.0, 0xff7a30, 2);
  floorDecal(g, -5, y, -13.0, 3.6, 2.6, 'glow', 0xff9a50, 0.18);
  ctx.inspect.push(inspectBox(ctx, 'object', 'CHIMNEY', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-5, y + 1.0, -14.45), new THREE.Vector3(2.9, 2.0, 0.8)), z1));
  hang('art-vanitas', { x: -5, y: y + 3.75, z: -14.7, h: 1.35, group: g, zone: z1 });
  // 壁炉两侧餐边柜 + 台灯、烛台、桌花 + 上方挂画
  for (const [x, art] of [[-11, 'art-heirlooms'], [1, 'art-roses']]) {
    S('R07', x, -15.03);
    lamp(ctx, g, z1, x - 0.5, y + 1.21, -15.05);
    M.many('R08', { pos: [x + 0.45, y + 1.21, -15.05], scale: 0.9, group: g });
    hang(art, { x, y: y + 3.5, z: -15.4, h: 1.15, group: g, zone: z1 });
  }
  candelabra(ctx, g, z1, -6.1, y + 1.665, -14.47);
  candelabra(ctx, g, z1, -3.9, y + 1.665, -14.47);
  // 中央圆桌 + 桌花 + 三张绿绒扶手椅 + 大地毯 + 主吊灯
  rugAt(g, -4.8, y, -7.6, 7, 4.6, 1, 0);
  S('N03', -4.8, -7.6, 0, { solid: 'circle', pad: 0.95 });
  M.many('R08', { pos: [-4.8, y + 0.78, -7.6], group: g });
  for (const a of [0.3, 2.4, 4.4]) S('N01', -4.8 + Math.sin(a) * 1.45, -7.6 + Math.cos(a) * 1.45, a + PI);
  chandelier(ctx, g, z1, -4.8, C[0], -7.6, 1.45);
  chandelier(ctx, g, z1, -15.5, C[0], -8, 1.0);
  chandelier(ctx, g, z1, 5.5, C[0], -8, 1.0);
  // 壁炉前两张扶手椅 + 边桌
  S('N01', -7.3, -11.6, PI - 0.5); S('N01', -2.7, -11.6, PI + 0.5);
  S('R13', -5, -11.3); candelabra(ctx, g, z1, -5, y + 0.65, -11.3);
  // 西窗：扶手椅、边桌、胸像、地球仪
  S('N01', -19.9, -5.6, PI / 2 + 0.25); S('N01', -19.9, -10.4, PI / 2 - 0.25); S('R13', -20.2, -8); lamp(ctx, g, z1, -20.2, y + 0.65, -8, 4);
  rugAt(g, -18.6, y, -8, 3.6, 5.6, 2, 1, PI / 2);
  bust(ctx, mats, g, z1, -20.75, y, -1.7, PI / 2);
  bust(ctx, mats, g, z1, -20.75, y, -13.9, PI / 2);
  S('N15', -17.6, -13.6, 0.6, { solid: 'circle', pad: 0.8 });
  ctx.inspect.push(inspectBox(ctx, 'object', 'N15', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(-17.6, y + 0.7, -13.6), new THREE.Vector3(1.1, 1.4, 1.1)), z1));
  // 书桌（前左）+ 台灯 + 椅
  S('R03', -14.5, -2.9, -PI / 2, { scale: 0.56 });
  lamp(ctx, g, z1, -15.2, y + 0.78, -2.8, 4);
  S('N01', -14.3, -4.3, PI);
  // 右侧：皮沙发、两张扶手椅、茶几、边桌台灯、地毯
  rugAt(g, 5.5, y, -11.2, 5.6, 4.2, 3, 0);
  S('N02', 5.5, -13.6, 0);
  S('N01', 4.1, -9.3, PI - 0.35); S('N01', 6.9, -9.3, PI + 0.35);
  coffeeTable(ctx, mats, g, 5.5, y, -11.4);
  S('R13', 3.6, -13.9); lamp(ctx, g, z1, 3.6, y + 0.65, -13.9, 4);
  S('R13', 7.4, -13.9); lamp(ctx, g, z1, 7.4, y + 0.65, -13.9, 4);
  // 隔墙上的书柜 + 拱门旁胸像 + 书柜上方挂画
  for (const z of [-14.35, -12.5, -3.5, -1.65]) S('R02', 11.42, z, -PI / 2, { shadow: false });
  hang('art-musicroom', { x: 11.8, y: y + 4.9, z: -13.4, rot: -PI / 2, h: 1.3, group: g, zone: z1 });
  hang('art-nocturne', { x: 11.8, y: y + 4.9, z: -2.6, rot: -PI / 2, h: 1.0, group: g, zone: z1 });
  bust(ctx, mats, g, z1, 11.0, y, -4.95, -PI / 2);
  bust(ctx, mats, g, z1, 11.0, y, -11.05, -PI / 2);
  // 窗帘
  curtains(ctx, g, [-22, -0.6, 12, -0.6], [-18, -13.5, -9, -4.5, 4.5, 9].map((x) => x + 22), 2.2, y, 5.8 - y);
  curtains(ctx, g, [12, -15.4, -22, -15.4], [-16, 8.5].map((x) => 12 - x), 2.2, y, 5.8 - y);
  curtains(ctx, g, [-21.4, -15.4, -21.4, -0.6], [-12, -8, -4].map((z) => z + 15.4), 2.2, y, 5.8 - y);
  // 门口导览牌（画架）
  // 导览牌：门内右侧，正面朝向大门，一进门就能看到
  guideEasel(ctx, mats, g, 3.3, y, -3.3, Math.atan2(0 - 3.3, -0.6 + 3.3));
}

function coffeeTable(ctx, mats, g, x, y, z) {
  const t = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.07, 0.75), mats.walnut); top.position.y = 0.43; t.add(top);
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.3, 0.66), mats.walnutDark); body.position.y = 0.25; t.add(body);
  for (const [dx, dz] of [[-0.55, -0.3], [0.55, -0.3], [-0.55, 0.3], [0.55, 0.3]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.07), mats.walnutDark); l.position.set(dx, 0.06, dz); t.add(l); }
  const books = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.26), new THREE.MeshStandardMaterial({ map: T.bookSpines().map, roughness: 0.8 })); books.position.set(-0.3, 0.5, 0); books.rotation.y = 0.2; t.add(books);
  t.position.set(x, y, z); g.add(t);
  ctx.phys.aabb(x - 0.65, z - 0.38, x + 0.65, z + 0.38, y, y + 0.5, 'prop');
  floorDecal(g, x, y, z, 1.7, 1.0, 'shadow', 0, 0.45);
}

function guideEasel(ctx, mats, g, x, y, z, rot) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 1024; const k = c.getContext('2d');
  k.fillStyle = '#efe6d2'; k.fillRect(0, 0, 768, 1024);
  k.strokeStyle = '#8a6a3a'; k.lineWidth = 6; k.strokeRect(30, 30, 708, 964); k.lineWidth = 2; k.strokeRect(44, 44, 680, 936);
  k.fillStyle = '#3a2418'; k.textAlign = 'center';
  k.font = 'italic 62px "Libre Caslon Text","Times New Roman",serif'; k.fillText('PinkHighland', 384, 160);
  k.font = 'italic 36px "Cormorant Garamond", Georgia, serif'; k.fillText('A Guide to the Manor', 384, 220);
  k.fillRect(284, 250, 200, 2);
  const rows = [['Floor 1', 'Great Hall · Fireplace · Paintings'], ['', 'The right-hand arch leads to the stairs'], ['Floor 2', 'The Long Gallery'], ['', 'Objects & drawings by Helbron Cedner'], ['Floor 3', 'Library & Watchmaker\'s Room'], ['', 'Brass armillary · Antiques'], ['Below', 'Workshop · steps north of the Stair Hall'], ['Outside', 'Fountain · Pavilion · Statue']];
  let yy = 300;
  for (const [a, b] of rows) { k.textAlign = 'left'; k.font = 'italic 30px "Cormorant Garamond", Georgia, serif'; k.fillStyle = '#7a1f1c'; k.fillText(a, 96, yy, 120); k.font = '29px "Cormorant Garamond", Georgia, serif'; k.fillStyle = '#3a2418'; k.fillText(b, 230, yy, 470); yy += a ? 62 : 72; }
  k.textAlign = 'center'; k.font = '24px "Cormorant Garamond", Georgia, serif'; k.fillStyle = '#6a5040';
  k.fillText('Approach a painting or object, aim at it, then click or press E', 384, 900, 680); k.fillText('Press M for the catalogue and floor guide', 384, 940, 680);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ctx.aniso || 4;
  const e = new THREE.Group();
  const board = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 }));
  board.position.set(0, 1.45, 0.075); board.rotation.x = -0.12; e.add(board);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.28, 0.04), mats.gold); fr.position.set(0, 1.45, 0.03); fr.rotation.x = -0.12; e.add(fr);
  for (const [dx, rz] of [[-0.35, 0.12], [0.35, -0.12]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.0, 0.05), mats.walnut); l.position.set(dx, 1.0, 0.1); l.rotation.set(-0.12, 0, rz); e.add(l); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.9, 0.05), mats.walnut); back.position.set(0, 0.95, -0.25); back.rotation.x = 0.25; e.add(back);
  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.04, 0.1), mats.walnut); ledge.position.set(0, 0.84, 0.12); e.add(ledge);
  e.position.set(x, y, z); e.rotation.y = rot; g.add(e);
  ctx.phys.circle(x, z, 0.45, y, y + 2.1, 'prop');
  floorDecal(g, x, y, z, 1.1, 0.9, 'shadow', 0, 0.4, rot);
}

// ════════ 二楼：长廊画廊 ════════
function buildF2(ctx, mats, hang) {
  const { groups: G, models: M, phys } = ctx, g = G.f2, y = F[1], z2 = 'f2';
  const S = (id, x, z, rot = 0, o = {}) => M.many(id, { pos: [x, o.y ?? y, z], rot, group: g, phys, shadow: o.shadow !== false, floorY: y, ...o });
  const hy = y + 2.45;
  // 东厅北墙：六件成品
  [['work-gem-necklace', 10], ['work-dagger-pendant-gold', 7], ['work-mop-pendant', 4], ['work-dagger-necklace', 1], ['work-earstud-opener', -2], ['work-opener-65', -5]]
    .forEach(([k, x]) => hang(k, { x, y: hy, z: -15.4, h: 1.45, group: g, zone: z2 }));
  // 西厅北墙：成品与手稿
  [['work-amethyst-opener', -10.6], ['obj-amethyst', -13.5], ['work-braided-opener', -16.4], ['work-jewelled-opener', -19.4]]
    .forEach(([k, x]) => hang(k, { x, y: hy, z: -15.4, h: 1.45, group: g, zone: z2 }));
  // 拱墙西面：两张大手稿
  hang('obj-moonblade', { x: -6.95, y: hy, z: -3.3, rot: -PI / 2, h: 1.6, group: g, zone: z2 });
  hang('obj-stell', { x: -6.95, y: hy, z: -12.7, rot: -PI / 2, h: 1.6, group: g, zone: z2 });
  // 拱墙东面：家徽与展览说明
  introPanel(ctx, mats, g, -6.55, hy, -3.3, PI / 2, z2);
  hang('crest-helbron-cedner', { x: -6.55, y: hy, z: -12.7, rot: PI / 2, h: 1.1, group: g, zone: z2, light: true });
  // 展柜（中轴线）
  ctx.cases = [];
  for (const [x, items] of [[7.6, ['work-gem-necklace', 'work-mop-pendant']], [2.6, ['work-dagger-pendant-gold', 'work-dagger-necklace']], [-2.9, ['work-earstud-opener', 'work-opener-65']], [-13.2, ['work-amethyst-opener', 'work-braided-opener']], [-18.2, ['work-jewelled-opener']]]) {
    S('N07', x, -8, 0, { scale: 1.15, pad: 0.98 });
    const c = { x, y, z: -8, top: y + 0.42 * 1.15 + 0.02, items, group: g };
    ctx.cases.push(c);
    ctx.pool.add(new THREE.Vector3(x, y + 2.2, -8), { intensity: 3, distance: 4, zone: z2 });
  }
  // 长凳
  S('N06', 5.1, -11.7); S('N06', -0.4, -11.7); S('N06', -15.7, -11.7);
  // 南侧窗间：胸像、边桌台灯
  for (const x of [-15.75, -2.25, 6.75]) bust(ctx, mats, g, z2, x, y, -1.3, PI);
  for (const x of [-11.25, 2.25]) { S('R13', x, -1.25); lamp(ctx, g, z2, x, y + 0.65, -1.25, 4); }
  // 西端：两把扶手椅 + 边桌烛台
  S('N01', -20.4, -6.2, PI / 2); S('N01', -20.4, -9.8, PI / 2); S('R13', -20.6, -8); candelabra(ctx, g, z2, -20.6, y + 0.65, -8);
  // 东端：靠近楼梯口的餐边柜
  S('R07', 11.42, -13.4, -PI / 2); M.many('R08', { pos: [11.42, y + 1.21, -13.0], scale: 0.85, group: g }); lamp(ctx, g, z2, 11.42, y + 1.21, -13.85, 4);
  // 地毯、吊灯、窗帘
  rugAt(g, 2.4, y, -8, 10.5, 3.6, 4, 1); rugAt(g, -15.6, y, -8, 7, 3.4, 5, 0);
  chandelier(ctx, g, z2, 2.2, C[1], -8, 1.2); chandelier(ctx, g, z2, -14.6, C[1], -8, 1.15);
  curtains(ctx, g, [-22, -0.6, 12, -0.6], [-18, -13.5, -9, -4.5, 0, 4.5, 9].map((x) => x + 22), 2.0, y, 0.8 + 3.6 + 0.1);
  curtains(ctx, g, [-21.4, -15.4, -21.4, -0.6], [-12, -8, -4].map((z) => z + 15.4), 2.0, y, 4.5);
}

function introPanel(ctx, mats, g, x, y, z, rot, zone) {
  const c = document.createElement('canvas'); c.width = 900; c.height = 1200; const k = c.getContext('2d');
  k.fillStyle = '#21170f'; k.fillRect(0, 0, 900, 1200);
  k.strokeStyle = '#b48a43'; k.lineWidth = 4; k.strokeRect(40, 40, 820, 1120);
  k.textAlign = 'center'; k.fillStyle = '#d9c08a';
  k.font = 'italic 60px "Libre Caslon Text","Times New Roman",serif'; k.fillText('Objects by', 450, 190); k.fillText('Helbron Cedner', 450, 270);
  k.font = '42px "Cormorant Garamond", Georgia, serif'; k.fillStyle = '#efe3cb'; k.fillText('Objects & Drawings', 450, 350);
  k.fillStyle = '#b48a43'; k.fillRect(370, 385, 160, 2);
  k.font = '31px "Cormorant Garamond", Georgia, serif'; k.fillStyle = '#e6d8bd'; k.textAlign = 'left';
  const lines = ['Letter openers, daggers, pendants and necklaces.', 'Each piece begins as a 1:1 drawing;', 'once made, it is kept with its drawing.', '', 'Materials: stone, ebony, rosewood,', 'mother-of-pearl, silver and gems. Some parts', 'come from antique knives in the collection.', '', 'On the walls: photographs of pieces and drawings.', 'In the glass cases: 3D pieces rebuilt from photos.'];
  let yy = 460; for (const l of lines) { k.fillText(l, 110, yy, 680); yy += 52; }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ctx.aniso || 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.35, 1.8), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3 }));
  const cr = Math.cos(rot), sr = Math.sin(rot);
  m.position.set(x + sr * 0.05, y, z + cr * 0.05); m.rotation.y = rot; g.add(m); // 比金框前表面（0.03）再前 2cm，不共面
  const fr = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.9, 0.04), mats.gold); fr.position.set(x + sr * 0.01, y, z + cr * 0.01); fr.rotation.y = rot; g.add(fr);
  ctx.inspect.push(inspectBox(ctx, 'intro', 'intro', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y, z), new THREE.Vector3(0.3 + Math.abs(cr) * 1.4, 1.9, 0.3 + Math.abs(sr) * 1.4)), zone, { data: { title: 'Objects & Drawings by Helbron Cedner', en: 'Objects by Helbron Cedner', kind: 'Exhibition note', text: lines.filter(Boolean).join(' ') } }));
}

// ════════ 三楼：书房与制表室 ════════
function buildF3(ctx, mats, hang, loadTex) {
  const { groups: G, models: M, phys } = ctx, g = G.f3, y = F[2], z3 = 'f3';
  const S = (id, x, z, rot = 0, o = {}) => M.many(id, { pos: [x, o.y ?? y, z], rot, group: g, phys, shadow: o.shadow !== false, floorY: y, ...o });
  // 黑框玻璃隔断：沿 z=-10.2（x -4..11.8，门洞 x 0.4..1.8）与 x=-4（z -15.4..-10.2）
  const gz = -10.2, gx = -4, top = C[2] - 0.35;
  const frameGeo = [], glassGeo = [];
  const pane = (ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.3)), ux = (bx - ax) / L, uz = (bz - az) / L, rot = Math.atan2(-uz, ux);
    for (let i = 0; i < n; i++) {
      const cx = ax + ux * (L * (i + 0.5) / n), cz = az + uz * (L * (i + 0.5) / n);
      glassGeo.push(new THREE.PlaneGeometry(L / n - 0.06, top - y - 0.12).rotateY(rot).translate(cx, (y + top) / 2, cz));
      const px = ax + ux * (L * i / n), pz = az + uz * (L * i / n);
      frameGeo.push(new THREE.BoxGeometry(0.07, top - y, 0.07).translate(px, (y + top) / 2, pz));
    }
    frameGeo.push(new THREE.BoxGeometry(0.07, top - y, 0.07).translate(bx, (y + top) / 2, bz));
    for (const yy of [y + 0.04, y + 2.6, top - 0.03]) frameGeo.push(new THREE.BoxGeometry(L, 0.07, 0.07).rotateY(rot).translate((ax + bx) / 2, yy, (az + bz) / 2));
    phys.seg(ax, az, bx, bz, 0.12, y, top, 'wall');
  };
  pane(gx, gz, 0.4, gz); pane(1.8, gz, 11.8, gz); pane(gx, -15.4, gx, gz);
  // 门洞上方的横楣
  // （原来这里是一整块铁板，把门上的玻璃亮子挡成了黑块）改成门楣横档 + 顶档 + 中竖档
  for (const yy of [y + 2.6, top - 0.03]) frameGeo.push(new THREE.BoxGeometry(1.4, 0.07, 0.07).translate(1.1, yy, gz));
  frameGeo.push(new THREE.BoxGeometry(0.05, top - y - 2.6, 0.05).translate(1.1, (y + 2.6 + top) / 2, gz));
  glassGeo.push(new THREE.PlaneGeometry(1.34, top - y - 2.7).translate(1.1, (y + 2.65 + top) / 2, gz));
  g.add(new THREE.Mesh(_merge(frameGeo), mats.iron));
  const gm = new THREE.Mesh(_merge(glassGeo), mats.clearGlass); gm.renderOrder = 3; g.add(gm);
  // 玻璃门（开着一扇）：铁框 + 玻璃，铰链在 x=1.8
  const door = new THREE.Group();
  for (const [ex, ey, ew, eh] of [[0.68, 0.04, 1.36, 0.06], [0.68, 2.51, 1.36, 0.06], [0.03, 1.275, 0.06, 2.55], [1.33, 1.275, 0.06, 2.55]]) { const e = new THREE.Mesh(new THREE.BoxGeometry(ew, eh, 0.06), mats.iron); e.position.set(ex, ey, 0); door.add(e); }
  const dg = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 2.4), mats.clearGlass); dg.position.set(0.68, 1.275, 0); dg.renderOrder = 3; door.add(dg);
  const dr = 2.0; door.position.set(1.8, y, gz); door.rotation.y = dr; g.add(door);
  phys.seg(1.8, gz, 1.8 + Math.cos(dr) * 1.36, gz - Math.sin(dr) * 1.36, 0.1, y, y + 2.6, 'prop');
  // 制表工作台（长桌 + 抽屉 + 工具）
  workbench(ctx, mats, g, 5.0, y, -14.8);
  workshopInstruments(ctx, mats, g, y, z3);
  stool(ctx, mats, g, 4.4, y, -13.9); stool(ctx, mats, g, 6.4, y, -13.8);
  // 机械天文仪：木座 + 玻璃罩
  const px = 9.9, pz = -11.6;
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.95, 0.8), mats.walnut); base.position.set(px, y + 0.475, pz); g.add(base);
  const capb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.9), mats.walnutDark); capb.position.set(px, y + 0.98, pz); g.add(capb);
  phys.aabb(px - 0.45, pz - 0.45, px + 0.45, pz + 0.45, y, y + 2, 'prop');
  M.place('N08', { pos: [px, y + 1.01, pz], scale: 0.95, group: g });
  const dome = new THREE.Group();
  dome.add(new THREE.Mesh(new THREE.CylinderGeometry(0.44, 0.44, 0.55, 40, 1, true), mats.clearGlass));
  const hemi = new THREE.Mesh(new THREE.SphereGeometry(0.44, 40, 12, 0, PI * 2, 0, PI / 2), mats.clearGlass); hemi.position.y = 0.275; dome.add(hemi);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.445, 0.02, 6, 40), mats.brass); ring.rotation.x = PI / 2; ring.position.y = -0.27; dome.add(ring);
  dome.position.set(px, y + 1.01 + 0.275, pz); dome.children.forEach((c) => (c.renderOrder = 4)); g.add(dome);
  ctx.pool.add(new THREE.Vector3(px - 0.6, y + 2.6, pz + 0.8), { intensity: 6, distance: 5, zone: z3 });
  ctx.glows.add(new THREE.Vector3(px, y + 1.4, pz), 1.4, 0xffd9a0, 2);
  ctx.inspect.push(inspectBox(ctx, 'object', 'N08', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(px, y + 1.35, pz), new THREE.Vector3(1.0, 0.9, 1.0)), z3));
  // 挂钟（指针实时走）
  ctx.clock = wallClock(ctx, mats, g, 11.72, y + 3.0, -12.9, -PI / 2);
  ctx.inspect.push(inspectBox(ctx, 'object', 'CLOCK', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(11.6, y + 3.0, -12.9), new THREE.Vector3(0.4, 1.0, 1.0)), z3));
  // 制表室里的书柜与边桌
  S('R02', -2.95, -15.0, 0, { shadow: false }); S('R02', -1.1, -15.0, 0, { shadow: false });
  S('R13', 11.1, -14.8);
  skeletonClock(ctx, mats, g, 11.1, y + 0.65, -14.8, z3);
  studyDesk(ctx, mats, g, y, z3);
  // 书房：西侧会客区
  rugAt(g, -15, y, -5, 6.4, 4.4, 6, 2);
  S('N02', -15, -2.35, PI);
  S('N01', -17.75, -5.4, PI / 2 + 0.2); S('N01', -12.25, -5.4, -PI / 2 - 0.2);
  coffeeTable(ctx, mats, g, -15, y, -4.7);
  S('R13', -16.95, -1.75); lamp(ctx, g, z3, -16.95, y + 0.65, -1.75, 4);
  S('R13', -13.05, -1.75); lamp(ctx, g, z3, -13.05, y + 0.65, -1.75, 4);
  // 中央圆桌 + 桌花
  rugAt(g, -6, y, -6, 4.6, 3.6, 7, 0);
  S('N03', -6, -6, 0.3, { solid: 'circle', pad: 0.95 }); M.many('R08', { pos: [-6, y + 0.78, -6], group: g });
  // 书桌（窗下）+ 椅 + 台灯 + 地球仪
  S('R03', -19.7, -9.4, 0, { scale: 0.56 }); S('N01', -18.5, -9.4, -PI / 2);
  lamp(ctx, g, z3, -19.8, y + 0.78, -10.2, 4);
  S('N15', -19.6, -13.9, 1.2, { solid: 'circle', pad: 0.8 });
  // 北墙书柜（-21 ~ -4.6）
  for (let i = 0; i < 9; i++) S('R02', -20.4 + i * 1.84, -15.0, 0, { shadow: false });
  // 胸像
  bust(ctx, mats, g, z3, -3.3, y, -9.4, PI / 4 + PI);
  // 挂画：南墙窗间、西墙窗间、隔墙南段
  hang('obj-dream', { x: -6.75, y: y + 2.6, z: -0.6, rot: PI, h: 1.2, group: g, zone: z3 });
  hang('obj-knives', { x: -2.25, y: y + 2.6, z: -0.6, rot: PI, h: 1.3, group: g, zone: z3 });
  hang('obj-table', { x: 2.25, y: y + 2.6, z: -0.6, rot: PI, h: 0.95, group: g, zone: z3 });
  hang('art-candlelight', { x: 6.75, y: y + 2.6, z: -0.6, rot: PI, h: 1.3, group: g, zone: z3 });
  hang('obj-padauk', { x: -21.4, y: y + 2.6, z: -6, rot: PI / 2, h: 1.2, group: g, zone: z3 });
  hang('obj-pendant', { x: -21.4, y: y + 2.6, z: -10, rot: PI / 2, h: 1.2, group: g, zone: z3 });
  hang('art-heath', { x: 11.8, y: y + 2.6, z: -3.4, rot: -PI / 2, h: 1.05, group: g, zone: z3 });
  // 吊灯、窗帘
  chandelier(ctx, g, z3, -6, C[2], -6, 1.05); chandelier(ctx, g, z3, -15, C[2], -5, 0.95);
  ctx.pool.add(new THREE.Vector3(5, y + 3.6, -12.6), { intensity: 10, distance: 9, zone: z3 });
  curtains(ctx, g, [-21.4, -15.4, -21.4, -0.6], [-12, -8, -4].map((z) => z + 15.4), 1.8, y, 4.1);
}

function workbench(ctx, mats, g, x, y, z) {
  const b = new THREE.Group(), L = 4.6, D = 0.8, H = 0.92;
  const top = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, D), mats.walnut); top.position.y = H - 0.03; b.add(top);
  const leather = new THREE.Mesh(new THREE.BoxGeometry(L - 0.4, 0.005, D - 0.25), new THREE.MeshStandardMaterial({ color: 0x2c3a2a, roughness: 0.9 })); leather.position.set(0, H + 0.003, 0.05); b.add(leather);
  for (const sx of [-1, 1]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(1.1, H - 0.06, D - 0.04), mats.walnutDark); ped.position.set(sx * (L / 2 - 0.6), (H - 0.06) / 2, 0); b.add(ped);
    for (let i = 0; i < 4; i++) { const dr = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.17, 0.02), mats.walnut); dr.position.set(sx * (L / 2 - 0.6), 0.12 + i * 0.2, D / 2 - 0.01); b.add(dr); const k = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), mats.brass); k.position.set(sx * (L / 2 - 0.6), 0.12 + i * 0.2, D / 2 + 0.01); b.add(k); }
  }
  // 工具：小齿轮、表芯、镊子、放大镜、钟表零件盘
  const gearMat = mats.brass;
  for (let i = 0; i < 9; i++) { const r = 0.02 + (i % 3) * 0.015; const ge = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.006, 12), gearMat); ge.position.set(-1.0 + i * 0.22, H + 0.01, 0.12 + (i % 2) * 0.1); b.add(ge); }
  const tray = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 24), mats.walnutDark); tray.position.set(0.9, H + 0.012, 0.05); b.add(tray);
  const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.015, 24), new THREE.MeshStandardMaterial({ map: T.clockFace(), metalness: 0.2, roughness: 0.4 })); watch.position.set(0.9, H + 0.03, 0.05); b.add(watch);
  const loupe = new THREE.Mesh(new THREE.TorusGeometry(0.035, 0.008, 6, 16), mats.iron); loupe.rotation.x = PI / 2; loupe.position.set(-1.4, H + 0.01, 0.2); b.add(loupe);
  for (let i = 0; i < 3; i++) { const tw = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.006, 0.008), mats.iron); tw.position.set(0.4 + i * 0.05, H + 0.005, 0.25); tw.rotation.y = 0.3 * i; b.add(tw); }
  // 墙上的工具挂板与小钟
  // 工具挂板：放在两扇窗之间（避开窗套，否则会和窗套共面闪烁）
  const board = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.04), mats.walnut); board.position.set(1.0, H + 0.95, -D / 2 - 0.02); b.add(board);
  for (let i = 0; i < 6; i++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.22 + (i % 3) * 0.06, 0.02), mats.iron); t.position.set(0.45 + i * 0.22, H + 0.9, -D / 2 + 0.03); b.add(t); }
  b.position.set(x, y, z + D / 2 - 0.4); g.add(b);
  ctx.phys.aabb(x - L / 2, z - 0.4, x + L / 2, z + D - 0.4, y, y + H + 0.1, 'prop');
  floorDecal(g, x, y, z, L + 0.4, 1.2, 'shadow', 0, 0.45);
}
function stool(ctx, mats, g, x, y, z) {
  const s = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 20), new THREE.MeshStandardMaterial({ color: 0x18120e, roughness: 0.6 })); seat.position.y = 0.66; s.add(seat);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.6, 8), mats.iron); pole.position.y = 0.33; s.add(pole);
  for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 0.04), mats.iron); l.rotation.y = i * PI / 4 * 2; l.position.y = 0.03; s.add(l); }
  s.position.set(x, y, z); g.add(s);
  ctx.phys.circle(x, z, 0.22, y, y + 0.7, 'prop');
}
function wallClock(ctx, mats, g, x, y, z, rot) {
  const c = new THREE.Group();
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.42, 48), new THREE.MeshStandardMaterial({ map: T.clockFace(), roughness: 0.5, emissive: 0xffffff, emissiveMap: T.clockFace(), emissiveIntensity: 0.15 })); face.position.z = 0.072; c.add(face); // 背板前表面在 0.06，钟面再往前 1.2cm
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 10, 48), mats.brass); rim.position.z = 0.07; c.add(rim);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.08, 48), mats.walnutDark); back.rotation.x = PI / 2; back.position.z = 0.02; c.add(back);
  const hand = (len, w) => { const h = new THREE.Mesh(new THREE.BoxGeometry(w, len, 0.01), mats.iron); h.geometry.translate(0, len / 2 - 0.04, 0); h.position.z = 0.08 + (len > 0.3 ? 0.004 : 0) + (w < 0.01 ? 0.008 : 0); c.add(h); return h; };
  const hh = hand(0.22, 0.03), mh = hand(0.33, 0.02), sh = hand(0.36, 0.008);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.02, 10), mats.brass); pin.rotation.x = PI / 2; pin.position.z = 0.095; c.add(pin);
  c.position.set(x, y, z); c.rotation.y = rot; c.userData.noMerge = true; g.add(c);
  return { update() { const d = new Date(); const s = d.getSeconds() + d.getMilliseconds() / 1000, m = d.getMinutes() + s / 60, h = (d.getHours() % 12) + m / 60; sh.rotation.z = -s / 60 * PI * 2; mh.rotation.z = -m / 60 * PI * 2; hh.rotation.z = -h / 12 * PI * 2; } };
}

// 楼梯厅陈设
function buildStairDress(ctx, mats, hang) {
  const { groups: G, models: M, phys } = ctx, g = G.stair;
  const S = (id, x, y, z, rot = 0, o = {}) => M.many(id, { pos: [x, y, z], rot, group: g, phys, shadow: o.shadow !== false, floorY: y, ...o });
  S('R07', 18, F[0], -1.0, PI); M.many('R08', { pos: [18.4, F[0] + 1.21, -1.0], scale: 0.9, group: g }); lamp(ctx, g, 'stair', 17.4, F[0] + 1.21, -1.0, 5);
  S('N06', 18, F[1], -14.5); S('R13', 22.6, F[1], -1.5); candelabra(ctx, g, 'stair', 22.6, F[1] + 0.65, -1.5);
  S('R13', 22.6, F[2], -14.6); lamp(ctx, g, 'stair', 22.6, F[2] + 0.65, -14.6, 4);
  bust(ctx, mats, g, 'stair', 22.7, F[0], -1.4, -PI / 2 - 0.5);
  bust(ctx, mats, g, 'stair', 13.0, F[2], -14.6, PI / 4);
  // 墙上的壁灯（每层四盏）
  for (let k = 0; k < 3; k++) for (const [x, z, r] of [[12.25, -3.0, 1], [12.25, -13.0, 1], [23.35, -8, -1]]) {
    const yy = F[k] + 2.6;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.2), mats.brass); plate.position.set(x + r * 0.02, yy, z); g.add(plate);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.03, 0.03), mats.brass); arm.position.set(x + r * 0.15, yy + 0.05, z); g.add(arm);
    const p = new THREE.Vector3(x + r * 0.3, yy + 0.16, z);
    ctx.glows.add(p, 0.06, 0xffc070, 0); ctx.glows.add(p, 0.9, 0xffb060, 2);
    ctx.pool.add(p, { intensity: 3, distance: 6, zone: 'stair' });
  }
}


// ════════ 三楼补充：大办公桌、古董展柜、制表仪器 ════════
// 把模型缩放到不超过 maxH 高、maxW 宽地放在 (x,y,z)；细长的（剑）横放
function placeFit(ctx, id, g, x, y, z, maxH, maxW, rot = 0) {
  const src = ctx.models.scenes[id]; if (!src) return null;
  const o = src.clone(true); o.userData.noMerge = true;
  const b = new THREE.Box3().setFromObject(o), sz = b.getSize(new THREE.Vector3());
  const holder = new THREE.Group(); holder.userData.noMerge = true;
  let lay = sz.y > maxH && sz.y / Math.max(sz.x, sz.z) > 2.5;
  const H = id === 'X-A02' ? sz.z : lay ? Math.max(sz.x, sz.z) : sz.y, Wd = lay ? sz.y : Math.max(sz.x, sz.z);
  const s = Math.min(1, maxH / H, maxW / Wd);
  const c = b.getCenter(new THREE.Vector3());
  o.position.set(-c.x, -b.min.y, -c.z);
  const inner = new THREE.Group(); inner.add(o);
  if (lay) { o.position.set(-c.x, -c.y, -c.z); inner.rotation.z = PI / 2; inner.position.y = Math.max(sz.x, sz.z) / 2; }
  // 剑：生成时立在 XY 平面里（刃朝上），放倒平躺在丝绒上
  let H2 = null;
  if (id === 'X-A02') { o.position.set(-c.x, -c.y, -c.z); inner.rotation.x = -PI / 2; inner.position.y = sz.z / 2; H2 = sz.z; }
  holder.add(inner); holder.scale.setScalar(s); holder.position.set(x, y, z); holder.rotation.y = rot; g.add(holder);
  return { holder, h: H * s };
}
const hasM = (ctx, id) => !!ctx.models.scenes[id];

function studyDesk(ctx, mats, g, y, zone) {
  const { models: M, phys } = ctx, x = -12.5, z = -12.6;
  // 宫廷胡桃木书桌放大成大办公桌（长约 2.7m）
  M.many('R03', { pos: [x, y, z], rot: -PI / 2, scale: [0.75, 0.57, 0.85], group: g, phys, shadow: true, floorY: y });
  M.many('B065', { pos: [x, y, -14.05], rot: 0, group: g, phys, shadow: true, floorY: y });
  const top = y + 0.8;
  M.many('A11', { pos: [x - 1.0, top, z + 0.25], rot: 0.35, group: g });
  { const p = new THREE.Vector3(x - 1.0, top + 0.38, z + 0.25); ctx.glows.add(p, 0.4, 0xc8f0a0, 1); ctx.glows.add(p, 1.3, 0xffd49a, 2); ctx.pool.add(p, { intensity: 4, distance: 6, zone }); }
  M.many('B134', { pos: [x - 0.1, top, z + 0.3], rot: 0, group: g });
  M.many('B069', { pos: [x + 1.0, top, z - 0.25], rot: -0.3, group: g });
  candelabra(ctx, g, zone, x + 0.85, top, z + 0.35);
  rugAt(g, x, y, z + 0.4, 4.6, 3.4, 8, 1);
  ctx.inspect.push(inspectBox(ctx, 'object', 'R03', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y + 0.6, z), new THREE.Vector3(2.8, 1.2, 1.5)), zone));
  // 三只古董展柜：有 Lux3D 新件（X-…）就放新件，否则放旧资源包里的古董
  const cases = [
    [-17.4, -12.0, ['X-A01', 'X-A03', 'X-A08'], ['A04', 'B058', 'B008']],
    [-7.6, -12.0, ['X-A07', 'X-A05', 'X-A06'], ['B088', 'B046', 'A10']],
    [-9.0, -8.6, ['X-A02', 'X-A04'], ['B069', 'A04']],
  ];
  const velvet = new THREE.MeshStandardMaterial({ color: 0x2a1a3a, roughness: 0.95 });
  for (const [cx, cz, pref, fb] of cases) {
    M.many('N07', { pos: [cx, y, cz], scale: 1.15, group: g, phys, shadow: true, floorY: y, pad: 0.98 });
    const ty = y + 0.42 * 1.15 + 0.02;
    const tray = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.02, 0.64), velvet); tray.position.set(cx, ty + 0.01, cz); g.add(tray);
    const ids = pref.map((p, i) => (hasM(ctx, p) ? p : fb[i]));
    const xs = ids.length === 3 ? [-0.6, 0, 0.6] : [-0.45, 0.45];
    ids.forEach((id, i) => {
      const r = placeFit(ctx, id, g, cx + xs[i], ty + 0.02, cz, 0.55, ids.length === 3 ? 0.5 : 0.8, id === 'X-A02' ? 0 : 0.2);
      ctx.inspect.push(inspectBox(ctx, 'object', id, new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(cx + xs[i], ty + 0.35, cz), new THREE.Vector3(0.6, 0.8, 0.8)), zone, { inCase: true }));
    });
    ctx.glows.add(new THREE.Vector3(cx, ty + 0.9, cz), 0.5, 0xfff0d8, 1);
    ctx.pool.add(new THREE.Vector3(cx, y + 2.3, cz + 0.6), { intensity: 3, distance: 4, zone });
  }
}

function workshopInstruments(ctx, mats, g, y, zone) {
  const top = y + 0.92;
  // 钟表匠车床
  if (!placeFit(ctx, 'X-W01', g, 3.9, top, -14.75, 0.3, 0.5, 0.1)) miniLathe(g, mats, 3.9, top, -14.75);
  ctx.inspect.push(inspectBox(ctx, 'object', hasM(ctx, 'X-W01') ? 'X-W01' : 'W01', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(3.9, top + 0.15, -14.75), new THREE.Vector3(0.6, 0.4, 0.5)), zone));
  // 显微镜
  if (!placeFit(ctx, 'X-W03', g, 5.15, top, -14.7, 0.4, 0.3, -0.3)) microscope(g, mats, 5.15, top, -14.7);
  ctx.inspect.push(inspectBox(ctx, 'object', hasM(ctx, 'X-W03') ? 'X-W03' : 'W03', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(5.15, top + 0.18, -14.7), new THREE.Vector3(0.4, 0.45, 0.4)), zone));
  // 双节工作台灯（没有新件就用旧包的绿罩银行灯）
  if (!placeFit(ctx, 'X-W02', g, 6.9, top, -14.95, 0.6, 0.5, -0.6)) ctx.models.many('A11', { pos: [6.9, top, -14.95], rot: -0.4, group: g });
  { const p = new THREE.Vector3(6.75, top + 0.42, -14.75); ctx.glows.add(p, 0.4, 0xffe0b0, 1); ctx.glows.add(p, 1.2, 0xffd49a, 2); ctx.pool.add(p, { intensity: 5, distance: 6, zone }); }
  ctx.models.many('B062', { pos: [2.8, top, -14.85], rot: 0.15, group: g });
}
function skeletonClock(ctx, mats, g, x, y, z, zone) {
  if (!placeFit(ctx, 'X-W05', g, x, y + 0.02, z, 0.34, 0.3, -0.5)) { candelabra(ctx, g, zone, x, y, z); return; }
  const dome = new THREE.Group();
  dome.add(new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.28, 32, 1, true), mats.clearGlass));
  const hemi = new THREE.Mesh(new THREE.SphereGeometry(0.19, 32, 10, 0, PI * 2, 0, PI / 2), mats.clearGlass); hemi.position.y = 0.14; dome.add(hemi);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.23, 0.03, 32), mats.walnutDark); base.position.y = -0.155; dome.add(base);
  dome.position.set(x, y + 0.17, z); dome.userData.noMerge = true; dome.children.forEach((c) => (c.renderOrder = 4)); g.add(dome);
  ctx.inspect.push(inspectBox(ctx, 'object', 'X-W05', new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x, y + 0.2, z), new THREE.Vector3(0.5, 0.5, 0.5)), zone));
}
function miniLathe(g, mats, x, y, z) {
  const t = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.04, 0.16), mats.walnutDark); base.position.y = 0.02; t.add(base);
  const bed = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 0.05), mats.iron); bed.position.y = 0.06; t.add(bed);
  const head = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 0.07), mats.brass); head.position.set(-0.13, 0.12, 0); t.add(head);
  const chuck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12), mats.iron); chuck.rotation.z = PI / 2; chuck.position.set(-0.07, 0.12, 0); t.add(chuck);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.07, 0.05), mats.brass); tail.position.set(0.12, 0.1, 0); t.add(tail);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.008, 6, 18), mats.brass); wheel.position.set(-0.17, 0.16, 0); t.add(wheel);
  t.position.set(x, y, z); g.add(t);
}
function microscope(g, mats, x, y, z) {
  const t = new THREE.Group();
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.02, 20), mats.iron); foot.position.y = 0.01; t.add(foot);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 0.04), mats.brass); arm.position.set(0, 0.13, -0.03); arm.rotation.x = 0.2; t.add(arm);
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.2, 14), mats.brass); tube.position.set(0, 0.2, 0.02); tube.rotation.x = -0.25; t.add(tube);
  const stage = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.008, 0.08), mats.iron); stage.position.set(0, 0.1, 0.03); t.add(stage);
  t.position.set(x, y, z); g.add(t);
}
