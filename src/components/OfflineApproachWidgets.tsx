import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  Dices,
  DoorOpen,
  Eye,
  Footprints,
  HelpCircle,
  LifeBuoy,
  Loader2,
  MessageCircle,
  PenLine,
  RefreshCw,
  ScanEye,
  Send,
  ShieldAlert,
  Sparkles,
  Store,
  Users,
  X,
} from 'lucide-react';
import type {
  AwkwardRecoveryOption,
  FrustrationResistanceProfile,
  MaleOfflineApproachProfile,
  OfflineApproachPhaseId,
  OfflineBodyLanguageFeedback,
  OfflineDistanceSignal,
  OfflineEnvironmentObserveResult,
  OfflineRefusalScenarioId,
  TrainingStageId,
  UserGender,
} from '../types/training';
import { getPersonalityTrait } from '../data/personalityTraits';
import {
  getOfflineRefusalScenario,
  OFFLINE_REFUSAL_SCENARIOS,
} from '../data/offlineRefusalScenarios';
import { AvatarImage } from './AvatarImage';
import { TraitVisualIcon } from './PersonalityTraitWidgets';

const DISTANCE_SIGNAL_META: Record<
  OfflineDistanceSignal,
  { label: string; badgeClass: string; dotClass: string }
> = {
  open: {
    label: '放松开放',
    badgeClass: 'bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]',
    dotClass: 'bg-[#10B981]',
  },
  cautious: {
    label: '礼貌观望',
    badgeClass: 'bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]',
    dotClass: 'bg-[#F59E0B]',
  },
  retreating: {
    label: '戒备后退',
    badgeClass: 'bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]',
    dotClass: 'bg-[#EF4444]',
  },
};

export interface OfflinePhasePromptOption {
  label: string;
  actionTip: string;
  line: string;
  recommendedFor?: 'warm' | 'cool';
}

export interface OfflineSceneFlowPack {
  venueBadge: string;
  observeSummary: string;
  observeChecklist: string[];
  approachPositionTip: string;
  initiatePrompts: OfflinePhasePromptOption[];
  exitPrompts: OfflinePhasePromptOption[];
}

type OfflineVenueKey = 'comic_expo' | 'expo_queue' | 'hobby_popup' | 'party_gathering' | 'default';

function detectVenueKey(scriptId?: string | null, contextText?: string): OfflineVenueKey {
  const raw = `${scriptId ?? ''} ${contextText ?? ''}`;
  if (raw.includes('party') || raw.includes('聚会') || raw.includes('桌游')) {
    return 'party_gathering';
  }
  if (raw.includes('queue') || raw.includes('长队') || raw.includes('排队')) {
    return 'expo_queue';
  }
  if (raw.includes('popup') || raw.includes('快闪') || raw.includes('书店') || raw.includes('画展')) {
    return 'hobby_popup';
  }
  if (raw.includes('comic') || raw.includes('漫展') || raw.includes('摊位') || raw.includes('集邮')) {
    return 'comic_expo';
  }
  return 'default';
}

export function getOfflineSceneFlowPack(params: {
  scriptId?: string | null;
  contextText?: string;
  userGender: UserGender;
  primaryGame: string;
}): OfflineSceneFlowPack {
  const venue = detectVenueKey(params.scriptId, params.contextText);
  const game = params.primaryGame || '热门游戏';
  const isFemaleUser = params.userGender === 'female';

  if (venue === 'expo_queue') {
    return {
      venueBadge: '游戏展试玩长队',
      observeSummary: isFemaleUser
        ? '他正边排队边看大屏幕演示并顺口向你搭话，先观察他的站位距离与措辞是否自然得体。'
        : '她独自排在斜前方看大屏幕试玩画面，没有戴降噪耳机、神态放松，但此刻并未主动看你。',
      observeChecklist: [
        '确认对方没在低头急回工作消息或戴着大耳机',
        '捕捉眼前共享线索：大屏幕实机翻车瞬间、排队时长或号牌',
        '保持斜后/斜侧一臂排队间距，绝不贴近或挡住前面通道',
      ],
      approachPositionTip: '视线先落在大屏幕或排队栏杆上再侧头自然微笑开口，语调像随口吐槽一样轻松。',
      initiatePrompts: isFemaleUser
        ? [
            {
              label: '顺势轻松接话',
              actionTip: '侧身保持舒适间距，自然微笑回应他的吐槽',
              line: `对啊刚才那波贪刀我也替他捏把汗，你也冲着《${game}》试玩来的呀，听说这版手感调了不少？`,
            },
            {
              label: '温和试探同频',
              actionTip: '语速放缓、观察他接话是否真诚不油腻',
              line: `感觉今天这队至少得排半小时，你刚才前面还去逛别的《${game}》展台了吗？`,
            },
          ]
        : [
            {
              label: '借大屏幕自然开口',
              actionTip: '视线先看向大屏幕再偏头轻笑，保持一臂间距不直勾勾盯人',
              line: `打扰一下，刚才大屏幕那波极限翻车看着太真实了——你也是冲着《${game}》新试玩版过来排队的吗？`,
            },
            {
              label: '借长队共同槽点',
              actionTip: '放松肩膀、手里自然拿着号牌，语气轻快零压迫',
              line: `你好，感觉前面这条队已经拐了两道弯了，你平时也在玩《${game}》吗？不知道今天试玩给几分钟。`,
            },
          ],
      exitPrompts: [
        {
          label: '聊热转联机/互关',
          actionTip: '快轮到进场前主动提出，不催促扫码，扫完立刻礼貌告别',
          line: `快排到我们进试玩区啦，刚才聊《${game}》挺投机的，方便留个微信回头分享下试玩体验吗？不方便完全没关系。`,
          recommendedFor: 'warm',
        },
        {
          label: '快进场礼貌撤离',
          actionTip: '微笑点头示意，自然把注意力转回展台进场，零尴尬收尾',
          line: '前面动起来快轮到进场啦，祝你一会儿试玩一把过，先不打扰你排队咯！',
          recommendedFor: 'cool',
        },
      ],
    };
  }

  if (venue === 'hobby_popup') {
    return {
      venueBadge: '快闪店 / 书店货架',
      observeSummary: isFemaleUser
        ? '安静的书店/快闪店空间里，他主动让出半步并轻声寒暄，先留意他的音量与分寸感。'
        : '她在安静货架前专注比对《' + game + '》周边，注意到你经过时只是礼貌让了半步，并未主动开口。',
      observeChecklist: [
        '安静空间音量必须压低一格，避免引起周围路人围观压力',
        '留意她手里正在比划的具体立牌/设定集封面细节',
        '站位与货架平行保持半米以上距离，留出随时能转身离开的通道',
      ],
      approachPositionTip: '先看同一排货架上的展品再轻声开口，把焦点放在作品本身而不是打量对方。',
      initiatePrompts: isFemaleUser
        ? [
            {
              label: '顺着画册细节回应',
              actionTip: '轻声微笑点头，保持与货架平行的自然距离',
              line: `谢谢让位呀，我也在看这本《${game}》设定集，你觉得这个限定封面的印刷质感怎么样？`,
            },
            {
              label: '低压力同好交流',
              actionTip: '语气平和大方，测试对方的审美品味与聊天气氛',
              line: `没想到周末这边人还挺安静的，你平时除了《${game}》也会收这类美术设定集吗？`,
            },
          ]
        : [
            {
              label: '借货架周边轻声切入',
              actionTip: '侧身看货架保持半米以上间距，声音轻柔不挡住她的出口',
              line: `不好意思轻声打扰一下，我刚才也在看《${game}》这排设定集，你手里那款封面实物看着比官图精致好多。`,
            },
            {
              label: '真诚请教选购建议',
              actionTip: '眼神自然落在展品上，说完留出半秒停顿让她决定是否接话',
              line: `你好，看你也在挑《${game}》的立牌，这两款我刚也纠结半天，你觉得哪款摆桌面更耐看？`,
            },
          ],
      exitPrompts: [
        {
          label: '投机留联并及时抽身',
          actionTip: '聊完 2-3 轮感觉自然再提，绝不在安静店里站着久聊',
          line: `难得线下遇到同样细看《${game}》美术的同好，方不方便加个微信以后交流下新周边？不方便也没关系的，我先去结账啦。`,
          recommendedFor: 'warm',
        },
        {
          label: '轻声道别礼貌撤离',
          actionTip: '微微点头微笑，自然移步到旁边货架，把安静空间还给对方',
          line: '谢谢你的参考呀，那我先去那边货架转转，不打扰你慢慢挑啦。',
          recommendedFor: 'cool',
        },
      ],
    };
  }

  if (venue === 'party_gathering') {
    return {
      venueBadge: '线下聚会 / 桌游拼桌',
      observeSummary: isFemaleUser
        ? '同桌新面孔借桌游规则主动向你破冰，先观察他的松弛度，再决定顺势聊开还是保持礼貌。'
        : '她只认识局主、略微拘谨地坐在桌角看规则卡，对你只是礼貌点了下头，并未主动开启对话。',
      observeChecklist: [
        '留意她是否刚落座有点拘谨，优先帮她降低在陌生聚会里的尴尬感',
        '抓住桌面现成锚点：桌游规则卡、饮品、或者她包上露出的同好挂件',
        '坐姿微向桌面敞开，不盘问隐私户口，先聊当下这一局',
      ],
      approachPositionTip: '语气像老朋友般松弛随和，先聊眼前规则或共同局主，让她在聚会里感到被照顾。',
      initiatePrompts: isFemaleUser
        ? [
            {
              label: '接住吐槽暖场',
              actionTip: '自然笑一下，把规则卡往中间推一点拉近互动感',
              line: `哈哈确实像项目文档，我也是第一次玩这盒！对了我看你手机壳上是《${game}》的贴纸？`,
            },
            {
              label: '自然寒暄试探',
              actionTip: '语态大方轻松，了解对方和局主的关系与兴趣点',
              line: `你好呀，我也刚来没多久。看你挺淡定的，平时周末也常和朋友出来玩桌游或者联机《${game}》吗？`,
            },
          ]
        : [
            {
              label: '借桌游规则帮她降压',
              actionTip: '身体微倾但不越过桌面中线，微笑用轻松口吻先暖场',
              line: `你好呀，我也是被局主拉来凑桌的新人——这本规则书看着挺厚，一会儿咱们一块边玩边摸索就行，不用有压力。`,
            },
            {
              label: '借包上挂件切同好',
              actionTip: '眼神短暂示意挂件后回到自然微笑，语气温和松弛',
              line: `刚落座就注意到你包上挂着《${game}》的周边，没想到今天拼桌还能遇到同好，你平时也常玩这款吗？`,
            },
          ],
      exitPrompts: [
        {
          label: '开局前顺手互加留后续',
          actionTip: '人快到齐开局时顺口提议，加完立刻回到大桌氛围不黏人',
          line: `局主那边喊人准备开局啦，刚才聊《${game}》挺投缘的，要不顺手加个微信回头约联机？一会儿游戏里多关照呀。`,
          recommendedFor: 'warm',
        },
        {
          label: '回大桌自然礼貌抽身',
          actionTip: '微笑点头把注意力自然转回桌游开局，完全不制造同桌尴尬',
          line: '大家差不多到齐要讲规则啦，那咱们先专心开一局，祝你一会儿手气爆棚！',
          recommendedFor: 'cool',
        },
      ],
    };
  }

  return {
    venueBadge: '漫展摊位 / 休息区',
    observeSummary: isFemaleUser
      ? '漫展现场他保持安全距离向你礼貌搭话，先快速观察他的分寸感与真诚度，再自然回应。'
      : `她正专注整理《${game}》周边或翻看场刊，尚未向你搭话；先观察细节与情绪状态，再由你迈出第一步。`,
    observeChecklist: [
      `锁定具体同好锚点：痛包上的《${game}》挂件、透卡、相机或场刊方向`,
      '确认她此刻停下脚步处于短暂休息状态，而非戴着耳机快步赶场',
      '从斜前方 45° 靠近并保持一臂安全距离，避免突然从背后拍肩吓到人',
    ],
    approachPositionTip: '斜侧 45° 站定、距离留足一臂，眼神先落向周边细节再抬头微笑开口，给足退路。',
    initiatePrompts: isFemaleUser
      ? [
          {
            label: '大方回应现场问题',
            actionTip: '保持微笑与礼貌距离，回答完顺手抛一个轻接球点',
            line: `刚那边大概排十分钟就到了，你也是冲着《${game}》展台来打卡集章的吗？`,
          },
          {
            label: '借对方周边自然反问',
            actionTip: '语气轻松不端着，观察他的接话诚意',
            line: `我刚从那边过来还挺顺的——对了我看你包上挂着《${game}》的徽章，是在旁边同人摊淘的吗？`,
          },
        ]
      : [
          {
            label: '借痛包/周边细节启动',
            actionTip: '斜侧 45° 站定留足一臂距离，微笑指向挂件方向不越界',
            line: `不好意思打扰一下，刚路过一眼认出你包上《${game}》的限定挂件，是在旁边同人摊淘到的吗？感觉质感超好。`,
          },
          {
            label: '借展区路线轻求助',
            actionTip: '手持场刊放低姿态，语气礼貌自然、零推销压迫感',
            line: `你好打扰一下，我看你刚也在逛《${game}》这边，请问前面主舞台那块现在人是不是特别挤？我正纠结要不要过去。`,
          },
        ],
    exitPrompts: [
      {
        label: '借返图/联机低压力加微信',
        actionTip: '聊热 2–3 轮后再自然开口，加完立刻微笑告别不跟着硬逛',
        line: `今天逛展偶遇《${game}》同好太巧了，方便加个微信回头互相发返图或约联机吗？要是不方便也完全没关系。`,
        recommendedFor: 'warm',
      },
      {
        label: '礼貌撤离留下清爽印象',
        actionTip: '微笑点头、主动侧身让出通道后自然离开，绝不犹豫僵持',
        line: '好的那就不耽误你继续逛展啦，祝你今天都能蹲到喜欢的周边，玩得开心！',
        recommendedFor: 'cool',
      },
    ],
  };
}

