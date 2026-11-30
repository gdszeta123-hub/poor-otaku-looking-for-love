import type { Persona, PersonalityTraitId } from '../types/training';

export type PersonalityTraitIconKey =
  | 'haughty_tsundere'
  | 'regal_crown'
  | 'shy_shell'
  | 'esports_pad'
  | 'warm_sprout'
  | 'witty_spark'
  | 'steady_anchor'
  | 'radiant_sun'
  | 'logic_chip'
  | 'clingy_hearts';

export interface PersonalityTraitDefinition {
  id: PersonalityTraitId;
  label: string;
  shortDesc: string;
  iconKey: PersonalityTraitIconKey;
  textClass: string;
  subtextClass: string;
  bgClass: string;
  borderClass: string;
  iconBoxClass: string;
  activeRingClass: string;
  resonantTones: string;
  clashTones: string;
  resonantReactionHint: string;
  clashReactionHint: string;
  promptDirective: string;
}

export const PERSONALITY_TRAITS: PersonalityTraitDefinition[] = [
  {
    id: 'tsundere',
    label: '傲娇',
    shortDesc: '口硬心软，嘴上轻怼但吃顺毛调侃',
    iconKey: 'haughty_tsundere',
    textClass: 'text-[#B93815]',
    subtextClass: 'text-[#9A3412]/80',
    bgClass: 'bg-[#FFF5F2]',
    borderClass: 'border-[#FBC8B8]',
    iconBoxClass: 'bg-[#FFE4D6] border-[#F8B49B] text-[#B93815]',
    activeRingClass: 'ring-[#DC4A22]/45',
    resonantTones: '松弛反撩、夸具体细节、给足台阶顺毛',
    clashTones: '当真玻璃心辩解、过度卑微讨好、死板讲道理',
    resonantReactionHint: '触发「口硬心软」：嘴上哼哼嫌弃或差点说漏嘴撤回，内心暗喜加分',
    clashReactionHint: '触发「傲娇炸毛」：语气瞬间变冲，带刺轻怼并抬高防线',
    promptDirective:
      '【傲娇属性】嘴硬心软：面对真诚夸细节或松弛接梗时，嘴上可能故作嫌弃/轻哼（甚至偶发差点说太直白而撤回改口），但内心OS明显暗喜且主动留接球点；若对方死板较真或卑微迎合，会明显炸毛轻怼。',
  },
  {
    id: 'yujie',
    label: '御姐',
    shortDesc: '从容笃定、气场稳健，欣赏平视与松弛',
    iconKey: 'regal_crown',
    textClass: 'text-[#5B21B6]',
    subtextClass: 'text-[#6D28D9]/80',
    bgClass: 'bg-[#F6F3FF]',
    borderClass: 'border-[#DDD1FE]',
    iconBoxClass: 'bg-[#EAE2FF] border-[#CBB6FC] text-[#5B21B6]',
    activeRingClass: 'ring-[#7C3AED]/45',
    resonantTones: '不卑不亢、有主见、干脆果断且有幽默分寸',
    clashTones: '怯懦试探、爹味说教、犹豫扭捏光说不练',
    resonantReactionHint: '触发「气场同频」：语气温和带点赞许打趣，主动释放推进窗口',
    clashReactionHint: '触发「降维审视」：语气冷静疏离，用反问轻松拿捏并降温',
    promptDirective:
      '【御姐属性】成熟笃定、掌控感强：用户自信平视、幽默有主见时，会流露欣赏与轻度宠溺反撩；若用户卑微讨好、油腻或居高临下说教，会礼貌而精准地降维反问降温。',
  },
  {
    id: 'socially_anxious',
    label: '社恐',
    shortDesc: '慢热怕审讯，需要低压力留白与安全感',
    iconKey: 'shy_shell',
    textClass: 'text-[#075985]',
    subtextClass: 'text-[#0369A1]/80',
    bgClass: 'bg-[#F0F8FF]',
    borderClass: 'border-[#BBDFFC]',
    iconBoxClass: 'bg-[#DCEFFE] border-[#96D0FA] text-[#075985]',
    activeRingClass: 'ring-[#0284C7]/45',
    resonantTones: '低压力轻话题、先分享自己再轻问、不催回复',
    clashTones: '连环查户口、突然过度热情逼近、质问为何不秒回',
    resonantReactionHint: '触发「电量回升」：卸下防备、分享欲突然打开并多发一条细节气泡',
    clashReactionHint: '触发「社交过载」：回复骤然变短变客气，甚至进入忙碌冷却状态',
    promptDirective:
      '【社恐属性】社交电量有限、慢热敏感：用户先轻分享自己、语气温和留白时，会明显放松并主动多聊细节；若用户连环盘问、压迫感强或催促回复，会瞬间社交过载，回复简短拘谨甚至短暂冷却。',
  },
  {
    id: 'esports_straight',
    label: '电竞直男',
    shortDesc: '胜负欲强、直球坦率，最吃默契队友感',
    iconKey: 'esports_pad',
    textClass: 'text-[#1D4ED8]',
    subtextClass: 'text-[#1E40AF]/80',
    bgClass: 'bg-[#EFF5FF]',
    borderClass: 'border-[#BDD4FE]',
    iconBoxClass: 'bg-[#DCE9FE] border-[#99BEFD] text-[#1D4ED8]',
    activeRingClass: 'ring-[#2563EB]/45',
    resonantTones: '直球爽快、接住游戏梗、像靠谱队友般默契调侃',
    clashTones: '绕十个弯阴阳试探、让人猜心思、敷衍否定其胜负心',
    resonantReactionHint: '触发「直球开大」：情绪瞬间拉满，爽快发出约局/直白夸赞',
    clashReactionHint: '触发「直男死机」：完全没听出弯弯绕潜台词，回复跑偏或陷入困惑',
    promptDirective:
      '【电竞直男属性】爽快直球、重队友默契：用户直给表达、懂游戏配合或利落接梗时，会非常开心并直球释放好感；若用户绕弯子阴阳试探让猜心思，会真的“直男卡壳”或干巴巴反问，好感停滞。',
  },
  {
    id: 'warm_healer',
    label: '治愈系',
    shortDesc: '温柔细腻、共情敏锐，看重真实情绪共振',
    iconKey: 'warm_sprout',
    textClass: 'text-[#047857]',
    subtextClass: 'text-[#065F46]/80',
    bgClass: 'bg-[#ECFDF5]',
    borderClass: 'border-[#A7F3D0]',
    iconBoxClass: 'bg-[#D1FAE5] border-[#7EE8B8] text-[#047857]',
    activeRingClass: 'ring-[#059669]/45',
    resonantTones: '真诚分享小情绪、记得生活细节、先共情再聊事',
    clashTones: '冷冰冰讲大道理、敷衍“多喝热水”、忽视其感受',
    resonantReactionHint: '触发「双向治愈」：语气柔软细腻，给予温暖情绪托底与专属关心',
    clashReactionHint: '触发「感受落空」：表面仍维持礼貌，但内心失落并悄悄退回安全距离',
    promptDirective:
      '【治愈系属性】温暖敏感、重情绪流动：用户真诚表达感受或记住细节时，会给出极具温度的温柔回应；若用户敷衍应付或只顾讲道理不接情绪，会表面客气但明显降温。',
  },
  {
    id: 'witty_banter',
    label: '毒舌乐子人',
    shortDesc: '机智互怼、反套路，偏爱棋逢对手的脑洞',
    iconKey: 'witty_spark',
    textClass: 'text-[#A16207]',
    subtextClass: 'text-[#854D0E]/80',
    bgClass: 'bg-[#FEFCE8]',
    borderClass: 'border-[#FDE08A]',
    iconBoxClass: 'bg-[#FEF3C7] border-[#FCD34D] text-[#A16207]',
    activeRingClass: 'ring-[#D97706]/45',
    resonantTones: '接住吐槽反将一军、松弛自嘲、抛有画面感的新梗',
    clashTones: '机械附和“哈哈是的”、听不懂玩笑急眼、套路土味情话',
    resonantReactionHint: '触发「接梗暴击」：笑点被精准戳中，兴致高涨连发段子互动',
    clashReactionHint: '触发「兴致骤降」：嫌聊得太素或太假，用一句冷吐槽敷衍收尾',
    promptDirective:
      '【毒舌乐子人属性】嘴贫有梗、喜欢旗鼓相当的互怼：用户机智接梗或松弛自嘲时，会兴致勃勃连发回应并高度加分；若用户只会无脑附和或一本正经说套话，会犀利吐槽并觉得无聊。',
  },
  {
    id: 'slow_burn',
    label: '慢热务实',
    shortDesc: '边界清晰、重承诺行动，反感浮夸画饼',
    iconKey: 'steady_anchor',
    textClass: 'text-[#334155]',
    subtextClass: 'text-[#475569]/90',
    bgClass: 'bg-[#F4F6F8]',
    borderClass: 'border-[#CBD5E1]',
    iconBoxClass: 'bg-[#E2E8F0] border-[#B8C5D4] text-[#334155]',
    activeRingClass: 'ring-[#475569]/45',
    resonantTones: '情绪稳定、具体务实、尊重边界循序渐进',
    clashTones: '空口画大饼、刚熟就猛烈表白施压、情绪化催促',
    resonantReactionHint: '触发「信任升温」：从客套转向坦诚分享真实生活与规划',
    clashReactionHint: '触发「边界警报」：理性降温、礼貌设限并拉长回复节奏',
    promptDirective:
      '【慢热务实属性】重长期可靠感与边界：用户稳健真诚、言之有物且不急躁时，会逐步敞开心扉给予扎实加分；若用户浮夸吹捧、急于求成或施压，会立刻触发理性防备降温。',
  },
  {
    id: 'sunshine_extrovert',
    label: '阳光显眼包',
    shortDesc: '高能量爱分享，渴望被认真看见与回应',
    iconKey: 'radiant_sun',
    textClass: 'text-[#C2410C]',
    subtextClass: 'text-[#9A3412]/80',
    bgClass: 'bg-[#FFF7ED]',
    borderClass: 'border-[#FDBA74]',
    iconBoxClass: 'bg-[#FFEDD5] border-[#FBAD5C] text-[#C2410C]',
    activeRingClass: 'ring-[#F97316]/45',
    resonantTones: '接住热情分享、带画面感回应、看到其开朗背后的疲惫',
    clashTones: '冷漠单字敷衍、泼冷水扫兴、全程不接球唱独角戏',
    resonantReactionHint: '触发「能量共振」：热情飙升，主动分享私密小事并释放专属偏爱',
    clashReactionHint: '触发「热情受冷」：收起活泼切换成礼貌外交辞令，热度迅速回落',
    promptDirective:
      '【阳光显眼包属性】高能量高分享欲，但很怕热脸贴冷屁股：用户热情接球或关心其热闹背后的疲惫时，会迅速释放专属偏爱；若用户冷淡敷衍或泼冷水，会立刻切换成客套模式降温。',
  },
  {
    id: 'rational_geek',
    label: '理性极客',
    shortDesc: '逻辑控、聊透细节，嘴笨但看重观点同频',
    iconKey: 'logic_chip',
    textClass: 'text-[#0E7490]',
    subtextClass: 'text-[#155E75]/80',
    bgClass: 'bg-[#ECFEFF]',
    borderClass: 'border-[#99E9F2]',
    iconBoxClass: 'bg-[#CFFAFE] border-[#7ADAE8] text-[#0E7490]',
    activeRingClass: 'ring-[#0891B2]/45',
    resonantTones: '顺着逻辑抛新视角、直接说明需求、认可其钻研细节',
    clashTones: '无缘由情绪爆发让猜、敷衍打断其专注话题',
    resonantReactionHint: '触发「逻辑同频」：打开话匣子分享干货与真心话，好感稳步攀升',
    clashReactionHint: '触发「思路卡壳」：误入硬核讲道理模式或不知所措陷入尴尬',
    promptDirective:
      '【理性极客属性】思维清晰、重视逻辑与具体细节：用户给出有见地的回应或直接坦诚表达想法时，会倍感同频并认真投入；若用户含糊施压或纯情绪指责，容易卡壳进入笨拙讲道理模式。',
  },
  {
    id: 'clingy_soft',
    label: '粘人反差萌',
    shortDesc: '熟前礼貌熟后软萌，极看重专属偏爱感',
    iconKey: 'clingy_hearts',
    textClass: 'text-[#BE123C]',
    subtextClass: 'text-[#9F1239]/80',
    bgClass: 'bg-[#FFF1F5]',
    borderClass: 'border-[#FECAD8]',
    iconBoxClass: 'bg-[#FFE0EA] border-[#FDAAC3] text-[#BE123C]',
    activeRingClass: 'ring-[#E11D48]/45',
    resonantTones: '给予专属偏爱、温柔接住小撒娇、主动报备给安全感',
    clashTones: '刻意冷落吊胃口、一视同仁没偏爱、敷衍结束对话',
    resonantReactionHint: '触发「反差上线」：卸下外人前的客气，冒出软萌撒娇或小粘人细节',
    clashReactionHint: '触发「失落敏感」：内心容易脑补委屈，语气变轻变小心',
    promptDirective:
      '【粘人反差萌属性】外人面前克制，信任后容易流露软萌与偏爱需求：用户给出专属感、安抚与温柔回应时，会展现可爱反差感并大幅升温；若用户冷处理或态度模棱两可，会暗自失落敏感。',
  },
];

