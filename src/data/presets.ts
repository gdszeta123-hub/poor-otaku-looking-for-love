import type {
  Persona,
  PresetIntelTopic,
  RelationshipGoal,
  ScenarioScript,
  ToneStyleId,
  ToneStyleOption,
  TrainingStage,
  TrainingStageId,
  UserGender,
  UserProfile,
} from '../types/training';

import { generateRandomUserNickname } from './randomIdentity';

export const HERO_SCENE_IMAGE = '/src/assets/images/hero_studio_scene_1795612371119.jpg';

export const DEFAULT_MALE_PROFILE: UserProfile = {
  gender: 'male',
  nickname: '',
  age: 26,
  city: '上海',
  occupation: '后端开发工程师',
  mbti: 'INTP',
  selfScore: 62,
  favoriteGames: ['塞尔达传说', '双人成行', '英雄联盟', '黑神话：悟空', '星露谷物语'],
  otherHobbies: ['手冲咖啡', '拼装模型', '看科幻电影'],
  gamingHoursPerWeek: '12-18小时（主要在工作日晚上与周末）',
  socialTraits: ['面对陌生异性偏慢热', '熟络后真诚细心', '习惯用逻辑解决问题'],
  painPoints: ['聊着聊着变成查户口', '聊游戏容易陷入讲机制和说教', '不敢从线上游戏过渡到线下约会'],
  idealPartnerTraits: '性格温和、不排斥甚至喜欢一起玩游戏，能互相分享日常、奔着认真恋爱和长期稳定发展',
  relationshipGoal: 'serious_marriage',
  additionalBackground: '工作稳定，生活作息较规律，希望能提升和异性自然对话的能力，不再因为紧张而把天聊死。',
};

export const DEFAULT_FEMALE_PROFILE: UserProfile = {
  gender: 'female',
  nickname: '',
  age: 25,
  city: '上海',
  occupation: '品牌视觉设计师',
  mbti: 'INFP',
  selfScore: 64,
  favoriteGames: ['塞尔达传说', '双人成行', '星露谷物语', '原神', '胡闹厨房'],
  otherHobbies: ['咖啡探店', '胶片摄影', '看展与播客'],
  gamingHoursPerWeek: '8-14小时（主要在晚间放松与周末）',
  socialTraits: ['慢热但内心细腻真诚', '看重双向情绪价值与分寸感', '不太擅长主动打破冷场'],
  painPoints: [
    '怕主动显得太热情、太克制又容易聊淡',
    '对方回复简短时容易过度脑补内耗',
    '不知如何自然给男生留出线下邀约窗口',
  ],
  idealPartnerTraits: '情绪稳定、有责任感、愿意认真听我说话，既能一起玩游戏分享快乐也能踏实规划未来',
  relationshipGoal: 'serious_marriage',
  additionalBackground: '工作和生活节奏独立，期待通过演练提升面对有好感的男生时的松弛感、边界表达与双向推进能力。',
};

export const DEFAULT_USER_PROFILE: UserProfile = DEFAULT_MALE_PROFILE;

export function getDefaultProfileForGender(gender: UserGender): UserProfile {
  const base = gender === 'female' ? DEFAULT_FEMALE_PROFILE : DEFAULT_MALE_PROFILE;
  return {
    ...base,
    nickname: generateRandomUserNickname(gender),
  };
}

export function getTargetGender(userGender: UserGender): UserGender {
  return userGender === 'female' ? 'male' : 'female';
}

export function getGoalLabelForGender(goal: RelationshipGoal, gender: UserGender): string {
  switch (goal) {
    case 'natural_chat':
      return '建立自然交流';
    case 'gamer_girlfriend':
      return '找到同好异性';
    case 'serious_marriage':
      return '走向稳定婚姻';
    default:
      return '建立自然交流';
  }
}

export const TRAINING_STAGES: TrainingStage[] = [
  {
    id: 'stranger_approach',
    order: 0,
    name: '特别阶段 00：线下陌生搭讪',
    shortName: '陌生搭讪',
    journeyLabel: '搭讪',
    journeyPhaseLabel: '零号前哨 · 漫展与线下活动迈出第一步',
    objective: '在漫展、游戏展、桌游店等线下活动面对素不相识的陌生人，借现场细节自然搭话、守住分寸感并体面交换联系方式。',
    goutoujunshiFocus: '场景锚定自然切入 · 低压力社交边界 · 3分钟体面转微信',
    coreMindsets: [
      {
        title: '借现场细节开口，绝不凭空拦路',
        tip: '从对方手里的周边、Cosplay 道具、痛包挂件、展台排队或眼前共同画面自然切入，比突兀的“美女/帅哥加个微信”安全感高十倍。',
      },
      {
        title: '留出舒适距离，先聊两句再提加好友',
        tip: '不挡去路、语气松弛，先轻松聊 2–3 个回合建立同好信任，再借“发返图/一起排联机/分享打卡点”自然扫码，被婉拒也能洒脱收场。',
      },
      {
        title: '短平快高光离场，把悬念留到线上',
        tip: '线下初遇不必一口气聊完人生，在氛围最愉快时礼貌道别、不耽误对方逛展或找朋友，对方才会期待回家后继续聊。',
      },
    ],
    avoidTrap: '刚打照面 10 秒就直愣愣掏出二维码硬要微信、挡住对方去路、盯着外貌油腻夸奖，或在对方戴耳机/赶路时强行纠缠。',
    nextStageSignal: '对方放松接话、愿意多聊两句同好细节并大方扫码互加好友，即可顺滑进入「01. 同好破冰」。',
    recommendedSkillFiles: [
      'SKILL.md',
      'references/knowledge/06-吸引约会与关系启动.md',
      'references/practical/场景感、松弛感与社交校准：从接话到关系推进.md',
      'references/practical/主动表达、第一次见面与自然接触.md',
    ],
  },
  {
    id: 'icebreaker',
    order: 1,
    name: '阶段一：同好破冰',
    shortName: '同好破冰',
    journeyLabel: '破冰',
    journeyPhaseLabel: '旅程起点 · 建立低压力舒适第一印象',
    objective: '从游戏局内/社群刚加上好友，建立轻松、不油腻、有记忆点的第一印象，避免连环查户口或尴尬冷场。',
    goutoujunshiFocus: '好奇而非审讯 · 问-听-回应-分享循环 · 长度与口吻校准',
    coreMindsets: [
      {
        title: '用具体画面接话，代替泛泛寒暄',
        tip: '优先聊刚一起经历的局内趣事、角色梗或现场细节，比“在干嘛/吃了吗”更容易让人放松回复。',
      },
      {
        title: '问-听-回应-分享，拒绝连环审讯',
        tip: '每次提问前先给出自己的小感受或小自嘲，让对话像抛接球，而不是面试查户口。',
      },
      {
        title: '校准字数与节奏，留出呼吸感',
        tip: '初期回复长度与对方大致对齐，不必长篇大论科普攻略，留一个轻松好接的小钩子即可。',
      },
    ],
    avoidTrap: '刚加好友就追问年龄住址感情史，或一上来居高临下教对方怎么玩游戏。',
    nextStageSignal: '对方开始主动接梗、回复带有表情或反问你的日常，即可进阶「02. 共鸣升温」。',
    recommendedSkillFiles: [
      'SKILL.md',
      'references/knowledge/06-吸引约会与关系启动.md',
      'references/practical/实战话术编排器：从一句回复到后续分支.md',
    ],
  },
  {
    id: 'shared_interest',
    order: 2,
    name: '阶段二：共鸣升温',
    shortName: '共鸣升温',
    journeyLabel: '共鸣',
    journeyPhaseLabel: '熟络建立 · 从共同爱好切入真实生活',
    objective: '跳出单一攻略或客套寒暄，把共同游戏体验转化为情绪共鸣与生活日常分享，提供温暖情绪价值。',
    goutoujunshiFocus: '情绪承接 · 巧妙接话 · 真诚认可而非泛泛吹捧',
    coreMindsets: [
      {
        title: '先接住情绪，再聊事实与解法',
        tip: '对方吐槽加班累或连跪郁闷时，先共情当下的感受，别急着讲道理或分析操作失误。',
      },
      {
        title: '从“一起玩什么”延展到“你是怎样的人”',
        tip: '借着游戏里的默契或审美偏好，自然过渡到下班回血方式、美食、音乐等生活切片。',
      },
      {
        title: '真诚具体认可，建立独特记忆点',
        tip: '夸对方“刚才救场特别稳”或“挑作品眼光很毒”，远比笼统的“你真厉害”更有温度。',
      },
    ],
    avoidTrap: '聊了两周话题仍死锁在“上线吗/打几把”，把自己聊成纯功能性游戏工具人。',
    nextStageSignal: '双方形成高频日常分享、开始聊游戏外的生活细节与观点，即可进阶「03. 暧昧推拉」。',
    recommendedSkillFiles: [
      'SKILL.md',
      'references/practical/为他人提供情绪价值：温暖且有效的回应指南.md',
      'references/practical/巧妙接话技巧：让沟通更流畅的实用指南.md',
    ],
  },
  {
    id: 'playful_spark',
    order: 3,
    name: '阶段三：暧昧推拉',
    shortName: '暧昧推拉',
    journeyLabel: '暧昧',
    journeyPhaseLabel: '破界关键 · 打破纯搭子边界制造心动张力',
    objective: '打破“只当游戏搭子/纯朋友”的局限，用轻松调侃、具体欣赏与松弛感制造恰到好处的男女张力。',
    goutoujunshiFocus: '场景感与松弛感 · 主动表达欣赏 · 不贬低不操控',
    coreMindsets: [
      {
        title: '释放“专属偏爱”而非广撒网客套',
        tip: '把“跟你连麦完全不累”“看到这个第一反应想到你”这类轻度偏爱自然表达出来，悄悄越过普通朋友线。',
      },
      {
        title: '接住对方的轻度调侃，别直男式澄清',
        tip: '遇到带点小醋意或打趣的试探，顺着玩笑轻轻反撩一句，既显松弛又能测出对方的真实温度。',
      },
      {
        title: '欣赏而不讨好，保持平等松弛感',
        tip: '可以真诚表达喜欢和心动，但绝不靠贬低自己或生硬土味情话强推关系。',
      },
    ],
    avoidTrap: '怕尴尬一直把暧昧信号当玩笑打哈哈搪塞过去，或操之过急突然生硬表白施压。',
    nextStageSignal: '对方接住你的偏爱信号、主动报备日常并释放期待，即可进阶「04. 约见落地」。',
    recommendedSkillFiles: [
      'SKILL.md',
      'references/practical/场景感、松弛感与社交校准：从接话到关系推进.md',
      'references/practical/万能夸人的话术技巧：真诚认可的实用指南.md',
    ],
  },
  {
    id: 'offline_date',
    order: 4,
    name: '阶段四：约见落地',
    shortName: '约见落地',
    journeyLabel: '约会',
    journeyPhaseLabel: '现实转场 · 线上热度自然转化为线下相处',
    objective: '将线上聊得来的热度顺滑落到具体、低压力、可退出的第一次线下约会，并妥善应对改期或犹豫。',
    goutoujunshiFocus: '低压力具体邀约 · 给台阶不施压 · 互惠信号判断',
    coreMindsets: [
      {
        title: '给出具体、短时长、可退出的方案',
        tip: '用“周六下午去那家安静咖啡馆/主机馆坐两小时”替代模糊的“有空一起吃饭吗”，大幅降低赴约门槛。',
      },
      {
        title: '替对方卸下奔现紧张感，展现体贴分寸',
        tip: '提前沟通穿搭特征或位置细节、留出自由选择空间，让对方感到轻松安全而非被掌控。',
      },
      {
        title: '善用约后余温，锚定下一次见面',
        tip: '散场报平安后点出一个现场让你开心的真实细节，顺势埋下二次约会伏笔，别用“早点睡”草草收尾。',
      },
    ],
    avoidTrap: '对方临时改期就情绪内耗或追问逼迫，或约会全程只顾着讲自己忽略对方的舒适度。',
    nextStageSignal: '线下相处自然愉悦、双方乐意规划后续见面并开始谈及彼此期待，即可进阶「05. 长期关系」。',
    recommendedSkillFiles: [
      'SKILL.md',
      'references/practical/主动表达、第一次见面与自然接触.md',
      'references/practical/实战话术编排器：从一句回复到后续分支.md',
    ],
  },
  {
    id: 'long_term_commitment',
    order: 5,
    name: '阶段五：长期与婚姻共识',
    shortName: '长期关系',
    journeyLabel: '稳定',
    journeyPhaseLabel: '稳定同行 · 经营长期亲密关系与未来共识',
    objective: '确认恋爱关系，坦诚协商“个人爱好与伴侣陪伴”的平衡、冲突修复、消费观与未来成家节奏。',
    goutoujunshiFocus: '明确关系期待 · 理性冲突修复 · 婚姻家庭生命周期共识',
    coreMindsets: [
      {
        title: '把分歧从“我对你错”转为“我们共同解题”',
        tip: '面对游戏时间与周末陪伴冲突，先认可对方的情绪与需求，再切分清晰的时间块达成双赢。',
      },
      {
        title: '表达真实需要，拒绝口是心非与冷暴力',
        tip: '想念、委屈或需要独处空间都温和直说，给足确定性的安抚与下次见面/安排的明确承诺。',
      },
      {
        title: '把抽象未来拆成可落地的日常共识',
        tip: '聊到作息、消费、异地或成家规划时，不敷衍拖延也不空头画饼，一步步对齐彼此底线与节奏。',
      },
    ],
    avoidTrap: '遇到情绪分歧立刻陷入防御辩解、翻旧账或用“随你吧”式冷处理消耗信任。',
    nextStageSignal: '双方能在坚持各自热爱的同频里彼此托底，形成稳定、互惠、可持续的长期伴侣默契。',
    recommendedSkillFiles: [
      'SKILL.md',
      'references/knowledge/07-沟通冲突与修复.md',
      'references/knowledge/11-婚姻家庭与生命周期.md',
    ],
  },
];

