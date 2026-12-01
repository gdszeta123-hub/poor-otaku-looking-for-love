export type ApiEngineId =
  | 'auto'
  | 'deepseek-flash'
  | 'deepseek-v4-pro'
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'openai-compat';

export interface EngineOptionInfo {
  id: ApiEngineId;
  label: string;
  modelName: string;
  description: string;
  available: boolean;
  supportsWebSearch: boolean;
  supportsVideoGeneration?: boolean;
  videoCapabilityNote?: string;
  setupHint?: string;
}

export type CompatProviderPresetId =
  | 'env'
  | 'openai'
  | 'anthropic'
  | 'doubao';

export interface CompatProviderPreset {
  id: CompatProviderPresetId;
  label: string;
  baseUrl: string;
  recommendedModels: string[];
  description: string;
}

export interface RuntimeApiConfig {
  defaultEngine: ApiEngineId;
  deepseekFlashModel: string;
  deepseekProModel: string;
  compatProviderId: CompatProviderPresetId;
  compatModel: string;
  requestTimeoutMs: number;
  maxRetries: number;
  enableAutoFailover: boolean;
}

export interface ServerSecretStatus {
  geminiKeyConfigured: boolean;
  deepseekKeyConfigured: boolean;
  deepseekBaseUrlHost: string;
  openaiCompatKeyConfigured: boolean;
  openaiCompatEnvBaseUrlHost: string | null;
  openaiCompatEnvModel: string | null;
}

export interface EngineTestResult {
  ok: boolean;
  engineId: ApiEngineId;
  usedModel?: string;
  latencyMs: number;
  message: string;
  testedAt: string;
  keyValid?: boolean;
  modelReachable?: boolean;
  isDraftTest?: boolean;
}

export type ModelCatalogTarget = 'deepseek' | 'gemini' | 'openai' | 'anthropic' | 'doubao' | 'env';

export interface LiveModelItem {
  id: string;
  label: string;
  contextLength?: number;
  createdAt?: string;
  tag?: string;
}

export interface LiveModelCatalogResult {
  provider: ModelCatalogTarget;
  models: LiveModelItem[];
  source: 'provider_api' | 'openrouter_live' | 'web_search_live' | 'fallback';
  sourceLabel: string;
  fetchedAt: string;
  cached?: boolean;
}

export type UserGender = 'male' | 'female';

export type ToneStyleId =
  | 'default'
  | 'humorous'
  | 'sincere'
  | 'enthusiastic'
  | 'aloof';

export interface ToneStyleOption {
  id: ToneStyleId;
  label: string;
  shortDesc: string;
  promptDirective: string;
}

export type RelationshipGoal =
  | 'natural_chat'
  | 'gamer_girlfriend'
  | 'serious_marriage';

export type TrainingStageId =
  | 'stranger_approach'
  | 'icebreaker'
  | 'shared_interest'
  | 'playful_spark'
  | 'offline_date'
  | 'long_term_commitment';

export interface UserProfile {
  gender: UserGender;
  nickname: string;
  age: number;
  city: string;
  occupation: string;
  mbti: string;
  selfScore: number; // 0-100 subjective baseline per goutoujunshi SKILL.md
  favoriteGames: string[];
  otherHobbies: string[];
  gamingHoursPerWeek: string;
  socialTraits: string[];
  painPoints: string[];
  idealPartnerTraits: string;
  relationshipGoal: RelationshipGoal;
  additionalBackground: string;
}

export interface ProfileDiagnosis {
  empathyOpening: string;
  coreStrengths: string[];
  keyBlindSpots: string[];
  matchedArchetypes: {
    title: string;
    reason: string;
    whereToMeet: string;
  }[];
  trainingRoadmap: {
    phase: string;
    focus: string;
    actionItem: string;
  }[];
  goutoujunshiPrinciples: string[];
  generatedAt: string;
}

export type HobbyKnowledgeModeType =
  | '单机/非对抗'
  | '双人/多人合作'
  | '竞技对战/排位'
  | 'MMO/大型多人'
  | '抽卡/开放世界/二游'
  | '派对/推理/桌游'
  | '生活兴趣';

export interface HobbyKnowledgeEntry {
  canonicalName: string;
  aliases: string[];
  category: 'game' | 'hobby';
  modeType: HobbyKnowledgeModeType;
  coreConcept: string;
  playerSlang: string[];
  verifiedFacts: string;
  avoidMistakes: string;
  source: 'builtin' | 'web_synced';
  sources?: WebIntelSource[];
  updatedAt?: string;
}