const TRAIT_MAP = new Map<PersonalityTraitId, PersonalityTraitDefinition>(
  PERSONALITY_TRAITS.map((t) => [t.id, t])
);

export function getPersonalityTrait(id?: string | null): PersonalityTraitDefinition | null {
  if (!id) return null;
  return TRAIT_MAP.get(id as PersonalityTraitId) ?? null;
}

export function isValidPersonalityTraitId(id?: string | null): id is PersonalityTraitId {
  return Boolean(id && TRAIT_MAP.has(id as PersonalityTraitId));
}

export function sanitizeTraitIds(raw: unknown, maxCount = 3): PersonalityTraitId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<PersonalityTraitId>();
  const result: PersonalityTraitId[] = [];
  for (const item of raw) {
    if (typeof item === 'string' && isValidPersonalityTraitId(item.trim())) {
      const id = item.trim() as PersonalityTraitId;
      if (!seen.has(id)) {
        seen.add(id);
        result.push(id);
        if (result.length >= maxCount) break;
      }
    }
  }
  return result;
}

/**
 * Deterministically infers 2 fitting traits for custom/legacy personas without explicit personalityTraits.
 */
export function inferTraitsFromPersona(persona: Persona): PersonalityTraitId[] {
  const combined = `${persona.personalitySummary || ''} ${persona.communicationStyle || ''} ${persona.occupation || ''}`;
  const inferred: PersonalityTraitId[] = [];
  const add = (id: PersonalityTraitId) => {
    if (!inferred.includes(id) && inferred.length < 3) {
      inferred.push(id);
    }
  };

  if (/傲娇|嘴硬|刀子嘴|口是心非/.test(combined)) add('tsundere');
  if (/御姐|气场|掌控|果断|旗鼓相当/.test(combined)) add('yujie');
  if (/社恐|怕生|消耗能量|安静|内向|拘谨/.test(combined)) add('socially_anxious');
  if (/电竞|直男|胜负|硬核|开黑|排位/.test(combined)) add('esports_straight');
  if (/治愈|温柔|细腻|倾听|软萌/.test(combined)) add('warm_healer');
  if (/毒舌|互怼|吐槽|脱口秀|俏皮|乐子/.test(combined)) add('witty_banter');
  if (/慢热|务实|重承诺|防备|边界/.test(combined)) add('slow_burn');
  if (/阳光|开朗|活力|健谈|热络|话痨/.test(combined)) add('sunshine_extrovert');
  if (/逻辑|理性|算法|工程|架构|极客/.test(combined)) add('rational_geek');
  if (/粘人|撒娇|反差|偏爱|安全感/.test(combined)) add('clingy_soft');

  if (inferred.length < 2) {
    const mbti = (persona.mbti || '').toUpperCase();
    if (mbti.startsWith('I')) {
      add(persona.difficulty === '高门槛慢热' ? 'slow_burn' : 'socially_anxious');
    } else if (mbti.startsWith('E')) {
      add(mbti.includes('T') ? 'witty_banter' : 'sunshine_extrovert');
    }
  }

  if (inferred.length < 2) {
    if (persona.gender === 'male') {
      add('esports_straight');
    } else {
      add('warm_healer');
    }
  }

  return inferred.slice(0, 2);
}