// Female personas (for Male Edition users)
export const PRESET_FEMALE_PERSONAS: Persona[] = [
  {
    id: 'linxi',
    gender: 'female',
    name: '眠雾猫茶',
    age: 25,
    city: '上海',
    occupation: 'UI / 交互设计师',
    mbti: 'INFP',
    avatarUrl: '/src/assets/images/persona_linxi_1795612369510.jpg',
    favoriteGames: ['塞尔达传说：王国之泪', '双人成行', '星露谷物语', '动物森友会'],
    otherInterests: ['精品咖啡探店', '胶片摄影', '养猫', '逛独立书店'],
    personalitySummary: '温和细腻、偏慢热，内心有丰富的审美与感受。打游戏更看重画面、剧情和一起探索的氛围，不太在意速通或极客数值。',
    communicationStyle: '回复真诚但不会一开始就特别热情；如果你愿意倾听她的感受并分享真实生活细节，她会逐渐敞开心扉。',
    turnOns: ['尊重她的节奏不催促', '聊游戏时关注画面故事与情绪体验', '真诚记得她说过的生活小事'],
    turnOffs: ['一上来就长篇大论科普攻略/指手画脚', '连续查户口式盘问', '油腻土味情话'],
    relationshipExpectation: '希望找一个情绪稳定、能一起宅家打双人游戏也能周末出去喝咖啡散步的长期伴侣。',
    difficulty: '温和友好',
    personalityTraits: ['warm_healer', 'socially_anxious'],
    defaultOpenings: {
      stranger_approach: {
        context: '【线下漫展 · 陌生初遇】周末大型漫展的独立游戏同人区外，你们素不相识、没有任何联系方式。她正站在休息区边上低头整理挂在帆布痛包上的《塞尔达》呀哈哈挂件，手里还拿着刚拍完照的胶片相机。',
        firstMessage: '（低头翻着漫展场刊对照展区地图，包上的呀哈哈挂件随着动作轻轻晃动；余光扫到身旁有人经过，只是安静地把相机往身侧收了一点，尚未主动开口）',
      },
      icebreaker: {
        context: '你们在一个 Switch 联机同好群里聊过《王国之泪》建房子，刚互加微信好友。',
        firstMessage: '哈哈通过啦！刚刚在群里看到你搭的那个会飞的木屋，感觉比我拼的歪歪扭扭的小车高级多了。',
      },
      shared_interest: {
        context: '你们已经加好友一周，平时会偶尔发发游戏截图。今天周五晚上九点，她发来一条消息。',
        firstMessage: '今天加班改了六版图，脑子快冒烟了……回来打开星露谷给草莓浇了会儿水才觉得活过来一点。你今晚在玩啥呀？',
      },
      playful_spark: {
        context: '你们连着两晚一起联机玩《双人成行》，默契越来越好。刚打完雪景球关卡语音散场，微信里她发来消息。',
        firstMessage: '说真的，刚才滑冰那关要不是你一直拉着我，我估计能掉进冰窟窿十次哈哈。怎么感觉你打双人游戏比我靠谱这么多。',
      },
      offline_date: {
        context: '你们已经稳定聊了三周，互相关心日常且多次联机语音，气氛轻松自然，正适合推进第一次线下见面。',
        firstMessage: '我这周末终于不用加班啦，打算去安福路那边把之前收藏的一家独立游戏主题咖啡馆打个卡，听说里面还能试玩几款手作小游戏。',
      },
      long_term_commitment: {
        context: '你们已经线下约会四次、确定了恋爱关系三个月。最近你和哥们开黑略晚，她有些在意相处时间分配，但也愿意好好沟通。',
        firstMessage: '其实我并不反对你晚上跟朋友打游戏啦，只是这周好几次我下班想跟你说说话，看你戴着耳机很投入就没敢打扰……我在想以后要是住一起，我们要怎么平衡各自的时间呀？',
      },
    },
  },
  {
    id: 'suyan',
    gender: 'female',
    name: '霓虹狙击喵',
    age: 26,
    city: '北京',
    occupation: '互联网产品经理',
    mbti: 'ENTP',
    avatarUrl: '/src/assets/images/persona_suyan_1795612368999.jpg',
    favoriteGames: ['瓦罗兰特', 'APEX英雄', '博德之门3', '黑神话：悟空'],
    otherInterests: ['脱口秀', '密室逃脱', '精酿小酒馆', '推理小说'],
    personalitySummary: '聪明爽快、反应快，喜欢有来有回的幽默互怼。最烦被当成“需要带飞的弱势女玩家”，看重平等对话和自信松弛感。',
    communicationStyle: '说话带一点俏皮吐槽和试探，如果你一紧张就疯狂道歉或跪舔，她反而会觉得无趣；接得住她的梗会迅速加分。',
    turnOns: ['幽默接梗且有自己主见', '把她当平等队友而不是俯视教学', '干脆利落不扭捏的约会提议'],
    turnOffs: ['好为人师的“爹味教学”', '玻璃心或过度卑微讨好', '犹豫不决光说不练'],
    relationshipExpectation: '想找一个旗鼓相当、聊得来也能一起并肩作战的伴侣，三观合得来会非常果断认真。',
    difficulty: '中等真实',
    personalityTraits: ['yujie', 'tsundere', 'witty_banter'],
    defaultOpenings: {
      stranger_approach: {
        context: '【线下游戏展 · 陌生初遇】周末大型游戏展《瓦罗兰特》主题展台外围，你们完全不认识。她刚排完试玩区退到场边拧开气泡水，肩上挎着限定周边应援袋，正眯着眼看大屏幕上的现场表演赛。',
        firstMessage: '（单手靠在展台外围栏杆上喝着气泡水，目光专注地盯着大屏幕上的残局回放，看到精彩处嘴角轻轻扬了一下，完全没注意到身旁站着的你）',
      },
      icebreaker: {
        context: '昨晚朋友拉着一起五排打瓦罗兰特，你俩配合拿了个残局，赛后她主动通过了你的好友申请。',
        firstMessage: '可以啊兄弟，昨晚最后一局那波架枪挺稳的。不过先说好，加我好友平时只能靠实力说话，不准在我马枪的时候叹气哈。',
      },
      shared_interest: {
        context: '认识十天左右，你们经常互相发游戏搞笑集锦。周三晚上她发来一条吐槽。',
        firstMessage: '刚把《博德之门3》第二章一个支线打崩了，气得我差点读三小时前的档。你玩这种高自由度RPG会强迫症全救，还是走混沌路线？',
      },
      playful_spark: {
        context: '你们每天都会聊几句，互怼渐多。她刚看到你朋友圈发了自己做的晚饭和桌面外设。',
        firstMessage: '行啊，我还以为你们写代码的平时只靠外卖和外设发光维持生命呢，这菜卖相居然看着能吃。怎么，准备靠厨艺骗谁呀？',
      },
      offline_date: {
        context: '线上拉扯和开黑已经很有火花，平时也会分享工作吐槽。周五中午她聊起周末安排。',
        firstMessage: '连着开了一周需求评审会，感觉灵魂出窍了。周末实在不想在家继续盯着屏幕了，但也懒得自己一个人出门瞎逛。',
      },
      long_term_commitment: {
        context: '你们在一起半年，感情很好，开始认真聊起未来两年的职业、消费观以及见家长的节奏。',
        firstMessage: '我妈昨晚又在电话里试探我有没有认真谈的对象了。说正经的，咱俩平时打游戏、吃喝玩乐都挺合拍的，你对我们往后一两年是怎么想的？',
      },
    },
  },
  {
    id: 'shenqing',
    gender: 'female',
    name: '月见绘梨',
    age: 27,
    city: '杭州',
    occupation: '自由插画师 / 独立游戏美术',
    mbti: 'ISFJ',
    avatarUrl: '/src/assets/images/persona_shenqing_1795612369349.jpg',
    favoriteGames: ['原神', '光·遇', '黑神话：悟空', '空洞骑士'],
    otherInterests: ['逛美术馆', '烘焙甜点', '线下轻策略桌游', '养绿植'],
    personalitySummary: '温柔务实、重承诺，对浮夸的甜言蜜语天然有防备，但对细节里的体贴、可靠感和真诚规划非常动心。',
    communicationStyle: '话不算密但句句走心，回复间隔可能因为画稿略长，不会秒回也不喜欢被连环追问“在干嘛”。',
    turnOns: ['情绪稳定、说到做到', '懂得欣赏她的作品与审美视角', '对未来生活有脚踏实地的规划'],
    turnOffs: ['得不到秒回就焦虑催促或阴阳怪气', '空画大饼缺乏行动', '对生活毫无打理意识'],
    relationshipExpectation: '以认真恋爱、组建温暖踏实的小家庭为目标，非常看重长期相处的舒适与信任。',
    difficulty: '高门槛慢热',
    personalityTraits: ['slow_burn', 'warm_healer'],
    defaultOpenings: {
      stranger_approach: {
        context: '【漫展同人摊 · 陌生初遇】周末同人插画与独立游戏展上，你们素不相识。她正站在一个美术设定集摊位前仔细翻看《空洞骑士》同人画册，旁边正好空出一个身位，周围氛围安静不吵闹。',
        firstMessage: '（轻轻合上样书放回展架，犹豫着在两张不同风格的明信片之间反复比对，眼神专注还没注意到身旁的你）',
      },
      icebreaker: {
        context: '你们在一次线下独立游戏试玩展上交流过美术风格，互加微信后这是第一次线上对话。',
        firstMessage: '你好呀，刚才展馆里人太多没顾上细聊，回到家才翻到好友申请。你今天试玩的那几款游戏里，最后最喜欢哪一个？',
      },
      shared_interest: {
        context: '认识两周，偶尔交流游戏美术和生活。周日下午她发来一张自己画的角色草图和一盘刚烤好的司康。',
        firstMessage: '赶完一单商稿终于能喘口气了，烤了点蔓越莓司康配红茶。感觉宅在家里画画和打单机其实还挺像的，都很需要一块不被打扰的安静时间。',
      },
      playful_spark: {
        context: '你们已经聊得很有信任感，她会主动跟你分享生活里的小确幸，但关系还停留在礼貌友好的安全区。',
        firstMessage: '昨天听你的建议换了个手柄按键布局，打BOSS果然顺手多了。感觉你平时看着话不多，其实还挺会照顾别人感受的。',
      },
      offline_date: {
        context: '认识一个月，聊天稳定舒服，她对你已经有了初步信任，现在是把线上熟悉感推进到现实约会的关键窗口。',
        firstMessage: '这周西湖边新开了个插画和独立游戏原画的小展，听说展期只到月底。我本来打算周六下午过去看看。',
      },
      long_term_commitment: {
        context: '你们交往八个月，开始讨论婚恋现实议题：存款规划、家务分工、双方家庭相处以及如何保留各自的兴趣空间。',
        firstMessage: '今天看我表姐婚后因为家务和消费观吵架，突然有点感慨。我觉得两个人喜欢玩一样的游戏很容易开心，但真要过一辈子，好像更看遇到分歧时怎么商量。你觉得呢？',
      },
    },
  },
  {
    id: 'zhouchu',
    gender: 'female',
    name: '橘子汽水酱',
    age: 24,
    city: '成都',
    occupation: '在读研究生 / 播客主播',
    mbti: 'ENFJ',
    avatarUrl: '/src/assets/images/persona_zhouchu_1795612371302.jpg',
    favoriteGames: ['英雄联盟（极地大乱斗）', '胡闹厨房', '鹅鸭杀', '动森'],
    otherInterests: ['城市Citywalk', '听播客', '看Livehouse', '探寻街头苍蝇馆子'],
    personalitySummary: '开朗健谈、共情能力强，喜欢社交也喜欢轻松热闹的多人派对游戏。很容易让人产生“聊得特别好”的错觉，但真正走进她心里需要真诚与独特契合。',
    communicationStyle: '很会接话和活跃气氛，但会暗中观察你是不是只是“顺着她附和”还是真的有自己有趣的精神世界。',
    turnOns: ['大方自然的表达与故事感', '愿意走出房间体验城市生活', '能看到她开朗背后的脆弱与疲惫'],
    turnOffs: ['过度自我贬低（“我这种宅男肯定配不上”）', '毫无主见事事“都行随便”', '因为她回复热情就过早脑补表白'],
    relationshipExpectation: '希望遇到一个能一起疯玩也能安静深聊、互相滋养成长的男朋友。',
    difficulty: '温和友好',
    personalityTraits: ['sunshine_extrovert', 'clingy_soft'],
    defaultOpenings: {
      stranger_approach: {
        context: '【漫展场外休息区 · 陌生初遇】周末漫展场馆外的阴凉长椅旁，你们互不相识。她刚和朋友走散正在等消息，手里提着一袋刚淘到的游戏周边和一杯冰美式，正好奇地张望不远处的 Coser 集邮人群。',
        firstMessage: '（站在长椅阴凉处举起手机刚拍完远处的 Coser 巡游，低头检查相册时似乎觉得角度差了点，微微嘟了下嘴又抬头往舞台方向望去，神情放松但并未主动搭话）',
      },
      icebreaker: {
        context: '朋友组的线上《鹅鸭杀》局里你们同阵营演了一波好戏，结束后拉群互加了微信。',
        firstMessage: '哈哈哈哈你刚才最后那轮硬保我差点把我笑呛着，演技太逼真了！平时除了玩鹅鸭杀，你还会打大乱斗或者别的派对游戏吗？',
      },
      shared_interest: {
        context: '认识一周多，聊得很开心。今晚她刚录完一期播客，语气比平时稍微低落一点。',
        firstMessage: '刚剪完一期两小时的播客音频，眼睛好酸。每次在外面跟人嘻嘻哈哈完回到宿舍，突然安静下来就特别想找人随便打两把不用动脑子的大乱斗。',
      },
      playful_spark: {
        context: '你们连着聊了半个月，彼此已经很熟络，经常互相分享路边看到的有趣小事。',
        firstMessage: '我发现一个神奇的事，以前我总觉得天天打游戏的男生很难聊到一块去，怎么跟你聊起吃的、电影和奇怪脑洞的时候，反而比我很多现充朋友还有意思呀？',
      },
      offline_date: {
        context: '双方互动高频、互相延展话题，已经具备很好的线下见面基础。',
        firstMessage: '这周成都难得出了大太阳！我整个人在图书馆坐不住了，特别想找个有太阳的院子喝杯盖碗茶或者去逛逛玉林路的小店。',
      },
      long_term_commitment: {
        context: '你们确定恋爱关系四个月，她在考虑毕业后的城市选择与两人长期节奏。',
        firstMessage: '明年夏天我就要毕业找工作啦，最近投简历的时候其实一直在偷偷看你所在城市的机会。但我也想认真问问你，在你未来的生活计划里，是怎么规划我们两个人的？',
      },
    },
  },
];

