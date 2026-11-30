import type { UserGender, UserProfile } from '../types/training';

export const APP_STORAGE_PREFIX = 'tongpin_';
export const PRIVACY_MASK_STORAGE_KEY = 'tongpin_privacy_mask_v1';
export const PRIVACY_WIPED_STORAGE_KEY = 'tongpin_privacy_wiped_v1';
export const DIFFICULTY_BOOST_STORAGE_KEY = 'tongpin_persona_difficulty_boost_v1';
export const SHOW_CHAT_AFFINITY_STORAGE_KEY = 'tongpin_show_chat_affinity_v1';

export const CORE_PRIVACY_STORAGE_KEYS = {
  profile: 'tongpin_user_profile_v1',
  diagnosis: 'tongpin_profile_diagnosis_v1',
  customPersonas: 'tongpin_custom_personas_v1',
  hiddenPresetPersonas: 'tongpin_hidden_preset_personas_v1',
  intel: 'tongpin_web_intel_v1',
  debriefs: 'tongpin_session_debriefs_v1',
  trainingMetrics: 'tongpin_training_metrics_v1',
  dynamicBadges: 'tongpin_dynamic_badges_v1',
  featuredDynamicBadge: 'tongpin_featured_dynamic_badge_v1',
  pinnedSkills: 'tongpin_pinned_skills_v1',
  hobbyKnowledge: 'tongpin_hobby_kb_v1',
  autoLearn: 'tongpin_auto_learn_v1',
  apiEngine: 'tongpin_api_engine_v1',
} as const;

export function createBlankUserProfile(gender: UserGender = 'male'): UserProfile {
  return {
    gender,
    nickname: '',
    age: 0,
    city: '',
    occupation: '',
    mbti: '暂不确定',
    selfScore: 50,
    favoriteGames: [],
    otherHobbies: [],
    gamingHoursPerWeek: '',
    socialTraits: [],
    painPoints: [],
    idealPartnerTraits: '',
    relationshipGoal: 'natural_chat',
    additionalBackground: '',
  };
}

export function isUserProfileNonEmpty(profile: UserProfile): boolean {
  return Boolean(
    profile.nickname.trim() ||
      (typeof profile.age === 'number' && profile.age > 0) ||
      profile.city.trim() ||
      profile.occupation.trim() ||
      profile.favoriteGames.length > 0 ||
      profile.otherHobbies.length > 0 ||
      profile.gamingHoursPerWeek.trim() ||
      profile.socialTraits.length > 0 ||
      profile.painPoints.length > 0 ||
      profile.idealPartnerTraits.trim() ||
      profile.additionalBackground.trim()
  );
}

/**
 * Redact high-risk personal contact/ID identifiers (phones, emails, 18-digit ID cards,
 * explicit WeChat/QQ handles) so they never leak to external AI APIs or exported files.
 */
export function sanitizeTextForPrivacy(input: string): string {
  if (!input) return '';
  return input
    // Mainland China 18-digit ID card numbers
    .replace(/\b[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx]\b/g, '[已脱敏证件号]')
    // Email addresses
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[已脱敏邮箱]')
    // Mainland China mobile numbers (11 digits starting with 13-19)
    .replace(/(?<!\d)1[3-9]\d{9}(?!\d)/g, '[已脱敏手机号]')
    // Explicit WeChat / QQ contact disclosures
    .replace(/(微信(?:号)?|vx|wx|qq(?:号)?)\s*[:：是为]?\s*[A-Za-z0-9_-]{5,20}/gi, '$1：[已脱敏联系方式]');
}

/**
 * Validates that a dynamic external link uses strictly http: or https: scheme,
 * blocking javascript:, data:, vbscript:, and file: URIs from clickable anchors.
 */
export function sanitizeExternalHttpUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Detects common API key / token formats so secrets are never embedded in exports or snapshots.
 */
export function containsSensitiveSecretPattern(value: string): boolean {
  if (!value || typeof value !== 'string') return false;
  return (
    /AIza[0-9A-Za-z_-]{30,}/.test(value) ||
    /\bsk-ant-[A-Za-z0-9_-]{20,}\b/.test(value) ||
    /\bsk-[A-Za-z0-9_-]{24,}\b/.test(value) ||
    /\bghp_[A-Za-z0-9]{30,}\b/.test(value)
  );
}

/**
 * Build an outbound / export-safe copy of UserProfile.
 * - Always strips accidental phone/email/ID/WeChat identifiers from free-text fields.
 * - When `maskIdentity` is true, also masks nickname, city, occupation, and exact age.
 */
export function buildPrivacySafeProfile(
  profile: UserProfile,
  maskIdentity: boolean
): UserProfile {
  const sanitizedBackground = sanitizeTextForPrivacy(profile.additionalBackground || '');
  const sanitizedIdeal = sanitizeTextForPrivacy(profile.idealPartnerTraits || '');

  if (!maskIdentity) {
    return {
      ...profile,
      nickname: sanitizeTextForPrivacy(profile.nickname || ''),
      city: sanitizeTextForPrivacy(profile.city || ''),
      occupation: sanitizeTextForPrivacy(profile.occupation || ''),
      idealPartnerTraits: sanitizedIdeal,
      additionalBackground: sanitizedBackground,
    };
  }

  return {
    ...profile,
    nickname: '匿名学员',
    age: 0,
    city: '',
    occupation: '',
    idealPartnerTraits: sanitizedIdeal,
    additionalBackground: sanitizedBackground,
  };
}

export interface PrivacyWipeReport {
  removedLocalKeys: number;
  clearedSessionKeys: number;
  clearedCaches: number;
  serverCacheCleared: boolean;
}

/**
 * Thoroughly wipes all app personal data from localStorage, sessionStorage,
 * Cache Storage, and best-effort server-side temporary caches.
 */
export async function wipeAllBrowserPrivacyData(options?: {
  preserveEnginePreference?: boolean;
}): Promise<PrivacyWipeReport> {
  const preserveEnginePreference = options?.preserveEnginePreference ?? true;
  const preserveSet = new Set<string>(
    preserveEnginePreference
      ? [CORE_PRIVACY_STORAGE_KEYS.apiEngine, CORE_PRIVACY_STORAGE_KEYS.autoLearn]
      : []
  );

  let removedLocalKeys = 0;
  let clearedSessionKeys = 0;
  let clearedCaches = 0;
  let serverCacheCleared = false;

  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (key && key.startsWith(APP_STORAGE_PREFIX) && !preserveSet.has(key)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => {
      localStorage.removeItem(k);
      removedLocalKeys += 1;
    });
    // Mark explicit wipe so reloading starts with a clean blank profile rather than repopulating demo data
    localStorage.setItem(PRIVACY_WIPED_STORAGE_KEY, '1');
  } catch {
    // Ignore storage access errors in restricted webviews
  }

  try {
    clearedSessionKeys = sessionStorage.length;
    sessionStorage.clear();
  } catch {
    // Ignore sessionStorage errors
  }

  try {
    if (typeof window !== 'undefined' && 'caches' in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(
        cacheNames.map(async (name) => {
          const deleted = await window.caches.delete(name);
          if (deleted) clearedCaches += 1;
        })
      );
    }
  } catch {
    // Ignore Cache API errors
  }

  try {
    const res = await fetch('/api/privacy/wipe-cache', { method: 'POST' });
    serverCacheCleared = res.ok;
  } catch {
    serverCacheCleared = false;
  }

  return {
    removedLocalKeys,
    clearedSessionKeys,
    clearedCaches,
    serverCacheCleared,
  };
}
