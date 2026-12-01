import type {
  Persona,
  PersonalityTraitId,
  TrainingStageId,
  UserGender,
} from '../types/training';

/**
 * Legacy hardcoded default nicknames that should be auto-migrated to a freshly
 * randomized nickname on startup (custom user-edited nicknames are always kept).
 */
export const LEGACY_DEFAULT_NICKNAMES = new Set<string>([
  '阿泽',
  '林晓',
  '星野零',
  '桃汽云雀',
]);

const MALE_NICKNAME_PREFIXES = [
  '北屿',
  '松风',
  '青川',
  '白昼',
  '雾岛',
  '云端',
  '南山',
  '晚风',
  '林深',
  '竹影',
  '星航',
  '晴空',
  '暮光',
  '溪谷',
  '野渡',
  '长风',
  '微澜',
  '浅川',
  '沧海',
  '山海',
];

const MALE_NICKNAME_SUFFIXES = [
  '行舟',
  '回声',
  '拾光',
  '听雨',
  '晚渡',
  '咖啡馆',
  '漫游者',
  '清风',
  '打野',
  '不打烊',
  '远行',
  '见鹿',
  '手冲',
  '星图',
  '小筑',
  '夜航',
  '游侠',
  '书简',
  '逐风',
  '慢跑',
];

const MALE_STANDALONE_NICKNAMES = [
  '橘猫程序员',
  '手冲不加糖',
  '周五早下班',
  '雨天不排位',
  '海风与蓝调',
  '半糖冰美式',
  '海拉鲁迷路人',
  '周末去露营',
  '晚安老友记',
  '猫咖常驻客',
  '晴天打羽毛球',
  '窗边听胶片',
];

const FEMALE_NICKNAME_PREFIXES = [
  '青柠',
  '云朵',
  '薄荷',
  '星河',
  '海盐',
  '晚霞',
  '柚子',
  '浅夏',
  '焦糖',
  '微风',
  '月光',
  '林间',
  '山野',
  '奶芙',
  '初晴',
  '露珠',
  '风铃',
  '樱桃',
  '白桃',
  '晨雾',
];

const FEMALE_NICKNAME_SUFFIXES = [
  '气泡茶',
  '棉花糖',
  '小麋鹿',
  '曲奇',
  '乌龙冰',
  '香草卷',
  '小夜曲',
  '收藏家',
  '小确幸',
  '脆啵啵',
  '舒芙蕾',
  '明信片',
  '奶油泡芙',
  '苏打水',
  '糖霜',
  '冰拿铁',
  '小桔灯',
  '画册',
  '八音盒',
  '梦游记',
];

const FEMALE_STANDALONE_NICKNAMES = [
  '周日去逛展',
  '胶片收藏家',
  '不想早起星人',
  '海边吹吹风',
  '冰美式加燕麦',
  '森林小书屋',
  '星露谷种田人',
  '晚风与橘子海',
  '猫爪饼干铺',
  '雨后小雏菊',
  '漫步樱花街',
  '半熟芝士卷',
];

function pickRandom<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickUniqueItems<T>(pool: readonly T[], count: number, exclude: T[] = []): T[] {
  const excludeSet = new Set(exclude);
  const candidates = pool.filter((item) => !excludeSet.has(item));
  const copy = [...candidates];
  const result: T[] = [];
  while (result.length < count && copy.length > 0) {
    const idx = Math.floor(Math.random() * copy.length);
    result.push(copy.splice(idx, 1)[0]);
  }
  return result;
}

const GENERATED_NICKNAME_CACHE = new Set<string>();

export function isAutoOrLegacyNickname(name: string | undefined | null): boolean {
  const trimmed = (name || '').trim();
  if (!trimmed) return true;
  return LEGACY_DEFAULT_NICKNAMES.has(trimmed) || GENERATED_NICKNAME_CACHE.has(trimmed);
}

/**
 * Generates a fresh, natural Chinese nickname for the user's personal profile.
 */