// Male personas (for Female Edition users)
export const PRESET_MALE_PERSONAS: Persona[] = [
  {
    id: 'lucheng',
    gender: 'male',
    name: '听雨留声机',
    age: 26,
    city: '上海',
    occupation: '独立游戏音频设计师',
    mbti: 'INFJ',
    avatarUrl: '/src/assets/images/persona_lucheng_1795700949125.jpg',
    favoriteGames: ['塞尔达传说：王国之泪', '双人成行', '光·遇', '空洞骑士'],
    otherInterests: ['黑胶唱片', '手冲咖啡', '夜间散步', '独立电影'],
    personalitySummary: '温柔细腻、倾听感极强，内心有自己安静的审美世界。不太会油腔滑调地主动撩人，但一旦确认彼此合拍，会非常真诚体贴。',
    communicationStyle: '语气克制温和，喜欢有细节、有真实感受的聊天；如果你愿意自然分享生活和情绪，他会认真接住并记住每个细节。',
    turnOns: ['真诚不端着的日常分享', '欣赏他的专业视角与审美细节', '清晰温柔地表达真实想法而不是让他猜'],
    turnOffs: ['反复阴阳试探或刻意冷战测试', '把他当情绪垃圾桶却不愿倾听', '过度功利化的盘问'],
    relationshipExpectation: '期待遇到一个灵魂同频、能安静窝在一起听歌打双人游戏、也愿意一起认真经营日常的长期伴侣。',
    difficulty: '温和友好',
    personalityTraits: ['warm_healer', 'socially_anxious'],
    defaultOpenings: {
      stranger_approach: {
        context: '【独立游戏展试玩区 · 陌生初遇】周末线下游戏展的独立游戏区，你们素不相识。他刚摘下试玩机位的头戴式耳机，正在笔记本上随手记了句配乐细节，转身时刚好站到你旁边的展台海报前。',
        firstMessage: '（把耳机轻轻放回展台支架，抬头看着墙上的《空洞骑士》原声黑胶周边展柜停住了脚步，小声嘀咕）居然还有实体黑胶限定版……',
      },
      icebreaker: {
        context: '你们在一个独立游戏配乐与玩家交流群里聊到《王国之泪》的细节音效，刚通过微信好友。',
        firstMessage: '你好呀，刚通过好友。刚才在群里看到你说特别喜欢海拉鲁下雨时的环境音，挺难得遇到这么留意游戏配乐细节的人。',
      },
      shared_interest: {
        context: '认识一周多，平时偶尔分享歌单和游戏截图。周五晚上九点，他发来一条消息。',
        firstMessage: '刚把这段新关卡的雨声和钢琴叠音调完，摘下耳机觉得世界安静得有点不真实。本来想开一把双人游戏放松下，你今晚下班早吗？',
      },
      playful_spark: {
        context: '你们连着几晚一起联机语音、互发日常照片，他语气比刚认识时放松了很多。',
        firstMessage: '说来挺神奇的，我平时其实挺怕下班还要应付社交的，但刚才跟你连麦玩《双人成行》居然一点都不觉得消耗能量，反而挺解压的。',
      },
      offline_date: {
        context: '线上互动稳定而温暖，周末快到了，正是自然推进线下见面的轻松时机。',
        firstMessage: '这周日永康路那边有家我常去的黑胶咖啡馆要放一场老电影原声黑胶，环境挺安静的。你这周末原本有什么安排吗？',
      },
      long_term_commitment: {
        context: '你们确定恋爱关系四个月，感情稳定。最近他项目上线前常在工作室熬到很晚，你们开始聊起长期相处的陪伴节奏。',
        firstMessage: '这周连着几天忙音频混音回你消息都有点晚，心里其实挺过意不去的。我在想，以后如果我们往更长远走，你希望我在很忙的时候怎么照顾你的感受会更安心呀？',
      },
    },
  },
  {
    id: 'guyan',
    gender: 'male',
    name: '黑曜骰子',
    age: 27,
    city: '北京',
    occupation: '算法工程师 / 桌游发烧友',
    mbti: 'ENTJ',
    avatarUrl: '/src/assets/images/persona_guyan_1795700949660.jpg',
    favoriteGames: ['博德之门3', '瓦罗兰特', '黑神话：悟空', '桌游 / 剧本杀'],
    otherInterests: ['德式策略桌游', '精酿啤酒', '健身跑步', '科幻播客'],
    personalitySummary: '逻辑清晰、自信直接、行动力强，带点嘴硬心软的冷幽默。不喜欢绕弯子猜来猜去，欣赏有主见、落落大方、能接住调侃的女生。',
    communicationStyle: '回复干脆利落，偶尔带点俏皮吐槽；如果你能坦然表达自己的态度、不卑不亢地互抛话题，他会很快对你产生浓厚兴趣。',
    turnOns: ['有独立想法且表达大方', '接得住他的冷幽默并自然反将一军', '约会和相处不拧巴、有清晰反馈'],
    turnOffs: ['动不动“随便”“你看吧”却事后生闷气', '过度迎合讨好缺乏边界', '说话绕十个弯让人猜心思'],
    relationshipExpectation: '想找一个思想契合、既能当默契队友又能一起把生活过得热气腾腾的伴侣。',
    difficulty: '中等真实',
    personalityTraits: ['esports_straight', 'tsundere', 'rational_geek'],
    defaultOpenings: {
      stranger_approach: {
        context: '【线下桌游/游戏展 · 陌生初遇】周末游戏展的策略桌游与 RPG 体验区外，你们完全不认识。他刚看完《博德之门3》周边展柜，手里的导览图折了一角，正抬头辨认下一个展区的方向。',
        firstMessage: '（扫了一眼眼前绕了三圈的试玩排队护栏，无奈地挑了下眉自言自语）这队排得比早高峰地铁还离谱，看来得先去隔壁展区转一圈了。',
      },
      icebreaker: {
        context: '朋友攒的周末策略桌游/开黑局里你们分在一组，配合拿了全场第一，散场后互加了微信。',
        firstMessage: '刚回到家，复盘了下刚才最后一回合，其实你那波反直觉的决策比我稳多了。平时除了桌游，你线上一般都玩哪几款游戏？',
      },
      shared_interest: {
        context: '加好友十天，经常互相吐槽工作和游戏。周三晚上他发来一张屏幕截图。',
        firstMessage: '刚把《博德之门3》荣誉模式一个差点团灭的Boss磨过去了，手心全是汗。你打这种硬核剧情游戏，是偏理性算概率，还是全凭直觉选喜欢的选项？',
      },
      playful_spark: {
        context: '你们几乎每天都会互怼几句，聊得越来越投机。他刚点赞了你发的朋友圈照片。',
        firstMessage: '行啊，平时看你在语音里指挥起来挺冷静的，怎么朋友圈里拍的咖啡馆和猫这么文艺，反差感有点大啊。',
      },
      offline_date: {
        context: '线上火花明显，周四晚上他聊起周末打算，气氛已经很适合自然落地见面。',
        firstMessage: '这周终于把线上模型压测扛过去了，周六晚上打算彻底脱离电脑屏幕，去三里屯那边吃家听说很不错的日式烧鸟。你要是有空，要不要顺便检验一下我挑馆子的眼光？',
      },
      long_term_commitment: {
        context: '你们在一起半年多，相处很默契，但你偶尔觉得他在争执时过于讲逻辑而忽略情绪，今晚你们认真聊起这件事。',
        firstMessage: '昨晚冷静下来想了一下，我确实一遇到问题就下意识开始拆方案，好像忘了先顾及你当时其实只是委屈。认真问你，往后我们再遇到意见不合，你最希望我第一步先怎么做？',
      },
    },
  },
  {
    id: 'xuzhi',
    gender: 'male',
    name: '青檐星渡',
    age: 28,
    city: '杭州',
    occupation: '建筑设计师',
    mbti: 'ISTJ',
    avatarUrl: '/src/assets/images/persona_xuzhi_1795700952001.jpg',
    favoriteGames: ['星露谷物语', '塞尔达传说', '黑神话：悟空', '怪物猎人'],
    otherInterests: ['逛建筑与艺术展', '自己做饭', '城市骑行', '摄影画册'],
    personalitySummary: '稳重慢热、边界感强、重承诺。刚认识时看起来话少且略显拘谨，但其实内心很有担当，一旦认定对方会极其靠谱。',
    communicationStyle: '工作忙时回复不算快，也不太会说甜言蜜语，习惯用行动表达在意；前期不要因为他的简短而过度脑补冷落，循序渐进最有效。',
    turnOns: ['情绪稳定、不急于求成', '尊重他的工作节奏同时保留自己的生活质感', '真诚踏实的长期生活观'],
    turnOffs: ['消息没秒回就焦虑质问或情绪爆发', '浮夸的恋爱套路与欲擒故纵', '缺乏互相尊重的界限感'],
    relationshipExpectation: '奔着认真恋爱与稳定成家而来，非常看重相处时的松弛、信任与细水长流。',
    difficulty: '高门槛慢热',
    personalityTraits: ['slow_burn', 'rational_geek'],
    defaultOpenings: {
      stranger_approach: {
        context: '【艺术与游戏原画展 · 陌生初遇】周末美术馆的独立游戏原画与建筑设定特展里，你们素不相识。他正安静地站在《黑神话》古建扫描模型展柜前拍照记录光影，身旁留着舒适的距离。',
        firstMessage: '（收起微单相机检查了一眼刚才拍的古建模型细节，抬头时礼貌地往旁边让了半步，方便同在展柜前的你也能看清展品）',
      },
      icebreaker: {
        context: '你们在杭州一场独立游戏与空间美学分享会上聊了几句，散场后交换了微信。',
        firstMessage: '你好，刚到家整理完今天的笔记。下午聊到游戏里的空间建筑设计很有启发，你平时除了看展，也经常玩单机或联机游戏吗？',
      },
      shared_interest: {
        context: '认识两周，节奏不紧不慢但每次都聊得很扎实。周日下午他发来一张自己煮的番茄牛腩和窗外夕阳。',
        firstMessage: '周末难得没去工地，在家慢慢炖了锅牛腩，顺便把《星露谷》的农场重新规划了下布局。突然发现做设计和种田强迫症其实挺像的。你今天怎么过的？',
      },
      playful_spark: {
        context: '认识三周多，他开始主动向你报备日常小事，明显对你卸下了陌生人的客套防备。',
        firstMessage: '昨天路过西湖边一家新开的书店，看到一本插画集第一反应居然是觉得你会喜欢。平时我不太会挑礼物，但感觉跟你聊久了，好像慢慢摸清你的审美偏好了。',
      },
      offline_date: {
        context: '彼此信任感已建立，他向来谨慎，但现在已经准备好发出一次认真而舒适的线下邀请。',
        firstMessage: '下周六下午美术馆那边有个光影建筑特展，我提前看了预约名额还有。如果你那天不忙的话，要不要一起去逛逛，顺便在附近找家安静的店吃个晚饭？',
      },
      long_term_commitment: {
        context: '交往八个月，感情非常稳固，你们开始聊到未来两年的买房/定居计划、家务分工与双方家庭期待。',
        firstMessage: '最近开始认真看明年工作和居住的规划，我发现自己做每一个决定时，都会下意识把你放进未来的图景里。也想听听你最真实的想法，关于未来一两年，你最看重和最担心的是什么？',
      },
    },
  },
  {
    id: 'jiayang',
    gender: 'male',
    name: '晴风大橘',
    age: 24,
    city: '成都',
    occupation: '运动康复师 / 户外露营博主',
    mbti: 'ENFP',
    avatarUrl: '/src/assets/images/persona_jiayang_1795700954112.jpg',
    favoriteGames: ['胡闹厨房', '鹅鸭杀', '英雄联盟（极地大乱斗）', '动物森友会'],
    otherInterests: ['轻徒步露营', '羽毛球', '探索街头美食', '拍Vlog'],
    personalitySummary: '阳光开朗、活力满满、共情力强，很擅长活跃气氛和照顾身边人的情绪。但正因为他对人普遍友善，需要通过深度交流分辨“阳光礼貌”与“专属偏爱”。',
    communicationStyle: '聊天轻松有趣、回复热络，但也期待对方能看到他大大咧咧背后的认真与细腻，而不是只停留在表面打趣。',
    turnOns: ['真诚热情的回应与生活好奇心', '能接住他的分享也能展现自己的小脾气和原则', '在热闹之外愿意安静听他聊理想与烦恼'],
    turnOffs: ['过度高冷端着让人唱独角戏', '因为怕受伤而刻意冷嘲热讽', '完全不愿沟通真实需求'],
    relationshipExpectation: '希望找到一个能一起疯玩吃美食、也能彼此托底互相鼓励的女朋友。',
    difficulty: '温和友好',
    personalityTraits: ['sunshine_extrovert', 'esports_straight'],
    defaultOpenings: {
      stranger_approach: {
        context: '【漫展集邮广场 · 陌生初遇】周末大型漫展的户外休息广场，你们完全不认识。他背着装满挂件的双肩包，手里拿着刚领到的漫展打卡集章卡，正在找最后一个游戏互动区的盖章点。',
        firstMessage: '（看手里的集章地图时刚好和同样在看指示牌的你对上视线，保持礼貌距离自然笑了笑开口）打扰一下，我看你也在找这边的展区，请问你知道刚才那张图标的3号互动点是在楼上还是拐角那边吗？',
      },
      icebreaker: {
        context: '朋友组的线上《胡闹厨房》+《鹅鸭杀》欢乐局里你们配合默契、笑翻全场，散场后互加了微信。',
        firstMessage: '哈哈哈哈刚才厨房着火那一刻你淡定去切菜的样子我能笑一整周！总算加上好友了，你平时晚上是不是也喜欢玩这种不用太卷的欢乐联机呀？',
      },
      shared_interest: {
        context: '认识一周多，聊得很轻松。今晚他刚帮一位老客户做完康复训练，难得露出一点疲惫。',
        firstMessage: '今天连着带了六个康复课，回到家直接瘫沙发上了哈哈。平时大家都觉得我电量永远满格，其实累狠了也就想找个舒服的人随便打两把大乱斗发发呆。你今天忙完啦？',
      },
      playful_spark: {
        context: '你们连聊了两周，他明显把很多只属于私人生活的小事都第一时间发给你看。',
        firstMessage: '我刚剪完周末露营的视频，发现自己下意识挑了好几个想发给你看的片段。奇怪，我以前好像没这么爱跟人实时播报今天天上的云长什么样呀。',
      },
      offline_date: {
        context: '互动热络且双向延展，成都周末放晴，气氛非常适合约一次轻松明快的线下见面。',
        firstMessage: '明天成都终于出太阳啦！我发现玉林那边新开了家可以晒太阳还能撸狗的院子咖啡，旁边还有家超绝的冒烤鸭。你要不要出来跟我一起把好天气消耗掉？',
      },
      long_term_commitment: {
        context: '确定关系五个月，感情甜蜜，但在“他社交圈活跃、朋友聚会多”与“二人专属安全感”之间出现了一点小摩擦。',
        firstMessage: '刚才听出来你有点不开心我周末又答应了球友局。其实我绝对不是觉得朋友比你重要，只是有时候嘴快先答应了……我不想让你在我这里没安全感，我们定个以后周末怎么沟通的小约定好不好？',
      },
    },
  },
];

