// 藏品与展品的文字。改展品介绍只需要改这里。
// 规则：作者、年代、出处不知道的就不写，不编造；创始人作品的名称大多是按外观写的描述（带书名号的是手稿上的原名）。
export const FOUNDER = 'Helbron Cedner';

// 创始人作品照片（取自创始人抖音的公开作品）
export const WORKS = {
  'work-gem-necklace': { title: 'Gem Necklace', en: 'Gem necklace', kind: 'Jewellery', text: 'A gem necklace on red velvet: a ring of radiating drops, with a pendant shaped like a castle window at its centre. The label reads: the necklace borrows from castle architecture, and is set with 333 gems of many colours.' },
  'work-amethyst-opener': { title: 'Amethyst Letter Opener', en: 'Amethyst letter opener', kind: 'Letter opener', text: 'A mother-of-pearl handle tipped with a single amethyst; the blade catches the light against a red rug. The name is the one written on the original drawing.' },
  'work-dagger-pendant-gold': { title: 'Gold Dagger Pendant', en: 'Gold dagger pendant', kind: 'Pendant', text: 'A gold blade with a carved guard and a pearlescent leaf-shaped grip, hung on a fine gold chain: a dagger reduced to something one can wear.' },
  'work-earstud-opener': { title: 'Mother-of-Pearl Letter Opener', en: 'Mother-of-pearl opener with ear stud', kind: 'Letter opener', text: 'A mother-of-pearl letter opener resting on its drawing, a red ear stud set into the pommel; beside it, a wax seal and a gold label.' },
  'work-mop-pendant': { title: 'Mother-of-Pearl Pendant', en: 'Mother-of-pearl pendant', kind: 'Pendant', text: 'A mother-of-pearl pendant on red velvet: an oval of nacre set in a pierced silver frame.' },
  'work-opener-65': { title: 'Letter Opener No. 65', en: 'Letter opener No. 65', kind: 'Letter opener', text: 'A letter opener with a pearlescent handle beside its 1:1 drawing, which bears a gold label and a signature. Every piece begins as a 1:1 drawing, and the finished object is kept with it.' },
  'work-dagger-necklace': { title: 'Dagger Pendant Necklace', en: 'Dagger pendant necklace', kind: 'Jewellery', text: 'A leaf-shaped mother-of-pearl grip set with a blue stone, and a dark blade. The name is the one written on the original drawing.' },
  'work-braided-opener': { title: 'Braided-Handle Letter Opener', en: 'Braided-handle opener', kind: 'Letter opener', text: 'A handle of braided metal, laid beside a drawing of a coat of arms.' },
  'work-jewelled-opener': { title: 'Jewelled Letter Opener', en: 'Jewelled letter opener', kind: 'Letter opener', text: 'A letter opener with three stones set in the blade, resting on its drawing beside a box tied with twine and sealed with wax. Photograph taken by the client.' },
  'obj-moonblade': { title: 'Moon Blade · The Witch\'s Dagger — drawing', en: 'Moon Blade — drawing', kind: 'Drawing', year: '2025', medium: 'Coloured pencil and graphite', text: 'An exploded view of a silver dagger with a pink grip and stones, with handwritten notes and a signature.' },
  'obj-stell': { title: 'STELL Wave Blade — drawing', en: 'STELL wave blade — drawing', kind: 'Drawing', year: '2025', medium: 'Coloured pencil and graphite', text: 'A wave-edged blade, a guard of pink curling clouds, and a grip patterned with flames.' },
  'obj-amethyst': { title: 'Amethyst Letter Opener — drawing', en: 'Amethyst opener — drawing', kind: 'Drawing', year: '2026', medium: 'Coloured pencil and graphite', text: 'A slender letter opener with an amethyst set in the pommel. The finished piece hangs on this same floor.' },
  'obj-padauk': { title: 'Padauk Cane, with drawing', en: 'Padauk cane, with drawing', kind: 'Cane', year: '2025', text: 'A dark cane with a brass ball handle, laid across its drawing, which shows a coat of arms.' },
  'obj-pendant': { title: 'Dagger Pendant Necklace, with drawing', en: 'Dagger pendant, with drawing', kind: 'Drawing', year: '2026', text: 'The blue dagger pendant on its chain, resting on its own drawing.' },
  'obj-dream': { title: 'About Dream', en: 'About Dream', kind: 'Drawing on paper', year: '2025', medium: 'Ballpoint pen', text: 'A river view in ballpoint pen: a stone bridge, spires, and a small boat on the water.' },
  'obj-knives': { title: 'A Collection of Antique Knives', en: 'The collection', kind: 'Collection', text: 'Dozens of antique knives laid out on dark wood: mother-of-pearl handles, antler handles and chased silver. Some of the founder\'s new pieces take their parts from these old ones.', by: 'The founder\'s collection' },
  'crest-helbron-cedner': { title: 'The Helbron Cedner Crest', en: 'The crest', kind: 'Crest', text: 'The family crest of Helbron Cedner, founder of PinkHighland. The same crest is carved above the front door.' },
  'obj-table': { title: 'Drawings and Finished Pieces', en: 'Drawings on the table', kind: 'Worktable', text: 'Drawings laid side by side on the table, with a glass and a roll of antique cutlery between them. Every object begins as a 1:1 drawing.' },
};

