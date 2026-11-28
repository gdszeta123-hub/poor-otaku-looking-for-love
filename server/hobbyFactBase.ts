/**
 * Verified game & hobby factual grounding base + lightweight live search verifier.
 * Prevents hallucinated game mechanics, wrong genres (e.g. claiming ranked PvP in a single-player
 * cozy game), or fabricated characters/updates during simulated conversations.
 */

interface VerifiedHobbyEntry {
  canonicalName: string;
  aliases: string[];
  modeType: '单机/非对抗' | '双人/多人合作' | '竞技对战/排位' | 'MMO/大型多人' | '抽卡/开放世界/二游' | '生活兴趣';
  verifiedFacts: string;
  avoidMistakes: string;
}

const VERIFIED_HOBBY_ENTRIES: VerifiedHobbyEntry[] = [
  {
    canonicalName: '星露谷物语',
    aliases: ['星露谷', 'stardew', 'stardew valley'],
    modeType: '单机/非对抗',
    verifiedFacts:
      '像素风农场模拟RPG（ConcernedApe开发），核心玩法为种田、钓鱼、下矿洞/骷髅洞穴、养殖、与鹈鹕镇NPC（如塞巴斯蒂安、海莉、谢恩、莉亚、阿比盖尔等）互动结婚、修复社区中心或走Joja路线，支持最多多人联机共建农场（无段位/排位/PVP对抗）。',
    avoidMistakes: '绝不能编造排位赛、天梯段位、抽卡保底、副本团本或吃鸡玩法。',
  },
  {
    canonicalName: '塞尔达传说',
    aliases: ['塞尔达', '旷野之息', '王国之泪', '野炊', '王泪', 'zelda', '海拉鲁'],
    modeType: '单机/非对抗',
    verifiedFacts:
      '任天堂单人开放世界动作冒险系列（代表作《旷野之息》《王国之泪》），主角林克在海拉鲁大陆探索神庙、收集克洛格（呀哈哈）、解谜、用究极手/余料建造拼装左纳乌科技、挑战加侬多夫与人马（莱尼尔）。纯单人游玩，无在线联机开黑或排位模式。',
    avoidMistakes: '绝不能说“一起联机开黑打塞尔达”或“打塞尔达排位赛”，也不能把主角林克叫成塞尔达。',
  },
  {
    canonicalName: '双人成行',
    aliases: ['it takes two', '双影奇境', 'split fiction'],
    modeType: '双人/多人合作',
    verifiedFacts:
      'Hazelight开发的强制双人合作解谜动作游戏，两位玩家分饰科迪（Cody）与小梅（May），在书本哈金博士引导下分屏闯关修复关系（关卡含工具箱、大树、雪景球、玫瑰房间/小象等），支持一人购买好友通行证免费联机。新作同工作室为《双影奇境》。',
    avoidMistakes: '绝不能说自己“一个人单排通关”或“打排位掉分”。',
  },
  {
    canonicalName: '黑神话：悟空',
    aliases: ['黑神话', '悟空', '黑猴', 'black myth'],
    modeType: '单机/非对抗',
    verifiedFacts:
      '游戏科学开发的单人动作RPG，主角为“天命人”，取材《西游记》后传世界观，六大章节（黑风山/黄风岭/小西天/盘丝岭/火焰山/花果山），经典Boss含幽魂（大头）、金池长老、虎先锋、黄风大圣、亢金龙、寅虎、毒敌大王、杨戬、大圣残躯等；核心玩法为棍法（劈/立/戳）、定身术、铜头铁臂、聚形散气、变身与精魄。',
    avoidMistakes: '纯单机无联机开黑、无抽卡、无排位赛；不要把主角误称成原本的孙悟空本人（剧情设定为天命人）。',
  },
  {
    canonicalName: '英雄联盟',
    aliases: ['lol', '峡谷', '联盟', '云顶之弈', '大乱斗', '极地大乱斗', 'aram'],
    modeType: '竞技对战/排位',
    verifiedFacts:
      '拳头游戏5v5 MOBA（召唤师峡谷分上/野/中/下ADC/辅助五路，另有极地大乱斗ARAM与自走棋模式云顶之弈），支持单双排、灵活组排五排、匹配；段位从黑铁/青铜/白银/黄金/铂金/翡翠/钻石/大师/宗师/王者。',
    avoidMistakes: '不要混淆王者荣耀独有英雄/机制，不要凭空编造不存在的英雄技能或虚假赛季规则。',
  },
  {
    canonicalName: '王者荣耀',
    aliases: ['王者', '农', '农药', '峡谷排位'],
    modeType: '竞技对战/排位',
    verifiedFacts:
      '腾讯天美5v5手游MOBA，分对抗路、打野、中路、发育路、游走五位置，核心模式含排位赛、巅峰赛、匹配、娱乐模式，支持双排/三排/五排开黑，段位从倔强青铜到荣耀王者/传奇王者。',
    avoidMistakes: '不要把英雄联盟PC端独有机制（如补刀经济机制完全照搬或视野真眼机制）硬安到王者荣耀里。',
  },
  {
    canonicalName: '无畏契约',
    aliases: ['瓦', '瓦罗兰特', 'valorant', '打瓦'],
    modeType: '竞技对战/排位',
    verifiedFacts:
      '拳头5v5战术射击FPS（融合英雄技能与爆破下包/拆包），角色分决斗、先锋、控场、哨卫四定位（如捷风、雷兹、贤者、幽影、奇乐等），经典武器含狂徒（Vandal）、幻影（Phantom）、冥驹（Operator），支持排位与极速/乱斗模式。',
    avoidMistakes: '不要说成大逃杀吃鸡游戏，不要瞎编特工技能。',
  },
  {
    canonicalName: '原神',
    aliases: ['genshin', '提瓦特'],
    modeType: '抽卡/开放世界/二游',
    verifiedFacts:
      '米哈游二次元开放世界动作RPG，七元素反应系统（风岩雷草水火冰），区域含蒙德、璃月、稻妻、须弥、枫丹、纳塔等，核心为大世界探索、剧情任务、角色抽卡培养、圣遗物刷取与深境螺旋/幻想真境剧诗，支持最多4人联机锄大地/打副本，无PVP排位。',
    avoidMistakes: '没有PVP排位赛或天梯对战，不要虚构不存在的卡池角色或虚假主线结局。',
  },
  {
    canonicalName: '崩坏：星穹铁道',
    aliases: ['星铁', '崩铁', '铁道', 'star rail'],
    modeType: '抽卡/开放世界/二游',
    verifiedFacts:
      '米哈游科幻题材回合制RPG，主角“开拓者”乘星穹列车游历雅利洛-VI、仙舟罗浮、匹诺康尼、翁法罗斯等世界；核心玩法为弱点击破与命途配队、模拟宇宙/差分宇宙、忘却之庭/虚构叙事/末日幻影，纯单人推图+借好友支援角色，无实时联机开黑或PVP。',
    avoidMistakes: '绝不能说“今晚咱俩联机开黑打星铁”或“星铁排位赛”。',
  },
  {
    canonicalName: '博德之门3',
    aliases: ['博德之门', 'bg3', 'baldurs gate'],
    modeType: '双人/多人合作',
    verifiedFacts:
      '拉瑞安工作室基于DND 5e规则打造的CRPG，掷骰子判定+回合制战术战斗+高自由度剧情分支，经典起源队友含影心、阿斯代伦、盖尔、莱埃泽尔、威尔、卡菈克，支持单人游玩或最多4人联机合作推主线。',
    avoidMistakes: '不是即时动作游戏，也没有竞技排位赛；不要瞎编不存在的DND法术或队友剧情。',
  },
  {
    canonicalName: '艾尔登法环',
    aliases: ['老头环', '法环', 'elden ring', '黄金树幽影'],
    modeType: '单机/非对抗',
    verifiedFacts:
      'FromSoftware开放世界魂系动作RPG，主角“褪色者”在交界地探索，DLC为《黄金树幽影》；经典元素含赐福点、骨灰（仿身泪滴）、女武神玛莲妮亚、拉塔恩、梅瑟莫等，支持召唤联机帮打Boss或入侵，但核心以单人开荒探索为主。',
    avoidMistakes: '不要说成传统MMO副本团本或常规排位匹配游戏。',
  },
  {
    canonicalName: '动物森友会',
    aliases: ['动森', '集合啦！动物森友会', 'animal crossing'],
    modeType: '单机/非对抗',
    verifiedFacts:
      '任天堂Switch治愈系生活模拟游戏，核心玩法为无人岛建设、岛建装修、大头菜炒股、抓虫钓鱼集图鉴、与小动物岛民互动及串门摸家具，时间与现实同步，节奏极慢无胜负压力。',
    avoidMistakes: '绝不能说战斗副本、排位掉分或数值强度榜。',
  },
  {
    canonicalName: '怪物猎人',
    aliases: ['怪猎', '猛汉王', 'monster hunter', '荒野', '世界', '崛起', '冰原', '曙光'],
    modeType: '双人/多人合作',
    verifiedFacts:
      '卡普空动作狩猎系列（代表作《世界/冰原》《崛起/曙光》《荒野》），14种武器（太刀、大剑、双刀、弓、重弩、盾斧、狩猎笛等），核心玩法为1-4人合作讨伐大型怪物、采集素材做装备、猫饭与艾露猫随从。',
    avoidMistakes: '没有PVP排位对战；不要混淆不同武器招式或凭空造怪物名。',
  },
  {
    canonicalName: '最终幻想14',
    aliases: ['ff14', 'ffxiv', '光之战士', '艾欧泽亚'],
    modeType: 'MMO/大型多人',
    verifiedFacts:
      'SE大型剧情向MMORPG，玩家扮演光之战士，核心玩法含主线剧情、生产采集、金碟游乐场、装修房屋、4人/8人/24人副本与高难零式/绝本开荒，职业随时自由切换。',
    avoidMistakes: '不要瞎编不存在的职业或虚假副本机制。',
  },
  {
    canonicalName: '永劫无间',
    aliases: ['永劫', 'naraka', '振刀'],
    modeType: '竞技对战/排位',
    verifiedFacts:
      '网易24工作室冷兵器动作吃鸡竞技游戏，核心战斗为普攻、霸体蓄力、振刀三者克制博弈，支持单排/双排/三排与征神之路PVE模式。',
    avoidMistakes: '不要说成传统枪战射击FPS。',
  },
  {
    canonicalName: '鸣潮',
    aliases: ['wuthering waves', '漂泊者'],
    modeType: '抽卡/开放世界/二游',
    verifiedFacts:
      '库洛游戏开放世界动作RPG，主角“漂泊者”，核心卖点为弹刀/闪避反击的高速动作手感、声骸吸收养成系统与大世界跑图探索。',
    avoidMistakes: '不要和原神元素反应机制混为一谈，无PVP排位。',
  },
  {
    canonicalName: '绝区零',
    aliases: ['zzz', '绳匠'],
    modeType: '抽卡/开放世界/二游',
    verifiedFacts:
      '米哈游都市潮酷风格动作游戏，背景为新艾利都与空洞灾害，主角兄妹法厄同为“绳匠”，核心玩法为三人切人弹刀连携的快节奏动作战斗与邦布助战。',
    avoidMistakes: '不是大世界无缝跑图探索，无PVP排位。',
  },
  {
    canonicalName: 'CS2',
    aliases: ['csgo', '反恐精英', '打cs'],
    modeType: '竞技对战/排位',
    verifiedFacts:
      'Valve 5v5硬核战术爆破FPS，CT与T攻防交替，核心为急停枪法、投掷物道具（烟闪火雷）与经济运营，经典地图如炙热沙城2（Mirage/Dust2/Inferno等）。',
    avoidMistakes: '没有英雄技能系统（那是无畏契约/守望先锋的设定）。',
  },
  {
    canonicalName: 'Apex英雄',
    aliases: ['apex', '派派'],
    modeType: '竞技对战/排位',
    verifiedFacts:
      '重生娱乐三人小队为主的英雄大逃杀FPS，主打高机动滑铲身法、英雄技能配合与护甲进化机制。',
    avoidMistakes: '不要说成爆破模式或回合制游戏。',
  },
  {
    canonicalName: '我的世界',
    aliases: ['mc', 'minecraft'],
    modeType: '双人/多人合作',
    verifiedFacts:
      '沙盒方块建造与生存游戏，核心玩法含生存撸树挖矿打末影龙、红石电路、建筑模组与联机服务器共建。',
    avoidMistakes: '不要强行套用排位段位概念。',
  },
  {
    canonicalName: '空洞骑士',
    aliases: ['hollow knight', '丝之歌'],
    modeType: '单机/非对抗',
    verifiedFacts:
      'Team Cherry打造的2D手绘类银河战士恶魔城单机游戏，背景为圣巢，主打精巧地图探索、护符搭配与高难度Boss战（如螳螂领主、格林、辐光），续作《丝之歌》备受期待。',
    avoidMistakes: '纯单机无联机排位。',
  },
  {
    canonicalName: '恋与深空',
    aliases: ['深空', '乙游'],
    modeType: '抽卡/开放世界/二游',
    verifiedFacts:
      '叠纸3D第一人称恋爱互动+轻动作战斗手游，男主含沈星回、黎深、祁煜、秦彻、夏以昼等，核心体验为陪伴互动、剧情卡牌收集与搭档战斗。',
    avoidMistakes: '不要编造不存在的男主名字或多人PVP排位玩法。',
  },
  {
    canonicalName: '光·遇',
    aliases: ['光遇', 'sky'],
    modeType: '双人/多人合作',
    verifiedFacts:
      '陈星汉thatgamecompany开发的社交冒险治愈游戏，核心为跑图收集烛火/光翼、献祭重生、解锁先祖装扮与好友牵手弹琴聊天。',
    avoidMistakes: '没有战斗打怪、排位或竞技对抗。',
  },
];