export interface HobbyKnowledgeSyncResult {
  entries: HobbyKnowledgeEntry[];
  newlySynced: string[];
  alreadyCovered: string[];
  failedTopics: string[];
  usedModel?: string;
  fallbackTriggered?: boolean;
}

export type PersonalityTraitId =
  | 'tsundere'
  | 'yujie'
  | 'socially_anxious'
  | 'esports_straight'
  | 'warm_healer'
  | 'witty_banter'
  | 'slow_burn'
  | 'sunshine_extrovert'
  | 'rational_geek'
  | 'clingy_soft';

export type TraitFeedbackPolarity = 'resonated' | 'neutral' | 'clashed';

export interface TraitTriggerFeedback {
  traitId: PersonalityTraitId;
  traitLabel: string;
  polarity: TraitFeedbackPolarity;
  alignmentScore: number; // 0-100 用户语气与性格标签的配合度
  triggerTitle: string; // 如：傲娇破防 · 口硬心软
  feedbackEffect: string; // 本轮触发的特定交互反馈说明
  userToneRead: string; // 判定出的用户对话语气
  bonusAffinityDelta?: number; // 标签属性带来的好感修正参考（-3 ~ +3）
}

export interface Persona {
  id: string;
  gender?: UserGender; // Persona's own gender ('female' for male edition, 'male' for female edition)
  name: string;
  age: number;
  city: string;
  occupation: string;
  mbti: string;
  avatarUrl: string;
  favoriteGames: string[];
  otherInterests: string[];
  personalitySummary: string;
  communicationStyle: string;
  turnOns: string[];
  turnOffs: string[];
  relationshipExpectation: string;
  difficulty: '温和友好' | '中等真实' | '高门槛慢热';
  personalityTraits?: PersonalityTraitId[];
  defaultOpenings: Record<TrainingStageId, { context: string; firstMessage: string }>;
  isCustom?: boolean;
}

export interface StageMindsetItem {
  title: string;
  tip: string;
}

export interface TrainingStage {
  id: TrainingStageId;
  order: number;
  name: string;
  shortName: string;
  journeyLabel: string;
  journeyPhaseLabel: string;
  objective: string;
  goutoujunshiFocus: string;
  coreMindsets: StageMindsetItem[];
  avoidTrap: string;
  nextStageSignal: string;
  recommendedSkillFiles: string[];
}

export interface ReplyOption {
  style: '稳健' | '会撩' | '推进';
  text: string;
  whyItWorks: string;
  riskAndBranch: string;
}

export interface SmartIcebreakerSuggestion {
  angleLabel: string;
  gameHook: string;
  text: string;
  whyItFits: string;
  citedIntelTopic?: string;
  bodyLanguageTip?: string;
}

export interface SmartIcebreakerResult {
  suggestions: SmartIcebreakerSuggestion[];
  matchedGames: string[];
  usedIntelTopics: string[];
  usedModel?: string;
  fallbackTriggered?: boolean;
}

export interface CoachDimensionScores {
  humor: number; // 幽默感 0-100
  empathy: number; // 共情力 0-100
  topicContinuity: number; // 话题延续度 0-100
  attraction: number; // 吸引力 0-100
  sincerity: number; // 诚恳度 0-100
}

export interface CoachAnalysis {
  empathyCheck: string; // 先接住情绪
  highlight: string; // 做得好的具体点
  mainFix: string; // 最值得改的一个卡点
  factsVsAssumptions: {
    knownFacts: string[];
    reasonableInference: string[];
    keyUnknowns: string[];
  };
  reciprocitySignal: '积极互惠' | '平稳试探' | '礼貌降温' | '触发边界';
  dimensionScores: CoachDimensionScores;
  betterReplyOptions: ReplyOption[];
  nextWindowAdvice: string;
  citedSkillDocs: string[];
  citedIntelTopics: string[];
}

export interface RandomEventTwist {
  id: string;
  title: string;
  category: '情绪考验' | '节奏变化' | '试探推拉' | '窗口机会' | '现实分歧';
  description: string;
  challengeGoal: string;
}

export interface ScenarioScript {
  id: string;
  title: string;
  shortTitle: string;
  location: string;
  atmosphere: string;
  recommendedStageId: TrainingStageId;
  summary: string;
  coachingTip: string;
  contextTemplate: string;
  openingMessageTemplate: string;
  initialMood: string;
}

export interface ChatSticker {
  id: string;
  emoji: string;
  label: string;
  tone: string;
}