// Keep backward-compatible export name pointing to male-edition (female) personas, plus full list
export const PRESET_PERSONAS: Persona[] = PRESET_FEMALE_PERSONAS;

export const ALL_PRESET_PERSONAS: Persona[] = [
  ...PRESET_FEMALE_PERSONAS,
  ...PRESET_MALE_PERSONAS,
];

export function getPresetPersonasForUserGender(userGender: UserGender): Persona[] {
  return userGender === 'female' ? PRESET_MALE_PERSONAS : PRESET_FEMALE_PERSONAS;
}

const CURRENT_INTEL_YEAR = new Date().getFullYear();
const RECENT_INTEL_YEAR_SPAN = `${CURRENT_INTEL_YEAR - 1} ${CURRENT_INTEL_YEAR}`;

export const PRESET_INTEL_TOPICS_BY_GENDER: Record<UserGender, PresetIntelTopic[]> = {
  male: [
    // 1. 游戏同好热点（3个互不重叠的细分方向）
    {
      id: 'male-game-coop',
      label: '双人合作与轻量联机热门新作',
      focusHint: '盘点近期高口碑双人合作/派对游戏，适合自然发出开黑邀请',
      category: '游戏同好热点',
      query: `${RECENT_INTEL_YEAR_SPAN} 最受女生欢迎的双人合作联机游戏 派对游戏 开黑推荐与破冰切入`,
    },
    {
      id: 'male-game-culture',
      label: '女玩家关注的剧情审美与角色共鸣点',
      focusHint: '从画面、剧情和情绪体验聊游戏，告别纯数值与强度党话术',
      category: '游戏同好热点',
      query: `${RECENT_INTEL_YEAR_SPAN} 女性玩家喜欢的游戏剧情 美术审美 角色讨论 同好共鸣话题`,
    },
    {
      id: 'male-game-voice',
      label: '语音房开黑氛围与局后自然延续',
      focusHint: '连麦破冰、逆风稳心态不暴躁，局后顺滑过渡到微信日常',
      category: '游戏同好热点',
      query: '游戏语音连麦开黑怎么活跃氛围 逆风局情绪稳定 赛后自然加好友聊日常',
    },

    // 2. 高情商沟通趋势（3个互不重叠的细分方向）
    {
      id: 'male-comm-anti-interview',
      label: '告别查户口与直男说教的自然接话法',
      focusHint: '掌握问-听-回应-分享循环，让日常聊天像抛接球一样轻松',
      category: '高情商沟通趋势',
      query: '男生和女生聊天如何避免查户口和直男说教 轻松松弛感接话技巧',
    },
    {
      id: 'male-comm-empathy',
      label: '精准接住情绪：疲惫与吐槽时的温暖回应',
      focusHint: '对方加班累或连跪郁闷时先共情再陪伴，不条件反射讲道理',
      category: '高情商沟通趋势',
      query: '女生吐槽倾诉怎么提供情绪价值 先共情后回应 避免讲道理沟通指南',
    },
    {
      id: 'male-comm-spark',
      label: '打破纯游戏搭子界限的轻度推拉与夸奖',
      focusHint: '用具体细节欣赏和适度幽默制造心动张力，拒绝土味油腻',
      category: '高情商沟通趋势',
      query: '从游戏搭子突破纯朋友边界 真诚夸女生不油腻 轻度幽默推拉技巧',
    },

    // 3. 约会场景灵感（3个互不重叠的细分方向）
    {
      id: 'male-date-first',
      label: '游戏搭子首次奔现的低压力邀约方案',
      focusHint: '短时长、可退出、不尴尬的初见邀约话术与改期体面应对',
      category: '约会场景灵感',
      query: '线上游戏搭子奔现 第一次线下约会怎么邀约低压力 不尴尬时间安排',
    },
    {
      id: 'male-date-venues',
      label: '主机馆、桌游咖与主题展特色打卡灵感',
      focusHint: '结合共同爱好的高氛围约会场所、互动动线与轻餐饮搭配',
      category: '约会场景灵感',
      query: `${RECENT_INTEL_YEAR_SPAN} 年轻人约会去哪玩 主机游戏咖啡馆 桌游吧 独立游戏展 约会路线灵感`,
    },
    {
      id: 'male-date-followup',
      label: '线下约会细节照顾与约后余温升温',
      focusHint: '现场防冷场小技巧、分寸感体贴细节，以及自然铺垫二次约会',
      category: '约会场景灵感',
      query: '第一次线下约会避坑细节 散场后怎么发消息升温 自然邀约第二次见面',
    },

    // 4. 长期婚恋洞察（3个互不重叠的细分方向）
    {
      id: 'male-long-balance',
      label: '个人游戏独处时间与伴侣陪伴的平衡术',
      focusHint: '坦诚切分时间块与预期管理，不再因熬夜开黑消耗亲密感',
      category: '长期婚恋洞察',
      query: '恋爱后打游戏与陪女朋友如何平衡 时间管理 亲密关系独处空间协商',
    },
    {
      id: 'male-long-repair',
      label: '恋爱分歧与冷战期的理性情绪修复策略',
      focusHint: '把“我对你错”转为“共同解题”，停止防御辩解与翻旧账',
      category: '长期婚恋洞察',
      query: '情侣吵架冷战怎么有效沟通修复 避免防御辩解 关系心理学非暴力沟通',
    },
    {
      id: 'male-long-future',
      label: '走向认真婚姻：消费观、作息与未来共识',
      focusHint: '从热恋迈向长期稳定伴侣，务实对齐生活节奏与成家规划',
      category: '长期婚恋洞察',
      query: '认真恋爱到结婚前必聊话题 消费观家务分工与生活规划对齐 婚姻心理学',
    },
  ],
  female: [
    // 1. 游戏同好热点
    {
      id: 'female-game-coop',
      label: '男女双人合作高口碑联机新作与玩法',
      focusHint: '挑选低挫败、强互动的双人合作游戏，轻松拉近彼此默契',
      category: '游戏同好热点',
      query: `${RECENT_INTEL_YEAR_SPAN} 情侣男女双人合作联机游戏推荐 轻松配合升温玩法`,
    },
    {
      id: 'female-game-culture',
      label: '热门单机与竞技圈近期热梗及交流语境',
      focusHint: '快速读懂男生常聊的大作热梗与玩家用语，接话自然不冷场',
      category: '游戏同好热点',
      query: `${RECENT_INTEL_YEAR_SPAN} 热门单机与竞技游戏玩家圈热梗 女生和游戏男生共同话题`,
    },
    {
      id: 'female-game-voice',
      label: '开黑语音并肩作战后顺滑延伸到日常',
      focusHint: '借局内高光时刻与小趣事，自然从“开黑队友”转入私人分享',
      category: '游戏同好热点',
      query: '和有好感的男生游戏开黑后怎么延续微信聊天 从队友过渡到日常互动',
    },

    // 2. 高情商沟通趋势
    {
      id: 'female-comm-signals',
      label: '分辨礼貌客气与真实心动信号，告别内耗',
      focusHint: '看清对方真实投入度与回复节奏，不再因简短回复过度脑补',
      category: '高情商沟通趋势',
      query: '女生如何分辨男生是礼貌客气还是真有好感 减少聊天内耗与焦虑',
    },
    {
      id: 'female-comm-spark',
      label: '松弛感回应调侃与优雅释放好感信号',
      focusHint: '接得住直男冷幽默，落落大方释放善意而不显得迎合讨好',
      category: '高情商沟通趋势',
      query: '女生怎么接住男生的幽默调侃 保持松弛感释放好感信号 双向互动技巧',
    },
    {
      id: 'female-comm-boundary',
      label: '温和表达委屈与个人边界的高情商沟通',
      focusHint: '告别反话试探与生闷气，清晰温柔地让对方懂你的真实需求',
      category: '高情商沟通趋势',
      query: '女生恋爱中如何温和表达需求与边界感 避免反话试探 有效沟通技巧',
    },

    // 3. 约会场景灵感
    {
      id: 'female-date-window',
      label: '自然给男生留出线下邀约窗口的引导法',
      focusHint: '巧妙抛出好接的周末生活线索，让双向奔赴毫不刻意尴尬',
      category: '约会场景灵感',
      query: '女生怎么自然给男生留出约会邀约窗口 轻松引导线下见面话术',
    },
    {
      id: 'female-date-venues',
      label: '适合同好初见的质感咖啡、展览与互动场馆',
      focusHint: '兼顾安全感、聊天松弛度与拍照/体验氛围的约会地点灵感',
      category: '约会场景灵感',
      query: `${RECENT_INTEL_YEAR_SPAN} 第一次约会质感去处 展览 独立咖啡馆 互动体验馆 安全舒适约会灵感`,
    },
    {
      id: 'female-date-followup',
      label: '首次见面后的恰当反馈与二次约会节奏',
      focusHint: '约后大方传达开心细节，同时稳住舒适分寸观察对方行动力',
      category: '约会场景灵感',
      query: '女生第一次约会结束后怎么回复反馈 自然推进第二次见面的节奏把握',
    },

    // 4. 长期婚恋洞察
    {
      id: 'female-long-security',
      label: '建立长期安全感：处理社交边界与陪伴期待',
      focusHint: '把模糊焦虑变成清晰小约定，平衡彼此社交圈与二人专属感',
      category: '长期婚恋洞察',
      query: '亲密关系如何建立长期安全感 协商伴侣社交与游戏陪伴边界 关系心理学',
    },
    {
      id: 'female-long-repair',
      label: '争执后的有效磨合：打破讲道理与委屈错位',
      focusHint: '当对方只拆方案忽略情绪时，如何高效沟通回到同频状态',
      category: '长期婚恋洞察',
      query: '情侣吵架男生只讲道理怎么办 情绪需求表达与亲密关系冲突修复',
    },
    {
      id: 'female-long-future',
      label: '确认关系认真度与长期成家共识的务实对话',
      focusHint: '自然聊透城市选择、消费习惯与未来规划，不催促也不内耗',
      category: '长期婚恋洞察',
      query: '女生如何自然确认男生恋爱认真度 长期婚恋规划消费观与未来共识沟通',
    },
  ],
};