export function resolvePersonaTraits(persona: Persona): PersonalityTraitDefinition[] {
  const explicit = sanitizeTraitIds(persona.personalityTraits, 3);
  const ids = explicit.length > 0 ? explicit : inferTraitsFromPersona(persona);
  return ids
    .map((id) => getPersonalityTrait(id))
    .filter((t): t is PersonalityTraitDefinition => Boolean(t));
}

export function formatPersonaTraitsForPrompt(persona: Persona): string {
  const traits = resolvePersonaTraits(persona);
  if (traits.length === 0) return '';
  const lines = traits.map(
    (t) =>
      `- ${t.label} (id: ${t.id})：${t.promptDirective}\n  高配合语气：${t.resonantTones} → ${t.resonantReactionHint}\n  易冲突语气：${t.clashTones} → ${t.clashReactionHint}`
  );
  return `【模拟对象性格标签与动态触发机制（重要）】\n当前激活标签：${traits.map((t) => `${t.label}(${t.id})`).join('、')}\n${lines.join('\n')}\n请根据用户本轮的对话语气、措辞与分寸，评估与上述性格标签的配合度（alignmentScore 0-100），选出本轮最核心被触动的一个标签（traitId 必须从 [${traits.map((t) => t.id).join(', ')}] 中选择），在回复语气与内心OS中体现该标签专属的互动反应，并在 JSON 中准确返回 traitFeedback。`;
}