export interface ChatVoiceNote {
  durationSec: number;
  transcript: string;
  waveform: number[];
  played?: boolean;
}

export interface ChatReplyReference {
  messageId: string;
  senderName: string;
  textPreview: string;
}

export type MessageDeliveryStatus = 'sent' | 'read' | 'busy_later';

export type PersonaReplyDelayStyle = 'instant' | 'normal' | 'busy_pause';

export type OfflineDistanceSignal = 'open' | 'cautious' | 'retreating';

export type OfflineApproachPhaseId = 'observe' | 'initiate' | 'exit';

export type OfflineRefusalScenarioId =
  | 'none'
  | 'polite_decline'
  | 'cold_ignore'
  | 'busy_brusque'
  | 'guarded_skeptical'
  | 'companion_interrupt'
  | 'intense_hostile';

export interface OfflineRefusalScenario {
  id: Exclude<OfflineRefusalScenarioId, 'none'>;
  label: string;
  shortLabel: string;
  intensity: '轻度' | '中度' | '高压';
  summary: string;
  reactionPattern: string;
  drillGoal: string;
  avoidPitfalls: string[];
  coachingFocus: string;
  initialMoodLabel: string;
  initialDistanceSignal: OfflineDistanceSignal;
  initialSocialComfort: number;
  initialAffinity: number;
  recoveryOptions: AwkwardRecoveryOption[];
}

export type FrustrationResistanceTier =
  | 'adaptive_base'
  | 'elevated'
  | 'high_pressure'
  | 'extreme_gauntlet';

export interface FrustrationResistanceProfile {
  coefficient: number; // 0.85 - 1.85 动态抗挫折强度难度系数
  tier: FrustrationResistanceTier;
  tierLabel: string;
  sampleDebriefCount: number;
  approachDebriefCount: number;
  avgCompositeScore: number | null;
  avgComposureScore: number | null;
  weakSpotPatterns: string[];
  extremeModifiers: string[];
  rationale: string;
}

export interface AwkwardRecoveryOption {
  branchLabel: string;
  situation: string;
  postureTip: string;
  line: string;
  whyItWorks: string;
}

export interface OfflineBodyLanguageFeedback {
  postureCue: string;
  distanceSignal: OfflineDistanceSignal;
  socialComfort: number;
  suggestedBodyCue: string;
  awkwardRecoveryOptions?: AwkwardRecoveryOption[];
}

export interface OfflineEnvironmentHook {
  elementType: string;
  observationDetail: string;
  topicPrompt: string;
  bodyLanguageCue: string;
  whyItWorks: string;
}

export interface OfflineEnvironmentObserveResult {
  sceneSnapshot: string;
  hooks: OfflineEnvironmentHook[];
  usedModel?: string;
  fallbackTriggered?: boolean;
}

export interface MaleOfflineApproachProfile {
  primaryTraitId: PersonalityTraitId;
  primaryTraitLabel: string;
  initialResistance: number; // 0-100 初始抗拒度
  resistanceLevelLabel: '高防备' | '中度戒备' | '礼貌观望';
  initialDistanceSignal: OfflineDistanceSignal;
  initialAffinity: number;
  initialMoodLabel: string;
  stateObservation: string;
  openingInductionTitle: string;
  openingInductionPrompt: string;
  recommendedOpenerLine: string;
  avoidPitfall: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'persona' | 'system';
  text: string;
  timestamp: string;
  sentAtMs?: number;
  messageType?: 'text' | 'sticker' | 'voice';
  sticker?: ChatSticker;
  voiceNote?: ChatVoiceNote;
  replyTo?: ChatReplyReference;
  deliveryStatus?: MessageDeliveryStatus;
  isRecalledNotice?: boolean;
  isBurstContinuation?: boolean;
  isSceneObservation?: boolean;
  innerThought?: string;
  moodLabel?: string;
  affinityDelta?: number;
  traitFeedback?: TraitTriggerFeedback;
  offlineBodyLanguage?: OfflineBodyLanguageFeedback;
  coachAnalysis?: CoachAnalysis;
  twistEvent?: RandomEventTwist;
}

export interface ConversationRollingSummary {
  summaryText: string;
  keyFacts: string[];
  emotionalArc: string;
  openThreads: string[];
  avoidNotes: string[];
  summarizedMessageCount: number;
  summarizedTurnCount: number;
  lastSummarizedMessageId: string;
  updatedAt: string;
  usedModel?: string;
}

