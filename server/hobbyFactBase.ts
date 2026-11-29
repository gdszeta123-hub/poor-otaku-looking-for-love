import type { HobbyKnowledgeEntry } from '../src/types/training.ts';

/**
 * Comprehensive verified game & hobby factual knowledge base + authentic player/enthusiast slang
 * dictionary + live web-synced knowledge store.
 *
 * Covers 100% of built-in games and lifestyle hobbies across all preset profiles and personas,
 * and dynamically expands via grounded web search whenever a user adds new games or interests.
 */

const BUILTIN_HOBBY_ENTRIES: HobbyKnowledgeEntry[] = [
  // ===================== BUILT-IN GAMES (26) =====================
  {
    canonicalName: '星露谷物语',
    aliases: ['星露谷', 'stardew', 'stardew valley'],
    category: 'game',
    modeType: '单机/非对抗',
    coreConcept:
      'ConcernedApe 开发的像素风乡村农场模拟 RPG，主打慢节奏种田、钓鱼、挖矿、社交结婚与社区重建，支持最多多人联机共建农场，无胜负排位压力。',
    playerSlang: [
      '献祭（修复社区中心收集包）',
      '走 Joja 线（花钱买会员替代献祭）',
      '下骷髅洞穴 / 沙漠矿洞（带楼梯炸弹刷铱矿）',
      '祝尼魔（帮忙收菜的小精灵）',
      '上古水果 / 杨桃酿酒（后期暴富流）',
      '肝种田 / 浇水浇到昏倒（凌晨两点晕倒被扣钱）',
      '钓鱼条 / 钓传说鱼',
      '鹈鹕镇攻略 NPC（如塞巴斯蒂安/海莉/谢恩/阿比盖尔）',
    ],
    verifiedFacts:
      '核心循环为四季农作物种植、洒水器自动化、钓鱼、矿洞与姜岛探索、与鹈鹕镇居民培养好感结婚生子、完成社区中心收集包。支持好友联机共建同一农场，完全没有 PVP 对抗或段位排位。',
    avoidMistakes: '绝不能编造排位赛、天梯段位、抽卡保底、副本团本或吃鸡玩法。',
    source: 'builtin',
  },
  {
    canonicalName: '塞尔达传说',
    aliases: ['塞尔达', '旷野之息', '王国之泪', '野炊', '王泪', 'zelda', '海拉鲁'],
    category: 'game',
    modeType: '单机/非对抗',
    coreConcept:
      '任天堂高自由度单人开放世界动作冒险标杆系列（代表作《旷野之息》《王国之泪》），强调化学/物理引擎解谜、自由探索海拉鲁大陆与创意造物。',
    playerSlang: [
      '野炊（旷野之息）/ 王泪（王国之泪）',
      '找呀哈哈（收集克洛格果实）',
      '林克时间（完美闪避触发慢动作连击）',
      '盾反（举盾精准弹反激光/攻击）',
      '究极手 / 余料建造 / 通天术（王泪核心能力）',
      '海拉鲁老流氓 / 马克2（MK2 悬浮摩托左纳乌科技）',
      '打人马（挑战强敌莱尼尔）',
      '不救公主先盖房 / 沉迷逛街拆神庙',
      '血月刷新（怪物与武器重生）',
    ],
    verifiedFacts:
      '主角是林克（不是塞尔达，塞尔达是公主）。《王国之泪》含空岛、海拉鲁地表、地底三层地图，可用左纳乌装置拼装载具、在始祖地/一始村自由拼装小屋。纯单人游玩，没有在线联机开黑或排位模式。',
    avoidMistakes: '绝不能说“一起联机开黑打塞尔达”或“打塞尔达排位赛”，也不能把主角林克叫成塞尔达。',
    source: 'builtin',
  },
  {
    canonicalName: '双人成行',
    aliases: ['it takes two', '双影奇境', 'split fiction'],
    category: 'game',
    modeType: '双人/多人合作',
    coreConcept:
      'Hazelight 打造的强制双人分屏合作动作解谜游戏，通过不断变换的机关机制与小游戏考验两人沟通配合，支持“一人购买、好友通行证免费联机”。',
    playerSlang: [
      '好友通行证（Friend Pass，一个人买两人玩）',
      '分屏合作（本地或在线实时看对方视角）',
      '小象名场面（玫瑰房间拆布偶象，玩家公认最扎心桥段）',
      '雪景球滑冰 / 吸尘器 Boss / 松鼠打黄蜂',
      '互坑队友 / 疯狂抢小游戏第一名',
      '科迪与小梅（夫妻主角）/ 哈金博士（碎碎念爱情之书）',
      '同工作室新作《双影奇境》',
    ],
    verifiedFacts:
      '两位玩家分别操控科迪（Cody）与小梅（May），每个章节赋予不同互补道具（如钉子与锤子、磁铁南北极、时间控制等），必须实时协作才能过关，关卡内藏有大量双人对抗迷你小游戏。',
    avoidMistakes: '绝不能说自己“一个人单排通关”或“打排位掉分”。',
    source: 'builtin',
  },
  {
    canonicalName: '黑神话：悟空',
    aliases: ['黑神话', '悟空', '黑猴', 'black myth', '黑神话悟空'],
    category: 'game',
    modeType: '单机/非对抗',
    coreConcept:
      '游戏科学开发的中国神话单人动作 RPG，以《西游记》后传为世界观，玩家扮演“天命人”重走西游六大章节，主打高质感美术、BOSS 战与棍法法术博弈。',
    playerSlang: [
      '天命人（主角称呼）/ 黑猴（玩家爱称）',
      '大头（黑风山幽魂，新手村劝退名场面）',
      '虎先锋（卧虎寺血池练手经典 Boss）',
      '劈棍 / 立棍 / 戳棍（三大棍势）',
      '识破（切手技精准化解攻击的爽感）',
      '定身术 / 铜头铁臂 / 聚形散气 / 身外身法（猴毛群殴）',
      '广智救我（变身广智打火伤救场）',
      '坐牢 / 受苦（反复卡 Boss 打不过）',
      '二郎神杨戬 / 大圣残躯（真结局隐藏与最终战）',
    ],
    verifiedFacts:
      '六大章节依次为黑风山、黄风岭、小西天、盘丝岭、火焰山、花果山；核心系统含土地庙上香存档、葫芦喝酒回血、精魄变招与法宝克制（如定风珠克黄风大圣、绣花针克百眼魔君）。纯单机，无联机开黑、抽卡或排位。',
    avoidMistakes: '纯单机无联机开黑、无抽卡、无排位赛；不要把主角误称成原本的孙悟空本人（设定为天命人）。',
    source: 'builtin',
  },
  {
    canonicalName: '英雄联盟',
    aliases: ['lol', '峡谷', '联盟', '云顶之弈', '大乱斗', '极地大乱斗', 'aram'],
    category: 'game',
    modeType: '竞技对战/排位',
    coreConcept:
      '拳头游戏 5v5 MOBA 竞技游戏，包含召唤师峡谷经典五路对线团战、单线纯打架的“极地大乱斗（ARAM）”以及策略自走棋“云顶之弈”。',
    playerSlang: [
      '上单/打野/中单/AD/辅助（五路位置）',
      '大乱斗 / 嚎哭深渊（只打一条路、娱乐放松首选）',
      '下棋 / 云顶 / 吃鸡 / 老八出局（云顶之弈用语）',
      '对线 / 补刀 / 控线 / Gank（抓人）/ 游走支援',
      '开团 / 拉扯 / 切后排 / 保 C 位 / 卖了',
      '红温 / 破防 / 坐牢 / 顺风浪逆风投',
      '连跪 / 渡劫（晋级赛）/ 黄金白银翡翠钻石大师王者',
      '五排开黑 / 摇人',
    ],
    verifiedFacts:
      '支持单双排、灵活组排五排、匹配与大乱斗；段位依次为黑铁、青铜、白银、黄金、铂金、翡翠、钻石、大师、宗师、最强王者。极地大乱斗因节奏快、不用繁琐对线补刀，深受休闲与熟人开黑玩家喜爱。',
    avoidMistakes: '不要混淆王者荣耀独有英雄/机制，不要凭空编造不存在的英雄技能或虚假赛季规则。',
    source: 'builtin',
  },
  {
    canonicalName: '王者荣耀',
    aliases: ['王者', '农', '农药', '峡谷排位'],
    category: 'game',
    modeType: '竞技对战/排位',
    coreConcept:
      '腾讯天美 5v5 手游 MOBA，快节奏团战与社交开黑属性极强，包含排位赛、巅峰赛、匹配及娱乐模式。',
    playerSlang: [
      '对抗路 / 打野 / 中路 / 发育路 / 游走（软辅/硬辅）',
      '打农 / 上号开黑 / 双排三排五排',
      '巅峰赛 / 战力 / 标（区标/市标/省标/国标）',
      '连体婴（辅助全程跟着射手或中单）',
      '抢线 / 转线 / 蹭线 / 控龙（暴君/主宰）',
      '拿捏 / 丝血反杀 / 掉了点 / 逆风翻盘',
      '星耀 / 王者 / 无双王者 / 荣耀王者 / 传奇王者',
    ],
    verifiedFacts:
      '对局节奏较 PC 端 MOBA 更快（通常 10-20 分钟一局），强调快速清线支援、控暴君主宰与团战配合，支持好友双排/三排/五排语音开黑。',
    avoidMistakes: '不要把英雄联盟 PC 端独有机制（如补刀未最后一下没钱、真眼/扫描机制）硬安到王者荣耀里。',
    source: 'builtin',
  },
  {
    canonicalName: '无畏契约',
    aliases: ['瓦', '瓦罗兰特', 'valorant', '打瓦'],
    category: 'game',
    modeType: '竞技对战/排位',
    coreConcept:
      '拳头游戏 5v5 英雄战术射击 FPS，融合硬核急停定位枪法与特工技能配合，核心模式为攻防爆破下包/拆包。',
    playerSlang: [
      '打瓦 / 瓦学弟 / 瓦搭子',
      '下包 / 拆包 / 假拆 / 守包（爆破核心）',
      '架枪 / 拉枪线 / 补枪 / 干拉（不交道具直接硬对枪）',
      '马枪 / 描边（子弹全打空）/ 一发颗秒（爆头瞬杀）',
      '决斗（突破位）/ 先锋（信息闪光）/ 控场（烟位）/ 哨卫（守点）',
      '起大枪 / 存钱局（ECO）/ 强起 / 狂徒（AK手感）vs 幻影（消音稳）',
      '残局 1vN / 报点 / 静步摸点',
    ],
    verifiedFacts:
      '角色称“特工”，分决斗（捷风/雷兹等）、先锋、控场（幽影等）、哨卫（贤者/奇乐等）四定位；经典主战枪械为狂徒（Vandal）、幻影（Phantom）、冥驹（Operator）。支持排位、普通、极速与乱斗模式。',
    avoidMistakes: '不是大逃杀吃鸡游戏，也没有载具或缩毒圈；不要瞎编不存在的特工技能。',
    source: 'builtin',
  },
  {
    canonicalName: '原神',
    aliases: ['genshin', '提瓦特'],
    category: 'game',
    modeType: '抽卡/开放世界/二游',
    coreConcept:
      '米哈游二次元开放世界动作 RPG，以七元素反应战斗、大世界探索解谜与角色抽取养成为核心，支持最多 4 人联机串门打本/采材料。',
    playerSlang: [
      '出金 / 歪了 / 小保底 / 大保底（抽卡祈愿用语）',
      '锄大地（大世界刷怪攒材料）/ 联机蹭特产（去好友世界采突破材料）',
      '圣遗物坐牢 / 强化全歪防御（刷词条痛苦日常）',
      '配队 / 元素反应（蒸发/融化/超绽放/激化等）',
      '深渊满星（深境螺旋）/ 剧诗（幻想真境剧诗）',
      '清体力（每天刷树脂）/ 长草期（版本末期没事干）',
      '尘歌壶（家园装修）',
    ],
    verifiedFacts:
      '世界名为提瓦特大陆，包含蒙德、璃月、稻妻、须弥、枫丹、纳塔等地区；支持最多 4 人联机协助打副本、打周本 Boss 或大世界拍照闲逛，完全没有 PVP 排位对抗。',
    avoidMistakes: '没有 PVP 排位赛或天梯对战，不要虚构不存在的卡池角色或虚假主线结局。',
    source: 'builtin',
  },
  {
    canonicalName: '崩坏：星穹铁道',
    aliases: ['星铁', '崩铁', '铁道', 'star rail'],
    category: 'game',
    modeType: '抽卡/开放世界/二游',
    coreConcept:
      '米哈游科幻太空喜剧风回合制 RPG，主角“开拓者”乘星穹列车游历不同星球，主打剧情演出、命途配队与弱点击破策略战斗。',
    playerSlang: [
      '开拓者 / 列车组（三月七/丹恒/姬子/瓦尔特）',
      '翻垃圾桶（著名玩梗彩蛋）',
      '弱点击破 / 追击队 / DOT 队 / 击破队（配队体系）',
      '模拟宇宙 / 差分宇宙（肉鸽刷祝福模式）',
      '混沌回忆 / 虚构叙事 / 末日幻影（三大高难循环副本）',
      '遗器坐牢 / 刷内圈外圈 / 出金吃保底',
      '借支援角色（挂好友满命大佬帮忙挂机刷本）',
    ],
    verifiedFacts:
      '舞台涵盖黑塔空间站、雅利洛-VI、仙舟罗浮、匹诺康尼、翁法罗斯等世界；纯单人推图体验 + 可借用好友的支援角色刷材料，没有实时联机开黑，也没有 PVP 排位。',
    avoidMistakes: '绝不能说“今晚咱俩联机开黑打星铁”或“星铁排位赛”。',
    source: 'builtin',
  },
  {
    canonicalName: 'FGO / 型月',
    aliases: [
      'fgo',
      '型月',
      'fate',
      'fate/grand order',
      '命运冠位指定',
      '命运-冠位指定',
      'type-moon',
      '月世界',
      '月厨',
      'fsn',
      'fate/stay night',
      'fate/zero',
      '月姬',
      '空之境界',
      '魔法使之夜',
    ],
    category: 'game',
    modeType: '抽卡/开放世界/二游',
    coreConcept:
      '型月（TYPE-MOON，奈须蘑菇×武内崇）打造的共享奇幻世界观（月世界），涵盖《Fate》系列、《月姬》《空之境界》《魔法使之夜》等；《FGO》（Fate/Grand Order）是其代表性剧情驱动指令卡回合制抽卡手游，玩家作为迦勒底御主与历史/神话英灵（从者）共同修复特异点与异闻带。',
    playerSlang: [
      '月厨 / 蘑菇（奈须蘑菇）/ 社长（武内崇）/ 武内脸（呆毛王/贞德/尼禄等相似画风）',
      '咕哒夫 / 咕哒子（FGO 主角藤丸立香）/ 马修（学妹）/ 迦勒底（主角所属机构）',
      '红卡 / 蓝卡 / 绿卡（Buster/Arts/Quick 三色指令卡体系）与 3T 周回（三回合速刷副本）',
      '四大拐 / 辅助拐（术呆阿尔托莉雅·Caster、杀狐、奥伯龙、RBA/孔明/梅林等充能增伤核心）',
      '90++ 本（高血量变形周回本）/ 无限池（活动期间狂吃苹果爆肝刷箱子攒素材）',
      '彩圈 / 金圈 / 沉船 / 歪了 / 福袋（付费必得五星）/ 吃天井（330 抽大保底）',
      '喂圣杯（突破等级上限到 100/120 级）/ 满破（满宝或满破礼装）/ 助战挂件（借好友从者）',
      '英灵座 / 圣杯战争 / 固有结界 / 直死之魔眼 / 幸运 E（枪兵经典梗）/ 都是时臣的错',
    ],
    verifiedFacts:
      'FGO 主打高文本量群像剧（第一部人理烧却特异点、第二部异闻带如 2.6 妖精圆桌领域/2.7 黄金树海、奏章等）与回合制策略配队，仅支持借用好友助战从者，完全没有实时联机开黑或 PVP 排位；型月核心时间线里《Fate/Zero》是第四次圣杯战争，《Fate/stay night》（Fate/UBW/HF 三条路线）是十年后的第五次圣杯战争。',
    avoidMistakes:
      '绝不能说“一起联机开黑打 FGO”或“FGO 打排位赛”；不要把阿尔托莉雅、尼禄、贞德等武内脸角色混为一谈，也不要把《Fate/Zero》和《Fate/stay night》的圣杯战争顺序搞反或编造不存在的从者宝具。',
    source: 'builtin',
  },
  {
    canonicalName: '博德之门3',
    aliases: ['博德之门', 'bg3', 'baldurs gate'],
    category: 'game',
    modeType: '双人/多人合作',
    coreConcept:
      '拉瑞安工作室基于龙与地下城（DND 5e）规则打造的超高自由度 CRPG，掷骰子判定对话与行动、回合制战术战斗、海量剧情分支，支持 1-4 人联机合作推剧情。',
    playerSlang: [
      '过检定 / 掷大成功（20）/ 大失败（1）',
      'SL 大法（反复存读档刷骰子或救剧情）',
      '荣誉模式（单存档高难，团灭即终结）',
      '长休 / 短休（回血回法术位，触发营地剧情）',
      '起源队友（影心/阿斯代伦/盖尔/莱埃泽尔/威尔/卡菈克）',
      '邪念线（黑暗冲动起源）/ 善线 / 混沌乐子人路线',
      '推人坠崖 / 烟粉桶艺术（利用地形与炸药桶逃课）',
    ],
    verifiedFacts:
      '共三大章节，强调角色扮演与选择后果；战斗为回合制网格走位与法术动作资源管理，不是即时动作砍杀游戏，也没有竞技排位赛。',
    avoidMistakes: '不是即时动作游戏，也没有竞技排位赛；不要瞎编不存在的 DND 法术或队友剧情。',
    source: 'builtin',
  },
  {
    canonicalName: '艾尔登法环',
    aliases: ['老头环', '法环', 'elden ring', '黄金树幽影'],
    category: 'game',
    modeType: '单机/非对抗',
    coreConcept:
      'FromSoftware 开放世界魂系动作 RPG，主角“褪色者”探索交界地成为艾尔登之王，高难度 Boss 战与箱庭探索并重，DLC 为《黄金树幽影》。',
    playerSlang: [
      '老头环 / 褪色者 / 交界地',
      '赐福点（存档回血点，俗称坐火）',
      '摇骨灰 / 仿身泪滴大哥（召唤分身帮打 Boss）',
      '逃课（用轮椅流派/地形低门槛过 Boss）',
      '女武神水鸟乱舞（玛莲妮亚经典高难招式）',
      '大树守卫（出新手村第一个劝退 Boss）',
      '读指令 / 慢刀（Boss 针对玩家喝药或翻滚的攻击节奏）',
      '画符摇好哥哥（联机召唤其他玩家帮忙打 Boss）',
    ],
    verifiedFacts:
      '主打单人探索开荒、加点配装（战灰、护符、祷告、魔法），支持通过召唤符联机请人助战或入侵，非传统 MMO 团本或天梯排位游戏。',
    avoidMistakes: '不要说成传统 MMO 副本团本或常规排位匹配游戏。',
    source: 'builtin',
  },
  {
    canonicalName: '动物森友会',
    aliases: ['动森', '集合啦！动物森友会', 'animal crossing'],
    category: 'game',
    modeType: '单机/非对抗',
    coreConcept:
      '任天堂 Switch 治愈系生活模拟游戏，时间与现实世界同步，玩家在无人岛建岛装修、还狸克房贷、集图鉴、与小动物岛民慢节奏日常互动。',
    playerSlang: [
      '岛建（规划地形河流建筑，经常拆了重来）',
      '大头菜 / 炒菜（周日买大头菜、周一到周六盯菜价低买高卖）',
      '刷岛民 / 露营地（寻找心仪小动物如杰克/美玲/茶茶丸）',
      '串门摸家具（去好友岛上拿一下放下即可解锁目录购买）',
      '还房贷（给狸克还铃钱升级房子）',
      '流星雨许愿 / 找傅珂摸 DIY 手册',
      '摸鱼养老',
    ],
    verifiedFacts:
      '节奏极慢、零胜负压力，主打美学布置与好友互相串门拍照、交换大头菜高价岛和家具目录，完全没有战斗打怪、副本或排位段位。',
    avoidMistakes: '绝不能说战斗副本、排位掉分或数值强度榜。',
    source: 'builtin',
  },
  {
    canonicalName: '怪物猎人',
    aliases: ['怪猎', '猛汉王', 'monster hunter', '荒野', '世界', '崛起', '冰原', '曙光'],
    category: 'game',
    modeType: '双人/多人合作',
    coreConcept:
      '卡普空硬核动作狩猎合作系列（代表作《世界/冰原》《崛起/曙光》《荒野》），1-4 人选择 14 种各具特色的武器讨伐巨型怪物、剥取素材锻造装备。',
    playerSlang: [
      '猛汉王 / 猎人 / 苍蓝星',
      '三猫（任务共三次倒地机会，猫车三次即任务失败）',
      '太刀见切居合 / 大剑真蓄 / 盾斧超解 / 狩猎笛吹旋律',
      '吃猫饭（出任务前吃料理加血量和 Buff）',
      '断尾 / 破头 / 捕获（放陷阱扔麻醉玉抓活怪）',
      '读心芯片（越想要的稀有玉/天鳞越刷不出来）',
      '发救难信号（SOS 摇野队大佬来帮忙）',
      '配装 / 刷珠子护石',
    ],
    verifiedFacts:
      '共 14 种武器且操作逻辑差异极大，核心乐趣在于摸清怪物招式前摇、合作狩猎与装备词条搭配，纯 PVE 合作无 PVP 排位。',
    avoidMistakes: '没有 PVP 排位对战；不要混淆不同武器招式或凭空造怪物名。',
    source: 'builtin',
  },
  {
    canonicalName: '最终幻想14',
    aliases: ['ff14', 'ffxiv', '光之战士', '艾欧泽亚'],
    category: 'game',
    modeType: 'MMO/大型多人',
    coreConcept:
      'SE 大型剧情向 MMORPG，玩家扮演“光之战士”，单角色可自由切换全战斗/生产/采集职业，兼具史诗主线、休闲社交与高难团本。',
    playerSlang: [
      '光呆（光之战士爱称）/ 豆芽（新人标识）/ 导师',
      '日随（每日随机副本）/ 主线豆芽',
      '零式 / 绝本（8 人高难副本开荒，讲究机制背板与固定队配合）',
      '幻化（外观穿搭，俗称暖暖才是终极玩法）',
      '搓生产 / 挖宝 / 金碟游乐场（打牌赛鸟玩小游戏）',
      '买房装修 / 挂机贴贴（主城海都发呆聊天）',
      'T/N/D（坦克、治疗奶妈、输出职能）',
    ],
    verifiedFacts:
      '副本以 4 人轻锐、8 人讨伐/大型任务与 24 人团队任务为主，社区氛围偏温和重社交与故事体验，高难副本强调固定队沟通磨合。',
    avoidMistakes: '不要瞎编不存在的职业或虚假副本机制。',
    source: 'builtin',
  },
  {
    canonicalName: '永劫无间',
    aliases: ['永劫', 'naraka', '振刀'],
    category: 'game',
    modeType: '竞技对战/排位',
    coreConcept:
      '网易 24 工作室冷兵器武侠动作吃鸡竞技游戏，以“普攻—蓝色霸体蓄力—红色振刀”石头剪刀布博弈及飞索高机动拉扯为核心，兼具征神之路 PVE。',
    playerSlang: [
      '振刀（克制蓝霸体并打掉对方武器，极具成就感）',
      '蓄转振 / 骗振（心理博弈假动作）',
      '蓝霸体 / 金霸体 / 钩锁飞索追击',
      '三排振刀 / 拆火（队友被连招时出手打断救人）',
      '博弈 / 拼刀 / 拉状态打药',
      '劫宝 / 振不出来红温',
    ],
    verifiedFacts:
      '支持单排、双排、三排天选之人排位与娱乐模式，武器含太刀、长剑、阔刀、长枪、匕首、双刀等，不同英雄有专属 F 小技能与 V 奥义大招。',
    avoidMistakes: '不要说成传统枪战射击 FPS。',
    source: 'builtin',
  },
  {
    canonicalName: '鸣潮',
    aliases: ['wuthering waves', '漂泊者'],
    category: 'game',
    modeType: '抽卡/开放世界/二游',
    coreConcept:
      '库洛游戏开放世界高速动作 RPG，主角“漂泊者”，核心卖点为弹刀、极限闪避反击的流畅动作手感与“声骸”捕捉吸收养成系统。',
    playerSlang: [
      '漂泊者 / 声骸（打怪吸收的宠物/装备词条系统）',
      '合轴（速切角色取消后摇同步打伤害的高阶手法）',
      '弹刀 / 极限闪避 / 变奏延奏技能（切人连携）',
      '刷胚子 / 声骸副词条坐牢',
      '深塔（逆境深塔）/ 全息战略（高难 Boss 挑战）',
      '抽卡出金 / 歪雪豹',
    ],
    verifiedFacts:
      '主打动作连招、跑酷钩索爬墙与大世界刷声骸，支持多人联机大世界刷怪，没有 PVP 竞技排位。',
    avoidMistakes: '不要和原神七元素反应机制混为一谈，无 PVP 排位。',
    source: 'builtin',
  },
  {
    canonicalName: '绝区零',
    aliases: ['zzz', '绳匠'],
    category: 'game',
    modeType: '抽卡/开放世界/二游',
    coreConcept:
      '米哈游都市潮酷风格动作游戏，以“新艾利都”与“空洞”为背景，主角兄妹法厄同为“绳匠”，核心玩法为三人小队快节奏招架弹刀、失衡连携与邦布助战。',
    playerSlang: [
      '绳匠 / 录像店（主角兄妹据点）',
      '邦布（萌系兔耳助战机器人）',
      '弹刀 / 招架支援（黄光切人格挡反击）',
      '打失衡 / 连携技（把怪打进失衡条爆发输出）',
      '驱动盘（装备词条刷取）/ 式舆防卫战（周期高难本）',
      '手感爽 / 动作反馈脆',
    ],
    verifiedFacts:
      '采用箱庭都市街区互动 + 关卡制动作战斗结构，并非无缝大世界跑图探索，无 PVP 排位。',
    avoidMistakes: '不是大世界无缝跑图探索，无 PVP 排位。',
    source: 'builtin',
  },
  {
    canonicalName: 'CS2',
    aliases: ['csgo', '反恐精英', '打cs'],
    category: 'game',
    modeType: '竞技对战/排位',
    coreConcept:
      'Valve 经典 5v5 硬核战术爆破 FPS，CT 与 T 攻防轮换，纯枪法急停、投掷物道具配合与经济管理决胜，没有任何英雄超能力技能。',
    playerSlang: [
      '急停 / 压枪 / 预瞄 / 拉枪',
      '道具（烟雾弹/闪光弹/燃烧瓶/手雷，俗称“丢颗过点烟/全白”）',
      'ECO 局（存钱不买长枪）/ 强起 / 半起 / 起大狙（AWP）',
      'Rush B / 转点 / 摸静步 / 断后 / 补枪',
      '白给 / 马了 / 残局大师 / 拆包时间不够',
      '炙热沙城2（Dust2）/ 荒漠迷城（Mirage）/ 炼狱小镇（Inferno）',
      '开箱 / 饰品磨损',
    ],
    verifiedFacts:
      'CS2 基于 Source 2 引擎，引入体积动态烟雾弹（手雷可炸散烟雾、子弹可穿孔）；硬核依赖团队报点与道具协同。',
    avoidMistakes: '没有英雄技能系统（那是无畏契约/守望先锋的设定）。',
    source: 'builtin',
  },
  {
    canonicalName: 'Apex英雄',
    aliases: ['apex', '派派'],
    category: 'game',
    modeType: '竞技对战/排位',
    coreConcept:
      '重生娱乐三人小队为主的高机动英雄大逃杀 FPS，以滑铲跳板身法、护甲进化机制、长 TTK（跟枪拉扯）与传奇技能配合闻名。',
    playerSlang: [
      '打派派 / 三排坐牢',
      '身法（SG 超级跳 / TS 转向跳 / 蹬墙跳）',
      '跟枪 / 锁了 / 一梭子倒一个 / 碎甲（打碎对方护盾）',
      '劝架（俗称“黄雀”，最容易被第三队偷屁股）',
      '进化甲（白/蓝/紫/红甲）/ 拉电（打大电小电回护盾）',
      '拉人 / 买牌子复活 / 跳伞抢点',
      '毒圈 / 决赛圈拉扯',
    ],
    verifiedFacts:
      '地图大且节奏快，护盾需要靠打伤害或收集进化点升级，倒地后可被队友扶起或捡取旗帜在复活信标复活。',
    avoidMistakes: '不要说成爆破模式或回合制游戏。',
    source: 'builtin',
  },
  {
    canonicalName: '我的世界',
    aliases: ['mc', 'minecraft'],
    category: 'game',
    modeType: '双人/多人合作',
    coreConcept:
      '全球知名沙盒方块建造与生存游戏，超高自由度支持生存探险、红石机械、建筑美学、模组（Mod）整合包与多人联机服务器共建。',
    playerSlang: [
      '开局先撸树 / 要致富先撸树',
      '火柴盒（新手建的方方正正简陋房子）',
      '下矿 / 挖钻石 / 岩浆洗澡（全身装备掉岩浆）',
      '苦力怕（爬行者，贴脸自爆炸房子）/ 末影人 / 末影龙',
      '红石大佬（做自动化农场与逻辑电路）',
      '光影材质包 / 打 Mod 整合包 / 开服联机养老',
      '建筑党 / 生存党 / 生电（生存电路）',
    ],
    verifiedFacts:
      '核心模式分生存模式、创造模式与极限模式，联机玩法可合作盖房养猫打末影龙，也可玩小游戏服务器（如起床战争）。',
    avoidMistakes: '不要强行套用排位段位概念。',
    source: 'builtin',
  },
  {
    canonicalName: '空洞骑士',
    aliases: ['hollow knight', '丝之歌'],
    category: 'game',
    modeType: '单机/非对抗',
    coreConcept:
      'Team Cherry 打造的 2D 手绘类银河战士恶魔城单机神作，背景为昆虫王国“圣巢”，以深邃孤寂的美术配乐、精妙立体地图与高难 Boss 战著称。',
    playerSlang: [
      '小骑士 / 圣巢 / 苍绿之径 / 泪水之城',
      '椅子（存档回血长椅）/ 买地图找柯尼法',
      '下劈（跳起向下砍钉刺或怪物借力弹跳）',
      '护符配装（如快速劈砍/萨满之石/锋利之影）',
      '苦痛之路（极具折磨感的隐藏跳跳乐关卡）',
      '螳螂领主 / 梦魇之王格林 / 辐光 / 五门（神居连战）',
      '苦等《丝之歌》（玩家常年的梗，调侃续作延期）',
    ],
    verifiedFacts:
      '纯单人 2D 动作探索游戏，死亡后会在原地留下虚空阴影，需跑尸找回吉欧货币；无联机排位。',
    avoidMistakes: '纯单机无联机排位。',
    source: 'builtin',
  },
  {
    canonicalName: '恋与深空',
    aliases: ['深空', '乙游'],
    category: 'game',
    modeType: '抽卡/开放世界/二游',
    coreConcept:
      '叠纸 3D 第一人称恋爱互动 + 轻动作搭档战斗手游，主打高精度建模、沉浸式陪伴互动与剧情思念卡收集。',
    playerSlang: [
      '单推 / 端水（只推一位男主还是多位都喜欢）',
      '日卡 / 月卡 / 混池 / 叠卡（抽卡池与培养用语）',
      '沈星回 / 黎深 / 祁煜 / 秦彻 / 夏以昼（男主）',
      '拍大头贴 / 抓娃娃 / 喵喵牌（游戏内日常互动小玩法）',
      '搭档战斗 / 破盾 / 猎人锦标赛',
      '临空市 / 陪伴系统',
    ],
    verifiedFacts:
      '核心体验为个人沉浸式情感陪伴、剧情互动与搭档打怪副本，不存在多人 PVP 排位对抗。',
    avoidMistakes: '不要编造不存在的男主名字或多人 PVP 排位玩法。',
    source: 'builtin',
  },
  {
    canonicalName: '光·遇',
    aliases: ['光遇', 'sky'],
    category: 'game',
    modeType: '双人/多人合作',
    coreConcept:
      '陈星汉 thatgamecompany 开发的唯美社交冒险治愈游戏，玩家化身“光之后裔”在云端王国飞翔跑图、收集烛火与光翼、与陌生人点亮蜡烛交友。',
    playerSlang: [
      '跑图（每天按路线收烛火攒白蜡烛）',
      '固玩（固定一起跑图聊天的好友）/ 监护人 / 崽崽',
      '烧花（烧黑暗植物）/ 蹭云 / 弹琴 / 牵手背背飞',
      '复刻先祖（返场限时兑换斗篷发型）',
      '献祭 / 暴风眼（通关重生换升华蜡烛）',
      '小黑（还没互点火看不到装扮的陌生人）/ 社恐孤狼',
      '遇境 / 云巢 / 霞谷 / 雨林 / 暮土（冥龙皮皮虾撞人掉翼）',
    ],
    verifiedFacts:
      '没有打怪升级、排位或竞技对抗，核心乐趣在于风景打卡、穿搭换装、合奏乐器与轻松温柔的陪伴社交。',
    avoidMistakes: '没有战斗打怪、排位或竞技对抗。',
    source: 'builtin',
  },
  {
    canonicalName: '胡闹厨房',
    aliases: ['分手厨房', '煮糊了', 'overcooked', '胡闹厨房2', '胡闹厨房全都好吃'],
    category: 'game',
    modeType: '双人/多人合作',
    coreConcept:
      'Team17 发行的高能欢乐 1-4 人合作烹饪派对游戏（俗称“分手厨房”），在限时的奇葩动态厨房里分工切菜、煮锅、摆盘、洗碗、灭火，极度考验沟通默契。',
    playerSlang: [
      '分手厨房 / 友谊检测器（忙乱时容易互相大喊）',
      '主厨分工（切菜位 / 炒锅位 / 传菜洗碗位）',
      '厨房着火了快拿灭火器！（锅烧糊起火名场面）',
      '投掷传菜（2代及合集支持隔空扔食材）',
      '冲三星 / 四星（按分数拿星评价）',
      '上错菜 / 盘子没洗 / 掉下移动卡车或浮冰',
      '合集版《全都好吃（All You Can Eat）》支持跨平台联机',
    ],
    verifiedFacts:
      '经典关卡充满移动地板、传送带、分体木筏、马路穿梭等捣乱地形；玩得好的关键是“不互相指责、提前喊出下一步缺什么”，非常适合朋友和暧昧期男女连麦欢乐破冰。',
    avoidMistakes: '不是经营餐厅收钱养成游戏，也不是排位 PVP；核心是限时合作出餐拿星。',
    source: 'builtin',
  },
  {
    canonicalName: '鹅鸭杀',
    aliases: ['goose goose duck', '鹅鹅鸭', '太空狼人杀'],
    category: 'game',
    modeType: '派对/推理/桌游',
    coreConcept:
      'Gaggle Studios 开发的多人实时语音阵营推理派对游戏（类狼人杀），玩家分属好人“鹅”、坏人“鸭”与各怀鬼胎的“中立”三大阵营，边做任务边盘逻辑互演。',
    playerSlang: [
      '三方阵营：鹅（好人）/ 鸭（狼人）/ 中立（呆呆鸟、鹈鹕、秃鹫、鸽子等）',
      '呆呆鸟（被大家投票投出去就能独赢，所以拼命装可疑骗票）',
      '鹈鹕（能把人整吞进肚子里，肚子里还能开麦聊天）',
      '加拿大鹅（谁刀它谁会自动立刻报警，常用来验身份）',
      '网红鹅（死了全场好人立刻收到提示）/ 肉汁（做任务加赏金、不能独处）',
      '警长 / 正义使者（带刀好人，警长刀错好人会双死）',
      '报警开会 / 盘逻辑 / 抱团 / 单走 / 钻管道 / 拉铃 / 关灯破坏',
      '硬保 / 踩人 / 金水 / 铁狼 / 演戏',
    ],
    verifiedFacts:
      '核心魅力在于内置近距离语音（靠近就能听见聊天，甚至鹈鹕肚子里开麦）和爆笑的演技互坑，氛围比传统面杀轻松许多，非常适合熟人组局破冰。',
    avoidMistakes: '绝不能把鹅鸭杀的独有职业（呆呆鸟/鹈鹕/加拿大鹅）和传统狼人杀（预言家/女巫/守卫）混为一谈，也没有排位天梯。',
    source: 'builtin',
  },
  {
    canonicalName: '桌游 / 剧本杀',
    aliases: ['桌游', '剧本杀', '德式策略桌游', '德策', '美式桌游', '毛线桌游', '跑团'],
    category: 'game',
    modeType: '派对/推理/桌游',
    coreConcept:
      '线下（或线上平台如 BGA）面对面社交互动游戏，桌游分为重策略演算的“德式桌游”、重代入剧情的“美式桌游”与轻松破冰的“毛线/派对桌游”；剧本杀则侧重角色扮演、搜证推凶或沉浸情感体验。',
    playerSlang: [
      '德策（德式策略，如卡坦岛、璀璨宝石、工业革命、方舟动物园、展翅翱翔，低随机重规划）',
      '毛线（规则简单 5 分钟上手的轻量派对桌游，如行动代号、画物语、阿瓦隆）',
      '推新 / 开车 / 凑一桌 / 拼车（组局凑人）',
      '长考（思考回合太久）/ 算分 / 跑分 / 卡位（抢走别人想要的资源格）',
      '剧本杀类型：硬核推理本 / 机制阵营本 / 情感沉浸本 / 欢乐撕逼本 / 恐怖本',
      'DM（主持人）/ 盘本 / 锁凶 / 核诡（核心诡计）/ 菠萝头（情感本完全哭不出来的人）',
      '防剧透 / 贴脸（用场外情绪发誓，桌游圈较忌讳）',
    ],
    verifiedFacts:
      '线下桌游吧与剧本杀店是极佳的同好结识与熟人聚会场景；德式策略玩家往往享受规则拆解与优雅最优解，毛线派对与欢乐本更偏气氛活跃。',
    avoidMistakes: '不要把德式策略桌游和剧本杀混为一谈，也不要在聊悬疑推理本时随口剧透核心凶手。',
    source: 'builtin',
  },

  // ===================== BUILT-IN LIFESTYLE HOBBIES (19) =====================
  {
    canonicalName: '手冲咖啡 / 精品咖啡探店',
    aliases: ['手冲咖啡', '精品咖啡探店', '咖啡探店', '手冲', '咖啡', '独立咖啡馆', '手冲壶'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '追求产地风味与萃取工艺的咖啡文化，包括自己在家用滤杯手冲单品豆，以及在城市里打卡风格独特的独立精品咖啡馆。',
    playerSlang: [
      'SOE（单一产地浓缩）/ 拼配豆',
      '水洗（干净明亮）/ 日晒（果香甜感强）/ 蜜处理 / 厌氧发酵',
      '浅烘（偏花果酸质，如埃塞俄比亚耶加雪菲、瑰夏）/ 中深烘（坚果巧克力焦糖调）',
      '滤杯（V60/蛋糕杯/聪明杯）/ 粉水比（如 1:15）/ 闷蒸 / 三段式注水 / 过萃（苦涩）与萃不足（尖酸水感）',
      'Dirty（冰牛奶上直接接热浓缩，讲究大口喝出冷热分层）',
      '澳白（Flat White，比拿铁奶泡薄、咖啡味更浓）/ 创意特调',
      '主理人店 / 社区小店 / 试喝手冲风味轮',
    ],
    verifiedFacts:
      '精品咖啡爱好者的乐趣在于尝出不同产地豆子的风味层次（柑橘、茉莉花、莓果、可可等）和安静舒适的咖啡馆空间体验，并非只为了提神。',
    avoidMistakes: '不要把浅烘手冲的明亮果酸误解成“咖啡坏了发酸”，也不要把 Dirty 拿吸管搅匀着喝说成行家操作。',
    source: 'builtin',
  },
  {
    canonicalName: '拼装模型',
    aliases: ['模型', '高达', '胶佬', '拼装', '万代', '机娘', 'gunpla'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '通过剪下板件、修整水口、组装与涂装完成机甲/载具/场景模型的手作爱好（以高达 Gunpla、军模、机娘等最具代表性），极具专注与解压感。',
    playerSlang: [
      '胶佬（模型玩家自称）/ 堆积、山积（买了一堆盒子没时间拼）',
      '素组（只拼装不上大面积漆，新手到老手都常玩）',
      '水口（剪下零件留下的小凸起）/ 剪钳（单刃神手钳）/ 笔刀打磨',
      '渗线（用渗线液勾勒刻线增加立体感）/ 水贴 / 喷消光保护漆（去掉塑料反光感）',
      '比例系列：HG（1/144入门丰富）/ RG（1/144精细内构）/ MG（1/100骨架经典）/ PG（1/60镇宅大件）',
      '烂尾（拼到一半搁置）/ 掰掰乐（把玩关节松紧度）',
    ],
    verifiedFacts:
      '拼装模型的快乐在于沉浸式动手解压、一点点把零散板件变成精密成品的成就感，很多玩家周末听着播客或音乐能拼一下午。',
    avoidMistakes: '不要把拼装模型（需要自己剪板件拼装）和买来直接摆着的成品PVC手办混为一谈。',
    source: 'builtin',
  },
  {
    canonicalName: '胶片摄影 / 摄影画册',
    aliases: ['胶片摄影', '摄影', '胶片', '摄影画册', '扫街', '拍胶片', 'ccd'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '使用传统底片相机（135 或 120 胶卷）拍摄并在冲扫后收获不可预知质感与色彩的摄影爱好，看重“按下快门的克制感”与等待成片的仪式感。',
    playerSlang: [
      '135 胶卷（常见36张）/ 120 中画幅 / 傻瓜机（PS机）/ 单反旁轴',
      '常见胶卷：柯达金 200（暖调日常）/ 富士 C200（日系青绿）/ 炮塔 Portra 400（人像）/ 电影卷（5207/5219）',
      '过片 / 测光 / 估焦 / 景深 / 光圈优先',
      '冲扫（寄去冲洗店冲洗+扫描成电子版）/ 扫街（街头人文抓拍）',
      '颗粒感 / 宽容度 / 漏光 / 废片（没对上焦或欠曝）',
      '摄影画册 / 展讯 / 构图留白',
    ],
    verifiedFacts:
      '一卷胶片通常只有 36 张且胶卷与冲扫都有成本，因此拍胶片的人往往更珍惜观察光影与生活瞬间的过程，等待冲扫出片像拆盲盒一样开心。',
    avoidMistakes: '不要把胶片相机和数码滤镜软件混为一谈，也不要乱说“拍完立刻在相机屏幕回看删掉”（胶片机没有回放屏）。',
    source: 'builtin',
  },
  {
    canonicalName: '看科幻电影 / 独立电影',
    aliases: ['看科幻电影', '科幻电影', '独立电影', '电影', '看电影', '文艺片'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '热衷通过大银幕或居家观影探索世界观设定、视听语言与人性情感的电影爱好者，涵盖硬核科幻大片与风格鲜明的独立/艺术院线电影。',
    playerSlang: [
      '硬科幻（偏重物理/科技逻辑，如《星际穿越》《降临》《2001太空漫游》）/ 赛博朋克（《银翼杀手2049》）',
      '独立电影 / A24 出品（近年最具辨识度的独立制片厂）/ 艺术院线',
      '视听语言 / 镜头调度 / 长镜头 / 配乐封神 / 氛围感',
      '二刷三刷 / 拉片（逐帧分析镜头和叙事）/ 彩蛋与留白解读',
      'IMAX / 杜比影院 / 电影节展映抢票 / 豆瓣标记想看',
      '烂尾 / 节奏拖沓 / 后劲太大（看完久久走不出来）',
    ],
    verifiedFacts:
      '影迷聊天时更喜欢聊“某一段镜头带给自己的后劲、代入感或脑洞延伸”，而不是背诵百科式的导演履历或强行剧透。',
    avoidMistakes: '不要在确认对方看过之前随口剧透结局反转，也不要编造不存在的导演或奖项。',
    source: 'builtin',
  },
  {
    canonicalName: '养猫 / 撸猫',
    aliases: ['养猫', '撸猫', '吸猫', '猫奴', '猫咪'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '与猫咪共同生活或热衷猫咖/街头邂逅猫咪的治愈系日常爱好，兼具陪伴情绪价值与科学喂养照料。',
    playerSlang: [
      '主子 / 铲屎官 / 哈基米 / 毛孩子',
      '踩奶（猫咪安心时用前爪交替按压）/ 开拖拉机（满足时的呼噜声）',
      '飞机耳（紧张或生气耳朵压平）/ 哈气 / 炸毛',
      '凌晨跑酷 / 半夜蹦迪（猫咪夜间精力爆发）',
      '猫条 / 冻干 / 罐头 / 化毛膏 / 猫砂盆铲屎',
      '田园猫（狸花、大橘、奶牛、三花）/ 美短 / 英短 / 布偶 / 暹罗',
      '吸猫 / 埋肚子 / 绝育戴伊丽莎白圈',
    ],
    verifiedFacts:
      '猫咪性格独立且有边界感，养猫人非常爱分享自家猫的搞笑抓拍、挑食日常和睡姿，真诚夸奖或好奇对方猫咪的性格细节极易拉近距离。',
    avoidMistakes: '不要拿对猫有毒的食物（如巧克力、洋葱、百合花、葡萄）开“喂猫吃”的错误玩笑。',
    source: 'builtin',
  },
  {
    canonicalName: '逛独立书店 / 推理小说',
    aliases: ['逛独立书店', '独立书店', '推理小说', '书店', '看书', '悬疑推理'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '喜欢在选书品味独特、空间静谧的独立书店漫游发掘纸质书，以及痴迷逻辑解谜与人性洞察的推理悬疑阅读爱好。',
    playerSlang: [
      '本格推理（重密室、不在场证明与公平线索解谜，如岛田庄司、绫辻行人）',
      '社会派推理（重作案动机与社会现实反思，如松本清张、东野圭吾部分作品）',
      '新本格 / 暴风雪山庄模式（孤岛/大雪封山封闭空间连续案件）',
      '叙诡（叙述性诡计，利用文字视角盲区误导读者，剧透即毁）',
      '伏线回收 / 反转 / 泄底（严禁剧透核心诡计）',
      '独立书店选书、书店文创印章、阅读空间、淘绝版书',
    ],
    verifiedFacts:
      '推理迷最看重“阅读公平性”和“不泄底（绝不剧透凶手与诡计）”；独立书店往往附带咖啡座、手作展或沙龙，是极佳的安静约会去处。',
    avoidMistakes: '绝对禁止在聊天中随意剧透经典推理小说的凶手或叙诡，也不要编造虚构的作者作品名。',
    source: 'builtin',
  },
  {
    canonicalName: '逛美术馆 / 看建筑与艺术展',
    aliases: ['逛美术馆', '看展', '逛建筑与艺术展', '看展与播客', '美术馆', '艺术展', '建筑展'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '走进美术馆、当代艺术空间或独立画廊，感受绘画、装置、摄影、建筑空间与光影叙事的审美体验。',
    playerSlang: [
      '展讯（展览排期信息）/ 早鸟票 / 闭展前冲一波',
      '策展思路 / 展陈动线 / 留白 / 光影关系 / 空间尺度',
      '装置艺术 / 新媒体互动展 / 原画设定集 / 周边帆布袋明信片',
      '错峰看展（工作日或刚开馆去，避开人挤人纯拍照打卡）',
      '语音导览 / 看展搭子 / 看完顺路喝杯咖啡复盘观感',
    ],
    verifiedFacts:
      '真正喜欢看展的人不一定追求背诵艺术史术语，更享受在安静空间里被某幅画、某束光或某种建筑结构触动的直觉感受。',
    avoidMistakes: '不要故作高深堆砌空洞艺术批评词汇，也不要嘲讽“看不懂现代艺术”。',
    source: 'builtin',
  },
  {
    canonicalName: '听播客 / 播客主播',
    aliases: ['听播客', '播客', '播客主播', '小宇宙'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '以长音频对谈、故事叙事或知识分享为核心的陪伴型内容消费与创作，常作为通勤、做家务、散步或睡前的“声音陪伴”。',
    playerSlang: [
      '小宇宙（国内最主流中文播客 App）/ Apple Podcasts',
      '电子榨菜（通勤、做饭、健身时必备的陪伴音频）',
      '单集 / 订阅 / Shownotes（节目时间轴与文字简介）',
      '主播聊天化学反应 / 声音好听 / 催更',
      '剪辑气口、去口癖（播客创作者剪音频最费精力的活）',
      '话题涵盖：文化对谈、科技游戏、商业职场、城市生活、悬疑故事等',
    ],
    verifiedFacts:
      '播客听众之间交换“最近循环听的一期宝藏单集”是非常自然又有深度的破冰与共鸣方式。',
    avoidMistakes: '不要把播客（纯音频长内容）和短视频直播混为一谈。',
    source: 'builtin',
  },
  {
    canonicalName: '脱口秀',
    aliases: ['单口喜剧', '开放麦', '喜剧俱乐部'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '单口喜剧（Stand-up Comedy）线下演出与线上节目文化，演员用生活观察、自嘲与反差逻辑制造笑点，线下剧场氛围极具感染力。',
    playerSlang: [
      '开放麦（票价便宜、演员打磨新段子的试验场，有惊喜也可能冷场）',
      '主打秀 / 拼盘演出 / 个人专场（最成熟完整的一小时演出）',
      '炸场（笑声掌声不断）/ 凉了、冷场 / 接梗、现挂（临场即兴互动）',
      'Callback（后半场巧妙呼应前面埋下的笑点，高级感拉满）',
      '前排互动区（坐第一排容易被演员点名调侃，社恐慎坐、社牛最爱）',
      '谐音梗 / 冒犯的艺术 / 内部梗',
    ],
    verifiedFacts:
      '线下脱口秀票价亲民、时长约 90 分钟、情绪轻松释放，是非常适合朋友聚会或前期低压力约会的优质场景。',
    avoidMistakes: '线下看脱口秀最忌讳偷偷录像拍段子外传或大声接话打断演员节奏（俗称刨活/闹场）。',
    source: 'builtin',
  },
  {
    canonicalName: '密室逃脱',
    aliases: ['密室', '实景密室', '恐怖密室'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '线下实景沉浸解谜或剧情演绎体验，玩家组队在限定时间内破解机关密码、完成剧情任务逃出空间，分纯机械解谜、剧情演绎与微/中/重恐类型。',
    playerSlang: [
      '坦克 / 坦位（敢走在最前面开门探路的勇士）/ 奶妈（殿后保护或安抚情绪）',
      '单线任务（独自去黑屋子拿线索，最考验胆量）',
      '微恐 / 中恐 / 重恐 / 纯机械无恐（选本前必确认恐怖等级）',
      'NPC 演绎（真人演员现场飙戏或追逐）/ 贴脸杀',
      '卡关呼叫场控（对讲机求提示）/ 扶墙走',
      '刷本 / 拼场 / 沉浸布景声光电',
    ],
    verifiedFacts:
      '密室逃脱天然制造协作与紧张后的释放感，约女生玩密室前一定要提前问清楚对方能接受的恐怖程度（纯解谜/微恐最稳妥），切忌强迫恐吓。',
    avoidMistakes: '不要在密室里暴力拆机关或剧透未玩过的主题机关。',
    source: 'builtin',
  },
  {
    canonicalName: '精酿小酒馆 / 精酿啤酒',
    aliases: ['精酿小酒馆', '精酿啤酒', '精酿', 'ipa', '小酒馆', '微醺'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '区别于工业拉格水啤的手工精酿啤酒文化，注重麦芽、啤酒花与酵母发酵带来的丰富香气层次，小酒馆氛围多偏轻松松弛、适合聊天微醺。',
    playerSlang: [
      'IPA（印度淡色艾尔，酒花香气突出带苦度）/ 浑浊 IPA（NEIPA，果香浓郁苦度柔和，新手友好）',
      '小麦啤（德式香蕉丁香香 / 比利时白啤橘皮芫荽籽香，极易入口）',
      '世涛（Stout，黑啤带咖啡巧克力烘焙香）/ 酸啤、古斯（果酸清爽像果汁）',
      'IBU（苦度值）/ ABV（酒精度）/ 生啤打酒墙（Taproom）',
      '飞行套餐（Tasting Flight，一次点 4-6 小杯试不同口味）',
      '微醺小酌（不拼酒不劝酒，重口感与聊天氛围）',
    ],
    verifiedFacts:
      '精酿小酒馆核心文化是“品风味、聊聊天、不劝酒”，飞行套餐非常适合第一次尝试或两人互相分享不同口味。',
    avoidMistakes: '不要把精酿文化等同于酒桌拼酒灌酒，也不要混淆 IPA 的苦香与小麦/果味酸啤的清爽风格。',
    source: 'builtin',
  },
  {
    canonicalName: '烘焙甜点',
    aliases: ['烘焙', '甜点', '做甜品', '司康', '巴斯克', '烘焙甜点'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '在家或烘焙工作室亲手称量材料、烘烤面包蛋糕与西点的治愈系手作爱好，讲究精准配比、温度控制与分享美味的快乐。',
    playerSlang: [
      '司康（Scone，外酥内松配果酱奶油）/ 巴斯克芝士蛋糕（新手零失败且浓郁）',
      '可露丽 / 玛德琳 / 提拉米苏 / 戚风蛋糕（“气疯”蛋糕，蛋白打发和控温极考验手艺）',
      '打发蛋白（湿性发泡/干性发泡）/ 翻拌防消泡 / 黄油软化',
      '水浴法 / 预热烤箱 / 盖锡纸防上色过深 / 减糖版（中国胃最爱“不太甜”）',
      '刚出炉的黄油香气 / 投喂朋友',
    ],
    verifiedFacts:
      '烘焙人听到最高级的夸奖往往是“甜度刚刚好、黄油香味很正、外酥里润”，认真品尝并给出具体口感反馈比泛泛说“好吃”更戳心。',
    avoidMistakes: '不要说“做蛋糕不就是随便倒一起烤吗”，烘焙对克数配比、发酵和炉温都很敏感。',
    source: 'builtin',
  },
  {
    canonicalName: '养绿植',
    aliases: ['绿植', '养花', '多肉', '室内植物', '植物'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '在阳台或室内养护观叶植物、花卉或多肉，通过观察长新叶、修剪换盆感受生命生长节奏的居家慢爱好。',
    playerSlang: [
      '龟背竹 / 琴叶榕 / 天堂鸟 / 蔓绿绒 / 空气凤梨 / 多肉 / 绿萝',
      '见干见湿（土干了再浇透，新手浇水铁律）',
      '控水 / 闷根烂根（浇水太勤又不通风是头号杀手）',
      '散射光（明亮但不暴晒）/ 补光灯 / 通风',
      '缓释肥 / 换盆服盆（刚换盆植物需要适应期）/ 爆新芽、开背（龟背竹长出裂叶）',
      '植物杀手自嘲 vs 绿手指',
    ],
    verifiedFacts:
      '养绿植体现出一个人对生活质感和日常耐心的经营，聊起“哪盆好养活、哪盆刚冒出卷卷的新芽”非常温馨自然。',
    avoidMistakes: '不要随口建议“室内观叶植物天天浇水暴晒”，多数室内绿植怕积水烂根和强光灼叶。',
    source: 'builtin',
  },
  {
    canonicalName: '城市Citywalk / 夜间散步 / 城市骑行',
    aliases: ['城市citywalk', 'citywalk', '夜间散步', '城市骑行', '骑行', '压马路', '散步'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '不赶景点打卡、用双脚或单车漫游城市街巷、梧桐老区、滨江夜风与烟火菜市场的轻量探索方式，松弛感极强。',
    playerSlang: [
      'Citywalk / 压马路 / 随便溜达不设目的地',
      '梧桐区 / 老洋房 / 菜市场烟火气 / 街头小店寻宝',
      '夜骑吹风 / 滨江绿道 / 公路车 / 折叠车（如小布）',
      '踏频 / 均速 / 休闲骑（嘴上说休闲骑结果猛飙车叫“拉爆”）',
      '补给点（半路喝冰美式或吃夜宵）/ 吹晚风放空',
    ],
    verifiedFacts:
      'Citywalk、晚风散步和滨江休闲骑都是低压力、可随时停下喝杯东西且极易产生自然并肩交流的绝佳线下约会方式。',
    avoidMistakes: '不要把轻松休闲的城市漫步/夜骑硬卷成军事化拉练或打卡网红排队流水线。',
    source: 'builtin',
  },
  {
    canonicalName: '看Livehouse / 黑胶唱片',
    aliases: ['看livehouse', 'livehouse', '黑胶唱片', '黑胶', '独立音乐', '乐队演出'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '注重声音质感与现场生命力的音乐爱好：Livehouse 主打近距离站立观看乐队/音乐人现场演出，黑胶唱片则讲究模拟音色、仪式感与整张专辑的完整聆听。',
    playerSlang: [
      'Livehouse：开火车、Pogo（摇滚现场跟着节奏跳）、大合唱、前排贴栏杆、安可（Encore 返场）、暖场乐队、专场/拼盘',
      '风格：独立摇滚（Indie Rock）/ 后摇（纯器乐情绪铺陈）/ 爵士 / 盯鞋 / 城市流行（City Pop）/ 民谣',
      '黑胶：唱机、唱针、功放、底噪（轻微炒豆声的温暖质感）、A/B 面翻面、首版碟、彩胶、淘二手碟',
      '实体专辑 / 签售 / 巡演抢票（秀动/大麦）',
    ],
    verifiedFacts:
      'Livehouse 没有固定座位，气氛直接热烈；听黑胶则安静有温度，很多城市都有黑胶咖啡馆或黑胶酒吧，聊彼此最爱的一张专辑或看过最难忘的现场极易同频。',
    avoidMistakes: '不要把 Livehouse 说成大型体育场对号入座的演唱会，也不要把黑胶唱机当成普通蓝牙音箱。',
    source: 'builtin',
  },
  {
    canonicalName: '美食探店 / 苍蝇馆子 / 自己做饭',
    aliases: ['探寻街头苍蝇馆子', '苍蝇馆子', '美食探店', '探索街头美食', '自己做饭', '做饭', '下厨'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '既热衷发掘藏在巷子里的地道宝藏小店（苍蝇馆子），也享受亲手买菜备菜、在家做出热腾腾家常菜的烟火气生活美学。',
    playerSlang: [
      '苍蝇馆子（门面不大不起眼但味道极正宗的老店）',
      '锅气（猛火快炒独有的焦香，外卖很难还原）/ 碳水快乐 / 烟火气',
      '踩雷 / 拔草 / 二刷 / 本地人私藏清单 / 排队等位',
      '下厨：备菜（最费时间但治愈）、颠勺、炖汤、一人食、复刻博主菜谱、空气炸锅偷懒神器',
      '拿手菜（如番茄牛腩、可乐鸡翅、辣子鸡、意面等）',
    ],
    verifiedFacts:
      '聊吃的是最不容易冷场的话题，问对方“有没有一家藏在私藏清单里的宝藏小店”或“最拿手的一道治愈菜”能立刻打开话匣子。',
    avoidMistakes: '不要把“苍蝇馆子”按字面理解成脏乱差，在川渝及全国食客语境里它特指环境朴素但口味惊艳的宝藏小馆。',
    source: 'builtin',
  },
  {
    canonicalName: '轻徒步露营 / 户外露营',
    aliases: ['轻徒步露营', '户外露营', '露营', '徒步', '轻徒步', '爬山'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '周末逃离城市屏幕、亲近山林草坪的轻量户外生活方式，包括难度适中的郊野徒步路线与带天幕、咖啡和桌椅的休闲营地露营。',
    playerSlang: [
      '轻徒步（当天往返、爬升适中、风景友好）/ 爬升海拔 / 环线 / 轨迹（两步路/六只脚）',
      'Glamping（精致休闲露营）/ 搬家式露营 vs 轻量化（UL）装备',
      '天幕 / 蛋卷桌 / 克米特椅 / 卡式炉 / 营地手冲咖啡 / 焚火台',
      'LNT 无痕山林（自己产生的垃圾全部带走，户外圈基本素养）',
      '三层穿衣法（速干排汗+保暖抓绒+防风冲锋衣）/ 徒步鞋登山杖',
      '追日落 / 看星空 / 听风发呆',
    ],
    verifiedFacts:
      '户外爱好者非常看重“无痕山林”环保意识与天气安全准备，轻松的郊野徒步和草坪天幕咖啡是非常舒展健康的约会选项。',
    avoidMistakes: '不要混淆轻松的当天轻徒步/公园营地露营与高海拔重装极限登山。',
    source: 'builtin',
  },
  {
    canonicalName: '羽毛球 / 健身跑步',
    aliases: ['羽毛球', '健身跑步', '健身', '跑步', '打球', '撸铁'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '规律运动释放多巴胺与保持体能状态的健康生活习惯：羽毛球兼具竞技爽感与强社交属性，健身与跑步注重自我节律和突破。',
    playerSlang: [
      '羽毛球：拉高远球、网前搓球放网、劈吊、重杀、双打轮转补位、磅数（如 24-27 磅）、胜利/尤尼克斯球拍、约球局/畅打',
      '跑步：配速（每公里几分几秒，如 530/600 配速）、心率区间、有氧慢跑（MAF）、LSD 长距离慢跑、堆跑量、半马/全马、PB/PR（个人最好成绩）',
      '健身：撸铁、分化训练（练胸/背/腿/肩）、有氧无氧结合、碳水蛋白质补给、拉伸泡沫轴排酸、练完拍照打卡',
    ],
    verifiedFacts:
      '羽毛球双打或混双是极好的轻松社交运动，但要留意双方水平差距（老手喂球照顾新手体验极加分）；健身跑步人很享受坚持后的精力充沛感。',
    avoidMistakes: '不要把羽毛球说成纯散步运动（对抗强度其实很高），也不要随意评判他人的配速或体态。',
    source: 'builtin',
  },
  {
    canonicalName: '拍Vlog',
    aliases: ['vlog', '拍视频', '剪视频', '短片'],
    category: 'hobby',
    modeType: '生活兴趣',
    coreConcept:
      '用手机、运动相机（如 Pocket 3）或微单记录旅行、露营、日常碎片，并通过剪辑配乐讲出生活故事的创作爱好。',
    playerSlang: [
      'Pocket 3 / 运动相机（GoPro/Insta360）/ 微单稳定器',
      '空镜（环境过渡画面）/ B-roll（辅助氛围镜头）/ 运镜 / 丝滑转场',
      '收音（领夹麦防风毛套）/ 调色套 LUT / 剪映、达芬奇、PR',
      '素材堆积如山（拍了一堆但拖延剪辑，Vlog 博主通病）',
      '踩点配乐 / 字幕花字 / 碎碎念旁白',
    ],
    verifiedFacts:
      '拍 Vlog 的核心是留住生活里会发光的小瞬间，很多人拍完容易卡在“选歌和剪辑素材”，一起讨论镜头画面或帮对方拍一段自然抓拍特别有参与感。',
    avoidMistakes: '不要把随性记录生活的 Vlog 和商业广告片强行等同。',
    source: 'builtin',
  },
];

// Live web-synced knowledge base (server in-memory TTL store, cleared on privacy wipe)
const syncedKnowledgeBase = new Map<string, { entry: HobbyKnowledgeEntry; expiresAt: number }>();
const SYNCED_KB_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours
const MAX_SYNCED_ENTRIES = 120;

export function clearLiveFactCache(): void {
  syncedKnowledgeBase.clear();
}

function normalizeTopicKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[《》【】\[\]()（）·・\s\-_:：/\\]+/g, '');
}

function entryMatchesQuery(entry: HobbyKnowledgeEntry, queryLower: string, queryNorm: string): boolean {
  const canonLower = entry.canonicalName.toLowerCase();
  const canonNorm = normalizeTopicKey(entry.canonicalName);
  if (
    queryLower.includes(canonLower) ||
    (canonNorm.length >= 2 && queryNorm.includes(canonNorm)) ||
    (queryNorm.length >= 2 && canonNorm.includes(queryNorm))
  ) {
    return true;
  }
  return entry.aliases.some((alias) => {
    const aLower = alias.toLowerCase();
    const aNorm = normalizeTopicKey(alias);
    return (
      queryLower.includes(aLower) ||
      (aNorm.length >= 2 && queryNorm.includes(aNorm)) ||
      (queryNorm.length >= 2 && aNorm === queryNorm)
    );
  });
}

export function findBuiltInHobbyEntry(topic: string): HobbyKnowledgeEntry | null {
  const trimmed = topic.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const norm = normalizeTopicKey(trimmed);
  for (const entry of BUILTIN_HOBBY_ENTRIES) {
    if (entryMatchesQuery(entry, lower, norm)) {
      return entry;
    }
  }
  return null;
}

export function findSyncedHobbyEntry(
  topic: string,
  extraEntries?: HobbyKnowledgeEntry[]
): HobbyKnowledgeEntry | null {
  const trimmed = topic.trim();
  if (!trimmed) return null;
  const lower = trimmed.toLowerCase();
  const norm = normalizeTopicKey(trimmed);
  const now = Date.now();

  if (Array.isArray(extraEntries)) {
    for (const entry of extraEntries) {
      if (entry && entry.canonicalName && entryMatchesQuery(entry, lower, norm)) {
        return entry;
      }
    }
  }

  for (const [key, item] of syncedKnowledgeBase.entries()) {
    if (item.expiresAt <= now) {
      syncedKnowledgeBase.delete(key);
      continue;
    }
    if (entryMatchesQuery(item.entry, lower, norm)) {
      return item.entry;
    }
  }
  return null;
}

export function findAnyKnowledgeEntry(
  topic: string,
  extraEntries?: HobbyKnowledgeEntry[]
): HobbyKnowledgeEntry | null {
  return findBuiltInHobbyEntry(topic) ?? findSyncedHobbyEntry(topic, extraEntries);
}

export function upsertSyncedHobbyEntries(entries: HobbyKnowledgeEntry[]): void {
  if (!Array.isArray(entries) || entries.length === 0) return;
  const now = Date.now();
  for (const raw of entries) {
    if (!raw || typeof raw.canonicalName !== 'string' || !raw.canonicalName.trim()) continue;
    const key = normalizeTopicKey(raw.canonicalName);
    if (!key) continue;
    if (syncedKnowledgeBase.size >= MAX_SYNCED_ENTRIES && !syncedKnowledgeBase.has(key)) {
      const oldestKey = syncedKnowledgeBase.keys().next().value;
      if (oldestKey) syncedKnowledgeBase.delete(oldestKey);
    }
    syncedKnowledgeBase.set(key, {
      entry: {
        ...raw,
        canonicalName: raw.canonicalName.trim(),
        aliases: Array.isArray(raw.aliases) ? raw.aliases.filter(Boolean).slice(0, 8) : [],
        playerSlang: Array.isArray(raw.playerSlang) ? raw.playerSlang.filter(Boolean).slice(0, 10) : [],
        source: raw.source === 'builtin' ? 'builtin' : 'web_synced',
      },
      expiresAt: now + SYNCED_KB_TTL_MS,
    });
  }
}

export function getKnowledgeBaseCatalog(): {
  builtInCount: number;
  builtInGamesCount: number;
  builtInHobbiesCount: number;
  syncedCount: number;
  builtInEntries: HobbyKnowledgeEntry[];
  syncedEntries: HobbyKnowledgeEntry[];
} {
  const now = Date.now();
  const syncedEntries: HobbyKnowledgeEntry[] = [];
  for (const [key, item] of syncedKnowledgeBase.entries()) {
    if (item.expiresAt <= now) {
      syncedKnowledgeBase.delete(key);
      continue;
    }
    syncedEntries.push(item.entry);
  }
  return {
    builtInCount: BUILTIN_HOBBY_ENTRIES.length,
    builtInGamesCount: BUILTIN_HOBBY_ENTRIES.filter((e) => e.category === 'game').length,
    builtInHobbiesCount: BUILTIN_HOBBY_ENTRIES.filter((e) => e.category === 'hobby').length,
    syncedCount: syncedEntries.length,
    builtInEntries: BUILTIN_HOBBY_ENTRIES,
    syncedEntries,
  };
}

function matchAllEntriesInHaystack(
  haystack: string,
  extraEntries?: HobbyKnowledgeEntry[]
): HobbyKnowledgeEntry[] {
  const lower = haystack.toLowerCase();
  const norm = normalizeTopicKey(haystack);
  const matched: HobbyKnowledgeEntry[] = [];
  const seenCanon = new Set<string>();

  const tryAdd = (entry: HobbyKnowledgeEntry) => {
    const key = normalizeTopicKey(entry.canonicalName);
    if (seenCanon.has(key)) return;
    // For haystack matching, check whether the entry's canonical name or aliases appear inside haystack
    const canonLower = entry.canonicalName.toLowerCase();
    const canonNorm = normalizeTopicKey(entry.canonicalName);
    const hit =
      lower.includes(canonLower) ||
      (canonNorm.length >= 2 && norm.includes(canonNorm)) ||
      entry.aliases.some((alias) => {
        const aLower = alias.toLowerCase();
        const aNorm = normalizeTopicKey(alias);
        return (aLower.length >= 2 && lower.includes(aLower)) || (aNorm.length >= 2 && norm.includes(aNorm));
      });
    if (hit) {
      seenCanon.add(key);
      matched.push(entry);
    }
  };

  for (const entry of BUILTIN_HOBBY_ENTRIES) {
    tryAdd(entry);
  }

  const now = Date.now();
  for (const [key, item] of syncedKnowledgeBase.entries()) {
    if (item.expiresAt <= now) {
      syncedKnowledgeBase.delete(key);
      continue;
    }
    tryAdd(item.entry);
  }

  if (Array.isArray(extraEntries)) {
    for (const entry of extraEntries) {
      if (entry && entry.canonicalName) {
        tryAdd(entry);
      }
    }
  }

  return matched;
}

/**
 * Identify user-added or newly mentioned games/hobbies that are NOT yet covered
 * in either the built-in verified KB or the live-synced KB.
 */
function findUncoveredTopicsForLiveSync(params: {
  personaGames: string[];
  personaInterests: string[];
  userGames: string[];
  userInterests: string[];
  userMessage?: string;
  extraEntries?: HobbyKnowledgeEntry[];
}): Array<{ name: string; category: 'game' | 'hobby' }> {
  const uncovered: Array<{ name: string; category: 'game' | 'hobby' }> = [];
  const seenNorm = new Set<string>();

  const pushIfUncovered = (raw: string, category: 'game' | 'hobby') => {
    const cleaned = raw.trim().slice(0, 32);
    if (!cleaned || cleaned.length < 2) return;
    const norm = normalizeTopicKey(cleaned);
    if (!norm || seenNorm.has(norm)) return;
    if (findAnyKnowledgeEntry(cleaned, params.extraEntries)) return;
    seenNorm.add(norm);
    uncovered.push({ name: cleaned, category });
  };

  // 1. Explicit 《...》 titles mentioned in the latest user message have top priority
  if (params.userMessage) {
    const bracketMatches = params.userMessage.match(/《([^》]{2,24})》/g) ?? [];
    for (const m of bracketMatches) {
      pushIfUncovered(m.slice(1, -1), 'game');
    }
  }

  // 2. Uncovered games from user & persona profiles (especially custom-added games)
  for (const g of [...params.userGames, ...params.personaGames]) {
    pushIfUncovered(g, 'game');
  }

  // 3. Uncovered lifestyle hobbies from user & persona profiles
  for (const h of [...params.userInterests, ...params.personaInterests]) {
    pushIfUncovered(h, 'hobby');
  }

  // Cap per-turn automatic live lookup to 3 topics to keep chat latency responsive
  return uncovered.slice(0, 3);
}

export const HOBBY_TRUTHFULNESS_RULE = `【游戏与兴趣知识准确度与玩家用词铁律（严禁幻觉与尬聊）】
1. **概念与设定必须 100% 真实**：凡提及任何游戏、动漫、电影、书籍、音乐或兴趣领域的玩法机制、模式类型、角色名、Boss、装备、流派或器材，必须严格符合真实设定（例如：《星露谷物语》《塞尔达传说》《黑神话：悟空》《崩坏：星穹铁道》等绝无“排位掉分/五排连跪”；《双人成行》绝非“单排通关”；《胡闹厨房》是限时合作做菜而非排位对抗；《鹅鸭杀》不要和传统狼人杀角色混为一谈）。
2. **自然使用玩家/同好圈内用词**：在对话和示范话术中，可自然穿插下方【已核验知识库】中的真实玩家/同好交流用词（如“找呀哈哈”“究极手”“红温”“马枪”“献祭”“素组渗线”“浅烘果酸”“开火车”等），让对方觉得你是懂行同好；但切忌像背百科词典一样堆砌术语或居高临下爹味科普。
3. **不懂不瞎编原则**：如果遇到知识库未收录且尚未联网查实的冷门作品、最新补丁数值、冷门角色或生僻流派，**严禁硬编或张冠李戴**！请像真实人类一样坦然表示“这个细节我还没细玩/我不太熟，展开说说？”或顺着对方当下的情绪与体验接话。`;

/**
 * Builds verified hobby & game context (core concepts + player/enthusiast slang + facts + pitfalls)
 * for chat turns, reply assist, icebreakers, scenario generation, and profile diagnosis.
 *
 * When `enableLiveLookup` is true and `liveResearchFn` is supplied, any newly added user/persona
 * game or hobby not yet in the built-in/synced KB is automatically researched live from the web
 * and cached before prompt assembly so hallucinations are prevented.
 */
export async function buildVerifiedHobbyContext(params: {
  personaGames: string[];
  personaInterests?: string[];
  userGames?: string[];
  userInterests?: string[];
  userMessage?: string;
  historySnippet?: string;
  customKnowledgeEntries?: HobbyKnowledgeEntry[];
  enableLiveLookup?: boolean;
  liveResearchFn?: (
    topics: Array<{ name: string; category: 'game' | 'hobby' }>
  ) => Promise<HobbyKnowledgeEntry[]>;
}): Promise<string> {
  // Rehydrate any client-persisted synced knowledge into server memory
  if (Array.isArray(params.customKnowledgeEntries) && params.customKnowledgeEntries.length > 0) {
    upsertSyncedHobbyEntries(params.customKnowledgeEntries);
  }

  const personaGames = params.personaGames ?? [];
  const personaInterests = params.personaInterests ?? [];
  const userGames = params.userGames ?? [];
  const userInterests = params.userInterests ?? [];

  // Auto-sync uncovered user-added games/hobbies or 《...》 works live from the web before answering
  if (params.enableLiveLookup && params.liveResearchFn) {
    const uncovered = findUncoveredTopicsForLiveSync({
      personaGames,
      personaInterests,
      userGames,
      userInterests,
      userMessage: params.userMessage,
      extraEntries: params.customKnowledgeEntries,
    });
    if (uncovered.length > 0) {
      try {
        const syncedEntries = await params.liveResearchFn(uncovered);
        if (syncedEntries.length > 0) {
          upsertSyncedHobbyEntries(syncedEntries);
        }
      } catch {
        // Keep chat resilient even if live web lookup times out
      }
    }
  }

  const combinedHaystack = [
    ...personaGames,
    ...personaInterests,
    ...userGames,
    ...userInterests,
    params.userMessage ?? '',
    params.historySnippet ?? '',
  ].join(' ');

  const matched = matchAllEntriesInHaystack(combinedHaystack, params.customKnowledgeEntries).slice(
    0,
    8
  );

  const sections: string[] = [HOBBY_TRUTHFULNESS_RULE];

  if (matched.length > 0) {
    const factsBlock = matched
      .map((e) => {
        const tag = e.source === 'web_synced' ? '联网核验词条' : '内置权威词条';
        const slangLine =
          e.playerSlang && e.playerSlang.length > 0
            ? `｜同好常用词/黑话：${e.playerSlang.slice(0, 7).join('、')}`
            : '';
        return `- 「${e.canonicalName}」[${e.modeType} · ${tag}]\n  基础概念：${e.coreConcept}\n  核心事实：${e.verifiedFacts}${slangLine}\n  严禁混淆：${e.avoidMistakes}`;
      })
      .join('\n');
    sections.push(
      `【已核验的游戏与兴趣知识库（含基础概念与玩家/同好交流用词，请严格按此真实设定对话）】\n${factsBlock}`
    );
  }

  return sections.join('\n\n');
}