const PHASE_STEPS: Array<{
  id: OfflineApproachPhaseId;
  num: string;
  label: string;
  shortHint: string;
}> = [
  { id: 'observe', num: '01', label: '环境观察', shortHint: '看细节 · 定站位' },
  { id: 'initiate', num: '02', label: '话题启动', shortHint: '借景开口 · 控距离' },
  { id: 'exit', num: '03', label: '礼貌撤离', shortHint: '顺势留联 / 体面收尾' },
];

interface OfflineApproachFlowBarProps {
  activePhase: OfflineApproachPhaseId;
  onSelectPhase: (phase: OfflineApproachPhaseId) => void;
  userGender: UserGender;
  scriptId?: string | null;
  contextText?: string;
  primaryGame: string;
  userTurnCount: number;
  latestBodyLanguage?: OfflineBodyLanguageFeedback | null;
  disabled?: boolean;
  onFillInput: (text: string) => void;
  onSendDirect: (text: string, targetPhase?: OfflineApproachPhaseId) => void;
  onObserveEnvironment?: () => void;
  isObservingEnv?: boolean;
  isEnvObserveOpen?: boolean;
  onOpenOnboarding?: () => void;
  collapseTrigger?: boolean;
  refusalScenarioId?: OfflineRefusalScenarioId;
  frustrationProfile?: FrustrationResistanceProfile | null;
  onSelectRefusalScenario?: (scenarioId: OfflineRefusalScenarioId | 'random') => void;
}