interface TraitOfflineSeed {
  baseResistance: number;
  baseAffinity: number;
  moodLabel: string;
  inductionTitle: string;
  inductionPrompt: string;
  avoidPitfall: string;
  buildObservation: (venue: string, game: string) => string;
  buildOpener: (venue: string, game: string) => string;
}

const TRAIT_OFFLINE_SEEDS: Record<PersonalityTraitId, TraitOfflineSeed> = {
  socially_anxious: {
    baseResistance: 78,
    baseAffinity: 20,
    moodLabel: '社恐紧绷 · 未主动搭话',
    inductionTitle: '极低压力切入 · 借物轻问并给足退路',
    inductionPrompt:
      '她此刻社交电量偏低、极易被直勾勾的目光吓到。先从斜侧一臂距离把焦点放在摊位/周边或环境细节上，语速放缓、音量轻一格，说完顺势留出“不方便也没关系”的退路。',
    avoidPitfall: '忌直盯双眼、堵住去路、连环发问或突然提高音量热情搭讪',
    buildObservation: (venue, game) =>
      `（在${venue}一侧微微低头整理着包里的《${game}》周边，肩线略有些收紧，指尖下意识摩挲着挂绳。余光察觉附近有人停步时只是安静往旁边让出半步空间，没有抬头对视，也完全没有主动搭话的打算。）`,
    buildOpener: (_venue, game) =>
      `不好意思轻声打扰两秒——刚路过瞥见你包上《${game}》的挂件，想顺口确认下是不是旁边那排同人摊买到的？不方便说完全没关系。`,
  },
  slow_burn: {
    baseResistance: 74,
    baseAffinity: 22,
    moodLabel: '理性观望 · 边界清晰',
    inductionTitle: '稳健务实破冰 · 信息量优先于情绪热情',
    inductionPrompt:
      '她对浮夸套路和自来熟天然设防。用平和沉稳的口吻切入眼前实在的展台信息、排队节奏或作品细节，展现出稳定分寸感，比刻意逗笑更有效。',
    avoidPitfall: '忌浮夸夸赞外貌、空口套近乎或聊不到两句就急着索要微信',
    buildObservation: (venue, game) =>
      `（站在${venue}通道外侧，神情安静地对照场刊与手机里的路线清单，包带稳稳挎在肩上。留意到你在斜前方经过时只是礼貌地略微颔首保持距离，并未主动开启对话。）`,
    buildOpener: (_venue, game) =>
      `你好打扰一下，看你也在对照《${game}》这块的场刊，请问前面那几个展位现在过去排队大概需要多久？我正盘算先逛哪边更顺。`,
  },
  yujie: {
    baseResistance: 68,
    baseAffinity: 24,
    moodLabel: '气场笃定 · 从容审视',
    inductionTitle: '不卑不亢平视 · 用简洁有品味的观点开场',
    inductionPrompt:
      '她气场稳健、一眼能分辨松弛感与怯场讨好。站姿舒展自然、保持一臂距离，用简洁利落、带点独立审美的现场观察开场，反而最容易引起她的兴趣。',
    avoidPitfall: '忌畏畏缩缩过度道歉、油腻吹捧或故作深沉说教',
    buildObservation: (venue, game) =>
      `（单手端着冰美式立在${venue}旁，姿态从容舒展地打量着《${game}》展区布景与人群动线。察觉你在斜前方停下时，她淡淡瞥了一眼便收回目光，神色笃定克制，静看你如何开口。）`,
    buildOpener: (_venue, game) =>
      `今天《${game}》这块展台的灯光和布景比官网宣传图有质感多了——你也觉得这边比主舞台那块更值得慢慢看吗？`,
  },
  tsundere: {
    baseResistance: 64,
    baseAffinity: 25,
    moodLabel: '矜持克制 · 暗中留意',
    inductionTitle: '夸具体小众细节 · 顺毛带点轻松台阶',
    inductionPrompt:
      '她表面故作冷淡，其实很在意懂行的人是否看得出她的品味。直接点出她手里周边或展台的小众细节并带一丝松弛笑意，哪怕她嘴上淡淡回一句，内心也会悄悄加分。',
    avoidPitfall: '忌泛泛客套、被初期冷脸吓退立刻自贬或死板讲道理',
    buildObservation: (venue, game) =>
      `（抱臂站在${venue}展柜前微微抿唇比对两款《${game}》限定立牌，余光瞥见你身旁同类元素时眼神顿了半秒，却很快移回展品上继续翻看导览，摆出专注勿扰的矜持姿态。）`,
    buildOpener: (_venue, game) =>
      `打扰一下，你手里挑中那款《${game}》异色立牌眼光挺毒的——刚才旁边一堆人全在拿热门款，居然真遇到同样偏爱这个配色的同好。`,
  },
  rational_geek: {
    baseResistance: 60,
    baseAffinity: 26,
    moodLabel: '专注沉浸 · 慢半拍',
    inductionTitle: '具体细节切入 · 聊作品机制或实机体验',
    inductionPrompt:
      '她正全神贯注沉浸在展品细节里，对空洞寒暄几乎无感。直接抛一个关于《游戏》设定、美术做工或现场试玩手感的具体小观察，最容易瞬间接通她的频道。',
    avoidPitfall: '忌没营养的“你也一个人来呀”查户口或不懂装懂胡乱点评设定',
    buildObservation: (venue, game) =>
      `（凑近${venue}的展台正专注细看《${game}》实机画面与设定说明，偶尔低头在手机备忘录里记两笔，几乎没留意身旁人流变化，也没有主动与周围人搭话。）`,
    buildOpener: (_venue, game) =>
      `你好，刚看你也盯着《${game}》这版展示看挺久了——感觉这次的画面帧数和打击反馈比之前测试版顺滑不少，你刚有注意到吗？`,
  },
  clingy_soft: {
    baseResistance: 56,
    baseAffinity: 26,
    moodLabel: '外冷内软 · 轻度害羞',
    inductionTitle: '温和微笑破冰 · 营造安全友好氛围',
    inductionPrompt:
      '她在陌生人前显得礼貌又略带拘谨，但只要对方语气温柔、没有压迫感，戒备会很快化开。用柔和轻快的现场共同话题开场，再自然留意她的反应。',
    avoidPitfall: '忌语气生硬急促、开过火玩笑或距离靠得太近',
    buildObservation: (venue, game) =>
      `（双手捧着热饮安静站在${venue}一角，目光软软地看着前面《${game}》主题打卡区的人群，察觉身旁有人靠近时微微收了收肩，礼貌让出一点位置但没有主动开口。）`,
    buildOpener: (_venue, game) =>
      `不好意思打扰一下～看你刚才也在看前面《${game}》那个打卡区，感觉现场布景做得超可爱，你刚刚已经拍完照了吗？`,
  },
  witty_banter: {
    baseResistance: 54,
    baseAffinity: 27,
    moodLabel: '松弛看戏 · 暗藏槽点',
    inductionTitle: '借现场趣事轻吐槽 · 释放松弛幽默感',
    inductionPrompt:
      '她最怕一板一眼的背书式搭讪，却对机灵的现场小吐槽毫无抵抗力。借漫展人群、奇葩 Cosplay 道具或夸张排队长度抛一句轻松吐槽，最容易逗笑破冰。',
    avoidPitfall: '忌严肃查户口、生硬土味情话或一本正经念开场词',
    buildObservation: (venue, game) =>
      `（靠在${venue}栏杆边一边刷着展区地图一边看着前面排起长龙的人群，嘴角噙着一点看热闹的笑意，偶尔顺手拍张现场远景，并未主动向身旁陌生人搭话。）`,
    buildOpener: (_venue, game) =>
      `感觉今天冲着《${game}》来的人把半个城的同好都凑齐了——这阵仗看着比游戏里开服抢服务器还刺激，你刚才排到这边费劲吗？`,
  },
  esports_straight: {
    baseResistance: 50,
    baseAffinity: 28,
    moodLabel: '干脆利落 · 专注展区',
    inductionTitle: '直球同好切入 · 像靠谱队友一样自然聊',
    inductionPrompt:
      '对方性格直率爽快，绕弯子反而容易让人摸不着头脑。直接围绕眼前《游戏》展台、试玩操作或周边主题爽快开口，保持坦荡利落的节奏最加分。',
    avoidPitfall: '忌扭扭捏捏拐弯抹角、过度试探或敷衍附和',
    buildObservation: (venue, game) =>
      `（正站在${venue}外围抬头看大屏上的《${game}》实机演示，随着屏幕里的操作微微挑眉，注意力全在展台动静上，暂时没有主动跟旁边人寒暄。）`,
    buildOpener: (_venue, game) =>
      `打扰一下，刚才大屏里《${game}》那波极限操作看得太上头了——你也是冲着今天这个试玩展台过来的吗？`,
  },
  warm_healer: {
    baseResistance: 42,
    baseAffinity: 30,
    moodLabel: '温和友善 · 礼貌留白',
    inductionTitle: '真诚细腻互动 · 借共享小细节温暖破冰',
    inductionPrompt:
      '她气质温和、初始防备较低，对礼貌真诚的陌生人通常愿意微笑回应。从眼前的同好周边或贴心小提醒切入，保持礼貌距离与柔和语气即可顺利聊开。',
    avoidPitfall: '忌急功近利要联系方式或只顾自说自话忽视她的感受',
    buildObservation: (venue, game) =>
      `（正在${venue}旁安静整理刚领到的《${game}》无料卡片，眼神柔和放松。注意到你走近同侧展区时礼貌地微微笑了一下、顺手把随身袋子往自己身边收了收，并未主动先说话。）`,
    buildOpener: (_venue, game) =>
      `你好打扰一下，刚看你领到《${game}》那张透卡好好看呀，请问是在前面哪个互动摊位盖章换的？我也想去打卡试试。`,
  },
  sunshine_extrovert: {
    baseResistance: 34,
    baseAffinity: 32,
    moodLabel: '兴致盎然 · 好奇开放',
    inductionTitle: '轻快热情共鸣 · 顺着现场热闹氛围切入',
    inductionPrompt:
      '她本身能量明快、喜欢分享见闻，初始抗拒度偏低。用轻快自然的语气聊眼前的 Cosplay 亮点、摊位周边或现场趣事，只要不油腻越界，很快就能热络起来。',
    avoidPitfall: '忌冷冰冰硬装深沉、泼冷水扫兴或问完一句就冷场',
    buildObservation: (venue, game) =>
      `（拎着鼓鼓的痛包在${venue}里兴致勃勃地左看右看，时不时举起手机拍一张《${game}》主题立牌，整个人神采飞扬，还没注意到你正站在斜侧方向。）`,
    buildOpener: (_venue, game) =>
      `哈喽打扰一下，你包上《${game}》这整排谷子排得也太有排面了！今天这片同人摊逛下来有没有哪家特别推荐的？`,
  },
};