// Simple in-memory TTL cache for live web fact lookups (30 min TTL, max 60 entries)
const liveFactCache = new Map<string, { digest: string; expiresAt: number }>();
const CACHE_TTL_MS = 30 * 60 * 1000;

function matchVerifiedEntries(haystack: string): VerifiedHobbyEntry[] {
  const lower = haystack.toLowerCase();
  const matched: VerifiedHobbyEntry[] = [];
  for (const entry of VERIFIED_HOBBY_ENTRIES) {
    if (
      lower.includes(entry.canonicalName.toLowerCase()) ||
      entry.aliases.some((alias) => lower.includes(alias.toLowerCase()))
    ) {
      matched.push(entry);
    }
  }
  return matched;
}

/**
 * Extract specific works/hobbies mentioned in angle brackets 《...》 or specific entity cues
 * that aren't already covered by our built-in verified game list.
 */
function extractUncoveredSpecificTopics(
  userMessage: string,
  knownGames: string[],
  matchedCanonical: Set<string>
): string[] {
  const topics: string[] = [];

  // 1. Explicit book/game/anime titles in 《...》
  const bracketMatches = userMessage.match(/《([^》]{2,20})》/g) ?? [];
  for (const m of bracketMatches) {
    const clean = m.slice(1, -1).trim();
    if (clean && !matchedCanonical.has(clean)) {
      topics.push(clean);
    }
  }

  // 2. Games listed on persona/user profile that are actively mentioned in the user message
  //    but not in the built-in verified dictionary
  const lowerMsg = userMessage.toLowerCase();
  for (const g of knownGames) {
    const trimmed = g.trim();
    if (!trimmed || matchedCanonical.has(trimmed)) continue;
    if (lowerMsg.includes(trimmed.toLowerCase())) {
      topics.push(trimmed);
    }
  }

  return Array.from(new Set(topics)).slice(0, 2);
}