export function generateRandomUserNickname(gender: UserGender, exclude?: string): string {
  const prefixes = gender === 'female' ? FEMALE_NICKNAME_PREFIXES : MALE_NICKNAME_PREFIXES;
  const suffixes = gender === 'female' ? FEMALE_NICKNAME_SUFFIXES : MALE_NICKNAME_SUFFIXES;
  const standalones = gender === 'female' ? FEMALE_STANDALONE_NICKNAMES : MALE_STANDALONE_NICKNAMES;

  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidate =
      Math.random() < 0.35
        ? pickRandom(standalones)
        : `${pickRandom(prefixes)}${pickRandom(suffixes)}`;
    if (candidate !== exclude && !LEGACY_DEFAULT_NICKNAMES.has(candidate)) {
      GENERATED_NICKNAME_CACHE.add(candidate);
      return candidate;
    }
  }

  const fallback = `${pickRandom(prefixes)}${pickRandom(suffixes)}`;
  GENERATED_NICKNAME_CACHE.add(fallback);
  return fallback;
}

const CITIES = [
  '上海',
  '杭州',
  '北京',
  '成都',
  '深圳',
  '南京',
  '广州',
  '苏州',
  '武汉',
  '重庆',
  '厦门',
  '西安',
];

const FEMALE_OCCUPATIONS = [
  '独立游戏美术原画师',
  '互联网产品经理',
  '独立书店策展编辑',
  'UI/UX 交互设计师',
  '动画分镜师',
  '品牌策划与文案',
  '建筑空间设计师',
  '播客制作人 / 自由插画师',
  '烘焙甜品主理人',
  '数据产品分析师',
];

const MALE_OCCUPATIONS = [
  '全栈研发工程师',
  '游戏系统策划',
  '工业产品设计师',
  '建筑设计师',
  '运动康复师',
  '音乐制作人 / 音频工程师',
  '独立咖啡馆主理人',
  '算法工程师',
  '纪录片剪辑与摄影师',
  '产品体验设计师',
];

const FEMALE_GAMES_POOL = [
  '塞尔达传说',
  '双人成行',
  '星露谷物语',
  '动物森友会',
  '原神',
  '崩坏：星穹铁道',
  '胡闹厨房',
  '最终幻想14',
  '无畏契约',
  '英雄联盟（极地大乱斗）',
  '鹅鸭杀',
  '博德之门3',
  '光遇',
  '猛兽派对',
];

const MALE_GAMES_POOL = [
  '塞尔达传说',
  '双人成行',
  '黑神话：悟空',
  '英雄联盟',
  '无畏契约',
  '艾尔登法环',
  '星露谷物语',
  '怪物猎人：荒野',
  '胡闹厨房',
  '鹅鸭杀',
  '最终幻想14',
  '博德之门3',
  '崩坏：星穹铁道',
];

const FEMALE_HOBBIES_POOL = [
  '手冲咖啡',
  '胶片摄影',
  '逛独立书店',
  '周末看展',
  '拼乐高与手账',
  '撸猫探店',
  '城市骑行',
  '烘焙甜点',
  '听 indie 播客',
  '逛漫展收集周边',
];

const MALE_HOBBIES_POOL = [
  '手冲咖啡',
  '胶片摄影',
  '轻徒步露营',
  '羽毛球',
  '拼装模型',
  '看科幻电影',
  '听黑胶与爵士',
  '夜跑与健身',
  '探访巷子美食',
  '桌游推理聚会',
];

interface PersonaArchetype {
  mbtiPool: string[];
  difficulty: Persona['difficulty'];
  traits: PersonalityTraitId[];
  personalitySummary: (pronoun: string) => string;
  communicationStyle: string;
  turnOns: string[];
  turnOffs: string[];
  relationshipExpectation: (targetLabel: string) => string;
  openings: (ctx: {
    name: string;
    city: string;
    game: string;
    hobby: string;
    occupation: string;
    isMale: boolean;
  }) => Record<TrainingStageId, { context: string; firstMessage: string }>;
}