export function OfflineApproachFlowBar({
  activePhase,
  onSelectPhase,
  userGender,
  scriptId,
  contextText,
  primaryGame,
  userTurnCount,
  latestBodyLanguage,
  disabled,
  onFillInput,
  onSendDirect,
  onOpenOnboarding,
  collapseTrigger,
  refusalScenarioId = 'none',
  frustrationProfile,
  onSelectRefusalScenario,
}: OfflineApproachFlowBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isRefusalPanelOpen, setIsRefusalPanelOpen] = useState(false);
  const activeRefusalScenario = getOfflineRefusalScenario(refusalScenarioId);

  useEffect(() => {
    if (collapseTrigger) {
      setIsExpanded(false);
      setIsRefusalPanelOpen(false);
    }
  }, [collapseTrigger]);

  useEffect(() => {
    if (userTurnCount > 0) {
      setIsExpanded(false);
      setIsRefusalPanelOpen(false);
    }
  }, [userTurnCount]);

  const pack = getOfflineSceneFlowPack({
    scriptId,
    contextText,
    userGender,
    primaryGame,
  });

  const shouldNudgeExit =
    activePhase === 'initiate' &&
    (userTurnCount >= 2 || latestBodyLanguage?.distanceSignal === 'retreating');
  const isWarmSignal =
    latestBodyLanguage?.distanceSignal === 'open' ||
    (typeof latestBodyLanguage?.socialComfort === 'number' && latestBodyLanguage.socialComfort >= 62);

  return (
    <div className="border-b border-[#EFE6D8] bg-[#FFFDFA] px-3 py-1.5 md:px-4 md:py-2 shrink-0">
      {/* Slim Single-Row Stepper Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 overflow-x-auto no-scrollbar">
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-[#78716C] whitespace-nowrap shrink-0">
            <Compass className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
            <span>{pack.venueBadge}</span>
          </span>
          <span aria-hidden="true" className="hidden sm:inline text-[#D6D3D1] text-xs">
            /
          </span>
          <div className="flex items-center gap-1 p-0.5 bg-[#F5F0E8] rounded-lg shrink-0">
            {PHASE_STEPS.map((step) => {
              const isActive = activePhase === step.id;
              const isDone =
                (step.id === 'observe' && (activePhase !== 'observe' || userTurnCount > 0)) ||
                (step.id === 'initiate' && activePhase === 'exit' && userTurnCount > 0);
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setIsRefusalPanelOpen(false);
                    if (activePhase === step.id) {
                      setIsExpanded((v) => !v);
                    } else {
                      onSelectPhase(step.id);
                      setIsExpanded(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-white text-[#92400E] shadow-2xs'
                      : isDone
                        ? 'text-[#047857] hover:bg-white/60'
                        : shouldNudgeExit && step.id === 'exit'
                          ? 'text-[#B45309] bg-[#FEF3C7]/70 hover:bg-[#FEF3C7]'
                          : 'text-[#57534E] hover:text-[#111827] hover:bg-white/50'
                  }`}
                >
                  {isDone && !isActive ? (
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                  ) : (
                    <span className="font-mono-num text-[10px] opacity-75">{step.num}</span>
                  )}
                  <span>{step.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {onSelectRefusalScenario && (
            <button
              type="button"
              onClick={() => {
                setIsExpanded(false);
                setIsRefusalPanelOpen((v) => !v);
              }}
              aria-expanded={isRefusalPanelOpen}
              className={`inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 text-[11px] font-medium rounded-md transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                activeRefusalScenario
                  ? 'bg-[#FEF2F2] text-[#B91C1C] border border-[#FECACA]'
                  : isRefusalPanelOpen
                    ? 'bg-[#FFF1F2] text-[#B91C1C]'
                    : 'text-[#9A3412] hover:bg-[#FEF2F2]/80'
              }`}
              title="按对方不同拒绝反应开展随机应变模拟（礼貌婉拒、漠然无视、激烈反感等）"
            >
              <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
              <span className="sm:hidden">
                {activeRefusalScenario ? activeRefusalScenario.shortLabel : '拒绝'}
              </span>
              <span className="hidden sm:inline">
                {activeRefusalScenario ? `拒绝·${activeRefusalScenario.shortLabel}` : '拒绝模拟'}
              </span>
            </button>
          )}
          {onOpenOnboarding && (
            <button
              type="button"
              onClick={onOpenOnboarding}
              className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 text-[11px] font-medium text-[#047857] hover:bg-[#ECFDF5] rounded-md transition-colors shrink-0 cursor-pointer whitespace-nowrap"
              title="查看 Stage 00 环境观察破冰引导"
            >
              <HelpCircle className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">引导</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsRefusalPanelOpen(false);
              setIsExpanded((v) => !v);
            }}
            className="inline-flex items-center gap-1 px-1.5 sm:px-2 py-1 text-[11px] font-medium text-[#78716C] hover:text-[#92400E] hover:bg-[#F5F0E8] rounded-md transition-colors shrink-0 cursor-pointer whitespace-nowrap"
          >
            <span className="sm:hidden">{isExpanded ? '收起' : '提示'}</span>
            <span className="hidden sm:inline">{isExpanded ? '收起' : '步骤提示'}</span>
            {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* On-Demand Refusal Reaction Drill Selector (6 distinct reaction scenarios + Random Blindbox) */}
      {isRefusalPanelOpen && onSelectRefusalScenario && (
        <div className="mt-2 pt-2 border-t border-[#F0E6D6] space-y-2 max-h-[300px] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 text-xs">
              <span className="font-semibold text-[#111827]">拒绝反应模拟</span>
              <span className="text-[11px] text-[#64748B] ml-1.5">
                按对方不同拒绝反应演练随机应变与体面收场
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onSelectRefusalScenario('random');
                  setIsRefusalPanelOpen(false);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                title="随机进入一种拒绝反应场景，检验真实随机应变能力"
              >
                <Dices className="w-3 h-3 shrink-0" />
                <span>随机盲测</span>
              </button>
              {activeRefusalScenario && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelectRefusalScenario('none');
                    setIsRefusalPanelOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#526071] hover:text-[#111827] hover:bg-[#F1F5F9] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>切回常规搭讪</span>
                </button>
              )}
            </div>
          </div>

          {frustrationProfile && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5 px-2.5 py-1.5 rounded-lg bg-[#FFF8F6] border border-[#F5DDD7] text-[11px] leading-snug">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-semibold text-[#991B1B]">
                  动态抗挫折系数{' '}
                  <span className="font-mono-num tabular-nums">
                    x{frustrationProfile.coefficient.toFixed(2)}
                  </span>
                </span>
                <span aria-hidden="true" className="text-[#E5B8B0]">
                  ·
                </span>
                <span className="font-medium text-[#B45309]">{frustrationProfile.tierLabel}</span>
                {frustrationProfile.weakSpotPatterns.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-[#E5B8B0]">
                      ·
                    </span>
                    <span className="text-[#78716C]">
                      定向加压：{frustrationProfile.weakSpotPatterns.join(' / ')}
                    </span>
                  </>
                )}
              </div>
              <span className="text-[#64748B]">{frustrationProfile.rationale}</span>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
            {OFFLINE_REFUSAL_SCENARIOS.map((item) => {
              const isSelected = refusalScenarioId === item.id;
              const intensityColor =
                item.intensity === '高压'
                  ? 'text-[#B91C1C]'
                  : item.intensity === '中度'
                    ? 'text-[#B45309]'
                    : 'text-[#047857]';
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onSelectRefusalScenario(item.id);
                    setIsRefusalPanelOpen(false);
                  }}
                  className={`p-2 rounded-lg border text-left transition-colors cursor-pointer disabled:opacity-50 ${
                    isSelected
                      ? 'bg-[#FEF2F2]/80 border-[#DC2626] text-[#111827]'
                      : 'bg-white border-[#EAE2D6] text-[#334155] hover:border-[#FCA5A5] hover:bg-[#FFFBFB]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-xs">
                    <span className={`font-semibold truncate ${isSelected ? 'text-[#B91C1C]' : 'text-[#111827]'}`}>
                      {item.label}
                    </span>
                    <span className={`text-[10px] font-medium shrink-0 ${intensityColor}`}>
                      {item.intensity}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-[#64748B] leading-snug line-clamp-2">
                    {item.summary}
                  </p>
                </button>
              );
            })}
          </div>

          {activeRefusalScenario && (
            <div className="pt-1.5 border-t border-[#F1E8DC] space-y-0.5 text-[11px] leading-relaxed">
              <p className="text-[#334155]">
                <span className="font-semibold text-[#111827]">当前应变目标：</span>
                {activeRefusalScenario.drillGoal}
              </p>
              <p className="text-[#9A3412]">
                <span className="font-semibold">避坑重点：</span>
                {activeRefusalScenario.avoidPitfalls.slice(0, 2).join('；')}
              </p>
            </div>
          )}
        </div>
      )}

      {/* On-Demand Compact Phase Guide (Collapsed by default so chat stays spacious) */}
      {isExpanded && (
        <div className="mt-2 pt-2 border-t border-[#F0E6D6] space-y-2 max-h-[210px] overflow-y-auto">
          {activePhase === 'observe' && (
            <div className="space-y-1.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[#44403C] leading-snug flex-1 min-w-[200px]">
                  <span className="font-semibold text-[#92400E]">观察要点：</span>
                  {pack.observeSummary}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectPhase('initiate')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#92400E] bg-[#FEF3C7] hover:bg-[#FDE68A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <MessageCircle className="w-3 h-3" />
                  <span>看启动示范</span>
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
                {pack.observeChecklist.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 leading-snug">
                    <span className="font-mono-num font-semibold text-[#B45309] shrink-0">
                      0{idx + 1}.
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#78350F] leading-snug flex items-start gap-1.5 pt-0.5">
                <Footprints className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
                <span>{pack.approachPositionTip}</span>
              </p>
            </div>
          )}

          {activePhase === 'initiate' && (
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-[#78716C]">
                  <span className="font-semibold text-[#92400E]">话题启动：</span>
                  {userGender === 'male'
                    ? '借现场细节轻声开口，留足一臂安全距离与退出台阶'
                    : '根据对方分寸感自然接话，或抛出轻同好反问'}
                </p>
                {shouldNudgeExit && (
                  <button
                    type="button"
                    onClick={() => onSelectPhase('exit')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#92400E] bg-[#FEF3C7] hover:bg-[#FDE68A] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <DoorOpen className="w-3 h-3" />
                    <span>切换礼貌撤离</span>
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {pack.initiatePrompts.map((opt, idx) => (
                  <div
                    key={`init-${idx}`}
                    className="rounded-lg border border-[#EEDBC0] bg-white px-2.5 py-2 flex flex-col justify-between gap-1.5"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#92400E]">
                        提示 0{idx + 1} · {opt.label}
                      </div>
                      <p className="text-[11px] text-[#9A3412] leading-snug">
                        <span className="font-medium">动作：</span>
                        {opt.actionTip}
                      </p>
                      <button
                        type="button"
                        onClick={() => onFillInput(opt.line)}
                        disabled={disabled}
                        className="block w-full text-left text-xs text-[#111827] leading-relaxed hover:text-[#92400E] cursor-pointer disabled:opacity-50"
                      >
                        “{opt.line}”
                      </button>
                    </div>
                    <div className="pt-1 border-t border-[#F4ECE1] flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => onFillInput(opt.line)}
                        disabled={disabled}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#B45309] hover:text-[#92400E] disabled:opacity-45 rounded-md cursor-pointer"
                      >
                        <PenLine className="w-3 h-3" />
                        <span>填入</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendDirect(opt.line, 'initiate')}
                        disabled={disabled}
                        className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-white bg-[#B45309] hover:bg-[#92400E] disabled:bg-[#94A3B8] rounded-md cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>直接开口</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activePhase === 'exit' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="text-[#78716C]">
                  <span className="font-semibold text-[#92400E]">礼貌撤离与收尾：</span>
                  见好就收比硬聊更显分寸；聊热可低压力留联后利落道别，遇冷则大方撤离零内耗。
                </span>
                {latestBodyLanguage && (
                  <span className="font-medium text-[#92400E] shrink-0">
                    当前推荐：{isWarmSignal ? '路线 01（聊热留联收尾）' : '路线 02（礼貌撤离）'}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {pack.exitPrompts.map((opt, idx) => {
                  const isRecommended =
                    (opt.recommendedFor === 'warm' && isWarmSignal) ||
                    (opt.recommendedFor === 'cool' && !isWarmSignal);
                  return (
                    <div
                      key={`exit-${idx}`}
                      className={`rounded-lg border px-2.5 py-2 flex flex-col justify-between gap-1.5 ${
                        isRecommended
                          ? 'border-[#D9A760] bg-[#FFFBF2]'
                          : 'border-[#EEDBC0] bg-white'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-semibold text-[#92400E]">
                            路线 0{idx + 1} · {opt.label}
                          </span>
                          {isRecommended && (
                            <span className="px-1.5 py-0.5 rounded bg-[#FEF3C7] text-[#B45309] text-[10px] font-semibold shrink-0">
                              贴合当前状态
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#9A3412] leading-snug">
                          <span className="font-medium">动作：</span>
                          {opt.actionTip}
                        </p>
                        <button
                          type="button"
                          onClick={() => onFillInput(opt.line)}
                          disabled={disabled}
                          className="block w-full text-left text-xs text-[#111827] leading-relaxed hover:text-[#92400E] cursor-pointer disabled:opacity-50"
                        >
                          “{opt.line}”
                        </button>
                      </div>
                      <div className="pt-1 border-t border-[#F4ECE1] flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onFillInput(opt.line)}
                          disabled={disabled}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#B45309] hover:text-[#92400E] disabled:opacity-45 rounded-md cursor-pointer"
                        >
                          <PenLine className="w-3 h-3" />
                          <span>填入</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onSendDirect(opt.line, 'exit')}
                          disabled={disabled}
                          className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-white bg-[#B45309] hover:bg-[#92400E] disabled:bg-[#94A3B8] rounded-md cursor-pointer"
                        >
                          <DoorOpen className="w-3 h-3" />
                          <span>礼貌收尾</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface OfflineSceneObservationCardProps {
  personaName: string;
  avatarUrl: string;
  observationText: string;
  moodLabel?: string;
  timestamp: string;
  maleProfile?: MaleOfflineApproachProfile | null;
  disabled?: boolean;
  isObservingEnv?: boolean;
  onAdvanceToInitiate?: () => void;
  onObserveEnvironment?: () => void;
  onFillOpener?: (text: string) => void;
  onSendOpener?: (text: string) => void;
}

export function OfflineSceneObservationCard({
  personaName,
  avatarUrl,
  observationText,
  moodLabel,
  timestamp,
  maleProfile,
  disabled,
  isObservingEnv,
  onAdvanceToInitiate,
  onObserveEnvironment,
  onFillOpener,
}: OfflineSceneObservationCardProps) {
  const [showTipDetails, setShowTipDetails] = useState(false);
  const primaryTrait = maleProfile ? getPersonalityTrait(maleProfile.primaryTraitId) : null;
  const resistanceValue = maleProfile?.initialResistance ?? null;
  const resistanceColorClass =
    resistanceValue !== null
      ? resistanceValue >= 70
        ? 'bg-[#DC2626]'
        : resistanceValue >= 48
          ? 'bg-[#D97706]'
          : 'bg-[#059669]'
      : 'bg-[#D97706]';
  const resistanceTextClass =
    resistanceValue !== null
      ? resistanceValue >= 70
        ? 'text-[#B91C1C]'
        : resistanceValue >= 48
          ? 'text-[#B45309]'
          : 'text-[#047857]'
      : 'text-[#92400E]';

  return (
    <div className="py-1 flex justify-center">
      <div className="w-full max-w-xl rounded-xl border border-[#EAE2D6] bg-white px-4 py-3 text-left space-y-2.5">
        {/* Compact Header + Inline Trait & Resistance */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <AvatarImage
              src={avatarUrl}
              alt={personaName}
              fallbackText={personaName}
              className="w-8 h-8 rounded-full border border-[#E7DCCB] shrink-0"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-semibold text-[#111827]">{personaName}</span>
                {maleProfile && primaryTrait && (
                  <>
                    <span aria-hidden="true" className="text-[#CBD5E1]">
                      ·
                    </span>
                    <span className={`inline-flex items-center gap-1 font-medium ${primaryTrait.textClass}`}>
                      <TraitVisualIcon iconKey={primaryTrait.iconKey} className="w-3 h-3 shrink-0" />
                      <span>{maleProfile.primaryTraitLabel}</span>
                    </span>
                  </>
                )}
                <span aria-hidden="true" className="text-[#CBD5E1]">
                  ·
                </span>
                <span className="text-[#64748B] truncate">
                  {moodLabel || maleProfile?.initialMoodLabel || '尚未搭话'}
                </span>
              </div>
              {maleProfile && resistanceValue !== null && (
                <div className="mt-1 flex items-center gap-2 text-[11px]">
                  <span className="text-[#64748B] whitespace-nowrap">初始抗拒度</span>
                  <div className="w-20 h-1 rounded-full bg-[#F1EAE0] overflow-hidden shrink-0">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${resistanceColorClass}`}
                      style={{ width: `${resistanceValue}%` }}
                    />
                  </div>
                  <span className={`font-mono-num font-semibold whitespace-nowrap ${resistanceTextClass}`}>
                    {resistanceValue}% {maleProfile.resistanceLevelLabel}
                  </span>
                </div>
              )}
            </div>
          </div>

          <span className="text-[11px] font-mono-num text-[#94A3B8] shrink-0">{timestamp}</span>
        </div>

        {/* Observable non-verbal persona reaction */}
        <p className="text-[13px] text-[#1F2937] leading-relaxed">{observationText}</p>

        {/* Quiet 1-line Coaching Direction + On-Demand Pitfall Details */}
        {maleProfile && (
          <div className="space-y-1.5 pt-2 border-t border-[#F3F4F6]">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[#57534E] truncate">
                <span className="font-medium text-[#92400E]">建议方向：</span>
                {maleProfile.openingInductionTitle}
              </span>
              <button
                type="button"
                onClick={() => setShowTipDetails((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#64748B] hover:text-[#111827] shrink-0 cursor-pointer whitespace-nowrap"
              >
                <span>{showTipDetails ? '收起避坑' : '查看避坑'}</span>
                {showTipDetails ? (
                  <ChevronUp className="w-3 h-3" />
                ) : (
                  <ChevronDown className="w-3 h-3" />
                )}
              </button>
            </div>

            {showTipDetails && (
              <div className="text-[11px] text-[#57534E] space-y-1 leading-relaxed pb-1">
                <p>{maleProfile.openingInductionPrompt}</p>
                <p className="text-[#9A3412]">
                  <span className="font-medium">避坑：</span>
                  {maleProfile.avoidPitfall}
                </p>
              </div>
            )}

            {/* Focused Two-Action Bar (Clear Hierarchy, Zero Clutter) */}
            <div className="pt-1 flex flex-wrap items-center gap-2">
              {onObserveEnvironment && (
                <button
                  type="button"
                  onClick={onObserveEnvironment}
                  disabled={disabled || isObservingEnv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#047857] hover:bg-[#065F46] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  {isObservingEnv ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <ScanEye className="w-3.5 h-3.5" />
                  )}
                  <span>观察环境找话题</span>
                </button>
              )}
              {onFillOpener && (
                <button
                  type="button"
                  onClick={() => onFillOpener(maleProfile.recommendedOpenerLine)}
                  disabled={disabled}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#344054] bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] rounded-lg transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>填入推荐开场</span>
                </button>
              )}
            </div>
          </div>
        )}

        {!maleProfile && (
          <div className="pt-2 border-t border-[#F3F4F6] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
            <span>她目前并未主动搭话 · 先看环境细节，由你轻声迈出第一步</span>
            {onAdvanceToInitiate && (
              <button
                type="button"
                onClick={onAdvanceToInitiate}
                className="inline-flex items-center gap-1 text-[#B45309] hover:text-[#92400E] font-medium cursor-pointer whitespace-nowrap"
              >
                <span>看话题启动</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export interface OfflineRescuePresetTab {
  id: 'silence' | 'wechat_hesitate' | 'graceful_exit';
  label: string;
  subtitle: string;
  options: AwkwardRecoveryOption[];
}

export const OFFLINE_AWKWARD_RESCUE_TABS: OfflineRescuePresetTab[] = [
  {
    id: 'silence',
    label: '冷场接不住',
    subtitle: '刚开口对方只礼貌“嗯嗯”或低头看手机，现场空气突然安静',
    options: [
      {
        branchLabel: '轻松自嘲降压',
        situation: '对方回得简短，气氛微僵',
        postureTip: '身体略微侧转 45°、视线短暂移向展台或桌面，不要死盯对方，给足喘息空间。',
        line: '哈哈不好意思突然搭话可能有点突兀，我刚才纯属看见同好没忍住，你先慢慢看，不打扰你啦。',
        whyItWorks: '主动先给台阶并降低压迫感，反倒常能让戒备心重的陌生人松一口气、顺势笑出来接话。',
      },
      {
        branchLabel: '借现场小事转移',
        situation: '话题卡壳，需要立刻换轻话题',
        postureTip: '自然指向身旁展台、排队进度或茶歇桌面，语速放慢、音量轻一格。',
        line: '对了你刚才进来的时候，前面那块打卡区是不是已经排到拐角了？感觉今天人比预想的多不少。',
        whyItWorks: '把焦点从“两个人面对面尬站”转回共享环境，低门槛、零审视感，最容易重新接上话。',
      },
    ],
  },
  {
    id: 'wechat_hesitate',
    label: '加微信对方犹豫',
    subtitle: '刚提议交换联系方式，对方停顿、笑而不语或说“我平时不太看微信”',
    options: [
      {
        branchLabel: '立刻收回零施压',
        situation: '对方明显犹豫或没掏手机',
        postureTip: '马上收起手机放回口袋，微笑点头并退回半步，用肢体表明绝不强求。',
        line: '没关系没关系，线下突然加陌生人确实容易有顾虑～今天能顺口聊两句同好就已经挺开心了。',
        whyItWorks: '秒懂潜台词并立刻撤压，展现极高的分寸感与体面度，反而能保住好感甚至赢得尊重。',
      },
      {
        branchLabel: '降级成低负担理由',
        situation: '刚聊得不错但对方对私联还有顾虑',
        postureTip: '保持一臂安全距离，不递手机催扫，让对方掌握主动权。',
        line: '不急着加私号，要不你平时有发返图的小红书或者游戏 ID 吗？平时只看同好内容也行，不方便完全没关系。',
        whyItWorks: '把高隐私的微信降级为低门槛的公开平台或游戏 ID，同时附带清晰退出台阶。',
      },
    ],
  },
  {
    id: 'graceful_exit',
    label: '被打断/婉拒撤退',
    subtitle: '对方同行朋友回来了、赶场要走，或已明确婉拒继续聊',
    options: [
      {
        branchLabel: '体面收尾留好印象',
        situation: '对方朋友回来或准备离开',
        postureTip: '主动侧身让出通道，微笑挥手简短致意，说完就自然转身继续逛，绝不回头黏着。',
        line: '看来你朋友到了，那我就不耽误你们逛啦，祝你们今天玩得开心、抽周边都能出想要的！',
        whyItWorks: '懂得见好就收是线下社交最高级的能力，不纠缠、不尬场，留下清爽得体的最终印象。',
      },
      {
        branchLabel: '遇婉拒零内耗撤出',
        situation: '对方礼貌表示“我还有点事/先逛了”',
        postureTip: '保持轻松表情点点头，不追问原因也不自贬，自然迈步离开当前位置。',
        line: '好的没问题，祝你今天逛得开心，拜拜～',
        whyItWorks: '干净利落地尊重边界，既让对方彻底安心，也保护好你自己的松弛感与体面。',
      },
    ],
  },
];

interface OfflineBodyLanguageCardProps {
  feedback: OfflineBodyLanguageFeedback;
  disabled?: boolean;
  onFillInput?: (text: string) => void;
  onSendDirect?: (text: string) => void;
}

export function OfflineBodyLanguageCard({
  feedback,
  disabled,
  onFillInput,
  onSendDirect,
}: OfflineBodyLanguageCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [showBranches, setShowBranches] = useState(feedback.distanceSignal === 'retreating');
  const signalMeta = DISTANCE_SIGNAL_META[feedback.distanceSignal] ?? DISTANCE_SIGNAL_META.cautious;
  const recoveryList = feedback.awkwardRecoveryOptions ?? [];

  return (
    <div className="w-full max-w-[440px] rounded-xl border border-[#F3DFC1] bg-[#FFFDF9] text-left">
      {/* Compact single-line toggle header */}
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-2 text-left cursor-pointer"
        title={expanded ? '收起现场肢体信号备注' : '展开查看对方微动作、站位提示与解围分支'}
      >
        <div className="inline-flex items-center gap-1.5 min-w-0">
          <Eye className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
          <span className="text-[11px] font-semibold text-[#92400E] whitespace-nowrap">
            现场肢体信号
          </span>
          <span aria-hidden="true" className="text-[#D6C4A8]">
            ·
          </span>
          <span className="text-[11px] font-medium text-[#78350F] truncate">{signalMeta.label}</span>
        </div>

        <div className="inline-flex items-center gap-1.5 text-[11px] text-[#78716C] font-mono-num tabular-nums shrink-0">
          <span>
            舒适度 <strong className="text-[#111827]">{feedback.socialComfort}%</strong>
          </span>
          {recoveryList.length > 0 && !expanded && (
            <span className="font-sans text-[#B45309] font-medium">
              · 解围({recoveryList.length})
            </span>
          )}
          <ChevronDown
            className={`w-3.5 h-3.5 text-[#92400E]/75 transition-transform duration-150 shrink-0 ${
              expanded ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      {expanded && (
        <div className="px-3 pb-2.5 pt-2 border-t border-[#F5E6D0] space-y-2">
          {/* Observed posture cue */}
          <p className="text-[11px] text-[#44403C] leading-relaxed">
            <span className="font-medium text-[#78350F]">对方微动作：</span>
            {feedback.postureCue}
          </p>

          {/* Coaching physical cue for user */}
          <div className="flex items-start gap-1.5 pt-1.5 border-t border-[#F5E6D0]/70 text-[11px] text-[#78350F] leading-relaxed">
            <Footprints className="w-3.5 h-3.5 text-[#B45309] shrink-0 mt-0.5" />
            <span>
              <strong className="font-semibold">站位与肢体提示：</strong>
              {feedback.suggestedBodyCue}
            </span>
          </div>

          {/* Conditional awkwardness recovery branches */}
          {recoveryList.length > 0 && (
            <div className="pt-1.5 border-t border-[#F5E6D0] space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#B45309]">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  应对冷场/戒备 · 现场解围分支
                </span>
                <button
                  type="button"
                  onClick={() => setShowBranches((prev) => !prev)}
                  className="text-[11px] text-[#92400E] hover:text-[#78350F] font-medium cursor-pointer"
                >
                  {showBranches ? '收起' : `展开 (${recoveryList.length})`}
                </button>
              </div>

              {showBranches && (
                <div className="space-y-1.5">
                  {recoveryList.map((opt, idx) => (
                    <div
                      key={`${opt.branchLabel}-${idx}`}
                      className="rounded-lg border border-[#EFE2CE] bg-white px-2.5 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-[#92400E]">
                          分支 0{idx + 1} · {opt.branchLabel}
                        </span>
                        {opt.situation && (
                          <span className="text-[10px] text-[#78716C] truncate">
                            {opt.situation}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[#9A3412] leading-snug">
                        <span className="font-medium">肢体配合：</span>
                        {opt.postureTip}
                      </p>
                      <p className="text-xs text-[#111827] leading-relaxed">“{opt.line}”</p>
                      {opt.whyItWorks && (
                        <p className="text-[10px] text-[#64748B] leading-snug">
                          {opt.whyItWorks}
                        </p>
                      )}
                      {(onFillInput || onSendDirect) && (
                        <div className="pt-1 flex items-center justify-end gap-1.5">
                          {onFillInput && (
                            <button
                              type="button"
                              onClick={() => onFillInput(opt.line)}
                              disabled={disabled}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#B45309] hover:text-[#92400E] disabled:opacity-45 rounded-md transition-colors cursor-pointer"
                            >
                              <PenLine className="w-3 h-3" />
                              <span>填入</span>
                            </button>
                          )}
                          {onSendDirect && (
                            <button
                              type="button"
                              onClick={() => onSendDirect(opt.line)}
                              disabled={disabled}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium text-white bg-[#B45309] hover:bg-[#92400E] disabled:bg-[#94A3B8] rounded-md transition-colors cursor-pointer"
                            >
                              <Send className="w-3 h-3" />
                              <span>照这句说</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

interface AwkwardRescueDrawerProps {
  latestFeedback?: OfflineBodyLanguageFeedback | null;
  refusalScenarioId?: OfflineRefusalScenarioId;
  disabled?: boolean;
  onClose: () => void;
  onFillInput: (text: string) => void;
  onSendDirect: (text: string) => void;
}

export function AwkwardRescueDrawer({
  latestFeedback,
  refusalScenarioId = 'none',
  disabled,
  onClose,
  onFillInput,
  onSendDirect,
}: AwkwardRescueDrawerProps) {
  const aiBranches = latestFeedback?.awkwardRecoveryOptions ?? [];
  const hasAiBranches = aiBranches.length > 0;
  const activeRefusalScenario = getOfflineRefusalScenario(refusalScenarioId);
  const [activeTab, setActiveTab] = useState<
    'ai' | 'refusal' | 'silence' | 'wechat_hesitate' | 'graceful_exit'
  >(activeRefusalScenario ? 'refusal' : hasAiBranches ? 'ai' : 'silence');

  const selectedPreset =
    OFFLINE_AWKWARD_RESCUE_TABS.find((t) => t.id === activeTab) ?? OFFLINE_AWKWARD_RESCUE_TABS[0];
  const displayOptions =
    activeTab === 'refusal' && activeRefusalScenario
      ? activeRefusalScenario.recoveryOptions
      : activeTab === 'ai' && hasAiBranches
        ? aiBranches
        : selectedPreset.options;

  return (
    <div className="absolute inset-x-0 bottom-0 z-20 px-3.5 py-3 md:px-5 bg-white border-t border-[#F3DFC1] shadow-[0_-12px_28px_rgba(15,23,42,0.12)] space-y-2.5 max-h-[82%] overflow-y-auto">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1 flex items-center gap-1.5 text-xs">
          <LifeBuoy className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
          <span className="font-semibold text-[#92400E] whitespace-nowrap shrink-0">
            尴尬救急 · 现场应对分支
          </span>
          <span className="hidden sm:inline text-[11px] text-[#78716C] truncate">
            · 卡壳、被婉拒或遭遇冷遇时，用肢体降压 + 体面话术稳住局面
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center justify-center w-7 h-7 text-[#78716C] hover:text-[#111827] hover:bg-white rounded-md transition-colors shrink-0 cursor-pointer"
          aria-label="收起尴尬救急分支"
          title="收起尴尬救急"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Branch category tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {activeRefusalScenario && (
          <button
            type="button"
            onClick={() => setActiveTab('refusal')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              activeTab === 'refusal'
                ? 'bg-[#B91C1C] text-white border-[#B91C1C]'
                : 'bg-white text-[#B91C1C] border-[#FECACA] hover:border-[#B91C1C]'
            }`}
          >
            <ShieldAlert className="w-3 h-3" />
            <span>{activeRefusalScenario.label}应对</span>
          </button>
        )}
        {hasAiBranches && (
          <button
            type="button"
            onClick={() => setActiveTab('ai')}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-[#B45309] text-white border-[#B45309]'
                : 'bg-white text-[#92400E] border-[#F3DFC1] hover:border-[#B45309]'
            }`}
          >
            <Sparkles className="w-3 h-3" />
            <span>本轮实时解围</span>
          </button>
        )}
        {OFFLINE_AWKWARD_RESCUE_TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                active
                  ? 'bg-[#92400E] text-white border-[#92400E]'
                  : 'bg-white text-[#57534E] border-[#E7DCCB] hover:border-[#B45309] hover:text-[#92400E]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-[#78716C] leading-snug">
        {activeTab === 'refusal' && activeRefusalScenario
          ? `当前「${activeRefusalScenario.label}（${activeRefusalScenario.intensity}）」专属应变策略：${activeRefusalScenario.drillGoal}`
          : activeTab === 'ai' && hasAiBranches
            ? `基于当前「${latestFeedback?.postureCue || '现场状态'}」生成的即时解围分支：`
            : selectedPreset.subtitle}
      </p>

      {/* Branch cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
        {displayOptions.map((opt, idx) => (
          <article
            key={`${activeTab}-${opt.branchLabel}-${idx}`}
            className="rounded-lg border border-[#EEDBC0] bg-white p-2.5 flex flex-col justify-between gap-2"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-[#92400E] inline-flex items-center gap-1">
                  <Compass className="w-3 h-3 text-[#B45309] shrink-0" />
                  {opt.branchLabel}
                </span>
                <span className="text-[10px] text-[#78716C] truncate">{opt.situation}</span>
              </div>

              <div className="rounded-md bg-[#FFF8ED] border border-[#F5E1BE] px-2 py-1 text-[11px] text-[#9A3412] leading-snug">
                <span className="font-semibold">肢体动作：</span>
                {opt.postureTip}
              </div>

              <button
                type="button"
                onClick={() => onFillInput(opt.line)}
                disabled={disabled}
                className="block w-full text-left text-xs text-[#111827] leading-relaxed hover:text-[#92400E] transition-colors cursor-pointer disabled:opacity-50"
              >
                “{opt.line}”
              </button>

              <p className="text-[11px] text-[#64748B] leading-snug">{opt.whyItWorks}</p>
            </div>

            <div className="pt-1.5 border-t border-[#F4ECE1] flex items-center justify-end gap-1.5">
              <button
                type="button"
                onClick={() => onFillInput(opt.line)}
                disabled={disabled}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#B45309] hover:text-[#92400E] disabled:opacity-45 rounded-md transition-colors cursor-pointer"
              >
                <PenLine className="w-3 h-3" />
                <span>填入微调</span>
              </button>
              <button
                type="button"
                onClick={() => onSendDirect(opt.line)}
                disabled={disabled}
                className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-white bg-[#B45309] hover:bg-[#92400E] disabled:bg-[#94A3B8] rounded-md transition-colors cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>直接说出</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

interface OfflineEnvironmentObserveDrawerProps {
  result: OfflineEnvironmentObserveResult | null;
  isLoading: boolean;
  error: string | null;
  disabled?: boolean;
  onClose: () => void;
  onRefresh: () => void;
  onSwitchToFastEngine: () => void;
  onFillInput: (text: string) => void;
  onSendDirect: (text: string) => void;
}

function renderEnvElementIcon(elementType: string, idx: number) {
  if (/人|队|众|桌/.test(elementType)) {
    return <Users className="w-3.5 h-3.5 text-[#047857] shrink-0" />;
  }
  if (/cos|装|角|屏|扮/i.test(elementType)) {
    return <Sparkles className="w-3.5 h-3.5 text-[#047857] shrink-0" />;
  }
  if (/摊|架|店|周|展|道具/.test(elementType)) {
    return <Store className="w-3.5 h-3.5 text-[#047857] shrink-0" />;
  }
  if (idx === 0) return <Users className="w-3.5 h-3.5 text-[#047857] shrink-0" />;
  if (idx === 1) return <Sparkles className="w-3.5 h-3.5 text-[#047857] shrink-0" />;
  return <Store className="w-3.5 h-3.5 text-[#047857] shrink-0" />;
}

export function OfflineEnvironmentObserveDrawer({
  result,
  isLoading,
  error,
  disabled,
  onClose,
  onRefresh,
  onSwitchToFastEngine,
  onFillInput,
  onSendDirect,
}: OfflineEnvironmentObserveDrawerProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const hooks = result?.hooks ?? [];
  const safeIdx = selectedIdx < hooks.length ? selectedIdx : 0;
  const activeHook = hooks[safeIdx] ?? null;

  useEffect(() => {
    setSelectedIdx(0);
  }, [result]);

  return (
    <div className="absolute inset-x-0 bottom-0 z-20 px-3.5 py-3 md:px-5 md:py-3.5 bg-white border-t border-[#C6ECE0] shadow-[0_-12px_30px_rgba(15,23,42,0.12)] space-y-2.5 max-h-[84%] overflow-y-auto">
      {/* Slim Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex items-center gap-1.5 text-xs">
          <ScanEye className="w-4 h-4 text-[#047857] shrink-0" />
          <span className="font-semibold text-[#065F46] whitespace-nowrap shrink-0">
            观察环境 · 选一个切入点
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading || disabled}
            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#065F46] hover:bg-[#ECFDF5] rounded-md transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3 h-3 ${isLoading ? 'animate-spin' : ''}`} />
            <span>换一批</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center justify-center w-7 h-7 text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] rounded-md transition-colors shrink-0 cursor-pointer"
            aria-label="收起环境观察面板"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {isLoading && (
        <div className="py-5 flex items-center justify-center gap-2 text-xs text-[#065F46]">
          <Loader2 className="w-4 h-4 animate-spin text-[#059669]" />
          <span>正在环顾现场环境，生成 3 个外部话题引子...</span>
        </div>
      )}

      {!isLoading && error && (
        <div className="rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#991B1B]">
          <div className="flex items-center gap-1.5 min-w-0">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onRefresh}
              className="px-2.5 py-1 text-[11px] font-medium bg-white border border-[#FCA5A5] hover:bg-[#FEE2E2] rounded-md cursor-pointer"
            >
              重试
            </button>
            <button
              type="button"
              onClick={onSwitchToFastEngine}
              className="px-2.5 py-1 text-[11px] font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-md cursor-pointer"
            >
              换备用通道
            </button>
          </div>
        </div>
      )}

      {!isLoading && !error && result && activeHook && (
        <div className="space-y-2.5">
          {/* 1-line Quiet Scene Context */}
          {result.sceneSnapshot && (
            <p className="text-[11px] text-[#64748B] leading-snug line-clamp-2">
              {result.sceneSnapshot}
            </p>
          )}

          {/* Clean Segmented 3-Topic Picker (Zero Card Overload) */}
          <div className="flex items-center gap-1 p-1 bg-[#F1F5F3] rounded-lg overflow-x-auto no-scrollbar">
            {hooks.map((hook, idx) => {
              const isSelected = idx === safeIdx;
              return (
                <button
                  key={`${hook.elementType}-${idx}`}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`flex-1 min-w-[96px] inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#065F46] shadow-2xs'
                      : 'text-[#526071] hover:text-[#111827]'
                  }`}
                >
                  {renderEnvElementIcon(hook.elementType, idx)}
                  <span className="truncate">
                    0{idx + 1} {hook.elementType}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Single-Focus Active Hook Card */}
          <div className="rounded-xl border border-[#DCEEE7] bg-[#FAFDFB] p-3 space-y-2">
            <p className="text-xs text-[#475569] leading-snug">
              <span className="font-medium text-[#065F46]">眼前细节：</span>
              {activeHook.observationDetail}
            </p>

            <button
              type="button"
              onClick={() => onFillInput(activeHook.topicPrompt)}
              disabled={disabled}
              className="block w-full text-left text-[13px] md:text-sm font-medium text-[#111827] leading-relaxed hover:text-[#047857] transition-colors cursor-pointer disabled:opacity-50"
            >
              “{activeHook.topicPrompt}”
            </button>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6F2EC]">
              <p className="text-[11px] text-[#526071] leading-snug flex-1 min-w-[180px]">
                <span className="font-medium text-[#047857]">动作：</span>
                {activeHook.bodyLanguageCue}
              </p>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onFillInput(activeHook.topicPrompt)}
                  disabled={disabled}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#344054] bg-white border border-[#D0D5DD] hover:border-[#059669] hover:text-[#047857] disabled:opacity-45 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <PenLine className="w-3.5 h-3.5" />
                  <span>填入修改</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSendDirect(activeHook.topicPrompt)}
                  disabled={disabled}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#047857] hover:bg-[#065F46] disabled:bg-[#94A3B8] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>直接借此破冰</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export interface StageComposerPlaceholderParams {
  stageId: TrainingStageId;
  personaName: string;
  userGender: UserGender;
  primaryGame: string;
  offlineApproachPhase: OfflineApproachPhaseId;
  scriptId?: string | null;
  contextText?: string;
  userTurnCount: number;
  isMobileViewport: boolean;
  isVoiceComposerMode: boolean;
  hasBusyPause: boolean;
  replyTargetPreview?: string | null;
  activeTwistTitle?: string | null;
}

export function getStageComposerPlaceholder(params: StageComposerPlaceholderParams): string {
  const {
    stageId,
    personaName,
    userGender,
    primaryGame,
    offlineApproachPhase,
    scriptId,
    contextText,
    userTurnCount,
    isMobileViewport,
    isVoiceComposerMode,
    hasBusyPause,
    replyTargetPreview,
    activeTwistTitle,
  } = params;

  if (replyTargetPreview) {
    const clipped =
      replyTargetPreview.length > 14 ? `${replyTargetPreview.slice(0, 14)}…` : replyTargetPreview;
    return `针对「${clipped}」回复 ${personaName}...`;
  }

  if (activeTwistTitle) {
    if (stageId === 'stranger_approach') {
      return isMobileViewport
        ? `应对突发「${activeTwistTitle}」，先稳住距离...`
        : `面对突发「${activeTwistTitle}」，保持一臂安全距离自然应对...`;
    }
    return `面对突发「${activeTwistTitle}」，回复 ${personaName}...`;
  }

  if (stageId !== 'stranger_approach' && isVoiceComposerMode) {
    return `输入准备发给 ${personaName} 的模拟语音...`;
  }

  if (stageId !== 'stranger_approach' && hasBusyPause) {
    return `${personaName} 暂时在忙，可静候或轻声追问...`;
  }

  if (stageId === 'stranger_approach') {
    const venue = detectVenueKey(scriptId, contextText);
    if (offlineApproachPhase === 'exit') {
      return isMobileViewport
        ? '聊热可低压力留联，遇冷则微笑礼貌撤离...'
        : '聊热可低压力提议互加，遇冷则微笑礼貌道别，练一次清爽收尾...';
    }
    if (offlineApproachPhase === 'initiate') {
      if (userGender === 'female') {
        return isMobileViewport
          ? `顺着 ${personaName} 的话自然回应，或反问同好...`
          : `根据 ${personaName} 的礼貌程度自然接话，或抛一个轻松的同好反问...`;
      }
      return isMobileViewport
        ? `借刚观察到的现场细节，对 ${personaName} 轻声开口...`
        : `结合刚观察到的现场细节，对 ${personaName} 轻声说出第一句（留足退路）...`;
    }

    if (venue === 'expo_queue') {
      return isMobileViewport
        ? '尝试借大屏幕画面或排队进度自然吐槽破冰...'
        : '尝试借大屏幕演示画面或排队进度自然吐槽，先破冰不急着自我介绍...';
    }
    if (venue === 'hobby_popup') {
      return isMobileViewport
        ? '安静空间压低音量，聊聊眼前周边或画册...'
        : '安静空间先压低音量，尝试围绕眼前货架周边或设定集封面轻声搭话...';
    }
    if (venue === 'party_gathering') {
      return isMobileViewport
        ? '试试借桌游规则卡或包上挂件轻松暖场...'
        : '试试借手里的桌游规则卡、饮品或包上挂件，轻松暖场帮彼此降压...';
    }
    return isMobileViewport
      ? '尝试观察周围的人群装扮、Cosplay 或摊位开口...'
      : '尝试观察周围的人群装扮、Cosplay 特征或漫展摊位，找一个外部细节自然破冰...';
  }

  const game = primaryGame || '共同爱好';
  switch (stageId) {
    case 'icebreaker':
      if (userTurnCount === 0) {
        return isMobileViewport
          ? `借《${game}》趣事切入，给 ${personaName} 轻松开场...`
          : `借《${game}》近期趣事或共同兴趣切入，给 ${personaName} 一个轻松好接的开场...`;
      }
      return isMobileViewport
        ? `顺着 ${personaName} 聊的细节延伸，不查户口...`
        : `顺着 ${personaName} 刚聊到的具体细节自然延伸，轻松互动不查户口...`;
    case 'shared_interest':
      return isMobileViewport
        ? '分享真实体验或小情绪，把话题延展到日常...'
        : '分享一点真实体验或情绪共鸣，顺势把话题从游戏同好延展到生活日常...';
    case 'playful_spark':
      return isMobileViewport
        ? `用轻松调侃或真诚欣赏回应 ${personaName}...`
        : `试着用轻松调侃或带点欣赏的口吻回应 ${personaName}，保持松弛推拉感...`;
    case 'offline_date':
      return isMobileViewport
        ? '给出具体低压力邀约（如时间/地点二选一）...'
        : '结合彼此都喜欢的主题给出具体低压力邀约（时间/地点二选一更好答应）...';
    case 'long_term_commitment':
      return isMobileViewport
        ? '坦诚聊聊相处节奏、生活习惯或未来想法...'
        : '坦诚聊聊彼此的相处节奏、生活习惯或未来规划，兼顾真诚与倾听...';
    default:
      return `回复 ${personaName}...`;
  }
}

interface Stage0EnvOnboardingOverlayProps {
  isOpen: boolean;
  venueLabel?: string;
  personaName: string;
  userGender: UserGender;
  onTryNow: () => void;
  onDismiss: () => void;
}

interface SpotlightRect {
  top: number;
  left: number;
  width: number;
  height: number;
}

function findVisibleEnvObserveButton(): HTMLElement | null {
  if (typeof document === 'undefined') return null;
  const preferredSelectors = [
    '[data-stage0-env-btn="mobile"]',
    '[data-stage0-env-btn="desktop"]',
    '[data-stage0-env-btn="flowbar"]',
  ];
  for (const selector of preferredSelectors) {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return el;
    }
  }
  return null;
}

export function Stage0EnvOnboardingOverlay({
  isOpen,
  venueLabel,
  personaName,
  userGender,
  onTryNow,
  onDismiss,
}: Stage0EnvOnboardingOverlayProps) {
  const [targetRect, setTargetRect] = useState<SpotlightRect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 800,
  });
  const bubbleRef = useRef<HTMLDivElement | null>(null);
  const [bubbleHeight, setBubbleHeight] = useState<number>(280);

  const measureTarget = useCallback(() => {
    if (typeof window === 'undefined') return;
    setViewport({
      w: window.visualViewport?.width ?? window.innerWidth,
      h: window.visualViewport?.height ?? window.innerHeight,
    });
    const el = findVisibleEnvObserveButton();
    if (!el) {
      setTargetRect(null);
      return;
    }
    const rect = el.getBoundingClientRect();
    setTargetRect({
      top: rect.top,
      left: rect.left,
      width: rect.width,
      height: rect.height,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const el = findVisibleEnvObserveButton();
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    }
    const raf1 = window.requestAnimationFrame(measureTarget);
    const timer = window.setTimeout(measureTarget, 220);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss();
      }
    };

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);
    window.visualViewport?.addEventListener('resize', measureTarget);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.cancelAnimationFrame(raf1);
      window.clearTimeout(timer);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
      window.visualViewport?.removeEventListener('resize', measureTarget);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, measureTarget, onDismiss]);

  useLayoutEffect(() => {
    if (!isOpen || !bubbleRef.current) return;
    const nextHeight = bubbleRef.current.getBoundingClientRect().height;
    if (nextHeight > 0) {
      setBubbleHeight(nextHeight);
    }
  }, [isOpen, targetRect, viewport.w]);

  if (!isOpen || typeof document === 'undefined') return null;

  const pad = 5;
  const hole = targetRect
    ? {
        top: Math.max(4, targetRect.top - pad),
        left: Math.max(4, targetRect.left - pad),
        width: targetRect.width + pad * 2,
        height: targetRect.height + pad * 2,
      }
    : null;
  const holeRight = hole ? hole.left + hole.width : 0;
  const holeBottom = hole ? hole.top + hole.height : 0;

  const bubbleWidth = Math.min(360, Math.max(280, viewport.w - 24));
  const targetCenterX = hole ? hole.left + hole.width / 2 : viewport.w / 2;
  const bubbleLeft = Math.min(
    Math.max(12, targetCenterX - bubbleWidth / 2),
    Math.max(12, viewport.w - bubbleWidth - 12)
  );

  const spaceAbove = hole ? hole.top - 16 : 0;
  const placeAbove = hole ? spaceAbove >= bubbleHeight + 12 || hole.top > viewport.h * 0.48 : false;
  const bubbleTop = hole
    ? placeAbove
      ? Math.max(12, hole.top - bubbleHeight - 14)
      : Math.min(viewport.h - bubbleHeight - 12, holeBottom + 14)
    : Math.max(24, (viewport.h - bubbleHeight) / 2);

  const arrowLeft = hole
    ? Math.min(Math.max(20, targetCenterX - bubbleLeft - 7), bubbleWidth - 34)
    : bubbleWidth / 2 - 7;

  return createPortal(
    <div
      role="dialog"
      aria-modal="false"
      aria-label="Stage 00 环境观察新手引导"
      className="fixed inset-0 z-50 pointer-events-none"
    >
      {/* 4-strip scrim keeps the spotlighted 「观察环境」 button unobstructed and directly clickable */}
      {hole ? (
        <>
          <div
            onClick={onDismiss}
            className="fixed left-0 right-0 top-0 bg-[#0F172A]/48 backdrop-blur-[1px] pointer-events-auto cursor-pointer"
            style={{ height: `${hole.top}px` }}
          />
          <div
            onClick={onDismiss}
            className="fixed left-0 bg-[#0F172A]/48 backdrop-blur-[1px] pointer-events-auto cursor-pointer"
            style={{
              top: `${hole.top}px`,
              width: `${hole.left}px`,
              height: `${hole.height}px`,
            }}
          />
          <div
            onClick={onDismiss}
            className="fixed right-0 bg-[#0F172A]/48 backdrop-blur-[1px] pointer-events-auto cursor-pointer"
            style={{
              top: `${hole.top}px`,
              left: `${holeRight}px`,
              height: `${hole.height}px`,
            }}
          />
          <div
            onClick={onDismiss}
            className="fixed left-0 right-0 bottom-0 bg-[#0F172A]/48 backdrop-blur-[1px] pointer-events-auto cursor-pointer"
            style={{ top: `${holeBottom}px` }}
          />

          {/* Highlighted aperture frame around the 「观察环境」 button */}
          <div
            aria-hidden="true"
            className="fixed rounded-xl border-2 border-[#10B981] shadow-[0_0_0_4px_rgba(16,185,129,0.28)] pointer-events-none transition-all duration-200"
            style={{
              top: `${hole.top}px`,
              left: `${hole.left}px`,
              width: `${hole.width}px`,
              height: `${hole.height}px`,
            }}
          />
        </>
      ) : (
        <div
          onClick={onDismiss}
          className="fixed inset-0 bg-[#0F172A]/48 backdrop-blur-[1px] pointer-events-auto cursor-pointer"
        />
      )}

      {/* Highlighted Coachmark UI Bubble */}
      <div
        ref={bubbleRef}
        className="stage0-coachmark-pop fixed pointer-events-auto rounded-2xl bg-white border border-[#A7F3D0] shadow-[0_18px_40px_rgba(15,23,42,0.22)] p-4 text-left space-y-3"
        style={{
          top: `${bubbleTop}px`,
          left: `${bubbleLeft}px`,
          width: `${bubbleWidth}px`,
        }}
      >
        {hole && (
          <div
            aria-hidden="true"
            className={`absolute w-3.5 h-3.5 bg-white border-[#A7F3D0] rotate-45 ${
              placeAbove ? '-bottom-[8px] border-r border-b' : '-top-[8px] border-l border-t'
            }`}
            style={{ left: `${arrowLeft}px` }}
          />
        )}

        <div className="flex items-start justify-between gap-2">
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#047857]">
              <ScanEye className="w-3.5 h-3.5 shrink-0" />
              <span>Stage 00 · 破冰认知引导</span>
              {venueLabel && (
                <>
                  <span aria-hidden="true" className="text-[#94A3B8]">
                    ·
                  </span>
                  <span className="text-[#475569] font-medium truncate">{venueLabel}</span>
                </>
              )}
            </div>
            <h3 className="text-[15px] font-semibold text-[#111827] leading-snug">
              先从客观环境取材，再自然开口
            </h3>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            className="inline-flex items-center justify-center w-7 h-7 rounded-lg text-[#64748B] hover:text-[#111827] hover:bg-[#F1F5F9] transition-colors shrink-0 cursor-pointer"
            aria-label="关闭新手引导"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#475569] leading-relaxed">
          {userGender === 'male'
            ? `面对素不相识的 ${personaName}，直接查户口或生硬搭讪容易触发高戒备。先点高亮的「观察环境」，让眼前共享细节帮你零压力破冰：`
            : `在漫展或线下陌生场域里，先点击高亮的「观察环境」，从共享细节中挑一个轻松切入点，能迅速建立舒适节奏：`}
        </p>

        <div className="space-y-2 border-t border-[#E6F4EE] pt-2.5 text-xs">
          <div className="flex items-start gap-2">
            <span className="font-mono-num text-[11px] font-semibold text-[#059669] mt-0.5 shrink-0">
              01
            </span>
            <p className="text-[#334155] leading-snug">
              <strong className="font-semibold text-[#111827]">现场人群：</strong>
              借排队时长、逛展节奏或现场趣事轻声吐槽，零审视压力。
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-mono-num text-[11px] font-semibold text-[#059669] mt-0.5 shrink-0">
              02
            </span>
            <p className="text-[#334155] leading-snug">
              <strong className="font-semibold text-[#111827]">Cosplay 特征：</strong>
              聚焦角色还原度、道具与痛包细节打开同好话题，不盯人脸评价外貌。
            </p>
          </div>
          <div className="flex items-start gap-2">
            <span className="font-mono-num text-[11px] font-semibold text-[#059669] mt-0.5 shrink-0">
              03
            </span>
            <p className="text-[#334155] leading-snug">
              <strong className="font-semibold text-[#111827]">漫展摊位：</strong>
              把注意力放在眼前的谷子陈列或场刊上，随时给对方留足安全退路。
            </p>
          </div>
        </div>

        <div className="pt-1 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onDismiss}
            className="px-2.5 py-2 text-xs font-medium text-[#64748B] hover:text-[#111827] transition-colors cursor-pointer whitespace-nowrap"
          >
            稍后自己试
          </button>
          <button
            type="button"
            onClick={onTryNow}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#047857] hover:bg-[#065F46] active:bg-[#064E3B] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <ScanEye className="w-3.5 h-3.5 shrink-0" />
            <span>立即体验「观察环境」</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