export interface WebIntelSource {
  title: string;
  uri: string;
}

export type WebIntelCategory =
  | '游戏同好热点'
  | '高情商沟通趋势'
  | '约会场景灵感'
  | '长期婚恋洞察'
  | '自定义研习';

export interface PresetIntelTopic {
  id: string;
  label: string;
  focusHint: string;
  category: Exclude<WebIntelCategory, '自定义研习'>;
  query: string;
}

export interface WebIntelItem {
  id: string;
  topic: string;
  category: WebIntelCategory;
  presetId?: string;
  sourceQuery?: string;
  summary: string;
  keyTakeaways: string[];
  conversationHooks: string[];
  avoidMistakes: string[];
  sources: WebIntelSource[];
  learnedAt: string;
  enabledInTraining: boolean;
}

export interface WebIntelCurateReport {
  originalCount: number;
  curatedCount: number;
  mergedCount: number;
  prunedCount: number;
  recategorizedCount: number;
  summaryNote: string;
  actions: string[];
  curatedAt: string;
}

export interface SkillDocSummary {
  path: string;
  title: string;
  category: 'core' | 'knowledge' | 'practical';
  excerpt: string;
  sizeBytes: number;
  lineCount: number;
}

export type PracticeNoteCategory = '个人心得' | '心理预测' | '复盘批注';

export interface PracticeNote {
  id: string;
  category: PracticeNoteCategory;
  content: string;
  turnIndex: number;
  linkedMessageText?: string;
  linkedMessageSpeaker?: string;
  createdAt: string;
}

export interface DebriefHighlightItem {
  title: string;
  quote: string;
  whyItWorked: string;
}

export interface DebriefPainPointItem {
  title: string;
  quote: string;
  issueAnalysis: string;
  betterRewrite: string;
}

export interface DebriefActionableTip {
  focusArea: string;
  actionStep: string;
  exampleScript: string;
}

export type DebriefTriggerReason =
  | 'completed_round'
  | 'affinity_breakthrough'
  | 'affinity_crisis'
  | 'manual';

export interface SessionDebrief {
  id: string;
  personaName: string;
  stageName: string;
  scenarioTitle?: string;
  initialAffinity?: number;
  finalAffinity: number;
  turnsCount: number;
  overallVerdict: string;
  conversationArcSummary?: string;
  highlights?: DebriefHighlightItem[];
  painPoints?: DebriefPainPointItem[];
  actionableAdvice?: DebriefActionableTip[];
  dimensionAverages?: CoachDimensionScores;
  triggerReason?: DebriefTriggerReason;
  topGrowthPoints: string[];
  recurringHabitsToFix: string[];
  nextRecommendedStage: string;
  realLifeHomework: string;
  notes?: PracticeNote[];
  unlockedDynamicBadges?: SessionAwardedDynamicBadge[];
  difficultyBoost?: boolean;
  difficultyCleared?: boolean;
  achievementBonusPoints?: number;
  createdAt: string;
}

export type ChallengeMissionId =
  | 'none'
  | 'defuse_intense_reaction'
  | 'triple_reciprocity_streak'
  | 'zero_boundary_composure'
  | 'affinity_surge_15'
  | 'twist_master_clear';

export type ChallengeMissionStatus = 'idle' | 'in_progress' | 'completed' | 'failed';

export interface ChallengeMission {
  id: Exclude<ChallengeMissionId, 'none'>;
  title: string;
  shortLabel: string;
  tag: string;
  difficultyLabel: '标准' | '进阶' | '高压';
  objective: string;
  passCriteriaText: string;
  rewardPoints: number;
  rewardTitleHint: string;
  aiDirective: string;
  autoTriggerIntenseInApproach?: boolean;
  autoEnsureTwistOnTurn?: number;
}

export interface TrainingMetrics {
  totalTurns: number;
  maxAffinity: number;
  maxSingleTurnDelta: number;
  positiveReciprocityTurns: number;
  currentPositiveStreak: number;
  maxPositiveStreak: number;
  bestDimensionScores: CoachDimensionScores;
  bestBalancedMinScore: number;
  stagesPracticed: TrainingStageId[];
  scriptsPlayed: string[];
  personasPracticed: string[];
  hardModeMaxAffinity: number;
  gendersPracticed: UserGender[];
  twistsHandled: number;
  blindboxPlayed: number;
  difficultyBoostClears?: number;
  difficultyBoostBonusPoints?: number;
  approachTurns?: number;
  approachPositiveTurns?: number;
  approachMaxAffinity?: number;
  approachMaxComfort?: number;
  approachEnvObservedCount?: number;
  refusalScenariosHandled?: string[];
  refusalTurnsHandled?: number;
  refusalMaxCoefficient?: number;
  intenseRefusalCleared?: number;
  challengesCompletedCount?: number;
  completedChallengeIds?: string[];
  intenseReactionDefusedCount?: number;
  challengeBonusPoints?: number;
  unlockedAt: Record<string, string>;
  equippedTitleId: string | null;
}