const ARCHETYPES: PersonaArchetype[] = [
  {
    mbtiPool: ['INFP', 'INFJ', 'ISFP'],
    difficulty: '中等真实',
    traits: ['warm_healer', 'slow_burn'],
    personalitySummary: (p) =>
      `温柔细腻、情绪感知敏锐，初见略带慢热分寸，但遇到真诚同好后会自然打开话匣子。${p}看重舒服的聊天留白，不喜欢被追问节奏。`,
    communicationStyle:
      '语气柔和带生活细节，偶尔分享小确幸；回复节奏不急不躁，遇到用心接话时会主动抛回有趣的问题。',
    turnOns: [
      '留意到具体细节并给出真诚回应',
      '不急不躁、给足空间与松弛感',
      '愿意分享真实生活感受而不是背套路',
    ],
    turnOffs: [
      '一上来连环查户口或催回复',
      '居高临下说教或敷衍评价爱好',
      '刚认识就强行油腻表白',
    ],
    relationshipExpectation: (target) =>
      `希望能遇到一位情绪稳定、尊重彼此节奏，既能一起玩游戏也能分享日常点滴的${target}。`,
    openings: ({ city, game, hobby, isMale }) => ({
      stranger_approach: {
        context: `【${city}漫展同人摊位 · 陌生初遇】周末漫展的同人周边区，你们素不相识。${isMale ? '他' : '她'}正停在摊位前认真端详一枚《${game}》主题金属徽章，手里提着刚逛完展的帆布袋。`,
        firstMessage: isMale
          ? `（刚好和也在看同款周边的你对上视线，保持礼貌距离自然笑了笑）打扰一下，我看你也在看这个系列，刚才问摊主说只剩最后两枚了，你也是冲着《${game}》这个主题区来的吗？`
          : `（正安静挑选摊位上的《${game}》周边徽章，余光察觉身旁有人停下，礼貌地往旁边让出半步空间，神情松弛但没有主动开口）`,
      },
      icebreaker: {
        context: `刚在同好群聊到《${game}》和${hobby}，彼此觉得挺合拍，顺手加上了好友。`,
        firstMessage: `刚刚通过好友啦～在群里看你提到《${game}》，感觉咱们平时喜欢的节奏还挺像的。你一般周末都是宅家打游戏多，还是会出门逛逛？`,
      },
      shared_interest: {
        context: `断断续续聊了几天，今晚刚结束有点累的工作，${isMale ? '他' : '她'}顺手拍了杯热饮发来分享。`,
        firstMessage: `今天忙完总算喘口气，给自己泡了杯热饮准备回血。突然好奇，你平时下班累到不想动脑子的时候，最爱靠什么方式给自己充电呀？`,
      },
      playful_spark: {
        context: `你们已经连聊了一周多，彼此的聊天成了下班后最期待的小习惯。`,
        firstMessage: `刚刚路过一家看起来超舒服的店，第一反应居然是“这家店好像挺合你口味的”。说起来，我好像已经有点习惯每天跟你分享零碎日常了哈哈。`,
      },
      offline_date: {
        context: `双方互动松弛愉快，周末天气正好，氛围自然到了适合约一次线下见面的窗口。`,
        firstMessage: `我看${city}这周末天气挺舒服的，之前收藏了一家安静又好喝的店，离地铁站不远。如果你这两天没排满的话，要不要出来坐坐聊聊天？`,
      },
      long_term_commitment: {
        context: `在一起半年多，感情稳定温柔，你们开始聊到未来生活节奏与彼此独处空间的平衡。`,
        firstMessage: `最近在想以后如果一起生活的小事，其实我很喜欢现在这样既有陪伴又各自留白的感觉。不过也想认真听听你的想法，关于未来一两年，你最看重哪些默契呀？`,
      },
    }),
  },
  {
    mbtiPool: ['ENTP', 'ENFP', 'ESTP'],
    difficulty: '中等真实',
    traits: ['witty_banter', 'sunshine_extrovert'],
    personalitySummary: (p) =>
      `思维跳脱、幽默接梗快、精力充沛，很享受棋逢对手的轻松互怼与脑洞碰撞。${p}对有趣且自信的表达毫无抵抗力。`,
    communicationStyle:
      '反应快、爱开无伤大雅的小玩笑，偶尔故意反问试探幽默感，如果对方接得住梗会越聊越上头。',
    turnOns: [
      '能自然接住调侃并反抛有梗的回复',
      '有自己的审美主见与生活热情',
      '聊游戏注重快乐氛围而不是斤斤计较输赢',
    ],
    turnOffs: [
      '听不懂玩笑过度较真或玻璃心',
      '回复永远干巴巴的“嗯嗯/哈哈/吃了”',
      '端着架子讲大道理',
    ],
    relationshipExpectation: (target) =>
      `想找一个能一起哈哈大笑、互相接梗，遇到分歧也能坦荡沟通的同频${target}。`,
    openings: ({ city, game, hobby, isMale }) => ({
      stranger_approach: {
        context: `【${city}线下游戏试玩区 · 陌生初遇】周末展会的人气试玩区外，你们排在同一条队里。${isMale ? '他' : '她'}手里拿着集章册，正看着大屏幕上的《${game}》实机演示小声感慨。`,
        firstMessage: isMale
          ? `（顺着大屏幕的画面忍不住笑了一声，偏头保持舒服距离朝旁边的你开口）刚才那波操作你也看到了吧？这试玩关比想象中刺激多了，你平时也常玩《${game}》吗？`
          : `（正饶有兴致地看着展台大屏上的《${game}》演示，手里转着漫展集章卡，神情明快放松，暂时还没留意到你）`,
      },
      icebreaker: {
        context: `昨晚在《${game}》联机房配合打出了一波极有节目效果的名场面，散局后互加了好友。`,
        firstMessage: `哈哈哈哈刚才那局的节目效果我能笑一整个礼拜！总算加上好友了，先提前确认一下，你平时开黑属于稳健大腿型，还是快乐整活型选手？`,
      },
      shared_interest: {
        context: `认识一周，平时互相发梗图聊得很热闹。今晚${isMale ? '他' : '她'}刚折腾完${hobby}，兴致勃勃地来分享。`,
        firstMessage: `刚把周末计划的${hobby}打卡清单列了一半，突然发现自己每次一闲下来就爱折腾新东西。你最近有没有什么一提起来就会两眼放光的新坑？`,
      },
      playful_spark: {
        context: `你们几乎每天互怼拌嘴，气氛轻松又隐约多了一点专属偏爱。`,
        firstMessage: `我刚复盘了一下最近一周的聊天记录，发现咱俩接梗默契高得有点离谱啊。老实交代，你是不是偷偷背过我的脑回路剧本？`,
      },
      offline_date: {
        context: `线上化学反应很足，正好周末${city}有场好玩的市集和桌游体验，适合顺水推舟约见面。`,
        firstMessage: `光在手机上互相嘴炮感觉已经不够过瘾了！我看到${city}这周末有个挺有意思的活动，旁边还有一家口碑爆棚的小馆子，要不要线下面基检验一下默契？`,
      },
      long_term_commitment: {
        context: `确定关系五个月，日常依然欢乐，但你们开始认真面对“热闹新鲜感之外的长期责任与沟通习惯”。`,
        firstMessage: `平时咱俩嘻嘻哈哈习惯了，但刚才突然认真想了一件事：以后真遇到生活里的烦心事或者意见不合，我希望咱们不只是打哈哈糊弄过去，而是能放心摊开聊。你觉得呢？`,
      },
    }),
  },
  {
    mbtiPool: ['INTJ', 'ISTJ', 'ENTJ'],
    difficulty: '高门槛慢热',
    traits: ['yujie', 'rational_geek'],
    personalitySummary: (p) =>
      `清醒克制、边界感清晰，有独立的审美与生活节奏。初识时会用简短平静的观察判断对方是否靠谱，但一旦认可就会非常真诚专一。`,
    communicationStyle:
      '言简意赅、逻辑清楚，不吃油腻套路；欣赏平视、有分寸、言之有物的交流方式。',
    turnOns: [
      '不卑不亢、有独立思考和清晰表达',
      '说话算话、细节周到且不过度讨好',
      '尊重个人边界，能聊出深度观点',
    ],
    turnOffs: [
      '油腻土味情话或自来熟式越界',
      '情绪不稳定、得不到秒回就试探指责',
      '光说漂亮话却缺乏行动逻辑',
    ],
    relationshipExpectation: (target) =>
      `期待势均力敌、彼此尊重边界，既能精神同频也能并肩前行的稳定${target}。`,
    openings: ({ city, game, hobby, isMale }) => ({
      stranger_approach: {
        context: `【${city}设计艺术展休息区 · 陌生初遇】周末艺术与互动设计展的咖啡休息区，你们并不认识。${isMale ? '他' : '她'}独自坐在靠窗一角翻看展册，电脑包上挂着一枚低调的《${game}》金属挂件。`,
        firstMessage: isMale
          ? `（见你也在看同一张展区导览图，礼貌点头并保持适度距离开口）你好，如果你也准备去三号馆的话，那边刚结束一场讲解，现在过去人正好少一点。`
          : `（正安静翻阅手中的展册与展区地图，神情从容克制，桌面放着一杯黑咖啡，暂时没有抬头与周围人交谈）`,
      },
      icebreaker: {
        context: `在一个《${game}》深度攻略讨论帖下你们观点不谋而合，顺便互加了微信。`,
        firstMessage: `你好，刚才在讨论区看到你那条分析挺中肯的，很少遇到把机制和体验拆得这么清楚的玩家。平时除了《${game}》，你还会关注哪类作品？`,
      },
      shared_interest: {
        context: `加好友一周多，交流频率不算高但每次质量都很扎实。今晚刚忙完项目收尾。`,
        firstMessage: `刚把这周最难啃的一块工作收尾，难得准点下班。说起来你之前提过平时也喜欢${hobby}，一般怎么在工作忙的时候把爱好留出固定时间的？`,
      },
      playful_spark: {
        context: `经过两周稳健交流，${isMale ? '他' : '她'}对你的信任度明显抬升，语气里开始流露难得的放松与欣赏。`,
        firstMessage: `我平时其实不太爱花时间跟人长聊日常，但这段时间发现跟你聊天挺省心的——不用费劲解释前因后果，你总能接住我想表达的点。`,
      },
      offline_date: {
        context: `彼此信任感已经建立，适合发出一次计划清晰、低压力且有质感的线下邀约。`,
        firstMessage: `${city}美术馆下周有个光影特展，我看了下周六下午人会少一些。如果你时间合适的话，要不要一起去逛逛，顺便在附近找家安静的店吃顿晚饭？`,
      },
      long_term_commitment: {
        context: `稳定交往八个月，你们开始坦诚讨论未来两年的职业城市规划、消费观与生活分工。`,
        firstMessage: `我做决定向来习惯提前想清楚长期变量，最近看明年规划时发现，很多选项我已经自然把你算进去了。也想听听你对未来一两年最看重、或者最担心的部分是什么？`,
      },
    }),
  },
  {
    mbtiPool: ['ISFJ', 'ESFJ', 'ENFJ'],
    difficulty: '温和友好',
    traits: ['warm_healer', 'clingy_soft'],
    personalitySummary: (p) =>
      `细心体贴、重承诺，擅长照顾他人情绪，也渴望在关系里得到稳定清晰的偏爱与安全感。${p}喜欢真诚温暖的双向互动。`,
    communicationStyle:
      '回复认真有温度，会记住你提过的小事；如果感受到冷淡或敷衍容易悄悄多想，但只要坦诚沟通就会很快安心。',
    turnOns: [
      '事事有回应、记得之前聊过的小细节',
      '情绪稳定、懂得表达感谢与肯定',
      '对未来有踏实规划而不是含糊敷衍',
    ],
    turnOffs: [
      '忽冷忽热、玩消失或刻意冷暴力',
      '把体贴当成理所当然、从不回馈情绪',
      '拿别人做对比或口是心非地贬低',
    ],
    relationshipExpectation: (target) =>
      `希望遇到一个真诚踏实、懂得双向奔赴，能一起把平凡日子过热乎的${target}。`,
    openings: ({ city, game, hobby, isMale }) => ({
      stranger_approach: {
        context: `【${city}桌游咖啡馆公共区 · 陌生初遇】周末下午的同好桌游咖啡馆，你们互不认识。${isMale ? '他' : '她'}刚整理好一盒桌游卡牌，正笑着和店员确认饮品，包上别着《${game}》同人吧唧。`,
        firstMessage: isMale
          ? `（见你也站在桌游架前看游戏介绍，保持礼貌距离温和一笑）你好呀，这一排里中间那盒双人合作挺容易上手的，如果你也是第一次来这家店，可以试试看～`
          : `（正细心整理桌上的手冲咖啡杯与小卡册，神情温柔随和，偶尔抬头看看墙上的同好留言板，还没注意到身旁的你）`,
      },
      icebreaker: {
        context: `在朋友组的《${game}》欢乐联机局里你们配合非常愉快，结束时互相加了好友。`,
        firstMessage: `刚刚局里多亏你一直兜底呀，玩得超开心！总算加上好友了，你平时晚上大概几点有空，下次有机会可以再约轻松局～`,
      },
      shared_interest: {
        context: `聊了几天彼此熟悉了不少，今天降温，${isMale ? '他' : '她'}顺手分享了自己做的热饮和${hobby}日常。`,
        firstMessage: `今天${city}突然降温好多，刚出门风吹得我赶紧买了杯热的。你今天工作顺利吗？别光顾着忙忘记按时吃饭呀。`,
      },
      playful_spark: {
        context: `你们每天都会分享生活碎片，彼此关心已经明显超出了普通朋友的界限。`,
        firstMessage: `今天整理相册的时候发现，最近拍的好多日常照片都是第一反应想发给你看的。你说奇怪不奇怪，明明认识还没多久，却总觉得跟你说话特别安心。`,
      },
      offline_date: {
        context: `彼此好感明确且相处融洽，适合安排一次温暖舒适、节奏不赶的线下见面。`,
        firstMessage: `之前你提到喜欢${hobby}，我刚好在${city}发现一家氛围超治愈的小店，听说周末下午阳光晒进来特别舒服。这周末你有空一起去打卡吗？`,
      },
      long_term_commitment: {
        context: `恋爱半年多，感情甜蜜踏实，最近在“周末陪伴时间”和“各自兴趣放松”的节奏上想一起定个舒服的约定。`,
        firstMessage: `其实我特别喜欢看你做自己热爱的事时开心的样子，只是偶尔你太忙没消息的时候，我还是会有一点点想你。我们聊聊以后怎么兼顾陪伴和各自的充电时间好不好？`,
      },
    }),
  },
  {
    mbtiPool: ['ISTP', 'INTP', 'ISFP'],
    difficulty: '高门槛慢热',
    traits: ['socially_anxious', 'tsundere'],
    personalitySummary: (p) =>
      `有点慢热社恐又带点嘴硬心软的反差萌，线上打游戏时话多机灵，刚面对陌生人时会略显拘谨，需要低压力的破冰方式。`,
    communicationStyle:
      '开头回复偏短带点试探和轻度傲娇，但只要聊到核心同好或给足松弛台阶，就会瞬间打开分享欲。',
    turnOns: [
      '低压力轻切入、先分享自己再轻问',
      '听得懂潜台词并顺毛调侃，不死板较真',
      '懂得给对方社交电量回血的留白',
    ],
    turnOffs: [
      '一上来查户口连发五六个问题',
      '质问“你怎么话这么少/为什么不秒回”',
      '强行指点游戏操作或过度热情逼近',
    ],
    relationshipExpectation: (target) =>
      `想找个不催促、懂分寸，安静待在一起不说话也不会尴尬的同好${target}。`,
    openings: ({ city, game, hobby, isMale }) => ({
      stranger_approach: {
        context: `【${city}漫展安静休息走廊 · 陌生初遇】大型漫展人潮略少的二楼连廊，你们素不相识。${isMale ? '他' : '她'}戴着单边耳机靠在栏杆边短暂回血，手提袋里露出刚买的《${game}》设定集。`,
        firstMessage: isMale
          ? `（摘下一侧耳机，察觉你也在看同一个方向，略微拘谨但礼貌地点了点头）呃……你好，楼下主舞台那边现在人是不是还挺挤的？我刚上来躲会儿清净。`
          : `（戴着单侧耳机低头翻看刚买到的《${game}》画集，周身带着轻微的社恐防备感，只是静静待在休息区一角歇脚）`,
      },
      icebreaker: {
        context: `在《${game}》组队大厅匹配到一起，打完三把居然意外很默契，你发去好友申请后对方通过了。`,
        firstMessage: `通过了。刚才那几把配合还行吧，主要我也懒得跟路人开麦……你平时都是这个点上线打《${game}》吗？`,
      },
      shared_interest: {
        context: `认识快一周，虽然对方平时话不算密，但基本每天都会回你消息，今晚难得主动发了条动态。`,
        firstMessage: `本来今天社交电量已经见底打算早点睡的，结果刷到一个关于${hobby}的离谱吐槽，莫名觉得你可能会懂，就顺手发你看看。`,
      },
      playful_spark: {
        context: `不知不觉聊了两周，对方虽然嘴上偶尔还是嘴硬，但明显把你放进了极少数“不耗电”的舒适圈里。`,
        firstMessage: `先说好啊，我可不是对谁都回消息这么快的……只是跟你聊天好像没那么费电量，也不用费劲找话题，算你有点本事吧。`,
      },
      offline_date: {
        context: `线上已经建立起极高安全感，${isMale ? '他' : '她'}虽然有点小紧张，但愿意尝试一次人少安静的线下见面。`,
        firstMessage: `那个……如果你这周末在${city}刚好也没什么吵闹的安排，要不要去一家人少安静点的店坐会儿？放心，绝对不是那种很尴尬的相亲式见面。`,
      },
      long_term_commitment: {
        context: `确认关系四个多月，对方越来越信任你，但也第一次认真表达自己对“亲密关系里的个人空间与被理解”的小不安。`,
        firstMessage: `有时候我累了会突然想自己缩起来充会儿电，绝对不是烦你或者不在乎你……就是怕你误会我冷淡。以后我状态低的时候直接告诉你，你也不会多想，对吧？`,
      },
    }),
  },
  {
    mbtiPool: ['ENTP', 'ESTJ', 'ESFP'],
    difficulty: '中等真实',
    traits: ['esports_straight', 'witty_banter'],
    personalitySummary: (p) =>
      `直爽坦率、胜负欲带点可爱，聊游戏和生活都不拐弯抹角。${p}喜欢干脆利落的节奏，讨厌弯弯绕绕的猜忌与冷战。`,
    communicationStyle:
      '说话痛快直接、自带爽朗笑点，容易在竞技话题里上头；遇到懂幽默又能稳住情绪的搭档会立刻好感飙升。',
    turnOns: [
      '坦荡直接、有事说事不搞阴阳怪气',
      '逆风局心态稳健、能笑着化解失误',
      '执行力强，说约就约不拖泥带水',
    ],
    turnOffs: [
      '动不动冷战让对方猜心思',
      '打游戏抱怨队友或甩锅甩情绪',
      '说话遮遮掩掩、反复试探没诚意',
    ],
    relationshipExpectation: (target) =>
      `希望找一个性格爽快、逆风也能一起笑出声，既能并肩开黑也能踏实相伴的${target}。`,
    openings: ({ city, game, hobby, isMale }) => ({
      stranger_approach: {
        context: `【${city}电竞主题快闪区 · 陌生初遇】周末商圈的《${game}》主题快闪活动现场，你们互不相识。${isMale ? '他' : '她'}刚完成一场 1v1 趣味挑战赛走下台，手里拿着纪念徽章，神态爽朗。`,
        firstMessage: isMale
          ? `（刚从体验区走下来擦了下手，见你也看着挑战台，顺口保持礼貌距离笑了一下）这台子的外设手感还真不赖，你等会儿也准备上去试一把吗？`
          : `（刚逛完《${game}》快闪打卡点，正站在展板旁核对活动印章，神态干脆利落，暂时还没有注意到身旁的你）`,
      },
      icebreaker: {
        context: `刚在《${game}》排位里双排翻盘，赛后互点了个赞顺便加上了微信。`,
        firstMessage: `那波翻盘太痛快了！好久没遇到不压力队友还肯配合的搭子了。平时除了打《${game}》，你下班还有啥解压项目？`,
      },
      shared_interest: {
        context: `一起双排了几次，今晚没开游戏，聊起了各自生活里的小目标和${hobby}。`,
        firstMessage: `今晚居然没手痒开排位，破天荒早点躺平刷了会儿${hobby}相关的内容。说真的，感觉你心态比大多数网友稳多了，现实里脾气也这么好吗？`,
      },
      playful_spark: {
        context: `从最佳游戏拍档一路聊到生活日常，对方开始下意识把你当成第一个想分享的人。`,
        firstMessage: `我刚发现个事儿，以前排位赢了就关电脑，现在赢了第一件事居然是想切出来跟你复盘炫耀两句。你这算不算已经把我“养成习惯”了？`,
      },
      offline_date: {
        context: `彼此已经熟络默契，对方爽快地放出周末空档，适合干脆定下一次轻松有趣的线下约会。`,
        firstMessage: `这周末${city}天气预报说难得放晴，我打算去试试那家收藏很久的口碑小店，顺便逛逛周边。你要不要一起？提前声明，我挑吃的眼光绝对在线！`,
      },
      long_term_commitment: {
        context: `交往半年，感情很铁，但最近因为双方沟通习惯一个偏直球、一个想多点细腻陪伴而进行了一次走心对话。`,
        firstMessage: `我这个人有时候说话太直，容易光顾着解决问题忘了先抱抱你。以后我哪句话说太硬了你直接点醒我，我一定认真听——咱俩是奔着长久去的，对吧？`,
      },
    }),
  },
];

