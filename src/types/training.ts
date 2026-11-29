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

export interface ChatMessage {
  id: string;
  role: 'user' | 'persona' | 'system';
  text: string;
  timestamp: string;
  sentAtMs?: number;
  innerThought?: string;
  moodLabel?: string;
  affinityDelta?: number;
  coachAnalysis?: CoachAnalysis;
  twistEvent?: RandomEventTwist;
}

export interface WebIntelSource {
  title: string;
  uri: string;
}

export interface WebIntelItem {
  id: string;
  topic: string;
  category: '游戏同好热点' | '高情商沟通趋势' | '约会场景灵感' | '长期婚恋洞察' | '自定义研习';
  summary: string;
  keyTakeaways: string[];
  conversationHooks: string[];
  avoidMistakes: string[];
  sources: WebIntelSource[];
  learnedAt: string;
  enabledInTraining: boolean;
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
  unlockedAt: Record<string, string>;
  equippedTitleId: string | null;
}

export type AchievementTier = 'bronze' | 'cobalt' | 'emerald' | 'gold' | 'amethyst';
export type AchievementCategory =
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
  | 'star';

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
  | 'perfect_cadence';

export type DynamicBadgeVisualTheme =
  | 'aurora'
  | 'solar'
  | 'glacier'
  | 'crimson'
  | 'astral'
  | 'emerald';

export type DynamicBadgeCategory = '极高好感' | '连续互惠' | '双绝复合';

export interface DynamicBadgeSessionSnapshot {
  personaName: string;
  personaDifficulty?: Persona['difficulty'];
  stageName: string;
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