export const PRESET_INTEL_TOPICS = PRESET_INTEL_TOPICS_BY_GENDER.male;

export const COMMON_GAME_TAGS = [
  '塞尔达传说',
  '双人成行',
  '英雄联盟',
  '瓦罗兰特',
  '黑神话：悟空',
  '原神',
  '星露谷物语',
  '博德之门3',
  '怪物猎人',
  'APEX英雄',
  '胡闹厨房',
  '光·遇',
  '鹅鸭杀',
  'CS2',
  '王者荣耀',
  'FGO / 型月',
  '桌游 / 剧本杀',
];

export const COMMON_PAIN_POINTS_BY_GENDER: Record<UserGender, string[]> = {
  male: [
    '聊着聊着变成查户口',
    '聊游戏容易陷入讲机制和说教',
    '对方只回“哈哈”或冷场不会接',
    '不敢从线上游戏过渡到线下约会',
    '容易把暧昧对象聊成“好兄弟”',
    '回复慢一点就容易焦虑内耗',
    '不懂如何真诚夸奖而不显油腻',
    '不知道怎么表达认真恋爱的意愿',
  ],
  female: [
    '怕主动显得太热情、太克制又容易聊淡',
    '对方回复简短时容易过度脑补内耗',
    '分不清对方是阳光礼貌还是真的有好感',
    '不知如何自然给男生留出线下邀约窗口',
    '遇到直男式冷场或讲道理不知怎么回应',
    '容易把有好感的男生处成纯游戏搭子',
    '委屈或有边界感时不知道如何温和表达',
    '想确认关系认真度但怕显得催促施压',
  ],
};

export const COMMON_PAIN_POINTS = COMMON_PAIN_POINTS_BY_GENDER.male;