export type AchievementTier = 'bronze' | 'cobalt' | 'emerald' | 'gold' | 'amethyst';
export type AchievementCategory =
  | '线下搭讪'
  | '起步破冰'
  | '核心能力'
  | '临场博弈'
  | '探索进阶'
  | '长期修成';

export type AchievementIconKey =
  | 'icebreaker'
  | 'compass'
  | 'crown'
  | 'heart'
  | 'smile'
  | 'shield'
  | 'zap'
  | 'clapperboard'
  | 'award'
  | 'book'
  | 'sparkles'
  | 'flame'
  | 'dice'
  | 'users'
  | 'snowflake'
  | 'hexagon'
  | 'repeat'
  | 'trophy'
  | 'star'
  | 'eye'
  | 'footprints';

export interface AchievementProgress {
  current: number;
  target: number;
  unit: string;
  unlocked: boolean;
}

export interface AchievementDefinition {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  requirementText: string;
  category: AchievementCategory;
  tier: AchievementTier;
  tierLabel: string;
  points: number;
  attributeTag: string;
  traitPerk: string;
  iconKey: AchievementIconKey;
  evaluate: (metrics: TrainingMetrics, debriefs: SessionDebrief[]) => AchievementProgress;
}

export interface EvaluatedAchievement extends AchievementDefinition {
  progress: AchievementProgress;
  unlockedAt: string | null;
}

export type DynamicBadgeId =
  | 'resonance_zenith'
  | 'soul_eclipse'
  | 'ice_breaker_surge'
  | 'reciprocity_pulse'
  | 'harmonic_chain'
  | 'perfect_cadence'
  | 'approach_ice_charm'
  | 'refusal_diamond_shield'
  | 'challenge_blaze_breaker';

export type DynamicBadgeVisualTheme =
  | 'aurora'
  | 'solar'
  | 'glacier'
  | 'crimson'
  | 'astral'
  | 'emerald';

export type DynamicBadgeCategory = '极高好感' | '连续互惠' | '双绝复合' | '搭讪实战';

export interface DynamicBadgeSessionSnapshot {
  personaName: string;
  personaDifficulty?: Persona['difficulty'];
  stageName: string;
  stageId?: TrainingStageId;
  refusalScenarioId?: OfflineRefusalScenarioId;
  frustrationCoefficient?: number;
  maxSocialComfort?: number;
  composureAvg?: number;
  boundaryTriggeredCount?: number;
  completedChallengeId?: ChallengeMissionId;
  completedChallengeTitle?: string;
  initialAffinity: number;
  finalAffinity: number;
  peakAffinity: number;
  affinityGain: number;
  maxPositiveStreak: number;
  positiveTurnsCount: number;
  turnsCount: number;
}

export interface DynamicBadgeDefinition {
  id: DynamicBadgeId;
  title: string;
  englishCode: string;
  subtitle: string;
  description: string;
  requirementText: string;
  category: DynamicBadgeCategory;
  theme: DynamicBadgeVisualTheme;
  rarityLabel: string;
  durationHours: number;
  durationLabel: string;
  honorBonus: number;
  accentLabel: string;
  evaluateSession: (snapshot: DynamicBadgeSessionSnapshot) => {
    matched: boolean;
    proofText: string;
  };
}

export interface DynamicBadgeRecord {
  badgeId: DynamicBadgeId;
  unlockedAt: string;
  expiresAt: string;
  earnCount: number;
  lastProofText: string;
  lastContext: {
    personaName: string;
    stageName: string;
    finalAffinity: number;
    affinityGain: number;
    maxPositiveStreak: number;
    turnsCount: number;
  };
}

export interface SessionAwardedDynamicBadge {
  badgeId: DynamicBadgeId;
  title: string;
  rarityLabel: string;
  theme: DynamicBadgeVisualTheme;
  durationHours: number;
  durationLabel: string;
  proofText: string;
  unlockedAt: string;
  expiresAt: string;
  isFirstUnlock: boolean;
  earnCount: number;
}