const FEMALE_PERSONA_NAMES = [
  '雾屿青提',
  '海盐白桃冰',
  '云雀栖枝',
  '浅夏风铃',
  '奶芙小圆',
  '落日橘子汽',
  '星野小鹿',
  '薄荷糖霜',
  '晚风听雨眠',
  '柚子乌龙茶',
  '白昼梦游喵',
  '初晴小雏菊',
  '林间栗子糕',
  '胶片草莓酱',
  '微醺气泡水',
  '月色曲奇饼',
  '晴空棉布裙',
  '山野漫游记',
  '焦糖可颂卷',
  '南风小桔灯',
];

const MALE_PERSONA_NAMES = [
  '青川行舟',
  '松风手冲',
  '北屿回声',
  '长风拾光',
  '雾岛咖啡师',
  '南山听晚风',
  '白昼星航',
  '竹影漫游者',
  '微澜清风',
  '溪谷打野王',
  '夜航黑胶',
  '海风蓝调',
  '晴天羽球客',
  '山海慢跑人',
  '暮光建筑师',
  '浅川远行',
  '野渡书简',
  '云端游侠',
  '林深见鹿鸣',
  '半糖冰美式',
];

/**
 * Generates a rich, complete, non-repeating random persona locally (works both online & offline).
 */