// 公共领域的博物馆藏画（不是本馆作品，作为氛围与参照陈列；来源与官网一致）
export const ART = {
  'art-roses': { title: 'Roses in a Bowl', by: 'Henri Fantin-Latour', year: '1881', at: 'Art Institute of Chicago', text: 'Pink and white roses in a bowl, against a deep brown ground.' },
  'art-vanitas': { title: 'A Vanitas Still Life with a Flag, Candlestick, Musical Instruments, Books…', by: 'Edwaert Collier', year: '1662', at: 'Art Institute of Chicago', text: 'A still life: an open book, a globe, a candlestick, a quill and sealing wax.' },
  'art-heirlooms': { title: 'Still Life with Ostrich Egg Cup and the Whitfield Heirlooms', by: 'Pieter Gerritsz. van Roestraeten', year: 'c. 1670', at: 'Art Institute of Chicago', text: 'An ostrich-egg cup and a group of silver on a dark green cloth.' },
  'art-musicroom': { title: 'Interior. The Music Room, Strandgade 30', by: 'Vilhelm Hammershøi', year: '1907', at: 'Art Institute of Chicago', text: 'A quiet blue-grey interior: a small keyboard, a chair and a cello.' },
  'art-nocturne': { title: 'Nocturne: Blue and Gold—Southampton Water', by: 'James McNeill Whistler', year: '1872', at: 'Art Institute of Chicago', text: 'Water at night, with a dull gold moon in the distance.' },
  'art-candlelight': { title: 'A Scientist Seated at a Desk by Candlelight', by: 'Anna Dorothea Therbusch', year: '1755', at: 'Cleveland Museum of Art', text: 'A scholar seated at a desk by candlelight.' },
  'art-heath': { title: 'Branch Hill Pond, Hampstead', by: 'John Constable', year: '1828', at: 'Cleveland Museum of Art', text: 'Heathland, and clouds rolling over the high ground.' },
};