export const SCENARIO_SCRIPTS_BY_GENDER: Record<UserGender, ScenarioScript[]> = {
  male: [
    // ==================== 阶段 00：线下陌生搭讪 ====================
    {
      id: 'stranger_comic_expo_coser',
      title: '漫展集邮与摊位搭讪',
      shortTitle: '漫展摊位搭讪',
      location: '周末大型漫展 · 同人摊位与 Cosplay 摄影区',
      atmosphere: '素不相识的线下初遇，借周边、痛包或 Cosplay 细节自然开口迈出第一步',
      recommendedStageId: 'stranger_approach',
      summary: '在漫展《{{game}}》主题区偶遇气质很合拍的同好女生，你们完全不认识，还没有任何联系方式。',
      coachingTip: '先从她手里的周边、挂件或刚逛完的展台细节自然搭话，保持礼貌距离，聊热 2–3 轮再借返图或联机自然加微信。',
      contextTemplate:
        '【特别阶段 00 · 漫展摊位搭讪】周末大型漫展人声鼎沸，你在《{{game}}》同人摊位旁的休息区看到一位很有同好气质的陌生女生。她包上挂着《{{game}}》限定徽章，正低头翻看刚买的同人本和场刊，你们素不相识、没有任何联系方式。',
      openingMessageTemplate:
        '（正把刚淘到的《{{game}}》透卡小心翼翼塞进痛包夹层，抬头往人声鼎沸的主舞台区望了一眼，轻轻揉了揉手腕，暂时没有注意到身旁经过的你）',
      initialMood: '逛展放松 · 未主动搭话',
    },
    {
      id: 'stranger_expo_queue',
      title: '游戏展试玩长队破冰',
      shortTitle: '展台排队搭话',
      location: '线下游戏展（核聚变/ChinaJoy）· 热门试玩排队区',
      atmosphere: '同排一条 30 分钟长队的天然共享处境，最容易零压力开启陌生对话',
      recommendedStageId: 'stranger_approach',
      summary: '在热门游戏试玩区排队时，前面正好站着一位独自逛展的女生，你们素昧平生。',
      coachingTip: '利用“同在一条长队里”的天然共同槽点轻松开场，观察她是否愿意接话，不要在她刷手机不想聊时硬凑。',
      contextTemplate:
        '【特别阶段 00 · 游戏展试玩长队】周末线下游戏展的《{{game}}》试玩区大排长龙，预计还要排三十多分钟。站在你斜前方的陌生女生独自逛展，正踮脚看着前面大屏幕里的实机试玩画面，你们互不相识。',
      openingMessageTemplate:
        '（看着大屏幕上试玩玩家刚翻车的画面忍不住轻笑了一下，又瞥了眼面前拐了两道弯的排队栏杆，安静地把号牌插回帆布包外袋，保持着礼貌的距离）',
      initialMood: '排队放松 · 未主动搭话',
    },
    {
      id: 'stranger_hobby_popup',
      title: '线下快闪店/书店偶遇',
      shortTitle: '快闪店偶遇搭讪',
      location: '周末城市商圈 · 游戏主题快闪店 / 独立书店周边架',
      atmosphere: '比漫展更安静的日常线下空间，考验分寸感、观察力与低压力自然收尾',
      recommendedStageId: 'stranger_approach',
      summary: '在周末游戏快闪店或书店设定集货架前，遇到正挑同一款作品周边的陌生女生。',
      coachingTip: '安静场景声音要轻、站位留半米以上安全距离，用真诚具体的作品看法切入，绝不堵路或一上来就要联系方式。',
      contextTemplate:
        '【特别阶段 00 · 快闪店/书店偶遇】周末午后，你在一家游戏美术主题快闪店的设定集货架前闲逛。旁边一位素不相识的女生刚好也在翻看《{{game}}》的官方设定画册，环境安静舒适，你们还没有说过一句话。',
      openingMessageTemplate:
        '（正把两款不同封面的《{{game}}》立牌拿在手里左右比划，似乎有点选择困难；余光瞥见旁边也有人在看同一排货架，便礼貌地往旁边稍稍让出半步位置，没有说话）',
      initialMood: '专注挑选 · 礼貌留白',
    },
    {
      id: 'stranger_party_gathering',
      title: '线下聚会/桌游拼桌破冰',
      shortTitle: '聚会拼桌搭话',
      location: '周末朋友攒局 · 桌游吧 / 主题沙龙拼桌茶歇区',
      atmosphere: '朋友带朋友的半熟聚会现场，同桌落单或茶歇空档自然开启陌生对话，最考验松弛感与防冷场能力',
      recommendedStageId: 'stranger_approach',
      summary: '周末朋友组织的线下聚会/桌游拼桌局，对面新来的一位陌生女生只认识局主，正安静低头喝饮料，你们还没说过话。',
      coachingTip: '利用茶歇或开局前空档，顺着现场零食、桌游规则或同好挂件自然寒暄，先帮她降低在陌生聚会里的局促感，再慢慢聊开。',
      contextTemplate:
        '【特别阶段 00 · 线下聚会/桌游拼桌】周末傍晚的朋友聚会兼桌游拼桌局，人还没到齐。坐在你斜对面的陌生女生是被局主临时拉来凑局的新面孔，手里端着冰美式、包上隐约露出《{{game}}》主题挂件，你们素不相识、没有任何联系方式。',
      openingMessageTemplate:
        '（安静地坐在桌角小口喝着冰美式，手指轻轻翻过桌边的桌游说明书，察觉有人落座在斜对面，只抬头礼貌地点了下头便继续看规则卡，等着开局）',
      initialMood: '略微拘谨 · 礼貌观望',
    },

    // ==================== 阶段 01：初识破冰 ====================
    {
      id: 'coop_squad_encounter',
      title: '游戏开黑偶遇',
      shortTitle: '游戏开黑偶遇',
      location: '晚间语音房散场 · 微信刚通过好友',
      atmosphere: '刚打完两局逆风翻盘，轻松带点小兴奋的队友初识破冰',
      recommendedStageId: 'icebreaker',
      summary: '朋友拉进联机局的新队友，配合意外默契，散场后顺手互加了微信。',
      coachingTip: '顺着刚才局内的轻松画面自然接话，切忌连环查户口或居高临下教操作。',
      contextTemplate:
        '【情景剧本 · 破冰 · 游戏开黑偶遇】周五晚上，共同朋友拉了个语音房一起玩《{{coopGame}}》。你们俩在局内配合意外默契，连赢了两把逆风局。散场后顺手互加了微信，刚通过好友验证。',
      openingMessageTemplate:
        '哈哈通过啦！刚刚那把《{{coopGame}}》最后我差点以为要寄了，多亏你在语音里一直帮我报点兜底，不然我肯定慌得乱按技能了😂',
      initialMood: '开黑尽兴 · 友好破冰',
    },
    {
      id: 'anime_expo_meetup',
      title: '线下漫展偶遇',
      shortTitle: '线下漫展偶遇',
      location: '漫展/游戏展试玩区 · 散场返程地铁',
      atmosphere: '刚在展台排了半小时队聊得投机，趁热打铁延续线下好感',
      recommendedStageId: 'icebreaker',
      summary: '在线下漫展/游戏试玩区排队时因共同喜爱聊起来，顺手互加了微信。',
      coachingTip: '紧扣刚才现场的共同画面感轻松收尾，埋下一个低压力的后续话题钩子。',
      contextTemplate:
        '【情景剧本 · 破冰 · 线下漫展偶遇】周末线下漫展的《{{game}}》主题试玩区排长队，你和她因为聊起角色设定和周边意外投机，散场前大方互加了微信。现在傍晚六点多，你们各自坐上了返程地铁。',
      openingMessageTemplate:
        '刚挤上地铁坐下来，今天在展馆走了快两万步腿都要断了哈哈！不过刚才排队跟你聊《{{game}}》的时候时间过得超快，你最后抽到想要的那个限定徽章了吗？',
      initialMood: '累并开心 · 印象不错',
    },
    {
      id: 'community_dm_icebreaker',
      title: '同好群点赞私聊',
      shortTitle: '同好群点赞破冰',
      location: '游戏同好群 · 刚互加好友的首次私聊',
      atmosphere: '在群里接梗合拍后加了好友，用低压力细节开启一对一聊天',
      recommendedStageId: 'icebreaker',
      summary: '你们在同好群聊《{{game}}》互相接梗笑翻，刚通过好友，她先发来轻松招呼。',
      coachingTip: '保持群里那种自然松弛的接梗感，不要突然切换成“你在哪上班多大啦”的面试语气。',
      contextTemplate:
        '【情景剧本 · 破冰 · 同好群点赞私聊】你们在一个百人游戏同好群里聊《{{game}}》的剧情名场面，接连几个吐槽都精准踩在彼此笑点上。你顺手加了她微信，她很快通过并打招呼。',
      openingMessageTemplate:
        '哈哈哈终于在群外接头了！刚才看你在群里吐槽《{{game}}》那段我差点笑呛到，顺手点进你朋友圈还看到你晒的桌面，感觉咱俩审美频率挺接近的诶。',
      initialMood: '轻松有趣 · 好奇初识',
    },

    // ==================== 阶段 02：同好深聊 ====================
    {
      id: 'regular_teammate_debrief',
      title: '固定队友赛后闲聊',
      shortTitle: '固定队友闲聊',
      location: '认识两周 · 下班后刚打完两把联机局',
      atmosphere: '从临时开黑变成固定搭子，适合从游戏自然过渡到各自日常',
      recommendedStageId: 'shared_interest',
      summary: '最近一周经常一起打《{{coopGame}}》，今天刚收工，聊着复盘慢慢转到下班生活。',
      coachingTip: '别只停留在战绩和攻略里，借着她的疲惫或吐槽轻轻切入生活细节与情绪共鸣。',
      contextTemplate:
        '【情景剧本 · 同好深聊 · 固定队友赛后闲聊】认识两周，你们几乎每隔两天就会约一把《{{coopGame}}》。今晚九点多刚打完两局收工，她边喝水边在微信上跟你复盘刚才的搞笑配合。',
      openingMessageTemplate:
        '今天这两把《{{coopGame}}》总算把白天被甲方气出来的血压给降下去了哈哈！话说我发现跟你当队友挺奇妙的，明明输了一把我也完全没红温。你平时下班除了打游戏，一般还会怎么回血呀？',
      initialMood: '默契放松 · 愿意分享',
    },
    {
      id: 'coop_stuck_teammate',
      title: '双人卡关互坑复盘',
      shortTitle: '双人卡关互坑',
      location: '周末下午 · 双人合作模式中场休息',
      atmosphere: '一起在难关反复白给却笑得停不下来，彼此距离迅速拉近',
      recommendedStageId: 'shared_interest',
      summary: '你们约好一起推《{{coopGame}}》合作关卡，卡了半小时互相背锅又互相兜底。',
      coachingTip: '多肯定配合中的默契和搞笑瞬间，绝对不要说教指责操作，顺势聊出性格反差感。',
      contextTemplate:
        '【情景剧本 · 同好深聊 · 双人卡关互坑】周日下午，你们连麦一起推《{{coopGame}}》里一个特别吃配合的关卡，连续翻车七八次后决定先中场休息十分钟。她发来一张游戏截图吐槽。',
      openingMessageTemplate:
        '我刚去泡了杯茶冷静一下，笑死，刚才那个地方我跳歪了三次你居然一次都没叹气😂 说真的，换我哥们估计早开始急眼指挥了，你平时性格也是这么稳的吗？',
      initialMood: '笑闹松弛 · 信任加深',
    },
    {
      id: 'hobby_crossover_rec',
      title: '互相安利跨界同好',
      shortTitle: '安利入坑延展',
      location: '工作日晚间 · 试玩你推荐的作品后',
      atmosphere: '话题从单一游戏成功延伸到审美、追番、咖啡等多元生活圈',
      recommendedStageId: 'shared_interest',
      summary: '她按你前几天的安利去体验了《{{game}}》或你提过的小众爱好，兴奋发来反馈。',
      coachingTip: '接住她的好奇心并顺手反问她的真实感受，避免开启“长篇大论百科科普模式”。',
      contextTemplate:
        '【情景剧本 · 同好深聊 · 互相安利跨界同好】前两天聊天时你随口安利了《{{game}}》里的一个设定，没想到她真的放在心上抽空去体验了。晚上八点多她发来消息分享初体验。',
      openingMessageTemplate:
        '汇报一下！我昨晚真的去试了你安利的《{{game}}》，本来只想看半小时结果差点熬到一点钟哈哈。不得不说你挑作品的眼光挺毒的，那我是不是也得回敬你一个我的私藏歌单或宝藏小店？',
      initialMood: '兴奋热络 · 双向安利',
    },

    // ==================== 阶段 03：暧昧升温 ====================
    {
      id: 'late_night_coop_voice',
      title: '深夜连麦睡前余温',
      shortTitle: '深夜连麦升温',
      location: '晚上十一点半 · 刚挂断双人游戏语音',
      atmosphere: '安静惬意的睡前余温，适合轻轻打破“纯游戏搭子”的边界',
      recommendedStageId: 'playful_spark',
      summary: '连着一周一起玩双人联机，今晚挂断语音后转回微信聊睡前日常，气氛微甜。',
      coachingTip: '既不要只聊明天打哪一关，也别生硬表白；用具体真诚的欣赏拉出一点轻松张力。',
      contextTemplate:
        '【情景剧本 · 暧昧升温 · 深夜连麦睡前余温】晚上十一点半，你们刚打完两个小时的《{{coopGame}}》双人语音，全程笑声不断。挂断语音后她没有立刻睡，很快在微信上给你发来消息。',
      openingMessageTemplate:
        '刚洗完漱躺下，脑子里还全是我们刚才在《{{coopGame}}》里互坑的画面哈哈。说真的，我平时其实挺怕跟不太熟的人开麦的，但跟你语音居然一点都不觉得消耗能量。',
      initialMood: '放松微醺 · 好感升温',
    },
    {
      id: 'teammate_jealousy_tease',
      title: '专属队友小醋意试探',
      shortTitle: '队友变偏爱试探',
      location: '周末晚间 · 看到你在线却没喊她双排',
      atmosphere: '借着“游戏搭子”的名义发出带点小醋意的试探，是打破兄弟感的关键窗口',
      recommendedStageId: 'playful_spark',
      summary: '她上线看到你刚结束一局《{{coopGame}}》，半开玩笑发来消息试探你把她排在第几位。',
      coachingTip: '别直男式解释“那是大学室友啦”然后结束对话！接住她的玩笑，大方给到一点专属偏爱感。',
      contextTemplate:
        '【情景剧本 · 暧昧升温 · 专属队友小醋意试探】认识快一个月，平时晚上你们几乎默认一起联机。今晚她忙完上线，刚好看到你游戏头像显示刚打完一把《{{coopGame}}》，于是发来一条带点小调侃的微信。',
      openingMessageTemplate:
        '好家伙，我刚上线就看见你背着我偷偷开了一把《{{coopGame}}》呀？看来我的“首席固定队友”位置今天差点要保不住了是不是😏',
      initialMood: '轻度调侃 · 试探偏爱',
    },
    {
      id: 'rainy_evening_thinking_of_you',
      title: '雨夜路过想到你',
      shortTitle: '日常偏爱拉扯',
      location: '周四晚上下班 · 忽然下起小雨的回家路上',
      atmosphere: '完全脱离游戏话题的生活化暧昧信号，考验如何接住并回抛心动感',
      recommendedStageId: 'playful_spark',
      summary: '下班遇上小雨，她拍了张路边橱窗发给你，说第一反应就觉得你会喜欢。',
      coachingTip: '不要只回“挺好看的，记得带伞”把天聊死；顺着“你第一反应想到我”轻轻升级双向拉扯。',
      contextTemplate:
        '【情景剧本 · 暧昧升温 · 雨夜路过想到你】周四晚上七点半下着小雨，你们已经每天断断续续聊天快一个月。她下班路过一家亮着暖灯的杂货铺，随手拍了张照片发来。',
      openingMessageTemplate:
        '刚出公司突然下小雨了，路过拐角小店看到这个摆件，我第一反应居然是“如果让你看见肯定会笑”。奇怪，我最近好像不管看见什么好玩的东西，都会下意识想先发给你看。',
      initialMood: '细腻心动 · 释放信号',
    },

    // ==================== 阶段 04：线下约会 ====================
    {
      id: 'first_offline_cafe',
      title: '首次线下咖啡约见',
      shortTitle: '首次咖啡约见',
      location: '周末午后 · 安静街区独立咖啡馆',
      atmosphere: '线上聊熟后的第一次奔现前十分钟，微微紧张又满怀期待',
      recommendedStageId: 'offline_date',
      summary: '约好周末下午在安静咖啡馆首次线下见面，你已提前落座，她正在来的路上。',
      coachingTip: '先替对方卸下初见紧张感，用轻松幽默的细节互动自然过渡到面对面聊天。',
      contextTemplate:
        '【情景剧本 · 线下约会 · 首次咖啡约见】这是你们从线上同好聊熟后的第一次线下见面。周六下午两点半，你已经提前十分钟到了约好的独立咖啡馆靠窗位，她发来一条略带紧张的消息。',
      openingMessageTemplate:
        '我刚出地铁口往咖啡馆这边走啦，大概还有五分钟到！突然有点紧张怎么回事哈哈，你现在坐里面哪边呀？先帮我剧透一下你今天穿的什么颜色衣服，免得我进去认错人社死。',
      initialMood: '微紧张 · 充满期待',
    },
    {
      id: 'offline_arcade_coop_date',
      title: '线上队友线下并肩约会',
      shortTitle: '线下电玩/桌游约会',
      location: '周日下午 · 主机体验馆 / 桌游猫咖实景并肩',
      atmosphere: '把线上队友默契搬到线下并肩坐在一起，轻松零尴尬且极易升温',
      recommendedStageId: 'offline_date',
      summary: '你们约好在线下主机馆/桌游店并肩玩《{{coopGame}}》并顺便吃晚饭，刚玩完第一轮准备换场吃饭。',
      coachingTip: '借着现实并肩的轻松氛围夸奖具体细节，自然主导下一段吃饭/散步节奏，同时照顾她的舒适度。',
      contextTemplate:
        '【情景剧本 · 线下约会 · 线上队友线下并肩】你们把线上《{{coopGame}}》队友情搬到了线下主机体验馆，刚并肩坐着通关了一大章，笑得眼泪都快出来了。现在傍晚五点半，你们准备去附近觅食，她低头整理东西时笑着开口。',
      openingMessageTemplate:
        '没想到在线下坐旁边一起打《{{coopGame}}》比连麦好玩十倍哈哈，刚刚看你急得手柄都快搓出火星子了！我现在有点饿了，附近那两家店你更想去吃哪一家呀，听咱金牌队友安排～',
      initialMood: '松弛开心 · 氛围融洽',
    },
    {
      id: 'post_date_afterglow',
      title: '约会散场返程余温',
      shortTitle: '约后返程升温',
      location: '周六晚十点 · 首次线下约会结束各自到家',
      atmosphere: '约会结束后最关键的确认窗口，决定是“客气收尾”还是“顺势预约下次”',
      recommendedStageId: 'offline_date',
      summary: '首次线下逛展+晚饭非常愉快，送她上车后各自刚到家，她发来报平安消息。',
      coachingTip: '别只回“嗯早点睡”；点出一个让你心动的现场小细节，并轻巧种下第二次见面的期待。',
      contextTemplate:
        '【情景剧本 · 线下约会 · 约会散场返程余温】周六晚上十点，你们刚刚结束了第一次线下约会（逛展加安静吃晚饭）。把她送上车半小时后，她发来消息报平安。',
      openingMessageTemplate:
        '我安全到家啦！今天逛得特别开心，而且不知道为什么，明明是第一次线下见，跟你并排散步的时候居然完全没有想象中那种冷场尴尬。你到家了吗？',
      initialMood: '意犹未尽 · 好感确认',
    },

    // ==================== 阶段 05：稳定磨合 ====================
    {
      id: 'long_distance_video',
      title: '异地恋视频通话',
      shortTitle: '异地恋视频安抚',
      location: '工作日夜晚 · 异地两周未见后的视频前后',
      atmosphere: '想念又克制的亲密对话，考验情绪承接、安全感与见面规划',
      recommendedStageId: 'long_term_commitment',
      summary: '确定恋爱关系后暂时异地两周没见面，晚上视频聊完她流露出一点想念与小情绪。',
      coachingTip: '先认真接住她的想念和脆弱，别急着讲道理或催她早睡，给出具体的下次见面期待。',
      contextTemplate:
        '【情景剧本 · 长期磨合 · 异地恋视频通话】你们确定恋爱关系后，因为工作/出差暂时异地两周没见到面。今晚视频通话聊了半小时，她刚看到你桌面上开着《{{game}}》的登录界面，挂断后在微信上发来消息。',
      openingMessageTemplate:
        '刚才挂视频之前看你电脑一直亮着《{{game}}》，是不是本来约了朋友开黑被我耽误了呀……其实这两周一个人下班回家好冷清，挂了视频反而更想你了，又怕老黏着你会显得我太矫情。',
      initialMood: '思念委屈 · 渴望安抚',
    },
    {
      id: 'weekend_game_vs_date',
      title: '新作首发与周末陪伴',
      shortTitle: '游戏与陪伴磨合',
      location: '恋爱半年 · 周五晚上的周末日程协商',
      atmosphere: '真实伴侣间的日常小分歧，需要温和沟通个人空间与二人世界',
      recommendedStageId: 'long_term_commitment',
      summary: '你期待半年的大作本周末首发，而她本来计划周末拉你出门散步探店。',
      coachingTip: '不防御、不冷暴力、也不委屈自己乱承诺；用“先认可感受 + 切分清晰时间块”达成双赢。',
      contextTemplate:
        '【情景剧本 · 长期磨合 · 游戏与陪伴磨合】你们交往半年多，感情稳定。这周末正好是你期待很久的新游戏发售日，但周五晚上她发来消息，提起了本来想和你一起出门逛逛的计划。',
      openingMessageTemplate:
        '对了，这周是不是你念叨了半年的那个新游戏上线呀？其实我本来还想周六下午拉你去新开的市集逛逛、顺便吃那家寿喜烧的……你要是周末想专心打游戏的话，我也可以自己约闺蜜去啦。',
      initialMood: '试探商量 · 期待被重视',
    },
    {
      id: 'life_teammate_future_talk',
      title: '人生队友 · 未来规划深谈',
      shortTitle: '人生队友未来深谈',
      location: '恋爱一年 · 周日晚散步后的认真对话',
      atmosphere: '从“一起玩的好队友”走向“过日子的人生队友”，对齐节奏、习惯与未来蓝图',
      recommendedStageId: 'long_term_commitment',
      summary: '交往近一年，你们聊到明年同居/换城市工作节奏与日常分工，她坦诚说出心里的期待与担忧。',
      coachingTip: '避免敷衍“以后再说”或空头画饼；坦诚表达你的真实想法，把抽象焦虑拆解成彼此可执行的小共识。',
      contextTemplate:
        '【情景剧本 · 长期磨合 · 人生队友未来深谈】你们已经稳定交往快一年，彼此见过好友，开始认真考虑明年的同城居住与生活规划。周日晚上她靠在沙发上，认真地跟你聊起对未来的想法。',
      openingMessageTemplate:
        '其实这两天一直在想，我们打游戏配合这么默契，但真正搬到一起过日子的话，作息、花钱习惯还有家里催婚的节奏肯定都会慢慢冒出来。你心里对我们明年是怎么打算的呀？我想听听你最真实的想法。',
      initialMood: '认真坦诚 · 寻求共识',
    },
  ],
  female: [
    // ==================== 阶段 00：线下陌生搭讪 ====================
    {
      id: 'f_stranger_comic_expo_booth',
      title: '漫展展台与同人摊搭讪',
      shortTitle: '漫展摊位搭讪',
      location: '周末大型漫展 · 官方展台与同人周边区',
      atmosphere: '素不相识的线下初遇，大方自然地借周边细节或现场活动开启第一步',
      recommendedStageId: 'stranger_approach',
      summary: '在漫展《{{game}}》主题展台偶遇气质清爽、审美在线的陌生同好男生，你们还没有任何联系方式。',
      coachingTip: '落落大方地从他的周边、相机或现场打卡任务自然开口，观察他的礼貌度与接话诚意，聊得投机再顺手互加微信。',
      contextTemplate:
        '【特别阶段 00 · 漫展摊位搭讪】周末大型漫展的《{{game}}》主题展台外，你注意到一位气质干净、背着相机包、包上挂着《{{game}}》徽章的陌生男生正在翻看打卡集章册。你们完全不认识，还没有任何联系方式。',
      openingMessageTemplate:
        '（合上集章册顺着展馆指引抬头看了一眼，注意到你也刚从《{{game}}》展台走出来，保持一臂距离礼貌笑了一下搭话）打扰一下，我看你手里拿的是刚领的无料袋，请问里面的集章点现在还要排很久吗？',
      initialMood: '礼貌主动 · 逛展偶遇',
    },
    {
      id: 'f_stranger_expo_queue',
      title: '游戏展试玩长队搭话',
      shortTitle: '展台排队搭话',
      location: '线下游戏展（核聚变/ChinaJoy）· 热门试玩排队区',
      atmosphere: '同排一条长队的天然共享处境，对方礼貌开口搭话或你大方接话，轻松测试彼此是否同频',
      recommendedStageId: 'stranger_approach',
      summary: '在热门游戏试玩区排队时，旁边独自逛展的同好男生看着大屏幕顺口向你搭话，你们素昧平生。',
      coachingTip: '先通过他的距离感与措辞判断礼貌度，觉得顺眼就顺着试玩话题轻松接球，没兴趣也可随时礼貌收尾。',
      contextTemplate:
        '【特别阶段 00 · 游戏展试玩长队】周末线下游戏展的《{{game}}》试玩区排队预计要等四十分钟。排在你旁边的陌生男生正盯着展台大屏幕里的实机演示，见刚才那位玩家差一滴血翻车，笑着转头朝你这边轻声搭了一句。',
      openingMessageTemplate:
        '（看着大屏幕上试玩玩家差一滴血被 Boss 带走，忍不住轻笑一声，侧身保持礼貌距离朝你顺口说了一句）哇，刚才那波贪刀太真实了……你也是专门冲着《{{game}}》新试玩版过来排队的吗？',
      initialMood: '轻松友善 · 主动搭话',
    },
    {
      id: 'f_stranger_hobby_popup',
      title: '线下快闪店/桌游市集偶遇',
      shortTitle: '快闪店偶遇搭讪',
      location: '周末城市商圈 · 游戏主题快闪店 / 独立书店周边架',
      atmosphere: '安静惬意的日常线下活动空间，自然大方又不刻意地迈出认识第一步',
      recommendedStageId: 'stranger_approach',
      summary: '在周末游戏快闪店或书店设定集展台前，旁边也在看《{{game}}》画册的陌生男生温和让出半步并礼貌寒暄。',
      coachingTip: '安静场景重点观察对方的音量与边界感；若对方得体有礼，可以大方分享一两句作品看法再决定是否继续聊。',
      contextTemplate:
        '【特别阶段 00 · 快闪店/书店偶遇】周末下午，你在城市商圈的一家游戏与独立艺术快闪店闲逛。同一排《{{game}}》设定集货架前，一位素不相识的男生正在翻看限量画册，见你走过来便温和地往旁边让出半步。',
      openingMessageTemplate:
        '（礼貌往旁边让出半步空间，把刚放回架上的画册稍微扶正，轻声带笑地问了一句）不好意思我刚占了半边位置——这本《{{game}}》设定集里后面的场景草图还挺细的，你也在挑这版吗？',
      initialMood: '温和有礼 · 自然寒暄',
    },
    {
      id: 'f_stranger_party_gathering',
      title: '朋友聚会/桌游拼桌破冰',
      shortTitle: '聚会拼桌搭话',
      location: '周末朋友攒局 · 桌游吧 / 主题沙龙茶歇区',
      atmosphere: '朋友带朋友的线下聚会现场，开局前轻松破冰、避免尬坐，自然试探彼此是否合拍',
      recommendedStageId: 'stranger_approach',
      summary: '周末朋友组织的桌游拼桌聚会，旁边新来的陌生男生刚落座，笑着拿桌游规则卡先向你打了招呼。',
      coachingTip: '顺着他抛出的轻松吐槽自然接话，既能化解拼桌冷场，也能很快观察他的幽默感与沟通诚意。',
      contextTemplate:
        '【特别阶段 00 · 线下聚会/桌游拼桌】周末傍晚朋友攒的线下桌游聚会，人还没到齐。坐在你旁边的陌生男生是朋友的同事，手机壳上贴着《{{game}}》贴纸，翻完桌上的新手规则卡后抬头笑着先朝你开了口。',
      openingMessageTemplate:
        '（把密密麻麻的桌游新手规则卡往桌中放了放，抬头冲刚坐下的你礼貌笑了一下）你好呀，我也是被局主临时拉来凑数的——这规则写得跟项目文档一样长，你之前玩过这款吗？',
      initialMood: '松弛礼貌 · 主动破冰',
    },

    // ==================== 阶段 01：初识破冰 ====================
    {
      id: 'f_coop_squad_encounter',
      title: '游戏开黑偶遇',
      shortTitle: '游戏开黑偶遇',
      location: '晚间语音房散场 · 微信刚通过好友',
      atmosphere: '刚一起逆风翻盘，轻松有趣的队友初识破冰时刻',
      recommendedStageId: 'icebreaker',
      summary: '朋友拉进联机局的靠谱男生，配合默契又情绪稳定，散场后互加了微信。',
      coachingTip: '大方给出具体正向反馈并顺手留出轻松话题钩子，既不显得冷淡疏离，也不用刻意讨好。',
      contextTemplate:
        '【情景剧本 · 破冰 · 游戏开黑偶遇】周五晚上，共同朋友组的语音房一起玩《{{coopGame}}》。他和你在关键配合里超默契，全程情绪稳定从不怪队友。散场后顺手互加了微信，他很快发来第一条消息。',
      openingMessageTemplate:
        '刚通过好友！说实话今天最后两把《{{coopGame}}》你那波关键支援挺救命的，好久没遇到打游戏心态这么稳的队友了。你平时一般也是周末晚上上线多吗？',
      initialMood: '欣赏放松 · 友好破冰',
    },
    {
      id: 'f_anime_expo_meetup',
      title: '线下漫展/桌游偶遇',
      shortTitle: '线下漫展偶遇',
      location: '游戏试玩展散场 · 傍晚返程路上',
      atmosphere: '刚在线下展台聊得投机，趁热打铁延续轻松印象',
      recommendedStageId: 'icebreaker',
      summary: '在线下游戏展试玩区排队时聊起共同作品很合拍，顺手交换了微信。',
      coachingTip: '用具体画面感回应并抛回一个轻松的小互动，观察对方的接话诚意与延展度。',
      contextTemplate:
        '【情景剧本 · 破冰 · 线下漫展偶遇】周末线下漫展的《{{game}}》试玩区排队，你和他聊起美术与剧情意外投机，散场前大方互加了微信。现在傍晚六点多，他坐上地铁后发来消息。',
      openingMessageTemplate:
        '总算坐上地铁歇口气了，今天展馆里人多得像春运哈哈。不过刚才排队跟你聊《{{game}}》的时间过得特别快，你后来去领那个限量周边袋的时候排队还长吗？',
      initialMood: '回味愉快 · 印象不错',
    },
    {
      id: 'f_community_dm_icebreaker',
      title: '同好群接梗私聊',
      shortTitle: '同好群点赞破冰',
      location: '兴趣同好群 · 刚互加好友的首次私聊',
      atmosphere: '群里互相接梗默契后自然转入私聊，节奏轻快无压力',
      recommendedStageId: 'icebreaker',
      summary: '在同好群聊《{{game}}》时他对你的一句吐槽很有共鸣，加好友后主动发来招呼。',
      coachingTip: '轻松接住他的话题并顺手丢一个有趣的小问题，看看他是否懂得延续对话。',
      contextTemplate:
        '【情景剧本 · 破冰 · 同好群接梗私聊】你们在游戏/兴趣同好群聊起《{{game}}》，你发的一句犀利吐槽把他逗笑了。他大方申请加你微信，通过后很快发来第一条消息。',
      openingMessageTemplate:
        '哈喽，群里那个被你一句神吐槽笑出声的人来报道了！看你对《{{game}}》的细节观察挺细的，平时是不是也特别喜欢抠剧情和美术彩蛋呀？',
      initialMood: '礼貌幽默 · 轻松破冰',
    },

    // ==================== 阶段 02：同好深聊 ====================
    {
      id: 'f_regular_teammate_debrief',
      title: '固定队友赛后闲聊',
      shortTitle: '固定队友闲聊',
      location: '认识两周 · 下班后刚结束两把联机局',
      atmosphere: '从临时队友升级成固定搭子，适合把话题从游戏延展到生活日常',
      recommendedStageId: 'shared_interest',
      summary: '最近一周你们成了《{{coopGame}}》固定搭子，今晚收工后他顺口聊起下班后的解压日常。',
      coachingTip: '顺着轻松的队友氛围分享一点真实生活切片，避免一直只停在“明天几点开黑”的功能性交流。',
      contextTemplate:
        '【情景剧本 · 同好深聊 · 固定队友赛后闲聊】认识两周，你们隔三差五就约着打《{{coopGame}}》，配合越来越默契。今晚九点多刚打完收工，他在微信上发来消息。',
      openingMessageTemplate:
        '今天跟你打这两把《{{coopGame}}》太解压了，白天开了一天会本来脑子都僵了。说起来我们聊了这么多天游戏，我还不知道你周末不打游戏的时候最喜欢宅家干嘛还是出门乱逛呢？',
      initialMood: '熟络松弛 · 主动了解',
    },
    {
      id: 'f_coop_stuck_teammate',
      title: '双人合作卡关默契',
      shortTitle: '双人卡关互坑',
      location: '周末下午 · 双人合作游戏短暂休息',
      atmosphere: '一起翻车又笑成一团，最容易展现真实性格与情绪价值',
      recommendedStageId: 'shared_interest',
      summary: '你们一起开荒《{{coopGame}}》双人难关，连着团灭好几次后他笑着发来吐槽。',
      coachingTip: '用俏皮自嘲或轻松反调侃接住他的幽默，既能拉近距离又很有个人魅力。',
      contextTemplate:
        '【情景剧本 · 同好深聊 · 双人合作卡关默契】周日下午，你们连麦一起开荒《{{coopGame}}》的合作关卡，连着翻车六次后中场歇口气。他截了张搞笑瞬间发到微信。',
      openingMessageTemplate:
        '笑死，刚才我把你坑掉下去那一幕我截到图了😂 不过说真的，好多朋友卡关两三次就开始烦躁，你还一直笑着帮我复盘走位，我得反思一下是不是该请你喝杯奶茶赔罪了。',
      initialMood: '欢脱信任 · 好感累积',
    },
    {
      id: 'f_hobby_crossover_rec',
      title: '互相安利跨界同好',
      shortTitle: '安利入坑延展',
      location: '工作日晚间 · 打卡你推荐的作品/兴趣后',
      atmosphere: '他把你随口提过的喜好放在心上并认真体验，聊天深度明显提升',
      recommendedStageId: 'shared_interest',
      summary: '你前几天随口提过《{{game}}》或一家喜欢的店/播客，他真的去体验后兴奋发来反馈。',
      coachingTip: '大方肯定他的行动力与细心，同时分享一个更私人的小观点，把同好聊出专属共鸣。',
      contextTemplate:
        '【情景剧本 · 同好深聊 · 互相安利跨界同好】前两天聊天时你随口提过《{{game}}》里的某段音乐和氛围感，没想到他记在心里昨晚真的去体验了一遍，晚上发来反馈。',
      openingMessageTemplate:
        '必须来给你交作业了！昨晚我按你说的去试了《{{game}}》，那段配乐响起来的时候我瞬间懂你为什么喜欢它了。感觉你审美一直很在线，平时还有什么私藏宝藏愿意分享吗？',
      initialMood: '认真投入 · 同频共鸣',
    },

    // ==================== 阶段 03：暧昧升温 ====================
    {
      id: 'f_late_night_coop_voice',
      title: '深夜连麦睡前余温',
      shortTitle: '深夜连麦升温',
      location: '晚上十一点半 · 刚挂断双人游戏语音',
      atmosphere: '安静惬意的睡前余温，适合自然流露好感与拉近距离',
      recommendedStageId: 'playful_spark',
      summary: '连着一周一起联机语音，今晚挂断后他发来一条略带试探和偏爱感的晚安前消息。',
      coachingTip: '接住他释放的偏爱信号，用轻松俏皮又真诚的回应微微推近距离，打破“纯游戏搭子”界限。',
      contextTemplate:
        '【情景剧本 · 暧昧升温 · 深夜连麦睡前余温】晚上十一点半，你们刚打完两个小时的《{{coopGame}}》双人语音。挂断后几分钟，他在微信上发来一条消息。',
      openingMessageTemplate:
        '刚喝了口水准备睡，脑子里还一直在回放刚才在《{{coopGame}}》里被你坑掉下悬崖那幕哈哈。说真的，我平时下班挺懒得跟人连麦的，但跟你一起打游戏感觉时间过得特别快。',
      initialMood: '放松心动 · 隐约偏爱',
    },
    {
      id: 'f_teammate_exclusive_signal',
      title: '队友越界 · 偏爱信号试探',
      shortTitle: '队友变偏爱试探',
      location: '周末晚间 · 他婉拒了朋友局只为等你上线',
      atmosphere: '他开始在细节里把你排在普通朋友前面，借一句轻松试探看你的态度',
      recommendedStageId: 'playful_spark',
      summary: '朋友喊他五排，他推掉了并提前发消息问你今晚想不想一起双排或随便聊会儿。',
      coachingTip: '不用故意装冷漠也不用急着追问关系，用带点笑意的温柔肯定回应他的偏爱，看看他会不会更进一步。',
      contextTemplate:
        '【情景剧本 · 暧昧升温 · 偏爱信号试探】认识快一个月，今晚他大学室友喊他打《{{coopGame}}》五排，他却推说晚上有约，八点整准时给你发来微信。',
      openingMessageTemplate:
        '刚才哥们拉我五排打《{{coopGame}}》，我直接推了，心想万一你今晚想双排呢哈哈。话说我这么自觉给你留位置，是不是已经算脱离“普通游戏搭子”行列了？',
      initialMood: '主动试探 · 期待回应',
    },
    {
      id: 'f_rainy_evening_thinking',
      title: '路过小店第一反应想到你',
      shortTitle: '日常偏爱拉扯',
      location: '周四晚间 · 他下班散步时发来日常分享',
      atmosphere: '从游戏世界走进日常惦记，测试如何用松弛又有分寸的推拉继续升温',
      recommendedStageId: 'playful_spark',
      summary: '他路过一家甜品/书店随手拍下觉得适合你的东西发来，语气带着掩不住的在意。',
      coachingTip: '自然接住这份惦记，轻轻调侃一句或留出一个线下小伏笔，把节奏握在自己手里。',
      contextTemplate:
        '【情景剧本 · 暧昧升温 · 路过小店想到你】周四晚上七点半，你们已经保持高频聊天近一个月。他下班路上经过一家亮着暖灯的小店，拍了张照片发给你。',
      openingMessageTemplate:
        '刚下班路过这家小店，看到橱窗里那个挂件我脑子里第一时间就蹦出你的名字哈哈。完蛋，我现在好像看到什么好玩的小东西都会条件反射想先拍给你看。',
      initialMood: '温柔在意 · 心动试探',
    },

    // ==================== 阶段 04：线下约会 ====================
    {
      id: 'f_first_offline_cafe',
      title: '首次线下咖啡约见',
      shortTitle: '首次咖啡约见',
      location: '周末午后 · 独立咖啡馆见面前的轻互动',
      atmosphere: '线上聊熟后的第一次奔现前夕，既期待又带点小紧张',
      recommendedStageId: 'offline_date',
      summary: '约好周末下午在安静咖啡馆首次见面，他已提前到达并帮你想好了细节。',
      coachingTip: '大方接住对方的贴心安排并展现轻松幽默感，把初见的紧张化成自然默契。',
      contextTemplate:
        '【情景剧本 · 线下约会 · 首次咖啡约见】这是你们从线上同好聊熟后的第一次线下见面。周六下午两点二十，他提前十分钟到了约好的咖啡馆，发来消息告诉你他的位置。',
      openingMessageTemplate:
        '我提前到了，占了个靠窗晒得到太阳的位置，顺手先问了店员今天手冲豆单。你路上慢慢来不着急，到了门口跟我说一声，我出来接你或者冲你挥手哈哈。',
      initialMood: '贴心期待 · 略有紧张',
    },
    {
      id: 'f_offline_arcade_coop_date',
      title: '线上队友线下并肩约会',
      shortTitle: '线下电玩/桌游约会',
      location: '周日下午 · 主机体验馆 / 桌游猫咖实景并肩',
      atmosphere: '把线上队友默契带到现实并肩互动，松弛有趣且便于观察他的真实细节',
      recommendedStageId: 'offline_date',
      summary: '你们约好线下主机馆并肩打《{{coopGame}}》，玩得很嗨，傍晚他自然询问你接下来的安排。',
      coachingTip: '享受轻松互动的同时，大方表达你的偏好与感受，让他在照顾你时有清晰的正向反馈。',
      contextTemplate:
        '【情景剧本 · 线下约会 · 线上队友线下并肩】你们把线上《{{coopGame}}》队友默契搬到了线下主机体验馆，刚并肩配合打完一大关，笑得特别开心。傍晚五点半准备去吃晚饭，他边收拾东西边问你。',
      openingMessageTemplate:
        '线下坐一起打《{{coopGame}}》比连麦开心多了哈哈，刚才你抢过手柄救场那一下帅呆了！我看时间差不多到饭点了，附近有家口碑不错的日料和一家川菜小馆，你今晚更想吃哪种口味？',
      initialMood: '开心细心 · 尊重你的选择',
    },
    {
      id: 'f_post_date_afterglow',
      title: '约会散场返程余温',
      shortTitle: '约后返程升温',
      location: '周六晚十点 · 首次线下约会结束各自到家',
      atmosphere: '约会后的黄金余温期，自然表达真实感受并看对方是否主动推进下一步',
      recommendedStageId: 'offline_date',
      summary: '首次见面气氛很好，各自到家后他第一时间发来消息表达开心并隐约试探下次。',
      coachingTip: '如果对今天满意，可以大方点出一个让你觉得舒服的细节，既给足鼓励又保持从容节奏。',
      contextTemplate:
        '【情景剧本 · 线下约会 · 约会散场返程余温】周六晚上十点，你们结束了第一次线下约会（逛展加吃晚饭）。他确认你安全打车离开后，刚回到家也立刻发来微信。',
      openingMessageTemplate:
        '我也刚进家门！今天一下午过得太快了，本来出门前我还偷偷紧张怕现实里会冷场，结果跟你面对面聊天比在微信上还自在。你回家累不累呀？',
      initialMood: '回味开心 · 期待下次',
    },

    // ==================== 阶段 05：稳定磨合 ====================
    {
      id: 'f_long_distance_video',
      title: '异地恋视频通话',
      shortTitle: '异地恋视频安抚',
      location: '工作日夜晚 · 异地出差两周后的睡前消息',
      atmosphere: '忙碌与思念交织，考验安全感表达与互相安抚的温柔智慧',
      recommendedStageId: 'long_term_commitment',
      summary: '确定关系后他临时外派两周，今晚视频刚挂断不久，他发来略显疲惫但惦记你的消息。',
      coachingTip: '不责怪、不委屈压抑；温柔接住他的疲惫，同时清晰坦诚地表达你的想念与下次见面的小期待。',
      contextTemplate:
        '【情景剧本 · 长期磨合 · 异地恋视频通话】你们确定恋爱关系后，他因项目出差暂时异地两周。今晚视频时他显得有些累，聊了二十分钟就匆忙挂断去回工作消息，半小时后他发来微信。',
      openingMessageTemplate:
        '刚把客户那边的急活处理完，想到刚才视频时我状态有点蔫、话也不多，怕你觉得我敷衍。其实这两周每天回酒店最期待的就是跟你打这通视频，就是不太会说黏人的话。',
      initialMood: '疲惫愧疚 · 真诚想念',
    },
    {
      id: 'f_weekend_game_vs_date',
      title: '游戏时间与周末陪伴',
      shortTitle: '游戏与陪伴磨合',
      location: '恋爱半年 · 周五晚上的周末计划协商',
      atmosphere: '伴侣间的真实小分歧，练习不委屈、不指责地表达陪伴需求',
      recommendedStageId: 'long_term_commitment',
      summary: '他期待很久的游戏新赛季本周末开启，而你很想这周末一起出门散步吃顿好吃的。',
      coachingTip: '避开“你去玩吧没关系”式口是心非或指责施压；尊重他爱好，同时大方说出你期待的专属陪伴时间块。',
      contextTemplate:
        '【情景剧本 · 长期磨合 · 游戏与陪伴磨合】你们交往半年多，感情稳定。这周末正好是他和朋友约好开荒《{{coopGame}}》新赛季的日子，周五晚上他小心翼翼发消息跟你商量周末安排。',
      openingMessageTemplate:
        '那个……周六白天哥们喊我冲一下《{{coopGame}}》新赛季开荒，但我记得你前两天说想周末出去逛市集吃寿喜烧。我不想顾此失彼，你看周六晚上加周日全天都归你安排行不行？',
      initialMood: '小心商量 · 在意你的反应',
    },
    {
      id: 'f_life_teammate_future_talk',
      title: '人生队友 · 未来规划深谈',
      shortTitle: '人生队友未来深谈',
      location: '恋爱一年 · 周日晚散步后的认真对话',
      atmosphere: '从“一起玩的好队友”走向“过日子的人生队友”，温和而清晰地对齐未来',
      recommendedStageId: 'long_term_commitment',
      summary: '交往近一年，他主动聊起明年同城居住、工作节奏和双方生活习惯磨合，想听你的真实底线与期待。',
      coachingTip: '不必怕谈现实会伤感情；把你最看重的原则、安全感需求和可商量空间坦诚摆出来，共同制定方案。',
      contextTemplate:
        '【情景剧本 · 长期磨合 · 人生队友未来深谈】你们稳定交往快一年，感情踏实。周日晚上散完步，他认真地跟你聊起明年换工作/同住规划以及彼此的生活节奏磨合。',
      openingMessageTemplate:
        '最近在看明年的工作和租房计划，我发现自己现在做长期决定都会下意识把你算进来。我想认真听听你的想法，如果我们往更稳定的长期关系走，你最看重哪些生活默契，又最担心哪些磨合点呀？',
      initialMood: '认真踏实 · 对齐未来',
    },
  ],
};