export function getMaleOfflineApproachProfile(
  persona: Persona,
  options?: {
    difficultyBoost?: boolean;
    venueLabel?: string;
    primaryGame?: string;
  }
): import('../types/training').MaleOfflineApproachProfile {
  const traits = resolvePersonaTraits(persona);
  const primaryTrait = traits[0] ?? getPersonalityTrait('slow_burn')!;
  const seed = TRAIT_OFFLINE_SEEDS[primaryTrait.id] ?? TRAIT_OFFLINE_SEEDS.slow_burn;
  const venue = options?.venueLabel || '漫展摊位区';
  const game = options?.primaryGame || persona.favoriteGames[0] || '热门游戏';
  const difficultyMod =
    persona.difficulty === '高门槛慢热' ? 6 : persona.difficulty === '温和友好' ? -5 : 0;
  const boostMod = options?.difficultyBoost ? 12 : 0;

  const initialResistance = Math.max(
    22,
    Math.min(95, seed.baseResistance + difficultyMod + boostMod)
  );
  const resistanceLevelLabel: '高防备' | '中度戒备' | '礼貌观望' =
    initialResistance >= 70 ? '高防备' : initialResistance >= 48 ? '中度戒备' : '礼貌观望';
  const initialDistanceSignal: import('../types/training').OfflineDistanceSignal =
    initialResistance >= 74 ? 'retreating' : initialResistance >= 46 ? 'cautious' : 'open';
  const initialAffinity = Math.max(
    14,
    Math.min(36, seed.baseAffinity - (options?.difficultyBoost ? 6 : 0) - Math.round(difficultyMod / 2))
  );

  return {
    primaryTraitId: primaryTrait.id,
    primaryTraitLabel: primaryTrait.label,
    initialResistance,
    resistanceLevelLabel,
    initialDistanceSignal,
    initialAffinity,
    initialMoodLabel: seed.moodLabel,
    stateObservation: seed.buildObservation(venue, game),
    openingInductionTitle: seed.inductionTitle,
    openingInductionPrompt: seed.inductionPrompt,
    recommendedOpenerLine: seed.buildOpener(venue, game),
    avoidPitfall: seed.avoidPitfall,
  };
}