// 庄园里可以近看的器物（3D 模型），介绍只描述看得见的设计；作者年代不明的不写
export const OBJECTS = {
  N08: { title: 'Brass Armillary', en: 'Brass armillary', kind: 'Mechanical piece', text: 'Nested brass rings enclose a fine mechanism, held steady by a solid base. It stands under a glass dome in the watchmaker\'s room on the top floor, where you can study its rings and gears up close.' },
  N10: { title: 'Figure with an Urn', en: 'Figure with an urn', kind: 'Stone sculpture', text: 'A standing female figure in a long robe, her vertical folds lengthening the form, holding a warm-toned urn in both hands. She stands beside the steps at the entrance to the forecourt.' },
  N15: { title: 'Floor Globe', en: 'Floor globe', kind: 'Furnishing', text: 'A pale globe on a dark wooden floor stand, framed by a metal meridian and a horizon ring. The map is decorative, not accurate.' },
  R05: { title: 'Marble Bust', en: 'Marble bust', kind: 'Sculpture', text: 'A white portrait bust whose face, hair and drapery rise and fall softly, set on a dark stone pedestal by the windows and in the gallery.' },
  R12: { title: 'Five-Branch Candelabrum', en: 'Five-branch candelabrum', kind: 'Metalwork', text: 'Five arms reach out from a central stem; the warm gold metal stands out clearly against the pale candles.' },
  N05: { title: 'Fieldstone Fireplace', en: 'Fieldstone fireplace', kind: 'Architectural feature', text: 'Pale stones form an arched hearth, and the broad mantel and heavy base make it the centrepiece of the hall. The fire burns all night.' },
  N09: { title: 'Three-Tier Fountain', en: 'Three-tier fountain', kind: 'Garden', text: 'Three pale stone basins open out around a central column, the widest at the bottom gathering it all; the sound of water is the forecourt\'s constant.' },
  R01: { title: 'Crystal Chandelier', en: 'Crystal chandelier', kind: 'Lighting', text: 'Tiers of brass arms spread outwards, hung with strings of crystal that glitter densely.' },
  CHIMNEY: { title: 'Marble Chimneypiece', en: 'Marble chimneypiece', kind: 'Architectural feature', text: 'A chimneypiece of white statuary marble: small Ionic columns on either side, a central tablet carved with swags, a band of black marble around the opening, and a cast-iron fireback and grate within. Made for the manor after English country-house chimneypieces in the manner of Robert Adam (18th century); a new piece, not an antique.' },
  CLOCK: { title: 'Workshop Clock', en: 'Workshop clock', kind: 'Clock', text: 'A dial with Roman numerals; the hands keep time with your computer\'s clock.' },
  R03: { title: 'The Great Desk', en: 'The great desk', kind: 'Library furniture', text: 'A palace-style walnut desk, its drawers and kneehole still carrying their carving. An old book lies open on it, beside a green-shaded lamp and a candlestick; behind it stands a brown leather wing chair.' },
  // 第八轮添置的陈设：都是照十八、十九世纪欧洲大宅的样式新做的，不是古董原件
  LONGCASE: { title: 'Longcase Clock', en: 'Longcase clock', kind: 'Furnishing · Clock', text: 'A mahogany case with an arched brass dial, small columns either side of the hood, and a swan-neck pediment topped by three brass finials, in the manner of 18th-century English longcase clocks. The hands keep time with your computer\'s clock. A new piece, not an antique.' },
  PIANO: { title: 'Grand Piano', en: 'Grand piano', kind: 'Furnishing · Instrument', text: 'A dark rosewood case with the lid propped open to show the gilded iron frame and strings; three turned legs, and a lyre-shaped pedal frame beneath. Made after 19th-century grand pianos; it cannot be played.' },
  HARP: { title: 'Pedal Harp', en: 'Pedal harp', kind: 'Furnishing · Instrument', text: 'A gilded column, a curving neck and a soundboard leaning back, with seven pedals along the base. A music stand stands beside it. Made after 19th-century pedal harps.' },
  BILLIARD: { title: 'Billiard Table', en: 'Billiard table', kind: 'Furnishing · Games table', text: 'A mahogany table on eight turned legs, with green baize and six leather pockets; three balls and a cue lie on it, for English billiards is played with three balls. Above hang three green-shaded billiard lamps. Nineteenth-century English country houses often had a billiard room of their own; this table is new, made after the tables of that time.' },
  VIT_PORCELAIN: { title: 'Porcelain Cabinet', en: 'Porcelain cabinet', kind: 'Display cabinet', text: 'A mahogany glass-fronted cabinet lined with velvet. Inside are lidded vases in sky blue and royal blue, painted plates, gilded cups, two small figures and a teapot. The glazes follow the colours of 18th-century French Sèvres porcelain; the pieces are new and do not correspond to any real collection.' },
  VIT_SILVER: { title: 'Silver Cabinet', en: 'Silver cabinet', kind: 'Display cabinet', text: 'Against deep blue velvet: a silver cake stand, a pair of candlesticks, goblets, handled cups and salvers stood on edge, arranged after the silver cabinets of English country houses.' },
  VIT_CURIO: { title: 'Cabinet of Curiosities', en: 'Cabinet of curiosities', kind: 'Display cabinet', text: 'In the 17th and 18th centuries, European noblemen kept "cabinets of curiosities", gathering rare things such as coral, shells, mineral clusters and fossils to be looked at together. This one holds a branch of red coral, an ostrich egg on a gilt mount, a great conch, amethyst and rock-crystal clusters, malachite, an ammonite, a scallop shell and a roll of parchment. All are made for the display.' },
  CHESS: { title: 'Chess Table', en: 'Chess table', kind: 'Furnishing · Games table', text: 'A small mahogany tripod table with a board of maple and walnut inlaid in its top; turned pieces in ivory and ebony stand ready to begin, with an armchair on either side.' },
  SHIP: { title: 'Ship Model', en: 'Ship model', kind: 'Furnishing · Model', text: 'A three-masted ship under a glass case, a gold line along each side, sails set and a jib on the bowsprit. English country houses often kept such models in the library or the long gallery. A new piece.' },
  TELESCOPE: { title: 'Brass Telescope', en: 'Brass telescope', kind: 'Furnishing · Instrument', text: 'A brass refracting telescope on a wooden tripod, its tube turned towards the window. A familiar sight in a 19th-century library.' },
  ARMILLARY: { title: 'Armillary Sphere', en: 'Armillary sphere', kind: 'Furnishing · Instrument', text: 'Brass rings set one within another for the meridian, the horizon, the equator and the ecliptic, with a small blue globe at the centre, raised on a turned wooden column.' },
  TAPESTRY: { title: 'Verdure Tapestry', en: 'Verdure tapestry', kind: 'Furnishing · Textile', text: 'Great curling leaves, a distant wood and a castle, two birds in the foreground, all within a border of flowers and fruit on deep red. Painted after 17th-century Flemish verdure tapestries; it is new, not an old textile.' },
  URN: { title: 'Lidded Vase', en: 'Lidded vase', kind: 'Furnishing · Porcelain', text: 'A royal-blue lidded vase with gilded bands at the foot, waist and shoulder and a gold finial, on a square black marble pedestal. Made after 18th-century French Sèvres porcelain.' },
  // 三楼古董展柜（Lux3D 新件）
  'X-A01': { title: 'Knight\'s Helm', en: 'Knight\'s helm', kind: 'European antique · Armour', text: 'A closed steel helmet with sight slits and breaths in the visor, and rivets along the edge.' },
  'X-A02': { title: 'Sword and Scabbard', en: 'Sword and scabbard', kind: 'European antique · Arms', text: 'A cross-hilted sword with its scabbard, laid flat on velvet.' },
  'X-A03': { title: 'Gilt Chalice', en: 'Gilt chalice', kind: 'European antique · Goldwork', text: 'A tall gilded cup on a stem, its bowl and foot set with coloured stones.' },
  'X-A04': { title: 'Brass Astrolabe', en: 'Brass astrolabe', kind: 'European antique · Instrument', text: 'A brass disc engraved with scales and star positions, on a small stand.' },
  'X-A05': { title: 'Hourglass', en: 'Hourglass', kind: 'European antique · Timekeeping', text: 'A glass hourglass in a frame of wood and brass.' },
  'X-A06': { title: 'Pocket Watch', en: 'Pocket watch', kind: 'European antique · Watch', text: 'A gold pocket watch with its case open, on a length of chain.' },
  'X-A07': { title: 'Enamel Reliquary', en: 'Enamel reliquary', kind: 'European antique · Goldwork', text: 'A small house-shaped casket, its gilded frame set with coloured enamel.' },
  'X-A08': { title: 'Majolica Albarello', en: 'Majolica albarello', kind: 'European antique · Ceramics', text: 'A waisted cylindrical drug jar, painted in blue and yellow on a white tin glaze.' },
  // 三楼展柜里来自旧资源包的器物
  O_A04: { title: 'Brass Candelabrum', en: 'Brass candelabrum', kind: 'Metalwork', text: 'Several arms branch from a central column, on a carved base.' },
  B058: { title: 'Blue-and-White Vase', en: 'Blue-and-white vase', kind: 'Porcelain', text: 'A long-necked vase, blue on white, painted all over with scrolling flowers.' },
  B008: { title: 'Blue-and-White Teapot', en: 'Blue-and-white teapot', kind: 'Porcelain', text: 'A round-bellied teapot painted with blue flowers and leaves.' },
  B088: { title: 'Parchment Scroll', en: 'Parchment scroll', kind: 'Document', text: 'A half-unrolled sheet of parchment on wooden rollers.' },
  B046: { title: 'Copper Ewer', en: 'Copper ewer', kind: 'Metalwork', text: 'A hammered copper jug with a curved handle and a pouring lip.' },
  A10: { title: 'Brass Globe', en: 'Brass globe', kind: 'Furnishing', text: 'A brass meridian holds the globe on a wooden stand. The map is decorative only.' },
  B069: { title: 'Old Books', en: 'Old books', kind: 'Books', text: 'A pile of leather-bound books, their spines tooled in gold.' },
  B134: { title: 'Book on a Stand', en: 'Book on a stand', kind: 'Books', text: 'A thick volume lying open on a carved wooden book stand.' },
  // 三楼制表仪器
  W01: { title: 'Watchmaker\'s Lathe', en: 'Watchmaker\'s lathe', kind: 'Watchmaking', text: 'A small lathe: headstock, tailstock and tool rest on a short bed, for turning staffs and other tiny parts.' },
  W02: { title: 'Bench Lamp', en: 'Bench lamp', kind: 'Watchmaking', text: 'A brass lamp with a two-jointed arm, its shade lowered over the bench.' },
  W03: { title: 'Microscope', en: 'Microscope', kind: 'Watchmaking', text: 'A brass tube and stage, for seeing the smallest wheels and hairsprings.' },
  W05: { title: 'Skeleton Clock', en: 'Skeleton clock', kind: 'Clock', text: 'A mantel clock without a dial case, so that the wheels and escapement are all on show, under a glass dome.' },
  // 地下室工坊
  B01: { title: 'Belt-Driven Lathe', en: 'Belt-driven lathe', kind: 'Workshop · Machine', text: 'A headstock and tailstock on a cast-iron bed, the spindle driven by belt pulleys overhead. Used to turn round parts such as handles and guards.' },
  B02: { title: 'Pillar Drill', en: 'Pillar drill', kind: 'Workshop · Machine', text: 'A drill that feeds up and down on a cast-iron column, with a table below to hold the work.' },
  B03: { title: 'Anvil on a Stump', en: 'Anvil on a stump', kind: 'Workshop · Forging', text: 'An anvil set on a whole tree stump, used when forging blades.' },
  B04: { title: 'Treadle Grinder', en: 'Treadle grinder', kind: 'Workshop · Grinding', text: 'A grinding wheel in a wooden frame, for putting an edge on blades and dressing them.' },
  A06: { title: 'Cast-Iron Stove', en: 'Cast-iron stove', kind: 'Workshop', text: 'An old cast-iron stove with brass trim, a fire burning inside.' },
};

// 楼层导览（传送点）：[名称, x, y, z, 朝向 yaw]
export const STOPS = [
  { id: 'yard', name: 'Forecourt', en: 'Forecourt', pos: [-1.5, 0, 21], yaw: 0.05 },
  { id: 'f1', name: 'Great Hall', en: 'Great Hall', pos: [0, 0.9, -2.2], yaw: 0 },
  { id: 'f2', name: 'Long Gallery', en: 'Long Gallery', pos: [9.6, 7.5, -4.2], yaw: Math.PI / 2 },
  { id: 'f3', name: 'Library & Watchmaker\'s Room', en: 'Library & Workshop', pos: [9.8, 14.1, -4.6], yaw: Math.PI / 2 },
  { id: 'stair', name: 'Stair Hall', en: 'Stair Hall', pos: [16, 0.9, -1.8], yaw: 0.2 },
  { id: 'b1', name: 'Basement Workshop', en: 'Workshop', pos: [10.2, -5.1, -12.8], yaw: 1.45 },
];