export const SCENARIO_SCRIPTS = SCENARIO_SCRIPTS_BY_GENDER.male;

export function getScenarioScriptsForGender(userGender: UserGender): ScenarioScript[] {
  return SCENARIO_SCRIPTS_BY_GENDER[userGender] ?? SCENARIO_SCRIPTS_BY_GENDER.male;
}

export function getScenarioScriptsForStage(
  userGender: UserGender,
  stageId: TrainingStageId
): ScenarioScript[] {
  const all = getScenarioScriptsForGender(userGender);
  return all.filter((script) => script.recommendedStageId === stageId);
}

const MULTIPLAYER_GAME_KEYWORDS = [
  '双人成行',
  '胡闹厨房',
  '英雄联盟',
  'lol',
  '大乱斗',
  '瓦罗兰特',
  '无畏契约',
  'valorant',
  'apex',
  '怪物猎人',
  '鹅鸭杀',
  'cs2',
  'csgo',
  '王者荣耀',
  '博德之门',
  '原神',
  '光·遇',
  '光遇',
  '星露谷',
  '桌游',
  '剧本杀',
  '守望先锋',
  '永劫无间',
  '绝地求生',
  'pubg',
  'dota',
  '最终幻想14',
  'ff14',
  '魔兽世界',
  '我的世界',
  'minecraft',
  '糖豆人',
  '泰拉瑞亚',
  '饥荒',
  '动森',
  '动物森友会',
  '马里奥派对',
  '马车',
  '喷射战士',
  '斯普拉遁',
];