async function fetchQuickFactDigest(topic: string): Promise<string | null> {
  const cacheKey = topic.toLowerCase();
  const now = Date.now();
  const cached = liveFactCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.digest;
  }

  try {
    const query = `${topic} 游戏 OR 动漫 OR 玩法 简介 背景`;
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=zh-CN&gl=CN&ceid=CN:zh-Hans`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        'Accept-Language': 'zh-CN,zh;q=0.9',
        Accept: 'application/rss+xml, application/xml, text/xml',
      },
      signal: AbortSignal.timeout(2600),
    });
    if (!res.ok) return null;
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) ?? [];
    const snippets: string[] = [];
    for (const itemXml of items.slice(0, 3)) {
      const titleMatch = itemXml.match(/<title>([\s\S]*?)<\/title>/);
      const rawTitle = titleMatch
        ? titleMatch[1]
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
            .replace(/<[^>]+>/g, '')
            .trim()
        : '';
      if (rawTitle) snippets.push(rawTitle);
    }
    if (snippets.length === 0) return null;
    const digest = `【联网核验参考·${topic}】近期真实讯息线索：${snippets.join('；')}`;

    if (liveFactCache.size >= 60) {
      const firstKey = liveFactCache.keys().next().value;
      if (firstKey) liveFactCache.delete(firstKey);
    }
    liveFactCache.set(cacheKey, { digest, expiresAt: now + CACHE_TTL_MS });
    return digest;
  } catch {
    return null;
  }
}

export const HOBBY_TRUTHFULNESS_RULE = `【兴趣与游戏背景资料真实性铁律（严禁无中生有导致尬聊）】
1. 凡提及任何游戏、动漫、电影、书籍、音乐或兴趣领域的玩法模式、角色名、Boss、地图、装备、剧情、版本更新或赛事，必须确保**真实存在且与作品类型一致**（例如：《星露谷物语》《塞尔达传说》《黑神话：悟空》《崩坏：星穹铁道》等单机/非对抗游戏绝不可乱编“打排位/五排连跪”；《双人成行》不可说“单排上分”）。
2. 如果用户提到了你不确定真伪或细节模糊的冷门作品、具体数值、最新补丁或生僻角色，**严禁硬编或瞎猜设定**！请像真实人类一样自然表达“这块我还没玩到/我不太熟这个细节，展开讲讲？”或顺着对方的情绪与体验接话，绝不为了显得懂而胡编乱造导致尬聊。
3. 严禁虚构不存在的“官方刚出的联名/新赛季/隐藏关卡”或把 A 游戏的设定张冠李戴到 B 游戏上。`;

/**
 * Builds verified hobby & game context for chat turns, reply assist, and scenario generation.
 * Combines built-in factual reference entries with optional fast live-web lookup for uncovered works.
 */
export async function buildVerifiedHobbyContext(params: {
  personaGames: string[];
  personaInterests?: string[];
  userGames?: string[];
  userMessage?: string;
  historySnippet?: string;
  enableLiveLookup?: boolean;
}): Promise<string> {
  const combinedHaystack = [
    ...(params.personaGames ?? []),
    ...(params.personaInterests ?? []),
    ...(params.userGames ?? []),
    params.userMessage ?? '',
    params.historySnippet ?? '',
  ].join(' ');

  const matched = matchVerifiedEntries(combinedHaystack).slice(0, 5);
  const matchedCanonical = new Set(matched.map((e) => e.canonicalName));

  const sections: string[] = [HOBBY_TRUTHFULNESS_RULE];

  if (matched.length > 0) {
    const factsBlock = matched
      .map(
        (e) =>
          `- 《${e.canonicalName}》[${e.modeType}]：${e.verifiedFacts}（严禁混淆：${e.avoidMistakes}）`
      )
      .join('\n');
    sections.push(`【已核验的游戏/兴趣基础资料（请严格按此真实设定对话）】\n${factsBlock}`);
  }

  if (params.enableLiveLookup && params.userMessage) {
    const uncovered = extractUncoveredSpecificTopics(
      params.userMessage,
      [...(params.personaGames ?? []), ...(params.userGames ?? [])],
      matchedCanonical
    );
    if (uncovered.length > 0) {
      const lookups = await Promise.all(uncovered.map((t) => fetchQuickFactDigest(t)));
      const validLookups = lookups.filter((d): d is string => Boolean(d));
      if (validLookups.length > 0) {
        sections.push(validLookups.join('\n'));
      }
    }
  }

  return sections.join('\n\n');
}