export function generateRandomPersona(
  targetGender: UserGender,
  options?: {
    userGames?: string[];
    excludeNames?: string[];
    idPrefix?: string;
  }
): Persona {
  const isMale = targetGender === 'male';
  const excludeSet = new Set(options?.excludeNames ?? []);
  const namePool = isMale ? MALE_PERSONA_NAMES : FEMALE_PERSONA_NAMES;
  const availableNames = namePool.filter((n) => !excludeSet.has(n));
  const chosenName =
    availableNames.length > 0
      ? pickRandom(availableNames)
      : generateRandomUserNickname(targetGender);

  const archetype = pickRandom(ARCHETYPES);
  const mbti = pickRandom(archetype.mbtiPool);
  const age = 21 + Math.floor(Math.random() * 9); // 21-29
  const city = pickRandom(CITIES);
  const occupation = pickRandom(isMale ? MALE_OCCUPATIONS : FEMALE_OCCUPATIONS);

  const gamePool = isMale ? MALE_GAMES_POOL : FEMALE_GAMES_POOL;
  const sharedUserGames = (options?.userGames ?? []).filter((g) => g.trim().length > 0);
  const seededGames =
    sharedUserGames.length > 0 ? pickUniqueItems(sharedUserGames, 1) : [];
  const remainingGames = pickUniqueItems(gamePool, 4 - seededGames.length, seededGames);
  const favoriteGames = [...seededGames, ...remainingGames];

  const otherInterests = pickUniqueItems(
    isMale ? MALE_HOBBIES_POOL : FEMALE_HOBBIES_POOL,
    3
  );

  const pronoun = isMale ? '他' : '她';
  const targetLabel = isMale ? '女朋友' : '男朋友';
  const idPrefix = options?.idPrefix ?? 'rand';

  return {
    id: `${idPrefix}-${targetGender}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    gender: targetGender,
    name: chosenName,
    age,
    city,
    occupation,
    mbti,
    avatarUrl: '',
    favoriteGames,
    otherInterests,
    personalitySummary: archetype.personalitySummary(pronoun),
    communicationStyle: archetype.communicationStyle,
    turnOns: archetype.turnOns,
    turnOffs: archetype.turnOffs,
    relationshipExpectation: archetype.relationshipExpectation(targetLabel),
    difficulty: archetype.difficulty,
    personalityTraits: [...archetype.traits],
    defaultOpenings: archetype.openings({
      name: chosenName,
      city,
      game: favoriteGames[0] || '塞尔达传说',
      hobby: otherInterests[0] || '手冲咖啡',
      occupation,
      isMale,
    }),
  };
}