function isMultiplayerCapableGame(name: string): boolean {
  const lower = name.toLowerCase();
  return MULTIPLAYER_GAME_KEYWORDS.some((kw) => lower.includes(kw));
}

export function resolveScriptOpening(
  script: ScenarioScript,
  persona: Persona,
  userProfile: UserProfile
): { context: string; firstMessage: string; moodLabel: string } {
  const sharedGame = persona.favoriteGames.find((g) =>
    userProfile.favoriteGames.some(
      (ug) => ug.includes(g) || g.includes(ug)
    )
  );
  const game = sharedGame || persona.favoriteGames[0] || userProfile.favoriteGames[0] || '双人成行';

  const sharedCoopGame = persona.favoriteGames.find(
    (g) =>
      isMultiplayerCapableGame(g) &&
      userProfile.favoriteGames.some((ug) => ug.includes(g) || g.includes(ug))
  );
  const personaCoopGame = persona.favoriteGames.find((g) => isMultiplayerCapableGame(g));
  const userCoopGame = userProfile.favoriteGames.find((g) => isMultiplayerCapableGame(g));
  const coopGame = sharedCoopGame || personaCoopGame || userCoopGame || '双人成行';

  return {
    context: script.contextTemplate
      .replace(/\{\{coopGame\}\}/g, coopGame)
      .replace(/\{\{game\}\}/g, game),
    firstMessage: script.openingMessageTemplate
      .replace(/\{\{coopGame\}\}/g, coopGame)
      .replace(/\{\{game\}\}/g, game),
    moodLabel: script.initialMood,
  };
}

export const TONE_STYLE_OPTIONS: ToneStyleOption[] = [
  {
    id: 'default',
    label: '默认原设',
    shortDesc: '遵循模拟对象原本的性格与沟通习惯自然回应',
    promptDirective: '',
  },
  {
    id: 'humorous',
    label: '幽默调侃',
    shortDesc: '机智玩梗、轻松接梗、自带松弛笑点',
    promptDirective:
      '语调风格设定为「幽默调侃」：对方回复带有轻快机智的善意吐槽、自然玩梗与恰到好处的自嘲感，喜欢抛有趣的小包袱和轻松反问，不端着也不油腻；若用户接住梗会明显升温，若过于严肃或说教则会略微收起玩笑。',
  },
  {
    id: 'sincere',
    label: '诚恳稳重',
    shortDesc: '温和真诚、逻辑清晰、重细节与倾听',
    promptDirective:
      '语调风格设定为「诚恳稳重」：对方回复语气平和笃定、坦诚直接、条理清晰，重视真实倾听与情绪承接，说话有分寸感、少套路、不浮夸，更欣赏真诚不装的表达与落到实处的回应。',
  },
  {
    id: 'enthusiastic',
    label: '热情奔放',
    shortDesc: '分享欲旺盛、情绪外放、互动鲜活热络',
    promptDirective:
      '语调风格设定为「热情奔放」：对方回复情绪感染力强、分享欲旺盛、反应直爽鲜活，遇到同频话题会明显兴奋并顺势延展生动细节与互动邀请；但若用户过于敷衍冷淡，热情也会真实降温。',
  },
  {
    id: 'aloof',
    label: '高冷互动',
    shortDesc: '言简意赅、慢热克制、暗藏考验感',
    promptDirective:
      '语调风格设定为「高冷互动」：对方回复偏克制简短、语气温凉理性、不轻易主动热络或讨好，自带慢热门槛与清晰边界感；只有当用户表达松弛有趣、不卑不亢且精准戳中共鸣点时，才会微微流露出松动与认可。',
  },
];

export function getToneStyleOption(id?: ToneStyleId | string): ToneStyleOption {
  return TONE_STYLE_OPTIONS.find((opt) => opt.id === id) ?? TONE_STYLE_OPTIONS[0];
}
