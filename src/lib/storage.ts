import type { Profile, Post, VoteRecord, NotificationItem, ThemeMode, ChatMessage, PostComment, DirectMessage, PollData, PollOption, ContentReport, PlatformSettings } from '../types';
import { getSupabaseClient } from './supabaseClient';
import { hashPassword, verifyPassword, isHashedPassword } from './authCrypto';

const STORAGE_KEYS = {
  REAL_USERS: 'aether_real_users_v4',
  POSTS: 'aether_posts_v4',
  POST_COMMENTS: 'aether_post_comments_v4',
  VOTES: 'aether_votes_v4',
  REPORTS: 'aether_reports_v4',
  PLATFORM_SETTINGS: 'aether_platform_settings_v4',
  NOTIFICATIONS: 'aether_notifications_v4',
  CURRENT_USER_ID: 'aether_current_user_id_v4',
  THEME_MODE: 'aether_theme_mode_v4',
  PENDING_OTPS: 'aether_pending_otps_v4',
  INITIALIZED: 'aether_v4_initialized',
  SAVED_ACCOUNTS: 'aether_saved_accounts_v4',
  DELETED_POST_IDS: 'aether_deleted_post_ids_v4',
  ADMIN_EMAILS: 'aether_admin_emails_v4',
  VIP_CHAT: 'aether_vip_chat_v4',
  DIRECT_MESSAGES: 'aether_direct_messages_v4',
  PINNED_VIP_CHAT_MSG_ID: 'aether_pinned_vip_chat_msg_id_v4',
  PINNED_DM_MSG_IDS: 'aether_pinned_dm_msg_ids_v4',
  USER_PRESENCE: 'aether_user_presence_v4',
  DELETED_CHAT_MSG_IDS: 'aether_deleted_chat_msg_ids_v4',
  DELETED_DM_MSG_IDS: 'aether_deleted_dm_msg_ids_v4',
  DELETED_NOTIFICATION_IDS: 'aether_deleted_notification_ids_v4',
  BANNED_USER_IDS: 'aether_banned_user_ids_v4',
  GOLDEN_VERIFIED_USER_IDS: 'aether_golden_verified_user_ids_v4',
  REVOKED_GOLDEN_USER_IDS: 'aether_revoked_golden_user_ids_v4',
};

// Cross-tab instant broadcast channel
const syncChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('aether_realtime_sync_channel')
  : null;

if (syncChannel) {
  syncChannel.onmessage = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event('aether_storage_sync'));
    }
  };
}

// Safe LocalStorage helpers
const getItem = <T>(key: string, defaultValue: T): T => {
  try {
    const item = localStorage.getItem(key);
    return item ? JSON.parse(item) : defaultValue;
  } catch {
    return defaultValue;
  }
};

const setItem = <T>(key: string, value: T): void => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new Event('aether_storage_sync'));
    if (syncChannel) {
      syncChannel.postMessage('sync');
    }
  } catch (e) {
    console.error('Failed to write to localStorage', e);
  }
};

const FAKE_MOCK_IDS = ['usr_manas_01', 'usr_elena_02', 'usr_marcus_03'];

export const DLICOM_MASCOT_AVATARS = [
  `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="28" fill="url(%23bg1)"/><circle cx="60" cy="45" r="22" fill="%231E293B" stroke="%233B82F6" stroke-width="3"/><path d="M42 45C42 35.0589 50.0589 27 60 27C69.9411 27 78 35.0589 78 45V48H42V45Z" fill="%233B82F6" fill-opacity="0.3"/><rect x="46" y="40" width="28" height="8" rx="4" fill="%2360A5FA"/><circle cx="60" cy="44" r="2" fill="%23FFFFFF"/><path d="M26 100C26 81.2223 41.2223 66 60 66C78.7777 66 94 81.2223 94 100V104H26V100Z" fill="%231E293B" stroke="%233B82F6" stroke-width="3"/><path d="M48 66L60 78L72 66" stroke="%2360A5FA" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="90" r="6" fill="%233B82F6"/><defs><linearGradient id="bg1" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse"><stop stop-color="%230F172A"/><stop offset="1" stop-color="%231E3A8A"/></linearGradient></defs></svg>`,

  `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="28" fill="url(%23bg2)"/><circle cx="60" cy="45" r="22" fill="%231E293B" stroke="%23F59E0B" stroke-width="3"/><rect x="44" y="38" width="32" height="10" rx="5" fill="%23FBBF24"/><path d="M26 100C26 81.2223 41.2223 66 60 66C78.7777 66 94 81.2223 94 100V104H26V100Z" fill="%231E293B" stroke="%23F59E0B" stroke-width="3"/><path d="M60 66V82" stroke="%23FBBF24" stroke-width="3" stroke-linecap="round"/><defs><linearGradient id="bg2" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse"><stop stop-color="%231E1B4B"/><stop offset="1" stop-color="%2378350F"/></linearGradient></defs></svg>`,

  `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" fill="none"><rect width="120" height="120" rx="28" fill="url(%23bg3)"/><circle cx="60" cy="45" r="22" fill="%231E293B" stroke="%2310B981" stroke-width="3"/><rect x="46" y="40" width="28" height="8" rx="4" fill="%2334D399"/><path d="M26 100C26 81.2223 41.2223 66 60 66C78.7777 66 94 81.2223 94 100V104H26V100Z" fill="%231E293B" stroke="%2310B981" stroke-width="3"/><defs><linearGradient id="bg3" x1="0" y1="0" x2="120" y2="120" gradientUnits="userSpaceOnUse"><stop stop-color="%23064E3B"/><stop offset="1" stop-color="%230F172A"/></linearGradient></defs></svg>`
];

export const DLICOM_DEFAULT_AVATARS = DLICOM_MASCOT_AVATARS;
export const DEFAULT_DLICOM_AVATAR = DLICOM_MASCOT_AVATARS[0];

export const reconcileFollowGraph = (users: Profile[]): Profile[] => {
  const parseArray = (arr: any): string[] => {
    if (Array.isArray(arr)) return arr.map(String).filter(Boolean);
    if (typeof arr === 'string') {
      try {
        const parsed = JSON.parse(arr);
        if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
      } catch { }
    }
    return [];
  };

  const isGhost = (u: any): boolean => {
    if (!u || !u.id || FAKE_MOCK_IDS.includes(u.id)) return true;
    const dName = typeof u.display_name === 'string' ? u.display_name : '';
    const uName = typeof u.username === 'string' ? u.username : '';
    if (dName.startsWith('Member_') && (uName.startsWith('user__') || uName.startsWith('user_'))) return true;
    if (dName === 'Member_l.com' || uName === 'user_l1.com' || uName === 'user__l1.com' || dName === 'Member_rvzym' || dName === 'Member_58dii' || dName === 'Member_592e7' || dName === 'Member_5fay6') return true;
    return false;
  };

  // Deduplicate strictly by ID & prevent ghosts
  const dedupMap = new Map<string, Profile>();
  (users || []).forEach(u => {
    if (isGhost(u)) return;
    if (!dedupMap.has(u.id)) {
      dedupMap.set(u.id, u);
    }
  });

  const validUsers = Array.from(dedupMap.values());

  // Map: targetUserId -> Set of follower user IDs
  const followerMap = new Map<string, Set<string>>();
  validUsers.forEach(u => {
    followerMap.set(u.id, new Set<string>());
  });

  // Populate strictly from each user's `following` list
  validUsers.forEach(u => {
    const followingList = parseArray(u.following);
    followingList.forEach(targetId => {
      if (followerMap.has(targetId)) {
        followerMap.get(targetId)!.add(u.id);
      } else {
        followerMap.set(targetId, new Set<string>([u.id]));
      }
    });
  });

  return validUsers.map(u => {
    const isDlicom = (u.id || '').startsWith('dlicom_0x') || (u.id || '').startsWith('0x');
    const rawAddr = (u.id || '').startsWith('dlicom_0x') ? (u.id || '').replace('dlicom_', '') : ((u.id || '').startsWith('0x') ? u.id || '' : (u.dlicom_address || ''));
    const shortAddr = rawAddr.length > 10 ? `${rawAddr.slice(0, 6)}...${rawAddr.slice(-4)}` : rawAddr;
    const resolvedDisplay = (u.display_name && u.display_name.trim().length > 0 && !u.display_name.startsWith('Member_'))
      ? u.display_name.trim()
      : (u.name && u.name.trim().length > 0
        ? u.name.trim()
        : (u.first_name && u.last_name ? `${u.first_name} ${u.last_name}`.trim() : (isDlicom && shortAddr ? shortAddr : (u.username || 'Aether Creator'))));
    const resolvedUsername = (u.username && u.username.trim().length > 0 && !u.username.startsWith('user__'))
      ? u.username.trim()
      : (isDlicom && rawAddr ? `dlicom_${rawAddr.slice(2, 8).toLowerCase()}` : `creator_${(u.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toLowerCase()}`);
    const resolvedAvatar = (u.avatar_url && u.avatar_url.trim().length > 0 && !u.avatar_url.includes('placeholder'))
      ? u.avatar_url.trim()
      : `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(u.id || resolvedUsername)}&backgroundColor=0b132b,1c2541,1e293b`;
    const isRootOrLegacyAdmin = (u.email || '').toLowerCase().trim() === 'promanas018@gmail.com' || u.role === 'admin' || u.is_admin === true;
    const resolvedRole: 'user' | 'admin' = isRootOrLegacyAdmin ? 'admin' : 'user';
    const resolvedRecoveryEmail = u.recovery_email !== undefined
      ? u.recovery_email
      : (u.email && !u.email.endsWith('@aetherfeed.io') && !u.email.endsWith('@wallet.dlicom.social') ? u.email : '');

    return {
      ...u,
      name: resolvedDisplay || 'Aether Creator',
      display_name: resolvedDisplay || 'Aether Creator',
      username: resolvedUsername || `creator_${(u.id || '').slice(-4)}`,
      avatar_url: resolvedAvatar,
      bio: u.bio || '',
      role: resolvedRole,
      is_admin: resolvedRole === 'admin',
      recovery_email: resolvedRecoveryEmail || '',
      recovery_phone: u.recovery_phone || '',
      total_votes_received: u.total_votes_received || 0,
      following: parseArray(u.following),
      followers: Array.from(followerMap.get(u.id) || []),
    };
  });
};

export const sanitizeProfileForSupabase = (p: Partial<Profile>) => {
  const parseArray = (arr: any): string[] => {
    if (Array.isArray(arr)) return arr.map(String).filter(Boolean);
    if (typeof arr === 'string') {
      try {
        const parsed = JSON.parse(arr);
        if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
      } catch { }
    }
    return [];
  };

  const id = p.id || `usr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const isDlicom = id.startsWith('dlicom_0x') || id.startsWith('0x');
  const rawAddr = id.startsWith('dlicom_0x') ? id.replace('dlicom_', '') : (id.startsWith('0x') ? id : (p.dlicom_address || ''));
  const shortAddr = rawAddr.length > 10 ? `${rawAddr.slice(0, 6)}...${rawAddr.slice(-4)}` : rawAddr;

  const resolvedDisplay = (p.display_name && p.display_name.trim().length > 0 && !p.display_name.startsWith('Member_'))
    ? p.display_name.trim()
    : (p.name && p.name.trim().length > 0
      ? p.name.trim()
      : (p.first_name && p.last_name ? `${p.first_name} ${p.last_name}`.trim() : (isDlicom && shortAddr ? shortAddr : (p.username || 'Aether Creator'))));

  const resolvedUsername = (p.username && p.username.trim().length > 0 && !p.username.startsWith('user__'))
    ? p.username.trim().toLowerCase().replace(/[^a-z0-9_]/g, '')
    : (isDlicom && rawAddr ? `dlicom_${rawAddr.slice(2, 8).toLowerCase()}` : `creator_${id.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toLowerCase()}`);

  const resolvedRecoveryEmail = (p.recovery_email && p.recovery_email.includes('@'))
    ? p.recovery_email.trim().toLowerCase()
    : ((p.email && p.email.includes('@') && !p.email.endsWith('@aetherfeed.io') && !p.email.endsWith('@wallet.dlicom.social')) ? p.email.trim().toLowerCase() : '');

  const resolvedAvatar = (p.avatar_url && p.avatar_url.trim().length > 0 && !p.avatar_url.includes('placeholder'))
    ? p.avatar_url.trim()
    : `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(id || resolvedUsername)}&backgroundColor=0b132b,1c2541,1e293b`;

  const resolvedRole: 'user' | 'admin' = (p.role === 'admin' || p.is_admin === true || (p.email || '').toLowerCase().trim() === 'promanas018@gmail.com') ? 'admin' : 'user';

  return {
    id,
    name: resolvedDisplay || 'Aether Creator',
    username: resolvedUsername || `creator_${id.slice(-4)}`,
    password_hash: p.password_hash || '',
    recovery_email: resolvedRecoveryEmail,
    recovery_phone: (p.recovery_phone || '').trim(),
    role: resolvedRole,
    is_banned: p.is_banned ?? false,
    created_at: p.created_at || new Date().toISOString(),
    first_name: p.first_name || resolvedDisplay.split(' ')[0] || '',
    last_name: p.last_name || resolvedDisplay.split(' ').slice(1).join(' ') || '',
    avatar_url: resolvedAvatar,
    banner_url: p.banner_url || '',
    banner_size: p.banner_size || 'standard',
    bio: p.bio || (isDlicom ? `Verified Dlicom Member • ${shortAddr}` : 'Hey, I just joined Aether Feed!'),
    dlicom_address: rawAddr,
    location: p.location || (isDlicom ? 'Dlicom Network' : ''),
    website: p.website || (isDlicom && rawAddr ? `https://dlicom.social/user/${rawAddr}` : ''),
    is_verified: p.is_verified ?? true,
    is_golden_verified: p.is_golden_verified ?? false,
    posting_timeout_until: p.posting_timeout_until || null,
    followers: parseArray(p.followers),
    following: parseArray(p.following),
    total_votes_received: p.total_votes_received || 0,
    last_active_at: p.last_active_at || new Date().toISOString(),
    updated_at: p.updated_at || new Date().toISOString(),
  };
};

/**
 * Robustly save user updates to Supabase Cloud DB (`users` table) and local API
 */
export const saveProfileToCloud = async (profile: Profile): Promise<boolean> => {
  if (!profile || !profile.id || FAKE_MOCK_IDS.includes(profile.id)) return false;

  const cleanData = sanitizeProfileForSupabase(profile);

  // 1. Local API Endpoint Update
  try {
    fetch('/api/users/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: { ...profile, ...cleanData, display_name: cleanData.name } }),
    }).catch(() => { });
  } catch { }

  // 2. Supabase Cloud DB Update (`users` table)
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    const { error: fullErr } = await supabase
      .from('users')
      .upsert(cleanData, { onConflict: 'id' });

    if (!fullErr) {
      return true;
    }

    console.warn('[Aether Supabase] Full user upsert notice, trying core schema:', fullErr.message);

    const coreSafeData = {
      id: cleanData.id,
      name: cleanData.name,
      username: cleanData.username,
      password_hash: cleanData.password_hash,
      recovery_email: cleanData.recovery_email,
      recovery_phone: cleanData.recovery_phone,
      role: cleanData.role,
      is_banned: cleanData.is_banned,
      created_at: cleanData.created_at,
    };

    const { error: coreErr } = await supabase
      .from('users')
      .upsert(coreSafeData, { onConflict: 'id' });

    if (!coreErr) {
      return true;
    }

    console.error('[Aether Supabase] Minimal user upsert failed:', coreErr.message);
    return false;
  } catch (err) {
    console.error('[Aether Supabase] Critical saveProfileToCloud exception:', err);
    return false;
  }
};

export const sanitizePostForSupabase = (p: Post) => {
  return {
    id: p.id,
    user_id: p.user_id,
    title: p.title || '',
    image_data: p.image_data || '',
    video_data: p.video_data || '',
    media_type: p.media_type || 'text',
    description: p.description || '',
    tagged_users: p.tagged_users || [],
    tags: p.tags || [],
    poll: p.poll || null,
    votes_up: p.votes_up || 0,
    votes_down: p.votes_down || 0,
    net_votes: p.net_votes || 0,
    reposts_count: p.reposts_count || 0,
    reposted_by: p.reposted_by || [],
    comments_count: p.comments_count || 0,
    is_pinned_home: Boolean(p.is_pinned_home),
    is_pinned_profile: Boolean(p.is_pinned_profile),
    is_deleted: Boolean(p.is_deleted),
    created_at: p.created_at || new Date().toISOString(),
    updated_at: p.updated_at || new Date().toISOString(),
  };
};

/**
 * Robustly save posts to Supabase Cloud DB with schema column fallback
 */
export const savePostToCloud = async (post: Post): Promise<boolean> => {
  const supabase = getSupabaseClient();

  // 1. Send to Local Server API Endpoint
  try {
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post }),
    }).catch(() => { });
  } catch { }

  if (!supabase) return false;

  // CRITICAL: Ensure author exists in Supabase profiles to satisfy foreign key constraint `posts_user_id_fkey`
  try {
    const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
    const author = users.find(u => u.id === post.user_id) || (post.user ? post.user : null);
    if (author) {
      await saveProfileToCloud(author);
    }
  } catch (err) {
    console.warn('[Aether Supabase] Author pre-save warning before post upload:', err);
  }

  const fullPayload = sanitizePostForSupabase(post);

  try {
    // Attempt 1: Full post upsert
    const { error: fullErr } = await supabase
      .from('posts')
      .upsert(fullPayload, { onConflict: 'id' });

    if (!fullErr) {
      console.log('[Aether Supabase] Post saved to Cloud DB:', post.id);
      return true;
    }

    console.warn('[Aether Supabase] Full post upsert notice, trying standard columns:', fullErr.message);

    // Attempt 2: Standard columns (removes video_data and media_type if non-existent in schema)
    const stdPayload = {
      id: post.id,
      user_id: post.user_id,
      title: post.title || '',
      image_data: post.image_data || '',
      description: post.description || '',
      votes_up: post.votes_up || 0,
      votes_down: post.votes_down || 0,
      net_votes: post.net_votes || 0,
      created_at: post.created_at || new Date().toISOString(),
    };

    const { error: stdErr } = await supabase
      .from('posts')
      .upsert(stdPayload, { onConflict: 'id' });

    if (!stdErr) {
      console.log('[Aether Supabase] Standard post saved to Cloud DB:', post.id);
      return true;
    }

    console.warn('[Aether Supabase] Standard post upsert notice, trying minimal columns:', stdErr.message);

    // Attempt 3: Core minimal columns only
    const minPayload = {
      id: post.id,
      user_id: post.user_id,
      title: post.title || '',
      description: post.description || '',
      created_at: post.created_at || new Date().toISOString(),
    };

    const { error: minErr } = await supabase
      .from('posts')
      .upsert(minPayload, { onConflict: 'id' });

    if (minErr) {
      console.error('[Aether Supabase] Minimal post upsert failed:', minErr.message);
      return false;
    }

    console.log('[Aether Supabase] Minimal post saved to Cloud DB:', post.id);
    return true;
  } catch (err) {
    console.error('[Aether Supabase] Critical savePostToCloud exception:', err);
    return false;
  }
};

/**
 * Robustly save comments and replies to Supabase Cloud DB with schema fallback
 */
export const saveCommentToCloud = async (comment: PostComment): Promise<boolean> => {
  const supabase = getSupabaseClient();
  if (!supabase) return false;

  try {
    // Attempt 1: Full payload (including parent_comment_id and reply metadata) into `replies`
    const { error: fullErr } = await supabase.from('replies').upsert({
      id: comment.id,
      post_id: comment.post_id,
      user_id: comment.user_id,
      text: comment.text,
      parent_comment_id: comment.parent_comment_id || null,
      reply_to_user_id: comment.reply_to_user_id || null,
      reply_to_username: comment.reply_to_username || null,
      created_at: comment.created_at,
    }, { onConflict: 'id' });

    if (!fullErr) {
      return true;
    }

    // Attempt 2: Core minimal columns only
    const { error: minErr } = await supabase.from('replies').upsert({
      id: comment.id,
      post_id: comment.post_id,
      user_id: comment.user_id,
      text: comment.text,
      created_at: comment.created_at,
    }, { onConflict: 'id' });

    if (!minErr) {
      return true;
    }

    console.warn('[Aether Supabase] Reply save notice:', minErr.message);
    return false;
  } catch (err) {
    console.warn('[Aether Supabase] Reply cloud save exception:', err);
    return false;
  }
};

/* ==========================================================================
   MULTI-ACCOUNT SWITCHER ENGINE
   ========================================================================== */

export const getSavedAccounts = (): Profile[] => {
  const saved = getItem<Profile[]>(STORAGE_KEYS.SAVED_ACCOUNTS, []);
  const allUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const currentId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);

  // Map by ID and clean out fake mock IDs
  const accountMap = new Map<string, Profile>();
  saved.filter(u => u && u.id && !FAKE_MOCK_IDS.includes(u.id)).forEach(u => accountMap.set(u.id, u));

  // If current active user exists and not in map, add them
  if (currentId) {
    const current = allUsers.find(u => u.id === currentId);
    if (current && !FAKE_MOCK_IDS.includes(current.id)) {
      accountMap.set(current.id, current);
    }
  }

  // Update saved accounts if new active was added
  const list = Array.from(accountMap.values());
  if (list.length !== saved.length) {
    setItem(STORAGE_KEYS.SAVED_ACCOUNTS, list);
  }
  return list;
};

export const addOrUpdateSavedAccount = (profile: Profile): void => {
  if (!profile || !profile.id || FAKE_MOCK_IDS.includes(profile.id)) return;
  const accounts = getSavedAccounts();
  const idx = accounts.findIndex(
    a => a.id === profile.id ||
      (a.username && profile.username && a.username.toLowerCase() === profile.username.toLowerCase())
  );
  if (idx !== -1) {
    accounts[idx] = { ...accounts[idx], ...profile };
  } else {
    accounts.unshift(profile);
  }
  setItem(STORAGE_KEYS.SAVED_ACCOUNTS, accounts);
};

export const removeSavedAccount = (userId: string): Profile | null => {
  const accounts = getSavedAccounts().filter(a => a.id !== userId);
  setItem(STORAGE_KEYS.SAVED_ACCOUNTS, accounts);

  const currentId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
  if (currentId === userId) {
    const nextUser = accounts[0] || null;
    setItem(STORAGE_KEYS.CURRENT_USER_ID, nextUser ? nextUser.id : null);
    syncWithServer();
    return nextUser;
  }
  return getCurrentUser();
};

export const switchAccountSession = (userId: string): Profile | null => {
  const allUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const saved = getSavedAccounts();
  const target = allUsers.find(u => u.id === userId) || saved.find(u => u.id === userId) || null;

  if (target) {
    setItem(STORAGE_KEYS.CURRENT_USER_ID, target.id);
    addOrUpdateSavedAccount(target);
    syncWithServer();
    return target;
  }
  return null;
};

/* ==========================================================================
   CROSS-DEVICE & CENTRAL CLOUD/SERVER SYNC ENGINE
   ========================================================================== */

let currentSyncPromise: Promise<boolean> | null = null;

const getDeletedPostIds = (): Set<string> => {
  const list = getItem<string[]>(STORAGE_KEYS.DELETED_POST_IDS, []);
  return new Set(list);
};

export const syncWithServer = async (): Promise<boolean> => {
  if (currentSyncPromise) {
    return currentSyncPromise;
  }

  currentSyncPromise = (async () => {
    try {
      const deletedIds = getDeletedPostIds();
      const currentUserId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
      const localUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => !FAKE_MOCK_IDS.includes(u.id));
      const currentUser = currentUserId ? localUsers.find(u => u.id === currentUserId) || null : null;
      const localVotes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []).filter(v => !deletedIds.has(v.post_id));
      const localNotifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
      const localOtps = getItem<any[]>(STORAGE_KEYS.PENDING_OTPS, []);

      // 1. Local Vite / API Sync (if available on local network)
      try {
        const response = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            user: currentUser ? sanitizeProfileForSupabase(currentUser) : undefined,
            votes: localVotes,
            notifications: localNotifs,
            pending_otps: localOtps,
            deleted_post_ids: Array.from(deletedIds),
          }),
        });

        if (response.ok) {
          const result = await response.json();
          if (result.success && result.data) {
            const { users, posts, votes, notifications, pending_otps, deleted_post_ids } = result.data;

            // Merge server-reported deleted IDs
            if (Array.isArray(deleted_post_ids) && deleted_post_ids.length > 0) {
              const currentDeleted = getItem<string[]>(STORAGE_KEYS.DELETED_POST_IDS, []);
              const updatedDeleted = Array.from(new Set([...currentDeleted, ...deleted_post_ids]));
              if (updatedDeleted.length !== currentDeleted.length) {
                setItem(STORAGE_KEYS.DELETED_POST_IDS, updatedDeleted);
                deleted_post_ids.forEach(id => deletedIds.add(id));
              }
            }

            if (Array.isArray(users)) {
              const cleanUsers = users.filter((u: any) => !FAKE_MOCK_IDS.includes(u.id));
              const mergedUserMap = new Map<string, Profile>();
              cleanUsers.forEach((u: Profile) => mergedUserMap.set(u.id, u));
              if (currentUser) {
                const existing: Partial<Profile> = mergedUserMap.get(currentUser.id) || {};
                mergedUserMap.set(currentUser.id, {
                  ...existing,
                  ...currentUser,
                  following: Array.isArray(currentUser.following) ? currentUser.following : existing.following || [],
                  followers: Array.isArray(currentUser.followers) ? currentUser.followers : existing.followers || [],
                } as Profile);
              }
              const finalLocalUsers = reconcileFollowGraph(Array.from(mergedUserMap.values()));
              setItem(STORAGE_KEYS.REAL_USERS, finalLocalUsers);
            }

            if (Array.isArray(votes)) {
              const voteMap = new Map<string, VoteRecord>();
              [...votes, ...localVotes].forEach((v: any) => {
                if (v && v.user_id && v.post_id && !deletedIds.has(v.post_id)) {
                  const key = `${v.user_id}_${v.post_id}`;
                  voteMap.set(key, { ...v, id: `vote_${key}` });
                }
              });
              setItem(STORAGE_KEYS.VOTES, Array.from(voteMap.values()));
            }

            if (Array.isArray(posts)) {
              const cleanPosts = posts.filter(p => !deletedIds.has(p.id));
              setItem(STORAGE_KEYS.POSTS, cleanPosts);
            }

            if (Array.isArray(notifications)) {
              setItem(STORAGE_KEYS.NOTIFICATIONS, notifications);
            }
            if (Array.isArray(pending_otps)) {
              setItem(STORAGE_KEYS.PENDING_OTPS, pending_otps);
            }
          }
        }
      } catch {
        // Local API fallback
      }

      // 2. Supabase Cloud DB Synchronization (Global Cross-Device Source of Truth)
      const supabase = getSupabaseClient();
      if (supabase) {
        try {
          // Pull ALL live users and notifications from Supabase
          const [{ data: supaProfiles, error: profError }, { data: supaNotifs }] = await Promise.all([
            supabase.from('users').select('*'),
            supabase.from('notifications').select('*').order('created_at', { ascending: false }),
          ]);

          // Extract any cloud golden, admin grant, ban, and timeout records
          const cloudGoldenIds = new Set<string>();
          const cloudAdminEmails = new Set<string>();
          const cloudAdminUserIds = new Set<string>();
          const cloudBannedUserIds = new Set<string>();
          const cloudTimeoutMap = new Map<string, string | null>();

          if (supaNotifs && Array.isArray(supaNotifs)) {
            supaNotifs.forEach((n: any) => {
              if (n.type === 'golden_grant' && n.user_id) {
                cloudGoldenIds.add(n.user_id);
              }
              if (n.type === 'admin_grant') {
                if (n.id && n.id.startsWith('admin_grant_')) {
                  const em = n.id.replace('admin_grant_', '').toLowerCase().trim();
                  if (em.includes('@') || em.startsWith('0x')) cloudAdminEmails.add(em);
                }
                if (n.user_id) cloudAdminUserIds.add(n.user_id);
              }
              if (n.type === 'ban_record' && n.user_id) {
                cloudBannedUserIds.add(n.user_id);
              }
              if (n.type === 'timeout_record' && n.user_id) {
                cloudTimeoutMap.set(n.user_id, n.post_id || null);
              }
            });
          }

          // Update authoritative cloud lists
          if (supaNotifs && Array.isArray(supaNotifs)) {
            setItem(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, Array.from(cloudGoldenIds));
            setItem(STORAGE_KEYS.ADMIN_EMAILS, Array.from(cloudAdminEmails));
            setItem(STORAGE_KEYS.BANNED_USER_IDS, Array.from(cloudBannedUserIds));
          }

          let finalUsers: Profile[] = [];
          if (!profError && supaProfiles && supaProfiles.length > 0) {
            const isGhostUser = (u: any): boolean => {
              if (!u || !u.id || FAKE_MOCK_IDS.includes(u.id)) return true;
              const dName = typeof u.display_name === 'string' ? u.display_name : '';
              const uName = typeof u.username === 'string' ? u.username : '';
              if (dName.startsWith('Member_') && (uName.startsWith('user__') || uName.startsWith('user_'))) return true;
              if (dName === 'Member_l.com' || uName === 'user_l1.com' || uName === 'user__l1.com' || dName === 'Member_rvzym' || dName === 'Member_58dii' || dName === 'Member_592e7' || dName === 'Member_5fay6') return true;
              return false;
            };

            // Purge any ghost users from Supabase Cloud
            const ghostIds = supaProfiles.filter(isGhostUser).map((u: any) => u.id);
            if (ghostIds.length > 0) {
              supabase.from('users').delete().in('id', ghostIds).then(() => { }, () => { });
            }

            const cleanSupaUsers = supaProfiles.filter((u: any) => !isGhostUser(u));
            const currentLocalUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => !isGhostUser(u));
            const localUserMap = new Map<string, Profile>();
            currentLocalUsers.forEach(u => localUserMap.set(u.id, u));

            const mergedUserMap = new Map<string, Profile>();
            const goldenUserIds = new Set(getItem<string[]>(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, []));
            const adminEmailList = getAdminEmails().map(e => e.toLowerCase().trim());

            cleanSupaUsers.forEach((su: any) => {
              const localU = localUserMap.get(su.id);
              const userEmail = (su.email || localU?.email || '').toLowerCase().trim();
              const isRootSuper = userEmail === ROOT_ADMIN_EMAIL.toLowerCase();
              const isCurrentSessionUser = Boolean(currentUser && currentUser.id === su.id);

              const localUpdated = localU?.updated_at ? new Date(localU.updated_at).getTime() : 0;
              const supaUpdated = su.updated_at ? new Date(su.updated_at).getTime() : 0;
              const preferLocal = isCurrentSessionUser && (localUpdated > supaUpdated);

              let resolvedBanned = false;
              if (cloudBannedUserIds.has(su.id)) {
                resolvedBanned = true;
              } else if (preferLocal && localU) {
                resolvedBanned = Boolean(localU.is_banned);
              } else {
                resolvedBanned = Boolean(su.is_banned);
              }

              let resolvedTimeout: string | null = null;
              if (cloudTimeoutMap.has(su.id)) {
                resolvedTimeout = cloudTimeoutMap.get(su.id) || null;
              } else if (preferLocal && localU) {
                resolvedTimeout = localU.posting_timeout_until || null;
              } else {
                resolvedTimeout = su.posting_timeout_until || null;
              }
              const isDlicom = (su.id || '').startsWith('dlicom_0x') || (su.id || '').startsWith('0x');
              const rawAddr = (su.id || '').startsWith('dlicom_0x') ? (su.id || '').replace('dlicom_', '') : ((su.id || '').startsWith('0x') ? su.id || '' : (su.dlicom_address || ''));
              const shortAddr = rawAddr.length > 10 ? `${rawAddr.slice(0, 6)}...${rawAddr.slice(-4)}` : rawAddr;

              if (!localU) {
                let suGolden = su.is_golden_verified !== undefined ? Boolean(su.is_golden_verified) : false;
                if (cloudGoldenIds.has(su.id) || goldenUserIds.has(su.id)) suGolden = true;

                let suAdmin = isRootSuper || su.role === 'admin' || cloudAdminEmails.has(userEmail) || cloudAdminUserIds.has(su.id) || adminEmailList.includes(userEmail);
                if (!suAdmin && su.is_admin !== undefined) suAdmin = Boolean(su.is_admin);

                const rawDisplay = su.name || su.display_name;
                const resolvedDisplayName = (rawDisplay && rawDisplay.trim().length > 0 && !rawDisplay.startsWith('Member_'))
                  ? rawDisplay.trim()
                  : (su.first_name && su.last_name ? `${su.first_name} ${su.last_name}`.trim() : (isDlicom && shortAddr ? shortAddr : (su.username || 'Aether Creator')));

                const resolvedUsername = (su.username && su.username.trim().length > 0 && !su.username.startsWith('user__'))
                  ? su.username.trim()
                  : (isDlicom && rawAddr ? `dlicom_${rawAddr.slice(2, 8).toLowerCase()}` : `creator_${(su.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toLowerCase()}`);

                const resolvedAvatarUrl = (su.avatar_url && su.avatar_url.trim().length > 0 && !su.avatar_url.includes('placeholder'))
                  ? su.avatar_url.trim()
                  : `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(su.id || resolvedUsername)}&backgroundColor=0b132b,1c2541,1e293b`;

                const suProfile: Profile = {
                  ...su,
                  name: resolvedDisplayName || 'Aether Creator',
                  display_name: resolvedDisplayName || 'Aether Creator',
                  username: resolvedUsername || `creator_${(su.id || '').slice(-4)}`,
                  email: su.recovery_email || su.email || '',
                  recovery_email: su.recovery_email || '',
                  recovery_phone: su.recovery_phone || '',
                  avatar_url: resolvedAvatarUrl,
                  banner_url: su.banner_url || '',
                  banner_size: su.banner_size || 'standard',
                  bio: su.bio || '',
                  location: su.location || '',
                  website: su.website || '',
                  followers: Array.isArray(su.followers) ? su.followers : typeof su.followers === 'string' ? JSON.parse(su.followers || '[]') : [],
                  following: Array.isArray(su.following) ? su.following : typeof su.following === 'string' ? JSON.parse(su.following || '[]') : [],
                  is_golden_verified: suGolden,
                  role: suAdmin ? 'admin' : 'user',
                  is_admin: suAdmin,
                  is_verified: su.is_verified !== undefined ? Boolean(su.is_verified) : true,
                  is_banned: resolvedBanned,
                  posting_timeout_until: resolvedTimeout,
                };
                mergedUserMap.set(suProfile.id, suProfile);
              } else {
                const resolvedBannerUrl = (preferLocal ? localU.banner_url : su.banner_url)
                  || su.banner_url
                  || localU.banner_url
                  || '';

                const resolvedBannerSize = (preferLocal ? localU.banner_size : su.banner_size)
                  || su.banner_size
                  || localU.banner_size
                  || 'standard';

                let resolvedGolden: boolean;
                if (cloudGoldenIds.has(su.id) || goldenUserIds.has(su.id)) {
                  resolvedGolden = true;
                } else if (preferLocal) {
                  resolvedGolden = localU.is_golden_verified !== undefined ? Boolean(localU.is_golden_verified) : Boolean(su.is_golden_verified);
                } else {
                  resolvedGolden = su.is_golden_verified !== undefined ? Boolean(su.is_golden_verified) : Boolean(localU.is_golden_verified);
                }

                const resolvedVerified = preferLocal
                  ? (localU.is_verified !== undefined ? Boolean(localU.is_verified) : Boolean(su.is_verified))
                  : (su.is_verified !== undefined ? Boolean(su.is_verified) : Boolean(localU.is_verified));

                let resolvedAdmin: boolean;
                if (isRootSuper || su.role === 'admin' || cloudAdminEmails.has(userEmail) || cloudAdminUserIds.has(su.id) || adminEmailList.includes(userEmail)) {
                  resolvedAdmin = true;
                } else if (preferLocal) {
                  resolvedAdmin = localU.role === 'admin' || Boolean(localU.is_admin);
                } else {
                  resolvedAdmin = su.role === 'admin' || (su.is_admin !== undefined ? Boolean(su.is_admin) : Boolean(localU.is_admin));
                }

                const suName = su.name || su.display_name;
                const resolvedDisplayName = (preferLocal ? localU.display_name : suName)
                  || suName
                  || localU.display_name
                  || (su.first_name && su.last_name ? `${su.first_name} ${su.last_name}`.trim() : '')
                  || (localU.first_name && localU.last_name ? `${localU.first_name} ${localU.last_name}`.trim() : '')
                  || (isDlicom && shortAddr ? shortAddr : (su.username || 'Aether Creator'));

                const resolvedUsername = (preferLocal ? localU.username : su.username)
                  || su.username
                  || localU.username
                  || (isDlicom && rawAddr ? `dlicom_${rawAddr.slice(2, 8).toLowerCase()}` : `creator_${(su.id || '').replace(/[^a-zA-Z0-9]/g, '').slice(-4).toLowerCase()}`);

                const resolvedAvatarUrl = (preferLocal ? localU.avatar_url : su.avatar_url)
                  || su.avatar_url
                  || localU.avatar_url
                  || `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(su.id || resolvedUsername)}&backgroundColor=0b132b,1c2541,1e293b`;

                const resolvedBio = (preferLocal ? localU.bio : su.bio) !== undefined
                  ? (preferLocal ? localU.bio : su.bio)
                  : (su.bio !== undefined ? su.bio : (localU.bio || ''));

                const resolvedLocation = (preferLocal ? localU.location : su.location) !== undefined
                  ? (preferLocal ? localU.location : su.location)
                  : (su.location !== undefined ? su.location : (localU.location || ''));

                const resolvedWebsite = (preferLocal ? localU.website : su.website) !== undefined
                  ? (preferLocal ? localU.website : su.website)
                  : (su.website !== undefined ? su.website : (localU.website || ''));

                const resolvedRecEmail = (preferLocal ? localU.recovery_email : su.recovery_email) ?? su.recovery_email ?? localU.recovery_email ?? '';
                const resolvedRecPhone = (preferLocal ? localU.recovery_phone : su.recovery_phone) ?? su.recovery_phone ?? localU.recovery_phone ?? '';

                const suProfile: Profile = {
                  ...localU,
                  ...su,
                  name: resolvedDisplayName || 'Aether Creator',
                  display_name: resolvedDisplayName || 'Aether Creator',
                  username: resolvedUsername || `creator_${(su.id || '').slice(-4)}`,
                  email: resolvedRecEmail || su.email || localU.email || '',
                  recovery_email: resolvedRecEmail,
                  recovery_phone: resolvedRecPhone,
                  avatar_url: resolvedAvatarUrl,
                  banner_url: resolvedBannerUrl,
                  banner_size: resolvedBannerSize,
                  bio: resolvedBio || '',
                  location: resolvedLocation || '',
                  website: resolvedWebsite || '',
                  followers: Array.isArray(su.followers) ? su.followers : typeof su.followers === 'string' ? JSON.parse(su.followers || '[]') : (localU.followers || []),
                  following: Array.isArray(su.following) ? su.following : typeof su.following === 'string' ? JSON.parse(su.following || '[]') : (localU.following || []),
                  is_golden_verified: resolvedGolden,
                  is_verified: resolvedVerified,
                  role: resolvedAdmin ? 'admin' : 'user',
                  is_admin: resolvedAdmin,
                  is_banned: resolvedBanned,
                  posting_timeout_until: resolvedTimeout,
                };

                mergedUserMap.set(suProfile.id, suProfile);
              }
            });

            // Preserve any local users not yet in Supabase and auto-heal by uploading to Supabase
            currentLocalUsers.forEach(lu => {
              if (lu && lu.id && !isGhostUser(lu) && !mergedUserMap.has(lu.id)) {
                mergedUserMap.set(lu.id, lu);
                saveProfileToCloud(lu);
              }
            });

            // Reconcile complete bidirectional follow graph across all users
            finalUsers = reconcileFollowGraph(Array.from(mergedUserMap.values()));
            setItem(STORAGE_KEYS.REAL_USERS, finalUsers);

            // Update saved accounts if current profile changed
            if (currentUser) {
              const freshActive = finalUsers.find(u => u.id === currentUser.id);
              if (freshActive) {
                addOrUpdateSavedAccount(freshActive);
              }
            }
          } else {
            finalUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => u && u.id && !FAKE_MOCK_IDS.includes(u.id) && !u.display_name?.startsWith('Member_'));
            finalUsers.forEach(lu => {
              saveProfileToCloud(lu);
            });
          }

          // C. Pull ALL live likes from Supabase
          const { data: supaVotes } = await supabase.from('likes').select('*');
          let validVotes: VoteRecord[] = [];
          if (supaVotes && Array.isArray(supaVotes)) {
            const voteMap = new Map<string, VoteRecord>();
            supaVotes.forEach((v: any) => {
              if (!deletedIds.has(v.post_id)) {
                voteMap.set(`${v.user_id}_${v.post_id}`, v);
              }
            });
            validVotes = Array.from(voteMap.values());
            setItem(STORAGE_KEYS.VOTES, validVotes);
          } else {
            validVotes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []).filter(v => !deletedIds.has(v.post_id));
          }

          // D. Pull ALL live posts from Supabase
          const { data: supaPosts, error: postsError } = await supabase
            .from('posts')
            .select('*')
            .order('created_at', { ascending: false });

          if (!postsError && supaPosts) {
            const supaPostMap = new Map<string, any>();
            supaPosts.forEach((p: any) => supaPostMap.set(p.id, p));

            // Keep any local posts that are still pending / in-flight
            const localPosts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
            const pendingLocalPosts = localPosts.filter(
              lp => !deletedIds.has(lp.id) && !supaPostMap.has(lp.id) && !lp.is_deleted && lp.description !== '[DELETED]'
            );

            // Auto-heal: If there are any local posts missing from Supabase, push them to Supabase
            if (pendingLocalPosts.length > 0) {
              pendingLocalPosts.forEach(async (lp) => {
                const author = finalUsers.find(u => u.id === lp.user_id) || lp.user || resolveProfileOrFallback(lp.user_id);
                if (author) {
                  await saveProfileToCloud(author);
                }
                await savePostToCloud(lp);
              });
            }

            const combinedPosts = [...pendingLocalPosts, ...supaPosts];

            const allComments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
            const validSupaPosts = combinedPosts
              .filter((p: any) => !deletedIds.has(p.id) && p.description !== '[DELETED]' && p.title !== '[DELETED]' && !p.is_deleted)
              .map((p: any) => {
                const pVotes = validVotes.filter(v => v.post_id === p.id);
                const up = pVotes.filter(v => v.type === 'up').length;
                const down = pVotes.filter(v => v.type === 'down').length;
                const freshAuthor = finalUsers.find(u => u.id === p.user_id) || resolveProfileOrFallback(p.user_id, p.user);
                const cCount = allComments.filter(c => c.post_id === p.id).length;
                const localP = localPosts.find(lp => lp.id === p.id);
                const rawTime = p.created_at ? new Date(p.created_at).getTime() : 0;
                const isCorrupt = !p.created_at || isNaN(rawTime) || rawTime < (Date.now() - 14 * 86400000);
                const cleanCreatedAt = isCorrupt ? new Date(Date.now() - 2 * 3600000).toISOString() : p.created_at;

                return {
                  ...p,
                  created_at: cleanCreatedAt,
                  is_pinned_home: p.is_pinned_home !== undefined ? Boolean(p.is_pinned_home) : Boolean(localP?.is_pinned_home),
                  is_pinned_profile: p.is_pinned_profile !== undefined ? Boolean(p.is_pinned_profile) : Boolean(localP?.is_pinned_profile),
                  votes_up: up,
                  votes_down: down,
                  net_votes: up - down,
                  comments_count: cCount,
                  user: freshAuthor,
                };
              });

            setItem(STORAGE_KEYS.POSTS, validSupaPosts);
          }

          // E. Process live notifications from Supabase
          const deletedNotifIds = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_NOTIFICATION_IDS, []));
          if (supaNotifs && Array.isArray(supaNotifs)) {
            const currentLocalNotifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []).filter(n => !deletedNotifIds.has(n.id));
            const notifMap = new Map<string, NotificationItem>();

            supaNotifs
              .filter((n: any) => !deletedNotifIds.has(n.id))
              .forEach((n: any) => notifMap.set(n.id, n));

            currentLocalNotifs.forEach((localN: any) => {
              if (deletedNotifIds.has(localN.id)) return;
              const remote = notifMap.get(localN.id);
              if (remote) {
                // If marked read locally, preserve read status
                notifMap.set(localN.id, {
                  ...remote,
                  is_read: localN.is_read || remote.is_read,
                });
              } else {
                notifMap.set(localN.id, localN);
              }
            });
            setItem(STORAGE_KEYS.NOTIFICATIONS, Array.from(notifMap.values()));
          }

          // F. Pull replies from Supabase (`replies` table)
          try {
            const { data: supaComments } = await supabase
              .from('replies')
              .select('*')
              .order('created_at', { ascending: true });

            if (supaComments && Array.isArray(supaComments)) {
              const localComments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
              const cMap = new Map<string, PostComment>();

              supaComments.forEach((c: any) => {
                cMap.set(c.id, {
                  id: c.id,
                  post_id: c.post_id,
                  user_id: c.user_id,
                  text: c.text,
                  created_at: c.created_at,
                  parent_comment_id: c.parent_comment_id || null,
                  reply_to_user_id: c.reply_to_user_id || null,
                  reply_to_username: c.reply_to_username || undefined,
                });
              });

              localComments.forEach(c => {
                if (!cMap.has(c.id)) cMap.set(c.id, c);
              });

              setItem(STORAGE_KEYS.POST_COMMENTS, Array.from(cMap.values()));
            }
          } catch { }

          // F2. Pull reports & platform_settings from Supabase
          try {
            const [{ data: supaReports }, { data: supaSettings }] = await Promise.all([
              supabase.from('reports').select('*').order('created_at', { ascending: false }),
              supabase.from('platform_settings').select('*').eq('id', 'global').limit(1),
            ]);
            if (supaReports && Array.isArray(supaReports)) {
              setItem(STORAGE_KEYS.REPORTS, supaReports);
            }
            if (supaSettings && Array.isArray(supaSettings) && supaSettings.length > 0) {
              setItem(STORAGE_KEYS.PLATFORM_SETTINGS, supaSettings[0]);
            }
          } catch { }

          // G. Pull direct messages from Supabase
          try {
            const deletedDmIds = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_DM_MSG_IDS, []));
            const { data: supaDms } = await supabase
              .from('direct_messages')
              .select('*')
              .order('created_at', { ascending: true });

            if (supaDms && Array.isArray(supaDms)) {
              const localDms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
              const dmMap = new Map<string, DirectMessage>();

              supaDms.forEach((d: any) => {
                if (!deletedDmIds.has(d.id) && !d.is_deleted) {
                  dmMap.set(d.id, d);
                }
              });

              // Only preserve recent local DMs (< 30s) that are still in-flight
              const now = Date.now();
              localDms.forEach(d => {
                if (!deletedDmIds.has(d.id) && !d.is_deleted && !dmMap.has(d.id)) {
                  const age = now - new Date(d.created_at).getTime();
                  if (age < 30000) {
                    dmMap.set(d.id, d);
                  }
                }
              });

              setItem(STORAGE_KEYS.DIRECT_MESSAGES, Array.from(dmMap.values()));
            }
          } catch { }

          // H. Pull VIP chat messages from Supabase
          try {
            const deletedChatIds = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_CHAT_MSG_IDS, []));
            const { data: supaVipMsgs } = await supabase
              .from('vip_messages')
              .select('*')
              .order('created_at', { ascending: true });

            if (supaVipMsgs && Array.isArray(supaVipMsgs)) {
              const localVip = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
              const vMap = new Map<string, ChatMessage>();

              supaVipMsgs.forEach((m: any) => {
                if (!deletedChatIds.has(m.id) && !m.is_deleted) {
                  vMap.set(m.id, m);
                }
              });

              // Only preserve recent local messages (< 30s) that are still in-flight
              const now = Date.now();
              localVip.forEach(m => {
                if (!deletedChatIds.has(m.id) && !m.is_deleted && !vMap.has(m.id)) {
                  const age = now - new Date(m.created_at).getTime();
                  if (age < 30000) {
                    vMap.set(m.id, m);
                  }
                }
              });

              setItem(STORAGE_KEYS.VIP_CHAT, Array.from(vMap.values()));
            }
          } catch { }
        } catch (supaErr) {
          console.warn('[Aether Supabase] Sync notice:', supaErr);
        }
      }

      window.dispatchEvent(new Event('aether_storage_sync'));
      return true;
    } catch (e) {
      // Offline fallback
    } finally {
      currentSyncPromise = null;
    }
    return false;
  })();

  return currentSyncPromise;
};

let activeRealtimeChannel: any = null;

export const broadcastRealtimeEvent = async (event: string, payload: any): Promise<void> => {
  try {
    if (activeRealtimeChannel) {
      await activeRealtimeChannel.send({
        type: 'broadcast',
        event,
        payload,
      });
    } else {
      const supabase = getSupabaseClient();
      if (supabase) {
        const tempChannel = supabase.channel('aether_global_realtime_broadcast');
        await tempChannel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            tempChannel.send({
              type: 'broadcast',
              event,
              payload,
            }).then(() => {
              supabase.removeChannel(tempChannel);
            });
          }
        });
      }
    }
  } catch (err) {
    console.warn('[Aether Broadcast Warning]:', err);
  }
};

/**
 * Subscribe to Supabase Realtime Channel for instant cross-device live updates
 */
export const subscribeToSupabaseRealtime = (onSyncNeeded: () => void): (() => void) => {
  const supabase = getSupabaseClient();
  if (!supabase) return () => { };

  try {
    const channel = supabase
      .channel('aether_global_realtime_broadcast', {
        config: {
          broadcast: { self: false },
        },
      })
      // 1. Table Postgres changes
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'users' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'likes' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'direct_messages' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'vip_messages' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'replies' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reports' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'platform_settings' },
        () => {
          syncWithServer().then(() => onSyncNeeded());
        }
      )
      // 2. Instant Realtime Broadcast Events (sub-50ms message delivery across devices)
      .on('broadcast', { event: 'new_direct_message' }, ({ payload }) => {
        if (!payload || !payload.id) return;
        const currentUserId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
        if (!currentUserId) return;

        if (payload.receiver_id === currentUserId || payload.sender_id === currentUserId) {
          const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
          if (!dms.some(m => m.id === payload.id)) {
            dms.push(payload);
            setItem(STORAGE_KEYS.DIRECT_MESSAGES, dms);
            window.dispatchEvent(new Event('aether_storage_sync'));
            onSyncNeeded();
          }
        }
      })
      .on('broadcast', { event: 'read_direct_message' }, ({ payload }) => {
        if (!payload) return;
        const currentUserId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
        if (!currentUserId) return;

        if (payload.senderId === currentUserId) {
          const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
          let modified = false;
          dms.forEach(m => {
            if (m.sender_id === currentUserId && m.receiver_id === payload.viewerId && !m.is_read) {
              m.is_read = true;
              modified = true;
            }
          });
          if (modified) {
            setItem(STORAGE_KEYS.DIRECT_MESSAGES, dms);
            window.dispatchEvent(new Event('aether_storage_sync'));
            onSyncNeeded();
          }
        }
      })
      .on('broadcast', { event: 'new_vip_message' }, ({ payload }) => {
        if (!payload || !payload.id) return;
        const chatMsgs = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
        if (!chatMsgs.some(m => m.id === payload.id)) {
          chatMsgs.push(payload);
          if (chatMsgs.length > 300) chatMsgs.shift();
          setItem(STORAGE_KEYS.VIP_CHAT, chatMsgs);
          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'delete_message' }, ({ payload }) => {
        if (!payload || !payload.message_id) return;
        if (payload.type === 'dm') {
          const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
          const updated = dms.filter(m => m.id !== payload.message_id);
          setItem(STORAGE_KEYS.DIRECT_MESSAGES, updated);
        } else if (payload.type === 'vip') {
          const vips = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
          const updated = vips.filter(m => m.id !== payload.message_id);
          setItem(STORAGE_KEYS.VIP_CHAT, updated);
        }
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'new_comment' }, ({ payload }) => {
        if (!payload || !payload.id) return;
        const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
        if (!comments.some(c => c.id === payload.id)) {
          comments.push(payload);
          setItem(STORAGE_KEYS.POST_COMMENTS, comments);

          // Update post comments count if exists
          const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
          const pIdx = posts.findIndex(p => p.id === payload.post_id);
          if (pIdx !== -1) {
            posts[pIdx].comments_count = (posts[pIdx].comments_count || 0) + 1;
            setItem(STORAGE_KEYS.POSTS, posts);
          }

          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'delete_comment' }, ({ payload }) => {
        if (!payload || !payload.comment_id) return;
        const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
        const updated = comments.filter(c => c.id !== payload.comment_id);
        setItem(STORAGE_KEYS.POST_COMMENTS, updated);

        if (payload.post_id) {
          const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
          const pIdx = posts.findIndex(p => p.id === payload.post_id);
          if (pIdx !== -1) {
            posts[pIdx].comments_count = Math.max(0, (posts[pIdx].comments_count || 1) - 1);
            setItem(STORAGE_KEYS.POSTS, posts);
          }
        }

        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'pin_post' }, ({ payload }) => {
        if (!payload || !payload.post_id) return;
        const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
        const idx = posts.findIndex(p => p.id === payload.post_id);
        if (idx !== -1) {
          if (payload.is_pinned_home !== undefined) {
            posts[idx].is_pinned_home = payload.is_pinned_home;
          }
          if (payload.is_pinned_profile !== undefined) {
            posts[idx].is_pinned_profile = payload.is_pinned_profile;
          }
          setItem(STORAGE_KEYS.POSTS, posts);
          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'user_golden_updated' }, ({ payload }) => {
        if (!payload || !payload.userId) return;
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const idx = users.findIndex(u => u.id === payload.userId);
        if (idx !== -1) {
          users[idx].is_golden_verified = Boolean(payload.is_golden);
          setItem(STORAGE_KEYS.REAL_USERS, users);

          const goldenList = getItem<string[]>(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, []);
          const revokedList = getItem<string[]>(STORAGE_KEYS.REVOKED_GOLDEN_USER_IDS, []);
          if (payload.is_golden) {
            if (!goldenList.includes(payload.userId)) goldenList.push(payload.userId);
            setItem(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, goldenList);
            setItem(STORAGE_KEYS.REVOKED_GOLDEN_USER_IDS, revokedList.filter(id => id !== payload.userId));
          } else {
            if (!revokedList.includes(payload.userId)) revokedList.push(payload.userId);
            setItem(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, goldenList.filter(id => id !== payload.userId));
            setItem(STORAGE_KEYS.REVOKED_GOLDEN_USER_IDS, revokedList);
          }

          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'user_admin_updated' }, ({ payload }) => {
        if (!payload) return;
        const email = (payload.email || '').toLowerCase().trim();
        const adminList = getItem<string[]>(STORAGE_KEYS.ADMIN_EMAILS, []);
        if (payload.is_admin) {
          if (email && !adminList.includes(email)) adminList.push(email);
        } else {
          const clean = adminList.filter(e => e !== email);
          setItem(STORAGE_KEYS.ADMIN_EMAILS, clean);
        }
        if (payload.is_admin) setItem(STORAGE_KEYS.ADMIN_EMAILS, adminList);

        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const idx = users.findIndex(u => (u.email || '').toLowerCase().trim() === email || u.id === payload.userId);
        if (idx !== -1) {
          users[idx].is_admin = Boolean(payload.is_admin);
          if (payload.is_admin) {
            users[idx].is_golden_verified = true;
            users[idx].is_verified = true;
          }
          setItem(STORAGE_KEYS.REAL_USERS, users);
        }
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'user_registered' }, ({ payload }) => {
        if (!payload || !payload.id) return;
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        if (!users.some(u => u.id === payload.id)) {
          users.unshift(payload);
          setItem(STORAGE_KEYS.REAL_USERS, reconcileFollowGraph(users));
          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'user_profile_updated' }, ({ payload }) => {
        if (!payload || !payload.id) return;
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const idx = users.findIndex(u => u.id === payload.id);
        if (idx !== -1) {
          users[idx] = { ...users[idx], ...payload };
          setItem(STORAGE_KEYS.REAL_USERS, reconcileFollowGraph(users));
          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'user_banned' }, ({ payload }) => {
        if (!payload || !payload.userId) return;
        const bannedList = getItem<string[]>(STORAGE_KEYS.BANNED_USER_IDS, []);
        if (!bannedList.includes(payload.userId)) {
          bannedList.push(payload.userId);
          setItem(STORAGE_KEYS.BANNED_USER_IDS, bannedList);
        }
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const idx = users.findIndex(u => u.id === payload.userId);
        if (idx !== -1) {
          users[idx].is_banned = true;
          setItem(STORAGE_KEYS.REAL_USERS, users);
        }
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'user_unbanned' }, ({ payload }) => {
        if (!payload || !payload.userId) return;
        const bannedList = getItem<string[]>(STORAGE_KEYS.BANNED_USER_IDS, []).filter(id => id !== payload.userId);
        setItem(STORAGE_KEYS.BANNED_USER_IDS, bannedList);
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const idx = users.findIndex(u => u.id === payload.userId);
        if (idx !== -1) {
          users[idx].is_banned = false;
          setItem(STORAGE_KEYS.REAL_USERS, users);
        }
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'user_timeout_updated' }, ({ payload }) => {
        if (!payload || !payload.userId) return;
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const idx = users.findIndex(u => u.id === payload.userId);
        if (idx !== -1) {
          users[idx].posting_timeout_until = payload.timeout_until || undefined;
          setItem(STORAGE_KEYS.REAL_USERS, users);
        }
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'user_deleted' }, ({ payload }) => {
        if (!payload || !payload.userId) return;
        const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
        const updated = users.filter(u => u.id !== payload.userId);
        setItem(STORAGE_KEYS.REAL_USERS, updated);
        const curr = getCurrentUser();
        if (curr && curr.id === payload.userId) {
          setCurrentUserSession(null);
        }
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'new_post' }, ({ payload }) => {
        if (!payload || !payload.id) return;
        const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
        if (!posts.some(p => p.id === payload.id)) {
          posts.unshift(payload);
          setItem(STORAGE_KEYS.POSTS, posts);
          window.dispatchEvent(new Event('aether_storage_sync'));
          onSyncNeeded();
        }
      })
      .on('broadcast', { event: 'delete_post' }, ({ payload }) => {
        if (!payload || !payload.postId) return;
        const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
        const updated = posts.filter(p => p.id !== payload.postId);
        setItem(STORAGE_KEYS.POSTS, updated);
        window.dispatchEvent(new Event('aether_storage_sync'));
        onSyncNeeded();
      })
      .on('broadcast', { event: 'vote_updated' }, () => {
        syncWithServer().then(() => onSyncNeeded());
      })
      .subscribe((status) => {
        console.log('[Supabase Realtime Channel Status]:', status);
      });

    activeRealtimeChannel = channel;

    return () => {
      supabase.removeChannel(channel);
      activeRealtimeChannel = null;
    };
  } catch (err) {
    console.warn('[Aether Realtime] Subscription error:', err);
    return () => { };
  }
};

/**
 * Initialize Storage with zero fake users and auto-sync
 */
export const initializeV3Storage = (): void => {
  const currentUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const cleanedUsers = currentUsers.filter(u => !FAKE_MOCK_IDS.includes(u.id));
  if (cleanedUsers.length !== currentUsers.length) {
    setItem(STORAGE_KEYS.REAL_USERS, cleanedUsers);
  }

  const currentId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
  if (currentId && FAKE_MOCK_IDS.includes(currentId)) {
    const firstReal = cleanedUsers[0]?.id || null;
    setItem(STORAGE_KEYS.CURRENT_USER_ID, firstReal);
  }

  // Ensure current user is in saved accounts
  const currentUser = getCurrentUser();
  if (currentUser) {
    addOrUpdateSavedAccount(currentUser);
  }

  // Initial server and cloud sync
  syncWithServer();
};

/* ==========================================================================
   AUTHENTICATION & USERNAME + PASSWORD FLOW (NO EMAIL/PHONE REQUIRED)
   ========================================================================== */

export const normalizeUsername = (raw: string): string =>
  (raw || '')
    .trim()
    .replace(/^@+/, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');

export const checkUsernameAvailable = async (
  rawUsername: string
): Promise<{ available: boolean; normalized: string; reason?: string }> => {
  const normalized = normalizeUsername(rawUsername);
  if (!normalized || normalized.length < 3) {
    return { available: false, normalized, reason: 'Username must be at least 3 characters (letters, numbers, underscores).' };
  }
  if (normalized.length > 24) {
    return { available: false, normalized, reason: 'Username cannot exceed 24 characters.' };
  }

  // 1. LocalStorage check
  const localUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  if (localUsers.some(u => (u.username || '').toLowerCase().trim() === normalized)) {
    return { available: false, normalized, reason: `@${normalized} is already taken.` };
  }

  // 2. Supabase Cloud DB check (`users` table)
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('users')
        .select('id, username')
        .ilike('username', normalized)
        .limit(1);
      if (data && data.length > 0) {
        return { available: false, normalized, reason: `@${normalized} is already taken.` };
      }
    } catch { }
  }

  // 3. Local Server API check
  try {
    const res = await fetch('/api/users');
    if (res.ok) {
      const json = await res.json();
      if (json.users && Array.isArray(json.users)) {
        if (json.users.some((u: any) => (u.username || '').toLowerCase().trim() === normalized)) {
          return { available: false, normalized, reason: `@${normalized} is already taken.` };
        }
      }
    }
  } catch { }

  return { available: true, normalized };
};

export const registerUserWithUsername = async (data: {
  name: string;
  username: string;
  password: string;
}): Promise<{ success: boolean; user?: Profile; message: string }> => {
  const settings = getPlatformSettings();
  if (!settings.signups_enabled) {
    return { success: false, message: 'New account registrations are currently paused by the Administrator.' };
  }

  const cleanName = data.name.trim();
  const cleanPass = data.password;
  if (!cleanName || cleanName.length < 2) {
    return { success: false, message: 'Please enter your full name (at least 2 characters).' };
  }
  if (!cleanPass || cleanPass.length < 6) {
    return { success: false, message: 'Password must be at least 6 characters long.' };
  }

  const check = await checkUsernameAvailable(data.username);
  if (!check.available) {
    return { success: false, message: check.reason || 'That username is unavailable.' };
  }

  const hashed = await hashPassword(cleanPass);
  const nameParts = cleanName.split(/\s+/);
  const firstName = nameParts[0] || cleanName;
  const lastName = nameParts.slice(1).join(' ') || '';
  const userId = `usr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const now = new Date().toISOString();

  const newProfile: Profile = {
    id: userId,
    name: cleanName,
    display_name: cleanName,
    first_name: firstName,
    last_name: lastName,
    username: check.normalized,
    email: '',
    recovery_email: '',
    recovery_phone: '',
    avatar_url: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(check.normalized)}&backgroundColor=0b132b,1c2541,1e293b`,
    bio: 'Hey, I just joined Aether Feed!',
    dlicom_address: '',
    location: '',
    website: '',
    is_verified: true,
    is_golden_verified: false,
    role: 'user',
    is_admin: false,
    is_banned: false,
    followers: [],
    following: [],
    total_votes_received: 0,
    last_active_at: now,
    created_at: now,
    updated_at: now,
    password_hash: hashed,
  };

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  users.unshift(newProfile);
  setItem(STORAGE_KEYS.REAL_USERS, users);
  setItem(STORAGE_KEYS.CURRENT_USER_ID, userId);
  addOrUpdateSavedAccount(newProfile);

  await saveProfileToCloud(newProfile);
  await broadcastRealtimeEvent('user_registered', newProfile);

  try {
    await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: newProfile }),
    });
  } catch { }

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return { success: true, user: newProfile, message: `Welcome to Aether Feed, @${newProfile.username}!` };
};

export const authenticateUserByUsername = async (
  usernameOrHandle: string,
  password: string
): Promise<{ success: boolean; user?: Profile; message: string }> => {
  const cleanUsername = normalizeUsername(usernameOrHandle);
  const cleanPass = password;

  if (!cleanUsername || !cleanPass) {
    return { success: false, message: 'Please enter both your username and password.' };
  }

  const finishLogin = async (matchedUser: any): Promise<{ success: boolean; user?: Profile; message: string }> => {
    const now = new Date().toISOString();
    let finalHash = matchedUser.password_hash || '';
    if (finalHash && !isHashedPassword(finalHash)) {
      finalHash = await hashPassword(cleanPass);
    }

    const reconciled = reconcileFollowGraph([{
      ...matchedUser,
      password_hash: finalHash,
      last_active_at: now,
      updated_at: now,
    }])[0];

    const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => !FAKE_MOCK_IDS.includes(u.id));
    const idx = users.findIndex(u => u.id === reconciled.id || (u.username || '').toLowerCase() === cleanUsername);
    if (idx !== -1) {
      users[idx] = { ...users[idx], ...reconciled };
    } else {
      users.unshift(reconciled);
    }

    setItem(STORAGE_KEYS.REAL_USERS, users);
    setItem(STORAGE_KEYS.CURRENT_USER_ID, reconciled.id);
    addOrUpdateSavedAccount(reconciled);
    await saveProfileToCloud(reconciled);
    syncWithServer();
    return { success: true, user: reconciled, message: 'Signed in successfully.' };
  };

  // 1. Supabase Cloud Database Authentication (`users` table)
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data: supaUsers, error } = await supabase
        .from('users')
        .select('*')
        .ilike('username', cleanUsername)
        .limit(1);

      if (!error && supaUsers && supaUsers.length > 0) {
        const supaUser = supaUsers[0];
        const valid = await verifyPassword(cleanPass, supaUser.password_hash || '');
        if (!valid) {
          return { success: false, message: 'Incorrect password. Please try again.' };
        }
        return finishLogin(supaUser);
      }
    } catch (err) {
      console.warn('[Aether Supabase] Auth query fallback:', err);
    }
  }

  // 2. Direct Server API Authentication
  try {
    const serverRes = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: cleanUsername, password: cleanPass }),
    });

    if (serverRes.ok) {
      const data = await serverRes.json();
      if (data.success && data.user) {
        return finishLogin(data.user);
      } else if (data.message && data.message.includes('Incorrect password')) {
        return { success: false, message: data.message };
      }
    }
  } catch { }

  // 3. Local State Fallback / Sync
  await syncWithServer();
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const user = users.find(u => (u.username || '').toLowerCase().trim() === cleanUsername);

  if (!user) {
    return { success: false, message: `No account found for @${cleanUsername}. Please sign up first.` };
  }

  const valid = await verifyPassword(cleanPass, user.password_hash || '');
  if (!valid) {
    return { success: false, message: 'Incorrect password. Please try again.' };
  }

  return finishLogin(user);
};

// Backward-compatible alias
export const authenticateUser = authenticateUserByUsername;
export const checkEmailExists = async (email: string): Promise<boolean> => {
  const cleanEmail = email.toLowerCase().trim();
  if (!cleanEmail) return false;
  const localUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  return localUsers.some(u => (u.recovery_email || u.email || '').toLowerCase().trim() === cleanEmail);
};

/**
 * 1-Click Multi-Wallet Web3 Authentication (Dlicom, MetaMask, OKX, Injected)
 * Connects specifically to requested wallet extension or browser provider.
 */
export const authenticateWithSpecificWallet = async (
  walletType: 'dlicom' | 'metamask' | 'okx' | 'injected' = 'dlicom'
): Promise<{ success: boolean; user?: Profile; message: string }> => {
  if (typeof window === 'undefined') {
    return { success: false, message: 'Window is not defined.' };
  }

  const win = typeof window !== 'undefined' ? (window as any) : {};
  let targetProvider: any = null;

  if (walletType === 'dlicom') {
    targetProvider = win.dlicom || win.dlicomWallet;
    if (!targetProvider && Array.isArray(win.ethereum?.providers)) {
      targetProvider = win.ethereum.providers.find(
        (p: any) => p.isDlicom || p.isDlicomWallet || p.name?.toLowerCase()?.includes('dlicom')
      );
    }
    if (!targetProvider) targetProvider = win.ethereum;
  } else if (walletType === 'metamask') {
    if (Array.isArray(win.ethereum?.providers)) {
      targetProvider = win.ethereum.providers.find(
        (p: any) => p.isMetaMask && !p.isDlicom && !p.isDlicomWallet
      );
    }
    if (!targetProvider && win.ethereum?.isMetaMask) {
      targetProvider = win.ethereum;
    }
    if (!targetProvider) targetProvider = win.ethereum;
  } else if (walletType === 'okx') {
    targetProvider = win.okxwallet;
    if (!targetProvider && Array.isArray(win.ethereum?.providers)) {
      targetProvider = win.ethereum.providers.find(
        (p: any) => p.isOkxWallet || p.name?.toLowerCase()?.includes('okx')
      );
    }
    if (!targetProvider) targetProvider = win.ethereum;
  } else {
    targetProvider = win.ethereum;
  }

  if (!targetProvider) {
    const walletLabel = walletType === 'dlicom' ? 'Dlicom Wallet' : walletType === 'metamask' ? 'MetaMask' : 'Web3 Wallet';
    return {
      success: false,
      message: `${walletLabel} extension not detected. Please install ${walletLabel} or connect with your 0x address.`,
    };
  }

  const dlicomProvider = targetProvider;

  try {
    let accounts: string[] = [];
    if (typeof dlicomProvider.request === 'function') {
      accounts = await dlicomProvider.request({ method: 'eth_requestAccounts' });
    } else if (typeof dlicomProvider.getAccounts === 'function') {
      accounts = await dlicomProvider.getAccounts();
    } else if (typeof dlicomProvider.connect === 'function') {
      const res = await dlicomProvider.connect();
      if (res && res.accounts) accounts = res.accounts;
      else if (res && res.address) accounts = [res.address];
    }

    if (!accounts || accounts.length === 0) {
      return { success: false, message: 'No Dlicom accounts authorized by wallet.' };
    }

    const rawAddress = accounts[0];
    const cleanAddress = rawAddress.toLowerCase();
    const shortAddress = rawAddress.length > 12 ? `${rawAddress.slice(0, 6)}...${rawAddress.slice(-4)}` : rawAddress;

    // Request Cryptographic Sign-In Popup Message from Dlicom / Web3 Wallet
    const signNonce = Math.floor(100000 + Math.random() * 900000);
    const signMessage = `Welcome to Aether Feed by Dlicom SocialFi!

Sign this cryptographic request to authenticate your Dlicom Wallet session securely.

Wallet Address: ${rawAddress}
Domain: aether-feed.vercel.app
Nonce: ${signNonce}
Issued At: ${new Date().toISOString()}`;

    try {
      if (typeof dlicomProvider.request === 'function') {
        await dlicomProvider.request({
          method: 'personal_sign',
          params: [signMessage, rawAddress],
        });
      }
    } catch (signErr: any) {
      console.warn('[Dlicom Signature Result]:', signErr);
      if (signErr?.code === 4001 || signErr?.message?.toLowerCase().includes('reject') || signErr?.message?.toLowerCase().includes('denied')) {
        return { success: false, message: 'Authentication cancelled: Signature was rejected in wallet.' };
      }
    }

    const formattedEmail = `${cleanAddress}@wallet.dlicom.social`;
    const walletUserId = `dlicom_${cleanAddress}`;

    // Lookup existing profile with 100% cloud sync first
    const existingUser = await lookupExistingWalletProfile(cleanAddress);
    const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => !FAKE_MOCK_IDS.includes(u.id));

    let finalUser: Profile;

    if (existingUser) {
      finalUser = {
        ...existingUser,
        dlicom_address: rawAddress,
        updated_at: new Date().toISOString(),
      };

      const uIdx = users.findIndex(u => u.id === finalUser.id);
      if (uIdx !== -1) {
        users[uIdx] = finalUser;
      } else {
        users.unshift(finalUser);
      }
    } else {
      const generatedAvatar = `https://api.dicebear.com/7.x/identicon/svg?seed=${cleanAddress}&backgroundColor=0b132b,1c2541,1e293b`;

      finalUser = {
        id: walletUserId,
        email: formattedEmail,
        first_name: 'Dlicom',
        last_name: 'Core',
        display_name: shortAddress,
        username: `dlicom_${cleanAddress.slice(2, 8)}`,
        avatar_url: generatedAvatar,
        banner_url: '',
        banner_size: 'standard',
        bio: `Verified Dlicom Core Member • ${shortAddress}`,
        dlicom_address: rawAddress,
        location: 'Dlicom Network',
        website: `https://dlicom.social/user/${rawAddress}`,
        is_verified: true,
        is_golden_verified: false,
        is_admin: false,
        followers: [],
        following: [],
        total_votes_received: 0,
        password_hash: '',
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };

      users.unshift(finalUser);
    }

    setItem(STORAGE_KEYS.REAL_USERS, reconcileFollowGraph(users));
    setItem(STORAGE_KEYS.CURRENT_USER_ID, finalUser.id);
    addOrUpdateSavedAccount(finalUser);

    await saveProfileToCloud(finalUser);
    broadcastRealtimeEvent('user_registered', finalUser);

    await syncWithServer();
    window.dispatchEvent(new Event('aether_storage_sync'));
    if (syncChannel) syncChannel.postMessage('sync');

    return {
      success: true,
      user: finalUser,
      message: `Connected Dlicom Wallet ${shortAddress} successfully!`,
    };
  } catch (err: any) {
    console.error('[Dlicom Wallet Auth Error]:', err);
    if (err?.code === 4001) {
      return { success: false, message: 'Connection request rejected in Dlicom Wallet.' };
    }
    return { success: false, message: err?.message || 'Failed to connect Dlicom Wallet.' };
  }
};

/**
 * Ultra-resilient multi-strategy lookup for existing Dlicom Wallet profile.
 * Ensures 1 Dlicom Wallet Address always resolves strictly to 1 permanent profile across all devices & incognito.
 */
export const lookupExistingWalletProfile = async (cleanAddress: string): Promise<Profile | null> => {
  const normalized = (cleanAddress || '').trim().toLowerCase();
  if (!normalized) return null;

  // 1. Ensure freshest state from Supabase Cloud
  try {
    await syncWithServer();
  } catch (err) {
    console.warn('[Sync lookup notice]:', err);
  }

  // 2. Check local memory/storage
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => !FAKE_MOCK_IDS.includes(u.id));
  const localMatch = users.find(u => {
    const uAddr = (u.dlicom_address || '').toLowerCase().trim();
    const uId = (u.id || '').toLowerCase().trim();
    const uEmail = (u.email || '').toLowerCase().trim();
    const uUsername = (u.username || '').toLowerCase().trim();

    return (
      uAddr === normalized ||
      uId === `dlicom_${normalized}` ||
      uId === `wallet_${normalized}` ||
      uEmail === `${normalized}@wallet.dlicom.social` ||
      uEmail.startsWith(`${normalized}@`) ||
      uUsername === `dlicom_${normalized.slice(2, 8)}` ||
      uUsername === `0x${normalized.slice(2, 8)}`
    );
  });

  if (localMatch) return localMatch;

  // 3. Fallback direct query to Supabase Cloud DB
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      const { data: supaUsers } = await supabase
        .from('users')
        .select('*')
        .or(`id.eq.dlicom_${normalized},id.eq.wallet_${normalized},dlicom_address.ilike.%${normalized}%`)
        .limit(5);

      if (supaUsers && supaUsers.length > 0) {
        return supaUsers[0];
      }
    } catch (err) {
      console.warn('[Aether Supabase] Wallet lookup fallback notice:', err);
    }
  }

  return null;
};

/**
 * Direct 0x Dlicom Address Authentication (Cross-Platform Mobile + PC)
 * Authenticates or creates profile with the given 0x Dlicom Wallet address.
 */
export const authenticateWithDlicomAddress = async (
  rawAddress: string
): Promise<{ success: boolean; user?: Profile; message: string }> => {
  const cleanAddress = (rawAddress || '').trim().toLowerCase();
  if (!cleanAddress.startsWith('0x') || cleanAddress.length < 8) {
    return { success: false, message: 'Please provide a valid 0x Dlicom wallet address.' };
  }

  const shortAddress = cleanAddress.length > 12 ? `${cleanAddress.slice(0, 6)}...${cleanAddress.slice(-4)}` : cleanAddress;
  const formattedEmail = `${cleanAddress}@wallet.dlicom.social`;
  const walletUserId = `dlicom_${cleanAddress}`;

  // Lookup existing profile with 100% cloud sync first
  const existingUser = await lookupExistingWalletProfile(cleanAddress);
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => !FAKE_MOCK_IDS.includes(u.id));

  let finalUser: Profile;

  if (existingUser) {
    finalUser = {
      ...existingUser,
      dlicom_address: rawAddress.trim(),
      updated_at: new Date().toISOString(),
    };

    const uIdx = users.findIndex(u => u.id === finalUser.id);
    if (uIdx !== -1) {
      users[uIdx] = finalUser;
    } else {
      users.unshift(finalUser);
    }
  } else {
    const generatedAvatar = `https://api.dicebear.com/7.x/identicon/svg?seed=${cleanAddress}&backgroundColor=0b132b,1c2541,1e293b`;

    finalUser = {
      id: walletUserId,
      email: formattedEmail,
      first_name: 'Dlicom',
      last_name: 'Core',
      display_name: shortAddress,
      username: `dlicom_${cleanAddress.slice(2, 8)}`,
      avatar_url: generatedAvatar,
      banner_url: '',
      banner_size: 'standard',
      bio: `Verified Dlicom Core Member • ${shortAddress}`,
      dlicom_address: rawAddress.trim(),
      location: 'Dlicom Network',
      website: `https://dlicom.social/user/${rawAddress.trim()}`,
      is_verified: true,
      is_golden_verified: false,
      is_admin: false,
      followers: [],
      following: [],
      total_votes_received: 0,
      password_hash: '',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    users.unshift(finalUser);
  }

  setItem(STORAGE_KEYS.REAL_USERS, reconcileFollowGraph(users));
  setItem(STORAGE_KEYS.CURRENT_USER_ID, finalUser.id);
  addOrUpdateSavedAccount(finalUser);

  await saveProfileToCloud(finalUser);
  broadcastRealtimeEvent('user_registered', finalUser);

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return {
    success: true,
    user: finalUser,
    message: `Connected Dlicom Wallet ${shortAddress} successfully!`,
  };
};

export const authenticateWithDlicomWallet = (walletType: 'dlicom' | 'metamask' | 'okx' | 'injected' = 'dlicom') =>
  authenticateWithSpecificWallet(walletType);

export const authenticateWithWeb3Wallet = authenticateWithSpecificWallet;

export const getCurrentUser = (): Profile | null => {
  const currentId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
  if (!currentId) return null;
  const users = getRealUsers();
  return users.find(u => u.id === currentId) || null;
};

export const setCurrentUserSession = (userId: string | null): void => {
  setItem(STORAGE_KEYS.CURRENT_USER_ID, userId);
  if (userId) {
    const user = getCurrentUser();
    if (user) addOrUpdateSavedAccount(user);
  }
  syncWithServer();
};

export const getRealUsers = (): Profile[] => {
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const clean = reconcileFollowGraph(users);
  if (clean.length !== users.length) {
    setItem(STORAGE_KEYS.REAL_USERS, clean);
  }
  return clean;
};

export const createPasswordChangeOtp = (
  userId: string,
  contactValue: string,
  channel: 'email' | 'phone' = 'email'
): { otp_code: string } => {
  const pending = getItem<Array<any>>(STORAGE_KEYS.PENDING_OTPS, []);
  const otp_code = String(Math.floor(100000 + Math.random() * 900000));
  const expires_at = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  const filtered = pending.filter(p => p.type !== 'password_change' || p.userId !== userId);
  filtered.push({
    userId,
    channel,
    contact: contactValue.trim(),
    email: channel === 'email' ? contactValue.toLowerCase().trim() : '',
    otp_code,
    type: 'password_change',
    expires_at,
  });

  setItem(STORAGE_KEYS.PENDING_OTPS, filtered);
  syncWithServer();
  console.info(`[Aether Recovery] 6-digit OTP (${channel}) for ${userId}: ${otp_code}`);
  return { otp_code };
};

export const verifyPasswordChangeOtp = async (
  userId: string,
  otpCode: string,
  newPassword: string
): Promise<{ success: boolean; message: string }> => {
  const pending = getItem<Array<any>>(STORAGE_KEYS.PENDING_OTPS, []);
  const found = pending.find(p => p.userId === userId && p.type === 'password_change' && p.otp_code === otpCode.trim());

  if (!found) {
    return { success: false, message: 'Invalid verification code.' };
  }

  if (new Date(found.expires_at).getTime() < Date.now()) {
    return { success: false, message: 'Verification code has expired. Please request a new code.' };
  }

  const hashed = await hashPassword(newPassword.trim());
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === userId);
  if (idx !== -1) {
    users[idx].password_hash = hashed;
    users[idx].updated_at = new Date().toISOString();
    setItem(STORAGE_KEYS.REAL_USERS, users);
    addOrUpdateSavedAccount(users[idx]);
    await saveProfileToCloud(users[idx]);
  }

  setItem(STORAGE_KEYS.PENDING_OTPS, pending.filter(p => p !== found));
  await syncWithServer();
  return { success: true, message: 'Password updated successfully!' };
};

export const updateRecoveryContacts = async (
  userId: string,
  recoveryEmail: string,
  recoveryPhone: string
): Promise<Profile | null> => {
  return updateProfileData(userId, {
    recovery_email: recoveryEmail.trim().toLowerCase(),
    recovery_phone: recoveryPhone.trim(),
    email: recoveryEmail.trim().toLowerCase(),
  });
};

export const lookupUserForRecovery = async (
  rawUsername: string
): Promise<{
  found: boolean;
  user?: Profile;
  hasEmail: boolean;
  hasPhone: boolean;
  maskedEmail?: string;
  maskedPhone?: string;
}> => {
  const cleanUsername = normalizeUsername(rawUsername);
  if (!cleanUsername) return { found: false, hasEmail: false, hasPhone: false };

  await syncWithServer();
  let users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  let match = users.find(u => (u.username || '').toLowerCase().trim() === cleanUsername);

  if (!match) {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { data } = await supabase.from('users').select('*').ilike('username', cleanUsername).limit(1);
        if (data && data.length > 0) {
          match = reconcileFollowGraph([data[0]])[0];
        }
      } catch { }
    }
  }

  if (!match) return { found: false, hasEmail: false, hasPhone: false };

  const recEmail = (match.recovery_email || '').trim();
  const recPhone = (match.recovery_phone || '').trim();

  const maskEmail = (em: string) => {
    const at = em.indexOf('@');
    if (at <= 0) return em;
    return `${em.slice(0, Math.min(2, at))}••••${em.slice(at)}`;
  };

  const maskPhone = (ph: string) => {
    if (ph.length <= 4) return '••••';
    return `${'•'.repeat(Math.max(4, ph.length - 4))}${ph.slice(-4)}`;
  };

  return {
    found: true,
    user: match,
    hasEmail: Boolean(recEmail && recEmail.includes('@')),
    hasPhone: Boolean(recPhone && recPhone.length >= 6),
    maskedEmail: recEmail ? maskEmail(recEmail) : undefined,
    maskedPhone: recPhone ? maskPhone(recPhone) : undefined,
  };
};

let lastTouchTs = 0;
export const touchUserActivity = (userId: string): void => {
  const nowMs = Date.now();
  if (nowMs - lastTouchTs < 60000) return;
  lastTouchTs = nowMs;
  const nowIso = new Date(nowMs).toISOString();
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === userId);
  if (idx !== -1) {
    users[idx].last_active_at = nowIso;
    setItem(STORAGE_KEYS.REAL_USERS, users);
    const supabase = getSupabaseClient();
    if (supabase) {
      supabase.from('users').update({ last_active_at: nowIso }).eq('id', userId).then(() => { }, () => { });
    }
  }
};

export const updateProfileData = async (userId: string, updates: Partial<Profile>): Promise<Profile | null> => {
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === userId);
  if (idx === -1) return null;

  const now = new Date().toISOString();
  const updatedUser: Profile = {
    ...users[idx],
    ...updates,
    updated_at: now,
    display_name: updates.first_name && updates.last_name
      ? `${updates.first_name} ${updates.last_name}`
      : (updates.display_name || users[idx].display_name),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);
  addOrUpdateSavedAccount(updatedUser);

  // Cascade author update to all existing posts in LocalStorage
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  let hasPostChanges = false;
  const updatedPosts = posts.map(p => {
    if (p.user_id === userId) {
      hasPostChanges = true;
      return {
        ...p,
        user: updatedUser,
      };
    }
    return p;
  });
  if (hasPostChanges) {
    setItem(STORAGE_KEYS.POSTS, updatedPosts);
  }

  // Cascade sender update to VIP Chat messages in LocalStorage
  const chatMsgs = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
  let hasChatChanges = false;
  const updatedChat = chatMsgs.map(m => {
    if (m.user_id === userId) {
      hasChatChanges = true;
      return {
        ...m,
        sender_name: updatedUser.display_name,
        sender_avatar: updatedUser.avatar_url,
        is_golden: Boolean(updatedUser.is_golden_verified),
      };
    }
    return m;
  });
  if (hasChatChanges) {
    setItem(STORAGE_KEYS.VIP_CHAT, updatedChat);
  }

  // Push updated profile to Supabase Cloud & Local API with fallback
  await saveProfileToCloud(updatedUser);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) {
    syncChannel.postMessage('sync');
  }
  return updatedUser;
};

export const deleteUserAccount = async (userId: string): Promise<boolean> => {
  // 1. Remove from local registered users
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []).filter(u => u.id !== userId);
  setItem(STORAGE_KEYS.REAL_USERS, users);

  // 2. Remove from multi-account switcher
  removeSavedAccount(userId);

  // 3. Remove user posts
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []).filter(p => p.user_id !== userId);
  setItem(STORAGE_KEYS.POSTS, posts);

  // 4. Remove user votes
  const votes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []).filter(v => v.user_id !== userId);
  setItem(STORAGE_KEYS.VOTES, votes);

  // 5. Remove user comments
  const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []).filter(c => c.user_id !== userId);
  setItem(STORAGE_KEYS.POST_COMMENTS, comments);

  // 6. Remove user VIP chat messages
  const vipChat = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []).filter(m => m.user_id !== userId);
  setItem(STORAGE_KEYS.VIP_CHAT, vipChat);

  // 7. Remove user direct messages
  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []).filter(
    m => m.sender_id !== userId && m.receiver_id !== userId
  );
  setItem(STORAGE_KEYS.DIRECT_MESSAGES, dms);

  // 8. Remove user notifications
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []).filter(
    n => n.user_id !== userId && n.actor_id !== userId
  );
  setItem(STORAGE_KEYS.NOTIFICATIONS, notifs);

  // 9. Clear active session if it belongs to this user
  const currentId = getItem<string | null>(STORAGE_KEYS.CURRENT_USER_ID, null);
  if (currentId === userId || !currentId) {
    setItem(STORAGE_KEYS.CURRENT_USER_ID, null);
  }

  // 10. Purge from Supabase Cloud DB
  const supabase = getSupabaseClient();
  if (supabase) {
    try {
      await Promise.all([
        supabase.from('users').delete().eq('id', userId),
        supabase.from('posts').delete().eq('user_id', userId),
        supabase.from('likes').delete().eq('user_id', userId),
        supabase.from('replies').delete().eq('user_id', userId),
        supabase.from('vip_messages').delete().eq('user_id', userId),
        supabase.from('notifications').delete().eq('user_id', userId),
        supabase.from('direct_messages').delete().eq('sender_id', userId),
        supabase.from('direct_messages').delete().eq('receiver_id', userId),
      ]);
    } catch (err) {
      console.warn('[Aether Supabase] Delete user error:', err);
    }
  }

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

/* ==========================================================================
   FOLLOW / UNFOLLOW ENGINE
   ========================================================================== */

export const toggleFollowUser = async (targetUserId: string, currentUserId: string): Promise<{ isFollowing: boolean; targetUser: Profile }> => {
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const currentIdx = users.findIndex(u => u.id === currentUserId);
  const targetIdx = users.findIndex(u => u.id === targetUserId);

  if (currentIdx === -1 || targetIdx === -1) {
    throw new Error('User not found');
  }

  const currentFollowing = Array.isArray(users[currentIdx].following) ? [...users[currentIdx].following] : [];
  const isCurrentlyFollowing = currentFollowing.includes(targetUserId);

  if (isCurrentlyFollowing) {
    users[currentIdx].following = currentFollowing.filter(id => id !== targetUserId);
  } else {
    users[currentIdx].following = Array.from(new Set([...currentFollowing, targetUserId]));

    addNotification({
      user_id: targetUserId,
      actor_id: currentUserId,
      type: 'follow',
    });
  }

  const now = new Date().toISOString();
  users[currentIdx].updated_at = now;

  // Reconcile complete follow graph across all users
  const reconciledUsers = reconcileFollowGraph(users);
  setItem(STORAGE_KEYS.REAL_USERS, reconciledUsers);

  const updatedCurrent = reconciledUsers.find(u => u.id === currentUserId) || reconciledUsers[currentIdx];
  const updatedTarget = reconciledUsers.find(u => u.id === targetUserId) || reconciledUsers[targetIdx];

  addOrUpdateSavedAccount(updatedCurrent);

  // Update Supabase Cloud DB with schema fallback
  await Promise.all([
    saveProfileToCloud(updatedCurrent),
    saveProfileToCloud(updatedTarget),
  ]);

  // Update Local Server API
  try {
    fetch('/api/users/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: sanitizeProfileForSupabase(updatedCurrent) }),
    }).catch(() => { });
    fetch('/api/users/update', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user: sanitizeProfileForSupabase(updatedTarget) }),
    }).catch(() => { });
  } catch { }

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return { isFollowing: !isCurrentlyFollowing, targetUser: updatedTarget };
};

/* ==========================================================================
   POSTS & STATUS UPDATES ENGINE
   ========================================================================== */

export const getRealPosts = (): Post[] => {
  const deletedIds = getDeletedPostIds();
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []).filter(p => !deletedIds.has(p.id));
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const votes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []).filter(v => !deletedIds.has(v.post_id));

  // Build O(1) Hash Maps for ultra-fast lookup
  const userMap = new Map<string, Profile>();
  users.forEach(u => userMap.set(u.id, u));

  const votesMap = new Map<string, { up: number; down: number }>();
  votes.forEach(v => {
    let current = votesMap.get(v.post_id);
    if (!current) {
      current = { up: 0, down: 0 };
      votesMap.set(v.post_id, current);
    }
    if (v.type === 'up') current.up++;
    else if (v.type === 'down') current.down++;
  });

  return posts.map(p => {
    const vCounts = votesMap.get(p.id) || { up: 0, down: 0 };
    const net_votes = vCounts.up - vCounts.down;
    const author = userMap.get(p.user_id) || (p.user && p.user.display_name ? p.user : null) || resolveProfileOrFallback(p.user_id, p.user);

    const rawTime = p.created_at ? new Date(p.created_at).getTime() : 0;
    const isCorrupt = !p.created_at || isNaN(rawTime) || rawTime < (Date.now() - 14 * 86400000);
    const cleanCreatedAt = isCorrupt ? new Date(Date.now() - 2 * 3600000).toISOString() : p.created_at;

    return {
      ...p,
      created_at: cleanCreatedAt,
      votes_up: vCounts.up,
      votes_down: vCounts.down,
      net_votes,
      user: author,
    };
  });
};

export const createRealPost = async (data: {
  title: string;
  description: string;
  image_data: string;
  video_data?: string;
  media_type?: 'image' | 'video' | 'text';
  authorId: string;
  tagged_users?: string[];
  tags?: string[];
  poll?: PollData;
}): Promise<Post> => {
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const author = getRealUsers().find(u => u.id === data.authorId);

  const restriction = isUserPostingRestricted(author);
  if (restriction.restricted) {
    throw new Error(restriction.reason || 'You are restricted from posting.');
  }

  const postId = `post_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const newPost: Post = {
    id: postId,
    user_id: data.authorId,
    user: author,
    title: data.title.trim(),
    description: data.description.trim(),
    image_data: data.image_data,
    video_data: data.video_data,
    media_type: data.media_type || (data.video_data ? 'video' : 'image'),
    tagged_users: data.tagged_users || [],
    tags: data.tags || [],
    poll: data.poll,
    votes_up: 0,
    votes_down: 0,
    net_votes: 0,
    created_at: new Date().toISOString(),
  };

  posts.unshift(newPost);
  setItem(STORAGE_KEYS.POSTS, posts);

  // Auto-extract @mentions from title, description and tagged_users list
  const mentionUsernames = new Set<string>();
  if (data.tagged_users && Array.isArray(data.tagged_users)) {
    data.tagged_users.forEach(u => mentionUsernames.add(u.toLowerCase().replace('@', '').trim()));
  }
  const textMatches = (data.description + ' ' + (data.title || '')).match(/@([a-zA-Z0-9_]+)/g);
  if (textMatches) {
    textMatches.forEach(m => mentionUsernames.add(m.replace('@', '').toLowerCase().trim()));
  }

  const allUsers = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  mentionUsernames.forEach(uname => {
    const taggedUser = allUsers.find(u => u.username.toLowerCase() === uname);
    if (taggedUser && taggedUser.id !== data.authorId) {
      addNotification({
        user_id: taggedUser.id,
        actor_id: data.authorId,
        post_id: postId,
        type: 'tag',
      });
    }
  });

  // Direct Server Dispatch
  try {
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post: newPost }),
    }).catch(() => { });
  } catch { }

  // Send to Supabase Cloud with schema fallback
  await savePostToCloud(newPost);
  await broadcastRealtimeEvent('new_post', newPost);
  await syncWithServer();

  window.dispatchEvent(
    new CustomEvent('aether_post_broadcast', {
      detail: { post: newPost, authorId: data.authorId }
    })
  );

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return newPost;
};

export const deleteRealPost = async (postId: string, userId?: string): Promise<boolean> => {
  // 1. Mark as deleted in tombstone set so sync never restores it
  const deletedList = getItem<string[]>(STORAGE_KEYS.DELETED_POST_IDS, []);
  if (!deletedList.includes(postId)) {
    deletedList.push(postId);
    setItem(STORAGE_KEYS.DELETED_POST_IDS, deletedList);
  }

  // 2. Remove from local posts list
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const idx = posts.findIndex(p => p.id === postId && (p.user_id === userId || !userId));
  if (idx !== -1) {
    posts.splice(idx, 1);
    setItem(STORAGE_KEYS.POSTS, posts);
  }

  // 3. Remove votes and notifications
  const votes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []).filter(v => v.post_id !== postId);
  setItem(STORAGE_KEYS.VOTES, votes);

  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []).filter(n => n.post_id !== postId);
  setItem(STORAGE_KEYS.NOTIFICATIONS, notifs);

  // 4. Recalculate author's total votes
  if (userId) {
    const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
    const authorIdx = users.findIndex(u => u.id === userId);
    if (authorIdx !== -1) {
      const authorPosts = posts.filter(p => p.user_id === userId);
      users[authorIdx].total_votes_received = authorPosts.reduce((acc, p) => acc + p.net_votes, 0);
      setItem(STORAGE_KEYS.REAL_USERS, users);
    }
  }

  // 5. Delete from Supabase Cloud DB directly + soft marker
  const supabase = getSupabaseClient();
  if (supabase) {
    // Soft mark post as deleted in description field so all devices filter it out even if SQL DELETE is blocked by RLS
    await supabase.from('posts').update({
      title: '[DELETED]',
      description: '[DELETED]',
      is_deleted: true,
    }).eq('id', postId).then(() => { }, () => { });

    await supabase.from('posts').delete().eq('id', postId).then(() => { }, (err) => console.warn('[Supabase Delete Post]', err));
    await supabase.from('likes').delete().eq('post_id', postId).then(() => { }, () => { });
    await supabase.from('replies').delete().eq('post_id', postId).then(() => { }, () => { });
    await supabase.from('notifications').delete().eq('post_id', postId).then(() => { }, () => { });
  }

  // 6. Delete from local server storage
  try {
    fetch(`/api/posts?id=${encodeURIComponent(postId)}`, {
      method: 'DELETE',
    }).catch(() => { });
  } catch { }

  await broadcastRealtimeEvent('delete_post', { postId });
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

export const updateRealPostText = async (
  postId: string,
  userId: string,
  description: string,
  title?: string
): Promise<Post | null> => {
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const idx = posts.findIndex(p => p.id === postId && (p.user_id === userId || isUserAdmin(userId)));
  if (idx === -1) return null;

  const now = new Date().toISOString();
  posts[idx] = {
    ...posts[idx],
    description: description.trim(),
    title: title ? title.trim() : posts[idx].title,
    updated_at: now,
  };

  setItem(STORAGE_KEYS.POSTS, posts);
  await savePostToCloud(posts[idx]);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return posts[idx];
};

export const togglePinHomePost = async (
  postId: string,
  adminId: string
): Promise<{ success: boolean; isPinned: boolean }> => {
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const admin = users.find(u => u.id === adminId);
  if (!admin || !isUserAdmin(admin)) {
    return { success: false, isPinned: false };
  }

  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const idx = posts.findIndex(p => p.id === postId);
  if (idx === -1) return { success: false, isPinned: false };

  const currentPin = Boolean(posts[idx].is_pinned_home);
  const newPinState = !currentPin;
  posts[idx] = {
    ...posts[idx],
    is_pinned_home: newPinState,
    updated_at: new Date().toISOString(),
  };

  setItem(STORAGE_KEYS.POSTS, posts);

  // Sync to local server
  try {
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post: posts[idx] }),
    }).catch(() => { });
  } catch { }

  // Sync to Supabase Cloud
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('posts').update({
      is_pinned_home: newPinState,
    }).eq('id', postId).then(() => { }, (err) => console.warn('[Supabase Pin Update]', err));
  }

  await broadcastRealtimeEvent('pin_post', {
    post_id: postId,
    is_pinned_home: newPinState,
    is_pinned_profile: posts[idx].is_pinned_profile,
  });

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return { success: true, isPinned: newPinState };
};

export const togglePinProfilePost = async (
  postId: string,
  userId: string
): Promise<{ success: boolean; isPinned: boolean }> => {
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const idx = posts.findIndex(p => p.id === postId && p.user_id === userId);
  if (idx === -1) return { success: false, isPinned: false };

  const currentPin = Boolean(posts[idx].is_pinned_profile);
  const newPinState = !currentPin;
  posts[idx] = {
    ...posts[idx],
    is_pinned_profile: newPinState,
    updated_at: new Date().toISOString(),
  };

  setItem(STORAGE_KEYS.POSTS, posts);

  // Sync to local server
  try {
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post: posts[idx] }),
    }).catch(() => { });
  } catch { }

  // Sync to Supabase Cloud
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('posts').update({
      is_pinned_profile: newPinState,
    }).eq('id', postId).then(() => { }, (err) => console.warn('[Supabase Pin Profile Update]', err));
  }

  await broadcastRealtimeEvent('pin_post', {
    post_id: postId,
    is_pinned_home: posts[idx].is_pinned_home,
    is_pinned_profile: newPinState,
  });

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return { success: true, isPinned: newPinState };
};

export const toggleRepostAction = async (
  postId: string,
  userId: string
): Promise<{ isReposted: boolean; repostsCount: number }> => {
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const idx = posts.findIndex(p => p.id === postId);
  if (idx === -1) throw new Error('Post not found');

  const existingList = Array.isArray(posts[idx].reposted_by) ? [...posts[idx].reposted_by!] : [];
  const alreadyReposted = existingList.includes(userId);
  const updatedList = alreadyReposted
    ? existingList.filter(id => id !== userId)
    : Array.from(new Set([...existingList, userId]));

  posts[idx] = {
    ...posts[idx],
    reposted_by: updatedList,
    reposts_count: updatedList.length,
    updated_at: new Date().toISOString(),
  };

  setItem(STORAGE_KEYS.POSTS, posts);

  if (!alreadyReposted && posts[idx].user_id !== userId) {
    addNotification({
      user_id: posts[idx].user_id,
      actor_id: userId,
      post_id: postId,
      type: 'repost',
    });
  }

  const supabase = getSupabaseClient();
  if (supabase) {
    supabase
      .from('posts')
      .update({
        reposted_by: updatedList,
        reposts_count: updatedList.length,
        updated_at: posts[idx].updated_at,
      })
      .eq('id', postId)
      .then(() => { }, () => { });
  }

  try {
    fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ post: posts[idx] }),
    }).catch(() => { });
  } catch { }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return { isReposted: !alreadyReposted, repostsCount: updatedList.length };
};

/* ==========================================================================
   DUAL UPVOTE / DOWNVOTE ENGINE
   ========================================================================== */

export const getVotesList = (): VoteRecord[] => {
  return getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []);
};

export const votePostAction = async (
  postId: string,
  userId: string,
  voteType: 'up' | 'down'
): Promise<{
  userVote: 'up' | 'down' | null;
  netVotes: number;
  votesUp: number;
  votesDown: number;
}> => {
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const votes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []);
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);

  const postIdx = posts.findIndex(p => p.id === postId);
  if (postIdx === -1) {
    throw new Error('Post not found');
  }

  const canonicalVoteId = `vote_${userId}_${postId}`;
  const existingVoteIdx = votes.findIndex(v => (v.user_id === userId && v.post_id === postId) || v.id === canonicalVoteId);

  let finalUserVote: 'up' | 'down' | null = null;

  if (existingVoteIdx !== -1) {
    const prevVote = votes[existingVoteIdx];
    if (prevVote.type === voteType) {
      // Toggle off
      votes.splice(existingVoteIdx, 1);
      finalUserVote = null;
    } else {
      // Change vote direction
      votes[existingVoteIdx] = {
        id: canonicalVoteId,
        user_id: userId,
        post_id: postId,
        type: voteType,
        created_at: new Date().toISOString(),
      };
      finalUserVote = voteType;
    }
  } else {
    // New vote
    votes.push({
      id: canonicalVoteId,
      user_id: userId,
      post_id: postId,
      type: voteType,
      created_at: new Date().toISOString(),
    });
    finalUserVote = voteType;

    if (posts[postIdx].user_id !== userId) {
      addNotification({
        user_id: posts[postIdx].user_id,
        actor_id: userId,
        post_id: postId,
        type: voteType === 'up' ? 'vote_up' : 'vote_down',
      });
    }
  }

  // Deterministically compute exact post vote counts from updated votes array
  const postVotes = votes.filter(v => v.post_id === postId);
  posts[postIdx].votes_up = postVotes.filter(v => v.type === 'up').length;
  posts[postIdx].votes_down = postVotes.filter(v => v.type === 'down').length;
  posts[postIdx].net_votes = posts[postIdx].votes_up - posts[postIdx].votes_down;

  const authorId = posts[postIdx].user_id;
  const authorPosts = posts.filter(p => p.user_id === authorId);
  const totalVotesReceived = authorPosts.reduce((acc, p) => acc + p.net_votes, 0);

  const authorIdx = users.findIndex(u => u.id === authorId);
  if (authorIdx !== -1) {
    users[authorIdx].total_votes_received = totalVotesReceived;
    setItem(STORAGE_KEYS.REAL_USERS, users);
  }

  setItem(STORAGE_KEYS.POSTS, posts);
  setItem(STORAGE_KEYS.VOTES, votes);

  // Local server sync
  if (finalUserVote === null) {
    fetch(`/api/votes?id=${encodeURIComponent(canonicalVoteId)}&post_id=${encodeURIComponent(postId)}&user_id=${encodeURIComponent(userId)}`, {
      method: 'DELETE'
    }).catch(() => { });
  } else {
    fetch('/api/votes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: canonicalVoteId,
        user_id: userId,
        post_id: postId,
        type: finalUserVote,
        created_at: new Date().toISOString(),
      })
    }).catch(() => { });
  }

  // Supabase Cloud DB sync (non-blocking in background)
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase
      .from('posts')
      .update({
        votes_up: posts[postIdx].votes_up,
        votes_down: posts[postIdx].votes_down,
        net_votes: posts[postIdx].net_votes,
      })
      .eq('id', postId)
      .then(() => { }, (err: any) => console.warn('[Aether Supabase] Post vote update error:', err));

    if (finalUserVote === null) {
      supabase.from('likes').delete().eq('id', canonicalVoteId).then(() => { }, () => { });
      supabase.from('likes').delete().match({ user_id: userId, post_id: postId }).then(() => { }, () => { });
    } else {
      supabase.from('likes').upsert({
        id: canonicalVoteId,
        user_id: userId,
        post_id: postId,
        type: finalUserVote,
        created_at: new Date().toISOString(),
      }).then(() => { }, (err: any) => console.warn('[Aether Supabase] Like record upsert error:', err));
    }

    supabase
      .from('users')
      .update({ total_votes_received: totalVotesReceived })
      .eq('id', authorId)
      .then(() => { }, () => { });
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  syncWithServer(); // Non-blocking async background sync

  return {
    userVote: finalUserVote,
    netVotes: posts[postIdx].net_votes,
    votesUp: posts[postIdx].votes_up,
    votesDown: posts[postIdx].votes_down,
  };
};

export const votePollAction = async (postId: string, optionId: string, userId: string): Promise<Post | null> => {
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const postIdx = posts.findIndex(p => p.id === postId);
  if (postIdx === -1) return null;

  const post = posts[postIdx];
  if (!post.poll || !Array.isArray(post.poll.options)) return null;

  const updatedOptions: PollOption[] = post.poll.options.map(opt => {
    const cleanVotes = Array.isArray(opt.votes) ? opt.votes.filter(uId => uId !== userId) : [];
    if (opt.id === optionId) {
      cleanVotes.push(userId);
    }
    return {
      ...opt,
      votes: cleanVotes,
    };
  });

  const totalVotes = updatedOptions.reduce((acc, opt) => acc + opt.votes.length, 0);

  const updatedPoll: PollData = {
    ...post.poll,
    options: updatedOptions,
    total_votes: totalVotes,
  };

  posts[postIdx].poll = updatedPoll;
  posts[postIdx].updated_at = new Date().toISOString();

  setItem(STORAGE_KEYS.POSTS, posts);
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  // Supabase background sync
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase
      .from('posts')
      .update({
        poll: updatedPoll,
        updated_at: posts[postIdx].updated_at,
      })
      .eq('id', postId)
      .then(() => { }, () => { });
  }

  return posts[postIdx];
};

export const getUserUpvotedPosts = (userId: string): Post[] => {
  const votes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []);
  const upvotedPostIds = new Set(votes.filter(v => v.user_id === userId && v.type === 'up').map(v => v.post_id));
  const posts = getRealPosts();
  return posts.filter(p => upvotedPostIds.has(p.id));
};

/* ==========================================================================
   REAL LEADERBOARD (REAL USERS ONLY)
   ========================================================================== */

export const getRealLeaderboard = (): Array<Profile & { rank: number; posts_count: number }> => {
  const users = getRealUsers();
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);

  // Compute posts count and total net votes for every registered real user
  const list = users.map(user => {
    const userPosts = posts.filter(p => p.user_id === user.id);
    const postNetVotes = userPosts.reduce((acc, p) => acc + (p.net_votes || 0), 0);
    const totalVotes = Math.max(user.total_votes_received || 0, postNetVotes);
    return {
      ...user,
      display_name: user.display_name || user.username || 'Creator',
      username: user.username || `creator_${user.id.slice(-4)}`,
      avatar_url: user.avatar_url || DEFAULT_DLICOM_AVATAR,
      bio: user.bio || '',
      total_votes_received: totalVotes,
      posts_count: userPosts.length,
    };
  });

  list.sort((a, b) => {
    if (b.total_votes_received !== a.total_votes_received) {
      return b.total_votes_received - a.total_votes_received;
    }
    if (b.posts_count !== a.posts_count) {
      return b.posts_count - a.posts_count;
    }
    return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
  });

  return list.map((u, i) => ({
    ...u,
    rank: i + 1,
  }));
};

/* ==========================================================================
   NOTIFICATIONS ENGINE
   ========================================================================== */

/* ==========================================================================
   WEB & MOBILE PUSH NOTIFICATIONS ENGINE
   ========================================================================== */

export const getPushNotificationPermissionStatus = (): 'granted' | 'denied' | 'default' | 'unsupported' => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
};

export const requestPushNotificationPermission = async (): Promise<boolean> => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  try {
    const permission = await Notification.requestPermission();
    if (permission === 'granted') {
      sendNativePushNotification(
        'Aether Notifications Active',
        'You will now receive direct real-time alerts on your device for posts, replies, upvotes, and messages.',
        '/logo.jpg'
      );
      return true;
    }
    return false;
  } catch (err) {
    console.warn('[Push Notification Permission Error]', err);
    return false;
  }
};

export const sendNativePushNotification = (
  title: string,
  body: string,
  icon: string = '/logo.jpg',
  tag?: string
): void => {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    const options: NotificationOptions = {
      body,
      icon,
      badge: '/logo.jpg',
      tag: tag || `aether-${Date.now()}`,
      silent: false,
    };

    if ('vibrate' in navigator) {
      // @ts-ignore
      options.vibrate = [200, 100, 200];
    }

    const n = new Notification(title, options);
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch (err) {
    console.warn('[Native Push Notification Error]', err);
  }
};

export const addNotification = (item: {
  user_id: string;
  actor_id: string;
  post_id?: string;
  type: NotificationItem['type'];
}): void => {
  const list = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const newNotif: NotificationItem = {
    id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    user_id: item.user_id,
    actor_id: item.actor_id,
    post_id: item.post_id || undefined,
    type: item.type,
    is_read: false,
    created_at: new Date().toISOString(),
  };

  list.unshift(newNotif);
  setItem(STORAGE_KEYS.NOTIFICATIONS, list);

  // Send native mobile / browser push notification if recipient is active or logged in
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const actor = users.find(u => u.id === item.actor_id);
  const currentUser = getCurrentUser();

  if (currentUser && currentUser.id === item.user_id && item.actor_id !== currentUser.id) {
    const actorName = actor?.display_name || 'Someone';
    let notifTitle = 'Aether Feed';
    let notifBody = 'You have a new update';

    if (item.type === 'vote_up') {
      notifTitle = 'New Upvote! ▲';
      notifBody = `${actorName} upvoted your artwork.`;
    } else if (item.type === 'vote_down') {
      notifTitle = 'Vote Update ▼';
      notifBody = `${actorName} voted on your artwork.`;
    } else if (item.type === 'repost') {
      notifTitle = 'Post Reposted 🔁';
      notifBody = `${actorName} reposted your post.`;
    } else if (item.type === 'comment') {
      notifTitle = 'New Comment / Reply 💬';
      notifBody = `${actorName} commented on your post.`;
    } else if (item.type === 'follow') {
      notifTitle = 'New Follower 🌟';
      notifBody = `${actorName} started following your profile.`;
    } else if (item.type === 'new_post') {
      notifTitle = 'New Artwork Broadcast 🎨';
      notifBody = `${actorName} shared a new post.`;
    } else if (item.type === 'dm') {
      notifTitle = 'New Direct Message 💬';
      notifBody = `${actorName} sent you a direct message.`;
    } else if (item.type === 'tag' || item.type === 'mention') {
      notifTitle = 'You were mentioned! @';
      notifBody = `${actorName} mentioned/tagged you in a message.`;
    }

    sendNativePushNotification(notifTitle, notifBody, actor?.avatar_url || '/logo.jpg');
  }

  // Send to Supabase Cloud
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').upsert({
      id: newNotif.id,
      user_id: newNotif.user_id,
      actor_id: newNotif.actor_id,
      post_id: newNotif.post_id || null,
      type: newNotif.type,
      is_read: newNotif.is_read,
      created_at: newNotif.created_at,
    }).then(() => { }, (err) => console.warn('[Supabase Notification Upsert Error]', err));
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
};

export const getNotificationsForRealUser = (userId: string): NotificationItem[] => {
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);

  return notifs
    .filter(n => n.user_id === userId)
    .map(n => ({
      ...n,
      actor: users.find(u => u.id === n.actor_id),
      post: n.post_id ? posts.find(p => p.id === n.post_id) : undefined,
    }));
};

export const markNotificationAsRead = (notifId: string): void => {
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const idx = notifs.findIndex(n => n.id === notifId);
  if (idx !== -1) {
    notifs[idx].is_read = true;
    setItem(STORAGE_KEYS.NOTIFICATIONS, notifs);
  }
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').update({ is_read: true }).eq('id', notifId).then(() => { }, () => { });
  }
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
};

export const markAllNotificationsRead = (userId: string): void => {
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  let changed = false;
  notifs.forEach(n => {
    if (n.user_id === userId && !n.is_read) {
      n.is_read = true;
      changed = true;
    }
  });
  if (changed) {
    setItem(STORAGE_KEYS.NOTIFICATIONS, notifs);
  }
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').update({ is_read: true }).eq('user_id', userId).then(() => { }, () => { });
  }
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
};

export const clearReadNotifications = (userId: string): void => {
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const clearedIds: string[] = [];
  const remaining = notifs.filter(n => {
    if (n.user_id === userId && n.is_read) {
      clearedIds.push(n.id);
      return false;
    }
    return true;
  });

  // Persist cleared IDs so Supabase background sync never restores them
  const deletedList = getItem<string[]>(STORAGE_KEYS.DELETED_NOTIFICATION_IDS, []);
  clearedIds.forEach(id => {
    if (!deletedList.includes(id)) deletedList.push(id);
  });
  setItem(STORAGE_KEYS.DELETED_NOTIFICATION_IDS, deletedList);
  setItem(STORAGE_KEYS.NOTIFICATIONS, remaining);

  const supabase = getSupabaseClient();
  if (supabase && clearedIds.length > 0) {
    supabase.from('notifications').delete().in('id', clearedIds).then(() => { }, () => { });
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
};

export const deleteNotification = (notifId: string): void => {
  const deletedList = getItem<string[]>(STORAGE_KEYS.DELETED_NOTIFICATION_IDS, []);
  if (!deletedList.includes(notifId)) {
    deletedList.push(notifId);
    setItem(STORAGE_KEYS.DELETED_NOTIFICATION_IDS, deletedList);
  }

  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  const remaining = notifs.filter(n => n.id !== notifId);
  setItem(STORAGE_KEYS.NOTIFICATIONS, remaining);

  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').delete().eq('id', notifId).then(() => { }, () => { });
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
};

/* ==========================================================================
   THEME MODE
   ========================================================================== */

export const getThemeMode = (): ThemeMode => {
  return getItem<ThemeMode>(STORAGE_KEYS.THEME_MODE, 'dark');
};

export const setThemeMode = (mode: ThemeMode): void => {
  setItem(STORAGE_KEYS.THEME_MODE, mode);
  const root = document.documentElement;
  if (mode === 'dark') {
    root.classList.add('dark');
    root.classList.remove('light');
  } else {
    root.classList.add('light');
    root.classList.remove('dark');
  }
};

/* ==========================================================================
   ADMIN CONSOLE & SCAMMER / BOT MODERATION ENGINE
   ========================================================================== */

export const ROOT_ADMIN_EMAIL = 'promanas018@gmail.com';

export const getAdminEmails = (): string[] => {
  const saved = getItem<string[]>(STORAGE_KEYS.ADMIN_EMAILS, []);
  const set = new Set<string>(saved.map(e => e.toLowerCase().trim()));
  set.add(ROOT_ADMIN_EMAIL.toLowerCase());
  return Array.from(set);
};

export const isUserAdmin = (userOrIdentifier?: Profile | string | null): boolean => {
  if (!userOrIdentifier) return false;

  const adminEmailList = getAdminEmails().map(e => e.toLowerCase().trim());

  if (typeof userOrIdentifier === 'object') {
    if (userOrIdentifier.role === 'admin') return true;
    const email = (userOrIdentifier.recovery_email || userOrIdentifier.email || '').toLowerCase().trim();
    if (email === ROOT_ADMIN_EMAIL.toLowerCase()) return true;
    if (userOrIdentifier.is_admin === true) return true;
    if (email && adminEmailList.includes(email)) return true;
    return false;
  }

  const clean = userOrIdentifier.toLowerCase().trim();
  if (clean === ROOT_ADMIN_EMAIL.toLowerCase()) return true;
  if (adminEmailList.includes(clean)) return true;

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const found = users.find(
    u =>
      u.id === userOrIdentifier ||
      (u.username || '').toLowerCase().trim() === clean ||
      (u.recovery_email || u.email || '').toLowerCase().trim() === clean
  );
  return Boolean(
    found &&
      (found.role === 'admin' ||
        found.is_admin === true ||
        adminEmailList.includes((found.recovery_email || found.email || '').toLowerCase().trim()))
  );
};

export const addAdminEmail = async (newEmailOrWallet: string, actorEmail?: string): Promise<boolean> => {
  if (actorEmail && !isUserAdmin(actorEmail)) return false;
  const clean = newEmailOrWallet.toLowerCase().trim();
  if (!clean || (!clean.includes('@') && !clean.startsWith('0x'))) return false;

  const current = getAdminEmails();
  if (!current.includes(clean)) {
    current.push(clean);
    setItem(STORAGE_KEYS.ADMIN_EMAILS, current);
  }

  // Update target user's is_admin flag in REAL_USERS and push to Supabase Cloud DB
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(
    u => (u.email || '').toLowerCase().trim() === clean ||
      (u.dlicom_address || '').toLowerCase().trim() === clean ||
      u.id.toLowerCase() === `wallet_${clean}` ||
      u.id.toLowerCase() === clean
  );
  let targetUserId = '';
  if (idx !== -1) {
    targetUserId = users[idx].id;
    users[idx] = {
      ...users[idx],
      role: 'admin',
      is_admin: true,
      is_golden_verified: true,
      is_verified: true,
      updated_at: new Date().toISOString(),
    };
    setItem(STORAGE_KEYS.REAL_USERS, users);
    await saveProfileToCloud(users[idx]);
  }

  // Cloud Supabase Persistence (Multi-Device Guarantee)
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').upsert({
      id: `admin_grant_${clean}`,
      user_id: targetUserId || null,
      actor_id: actorEmail || 'root_admin',
      type: 'admin_grant',
      post_id: null,
      is_read: false,
      created_at: new Date().toISOString(),
    }).then(() => { }, () => { });

    if (clean.includes('@')) {
      supabase.from('users').update({
        role: 'admin',
        is_golden_verified: true,
        is_verified: true,
        updated_at: new Date().toISOString(),
      }).eq('recovery_email', clean).then(() => { }, () => { });
    } else if (targetUserId) {
      supabase.from('users').update({
        role: 'admin',
        is_golden_verified: true,
        is_verified: true,
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    }
  }

  // Real-time broadcast
  broadcastRealtimeEvent('user_admin_updated', { email: clean, userId: targetUserId, is_admin: true });

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

export const removeAdminEmail = async (targetEmailOrWallet: string, actorEmail?: string): Promise<boolean> => {
  if (actorEmail && !isUserAdmin(actorEmail)) return false;
  const clean = targetEmailOrWallet.toLowerCase().trim();
  if (clean === ROOT_ADMIN_EMAIL.toLowerCase()) return false;

  const current = getAdminEmails().filter(e => e !== clean);
  setItem(STORAGE_KEYS.ADMIN_EMAILS, current);

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(
    u => (u.email || '').toLowerCase().trim() === clean ||
      (u.dlicom_address || '').toLowerCase().trim() === clean ||
      u.id.toLowerCase() === `wallet_${clean}` ||
      u.id.toLowerCase() === clean
  );
  let targetUserId = '';
  if (idx !== -1) {
    targetUserId = users[idx].id;
    users[idx] = {
      ...users[idx],
      role: 'user',
      is_admin: false,
      updated_at: new Date().toISOString(),
    };
    setItem(STORAGE_KEYS.REAL_USERS, users);
    await saveProfileToCloud(users[idx]);
  }

  // Cloud Supabase Persistence
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').delete().eq('id', `admin_grant_${clean}`).then(() => { }, () => { });

    if (clean.includes('@')) {
      supabase.from('users').update({
        role: 'user',
        updated_at: new Date().toISOString(),
      }).eq('recovery_email', clean).then(() => { }, () => { });
    } else if (targetUserId) {
      supabase.from('users').update({
        role: 'user',
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    }
  }

  // Real-time broadcast
  broadcastRealtimeEvent('user_admin_updated', { email: clean, userId: targetUserId, is_admin: false });

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

/**
 * Toggle Admin Team privileges for any user directly by targetUserId
 */
export const adminToggleAdminRole = async (targetUserId: string, actorEmail?: string): Promise<Profile | null> => {
  if (actorEmail && !isUserAdmin(actorEmail)) return null;

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) return null;

  const userEmail = (users[idx].email || '').toLowerCase().trim();
  if (userEmail === ROOT_ADMIN_EMAIL.toLowerCase()) {
    return null; // Root super admin cannot be toggled
  }

  const nextAdmin = !(users[idx].role === 'admin' || users[idx].is_admin);
  const updatedUser: Profile = {
    ...users[idx],
    role: nextAdmin ? 'admin' : 'user',
    is_admin: nextAdmin,
    is_golden_verified: nextAdmin ? true : users[idx].is_golden_verified,
    is_verified: nextAdmin ? true : users[idx].is_verified,
    updated_at: new Date().toISOString(),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);

  const currentAdmins = getAdminEmails();
  if (nextAdmin) {
    if (userEmail && !currentAdmins.includes(userEmail)) {
      currentAdmins.push(userEmail);
      setItem(STORAGE_KEYS.ADMIN_EMAILS, currentAdmins);
    }
  } else {
    const cleanAdmins = currentAdmins.filter(e => e !== userEmail);
    setItem(STORAGE_KEYS.ADMIN_EMAILS, cleanAdmins);
  }

  // Cloud Supabase Persistence (Multi-Device Guarantee)
  const supabase = getSupabaseClient();
  if (supabase) {
    if (nextAdmin) {
      supabase.from('notifications').upsert({
        id: `admin_grant_${userEmail || targetUserId}`,
        user_id: targetUserId,
        actor_id: actorEmail || 'root_admin',
        type: 'admin_grant',
        post_id: null,
        is_read: false,
        created_at: new Date().toISOString(),
      }).then(() => { }, () => { });

      supabase.from('users').update({
        role: 'admin',
        is_golden_verified: true,
        is_verified: true,
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    } else {
      supabase.from('notifications').delete().eq('id', `admin_grant_${userEmail || targetUserId}`).then(() => { }, () => { });

      supabase.from('users').update({
        role: 'user',
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    }
  }

  // Real-time broadcast
  broadcastRealtimeEvent('user_admin_updated', { email: userEmail, userId: targetUserId, is_admin: nextAdmin });

  await saveProfileToCloud(updatedUser);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return updatedUser;
};

/**
 * Ban User Account & Suppress Content
 * Sets is_banned to true, persists cloud ban record, and synchronizes platform-wide.
 */
export const adminBanUser = async (targetUserId: string, actorEmail?: string): Promise<{ success: boolean; message: string }> => {
  if (actorEmail && !isUserAdmin(actorEmail)) {
    return { success: false, message: 'Unauthorized: Admin privileges required.' };
  }

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) {
    return { success: false, message: 'User not found.' };
  }

  const targetUser = users[idx];
  if (targetUser.email.toLowerCase().trim() === ROOT_ADMIN_EMAIL.toLowerCase()) {
    return { success: false, message: 'Cannot ban the Root Super Admin.' };
  }

  const updatedUser: Profile = {
    ...targetUser,
    is_banned: true,
    updated_at: new Date().toISOString(),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);

  // 1. Maintain persistent Banned list
  const bannedList = getItem<string[]>(STORAGE_KEYS.BANNED_USER_IDS, []);
  if (!bannedList.includes(targetUserId)) {
    bannedList.push(targetUserId);
    setItem(STORAGE_KEYS.BANNED_USER_IDS, bannedList);
  }

  // 2. Real-time websocket broadcast to all connected devices/tabs
  broadcastRealtimeEvent('user_banned', { userId: targetUserId });

  // 3. Cloud Supabase Persistence (Multi-Device Guarantee)
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').upsert({
      id: `ban_record_${targetUserId}`,
      user_id: targetUserId,
      actor_id: actorEmail || 'admin',
      type: 'ban_record',
      post_id: null,
      is_read: false,
      created_at: new Date().toISOString(),
    }).then(() => { }, () => { });

    supabase.from('users').update({
      is_banned: true,
      updated_at: new Date().toISOString(),
    }).eq('id', targetUserId).then(() => { }, () => { });
  }

  await saveProfileToCloud(updatedUser);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return { success: true, message: `User @${targetUser.username} has been banned.` };
};

/**
 * Toggle Verified Checkmark badge for any user
 */
export const adminToggleVerifyUser = async (targetUserId: string, actorEmail?: string): Promise<Profile | null> => {
  if (actorEmail && !isUserAdmin(actorEmail)) return null;

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) return null;

  const updatedUser: Profile = {
    ...users[idx],
    is_verified: !users[idx].is_verified,
    updated_at: new Date().toISOString(),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);
  await saveProfileToCloud(updatedUser);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return updatedUser;
};

/**
 * Toggle Golden Checkmark (VIP Badge) for any user
 * Note: Granting Golden Checkmark does NOT give Admin privileges!
 */
export const adminToggleGoldenVerifyUser = async (targetUserId: string, actorEmail?: string): Promise<Profile | null> => {
  if (actorEmail && !isUserAdmin(actorEmail)) return null;

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) return null;

  const nextGolden = !users[idx].is_golden_verified;
  const updatedUser: Profile = {
    ...users[idx],
    is_golden_verified: nextGolden,
    is_verified: true,
    updated_at: new Date().toISOString(),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);

  // Maintain persistent Admin verification override list
  const goldenList = getItem<string[]>(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, []);
  const revokedList = getItem<string[]>(STORAGE_KEYS.REVOKED_GOLDEN_USER_IDS, []);

  if (nextGolden) {
    if (!goldenList.includes(targetUserId)) goldenList.push(targetUserId);
    const cleanRevoked = revokedList.filter(id => id !== targetUserId);
    setItem(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, goldenList);
    setItem(STORAGE_KEYS.REVOKED_GOLDEN_USER_IDS, cleanRevoked);
  } else {
    const cleanGolden = goldenList.filter(id => id !== targetUserId);
    if (!revokedList.includes(targetUserId)) revokedList.push(targetUserId);
    setItem(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, cleanGolden);
    setItem(STORAGE_KEYS.REVOKED_GOLDEN_USER_IDS, revokedList);
  }

  // Real-time websocket broadcast to all connected devices/tabs
  broadcastRealtimeEvent('user_golden_updated', { userId: targetUserId, is_golden: nextGolden });

  // Cloud Supabase Persistence (Multi-Device Guarantee)
  const supabase = getSupabaseClient();
  if (supabase) {
    if (nextGolden) {
      // 1. Write official cloud Golden Grant record into Supabase notifications table
      supabase.from('notifications').upsert({
        id: `golden_grant_${targetUserId}`,
        user_id: targetUserId,
        actor_id: actorEmail || 'admin',
        type: 'golden_grant',
        post_id: null,
        is_read: false,
        created_at: new Date().toISOString(),
      }).then(() => { }, () => { });

      // 2. Direct column update in Supabase users
      supabase.from('users').update({
        is_golden_verified: true,
        is_verified: true,
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    } else {
      // 1. Remove cloud Golden Grant record
      supabase.from('notifications').delete().eq('id', `golden_grant_${targetUserId}`).then(() => { }, () => { });

      // 2. Direct column update in Supabase users
      supabase.from('users').update({
        is_golden_verified: false,
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    }
  }

  await saveProfileToCloud(updatedUser);
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return updatedUser;
};

/**
 * Set Posting Timeout for a user (24h, 7d, 30d, Indefinite, or null to remove)
 */
export const adminSetPostingTimeout = async (
  targetUserId: string,
  timeoutUntil: string | null,
  actorEmail?: string
): Promise<Profile | null> => {
  if (actorEmail && !isUserAdmin(actorEmail)) return null;

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) return null;

  const updatedUser: Profile = {
    ...users[idx],
    posting_timeout_until: timeoutUntil || undefined,
    updated_at: new Date().toISOString(),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);

  // Cloud Supabase Persistence (Multi-Device Guarantee)
  const supabase = getSupabaseClient();
  if (supabase) {
    if (timeoutUntil) {
      supabase.from('notifications').upsert({
        id: `timeout_record_${targetUserId}`,
        user_id: targetUserId,
        actor_id: actorEmail || 'admin',
        type: 'timeout_record',
        post_id: timeoutUntil,
        is_read: false,
        created_at: new Date().toISOString(),
      }).then(() => { }, () => { });

      supabase.from('users').update({
        posting_timeout_until: timeoutUntil,
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    } else {
      supabase.from('notifications').delete().eq('id', `timeout_record_${targetUserId}`).then(() => { }, () => { });

      supabase.from('users').update({
        posting_timeout_until: null,
        updated_at: new Date().toISOString(),
      }).eq('id', targetUserId).then(() => { }, () => { });
    }
  }

  broadcastRealtimeEvent('user_timeout_updated', { userId: targetUserId, timeout_until: timeoutUntil });

  await saveProfileToCloud(updatedUser);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return updatedUser;
};

/**
 * Unban a previously banned user
 */
export const adminUnbanUser = async (targetUserId: string, actorEmail?: string): Promise<{ success: boolean; message: string }> => {
  if (actorEmail && !isUserAdmin(actorEmail)) {
    return { success: false, message: 'Unauthorized: Admin privileges required.' };
  }

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) {
    return { success: false, message: 'User not found.' };
  }

  const updatedUser: Profile = {
    ...users[idx],
    is_banned: false,
    updated_at: new Date().toISOString(),
  };

  users[idx] = updatedUser;
  setItem(STORAGE_KEYS.REAL_USERS, users);

  const bannedIds = getItem<string[]>(STORAGE_KEYS.BANNED_USER_IDS, []).filter(id => id !== targetUserId);
  setItem(STORAGE_KEYS.BANNED_USER_IDS, bannedIds);

  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('notifications').delete().eq('id', `ban_record_${targetUserId}`).then(() => { }, () => { });
    supabase.from('users').update({ is_banned: false, updated_at: new Date().toISOString() }).eq('id', targetUserId).then(() => { }, () => { });
  }

  broadcastRealtimeEvent('user_unbanned', { userId: targetUserId });

  await saveProfileToCloud(updatedUser);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return { success: true, message: `User @${updatedUser.username} has been unbanned successfully.` };
};

/**
 * Permanently Delete / Purge User Account (Admin Feature)
 * Removes profile, posts, votes, notifications from Supabase and local storage.
 */
export const adminDeleteUser = async (targetUserId: string, actorEmail?: string): Promise<{ success: boolean; message: string }> => {
  if (actorEmail && !isUserAdmin(actorEmail)) {
    return { success: false, message: 'Unauthorized: Admin privileges required.' };
  }

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const targetUser = users.find(u => u.id === targetUserId);
  if (!targetUser) {
    return { success: false, message: 'User not found.' };
  }

  if (targetUser.email.toLowerCase().trim() === ROOT_ADMIN_EMAIL.toLowerCase()) {
    return { success: false, message: 'Cannot delete the Root Super Admin.' };
  }

  // 1. Remove from local real users
  const filteredUsers = users.filter(u => u.id !== targetUserId);
  setItem(STORAGE_KEYS.REAL_USERS, filteredUsers);

  // 2. Remove from saved accounts
  const savedAccounts = getItem<Profile[]>(STORAGE_KEYS.SAVED_ACCOUNTS, []).filter(u => u.id !== targetUserId);
  setItem(STORAGE_KEYS.SAVED_ACCOUNTS, savedAccounts);

  // 3. Remove from admin emails / golden lists / banned lists
  const adminEmails = getItem<string[]>(STORAGE_KEYS.ADMIN_EMAILS, []).filter(e => e.toLowerCase() !== targetUser.email.toLowerCase());
  setItem(STORAGE_KEYS.ADMIN_EMAILS, adminEmails);

  const goldenList = getItem<string[]>(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, []).filter(id => id !== targetUserId);
  setItem(STORAGE_KEYS.GOLDEN_VERIFIED_USER_IDS, goldenList);

  const bannedList = getItem<string[]>(STORAGE_KEYS.BANNED_USER_IDS, []).filter(id => id !== targetUserId);
  setItem(STORAGE_KEYS.BANNED_USER_IDS, bannedList);

  // 4. Purge all posts by this user
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const userPosts = posts.filter(p => p.user_id === targetUserId);
  const userPostIds = new Set(userPosts.map(p => p.id));
  const remainingPosts = posts.filter(p => p.user_id !== targetUserId);
  setItem(STORAGE_KEYS.POSTS, remainingPosts);

  // 5. Purge deleted post ids tracking
  const deletedIds = getItem<string[]>(STORAGE_KEYS.DELETED_POST_IDS, []);
  setItem(STORAGE_KEYS.DELETED_POST_IDS, Array.from(new Set([...deletedIds, ...Array.from(userPostIds)])));

  // 6. Purge votes
  const votes = getItem<VoteRecord[]>(STORAGE_KEYS.VOTES, []).filter(
    v => v.user_id !== targetUserId && !userPostIds.has(v.post_id)
  );
  setItem(STORAGE_KEYS.VOTES, votes);

  // 7. Purge notifications
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []).filter(
    n => n.user_id !== targetUserId && n.actor_id !== targetUserId
  );
  setItem(STORAGE_KEYS.NOTIFICATIONS, notifs);

  // 8. Delete from Supabase Cloud DB
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('users').delete().eq('id', targetUserId).then(() => { }, () => { });
    supabase.from('posts').delete().eq('user_id', targetUserId).then(() => { }, () => { });
    supabase.from('likes').delete().eq('user_id', targetUserId).then(() => { }, () => { });
    supabase.from('replies').delete().eq('user_id', targetUserId).then(() => { }, () => { });
    supabase.from('notifications').delete().eq('user_id', targetUserId).then(() => { }, () => { });
    supabase.from('notifications').delete().eq('actor_id', targetUserId).then(() => { }, () => { });
    supabase.from('notifications').delete().eq('id', `admin_grant_${targetUser.email}`).then(() => { }, () => { });
    supabase.from('notifications').delete().eq('id', `golden_grant_${targetUserId}`).then(() => { }, () => { });
    supabase.from('notifications').delete().eq('id', `ban_record_${targetUserId}`).then(() => { }, () => { });
    supabase.from('notifications').delete().eq('id', `timeout_record_${targetUserId}`).then(() => { }, () => { });
  }

  // 9. Realtime broadcast to other clients
  broadcastRealtimeEvent('user_deleted', { userId: targetUserId });

  // 10. If current session is deleted user, clear
  const curr = getCurrentUser();
  if (curr && curr.id === targetUserId) {
    setCurrentUserSession(null);
  }

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');

  return { success: true, message: `Account @${targetUser.username} has been permanently deleted.` };
};

/**
 * Check whether a user is restricted from creating posts or comments
 */
export const isUserPostingRestricted = (user?: Profile | null): { restricted: boolean; reason?: string } => {
  if (!user) return { restricted: true, reason: 'You must be logged in to post.' };

  if (user.is_banned) {
    return { restricted: true, reason: 'Your account is currently banned by Admin.' };
  }

  if (user.posting_timeout_until) {
    if (user.posting_timeout_until === 'indefinite') {
      return { restricted: true, reason: 'Your posting privileges have been indefinitely restricted by Admin.' };
    }
    const timeoutDate = new Date(user.posting_timeout_until).getTime();
    if (!isNaN(timeoutDate) && timeoutDate > Date.now()) {
      const formattedDate = new Date(user.posting_timeout_until).toLocaleString();
      return {
        restricted: true,
        reason: `Your posting privileges are timed out until ${formattedDate}.`,
      };
    }
  }

  return { restricted: false };
};

/* ==========================================================================
   VIP GOLDEN CHAT ENGINE
   ========================================================================== */

export const getVipChatMessages = (): ChatMessage[] => {
  const messages = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
  const deletedForMe = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_CHAT_MSG_IDS, []));
  const pinnedId = getItem<string | null>(STORAGE_KEYS.PINNED_VIP_CHAT_MSG_ID, null);
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);

  return messages
    .filter(m => !deletedForMe.has(m.id) && !m.is_deleted)
    .map(m => ({
      ...m,
      is_pinned: m.id === pinnedId,
      user: users.find(u => u.id === m.user_id) || m.user || {
        id: m.user_id,
        email: '',
        first_name: 'Golden',
        last_name: 'Member',
        display_name: 'Golden Member',
        username: 'golden_member',
        avatar_url: DEFAULT_DLICOM_AVATAR,
        bio: '',
        dlicom_address: '',
        is_verified: true,
        is_golden_verified: true,
        followers: [],
        following: [],
        total_votes_received: 0,
        created_at: new Date().toISOString(),
      },
    }))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
};

export const getPinnedVipChatMessage = (): ChatMessage | null => {
  const pinnedId = getItem<string | null>(STORAGE_KEYS.PINNED_VIP_CHAT_MSG_ID, null);
  if (!pinnedId) return null;
  const messages = getVipChatMessages();
  return messages.find(m => m.id === pinnedId) || null;
};

export const togglePinVipChatMessage = (messageId: string): boolean => {
  const currentPinnedId = getItem<string | null>(STORAGE_KEYS.PINNED_VIP_CHAT_MSG_ID, null);
  const nextPinnedId = currentPinnedId === messageId ? null : messageId;
  setItem(STORAGE_KEYS.PINNED_VIP_CHAT_MSG_ID, nextPinnedId);
  broadcastRealtimeEvent('pin_vip_message', { pinned_id: nextPinnedId });
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return nextPinnedId !== null;
};

export const sendVipChatMessage = async (data: {
  user_id: string;
  text: string;
  image_data?: string;
  code_snippet?: string;
}): Promise<ChatMessage> => {
  const messages = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const user = users.find(u => u.id === data.user_id);

  const restriction = isUserPostingRestricted(user);
  if (restriction.restricted) {
    throw new Error(restriction.reason || 'You are restricted from participating in chat.');
  }

  const newMsg: ChatMessage = {
    id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    user_id: data.user_id,
    text: data.text.trim(),
    image_data: data.image_data || undefined,
    code_snippet: data.code_snippet || undefined,
    created_at: new Date().toISOString(),
    is_read: true,
    user,
  };

  messages.push(newMsg);
  if (messages.length > 300) {
    messages.shift();
  }

  setItem(STORAGE_KEYS.VIP_CHAT, messages);

  // 1. Instant Realtime Broadcast to all connected clients
  broadcastRealtimeEvent('new_vip_message', newMsg);

  // Auto-extract @mentions in chat text and create notifications
  const chatMentions = data.text.match(/@([a-zA-Z0-9_]+)/g);
  if (chatMentions) {
    const mentionedUsernames = new Set(chatMentions.map(m => m.replace('@', '').toLowerCase().trim()));
    mentionedUsernames.forEach(uname => {
      const mentionedUser = users.find(u => u.username.toLowerCase() === uname);
      if (mentionedUser && mentionedUser.id !== data.user_id) {
        addNotification({
          user_id: mentionedUser.id,
          actor_id: data.user_id,
          type: 'mention',
        });
      }
    });
  }

  // 2. Persist to Supabase
  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('vip_messages').upsert({
      id: newMsg.id,
      user_id: newMsg.user_id,
      text: newMsg.text,
      image_data: newMsg.image_data || null,
      code_snippet: newMsg.code_snippet || null,
      created_at: newMsg.created_at,
    }).then(() => { }, (err) => console.warn('[Supabase VIP Chat notice]', err));
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return newMsg;
};

export const deleteVipChatMessage = async (
  messageId: string,
  actorId: string,
  mode: 'everyone' | 'me' = 'everyone'
): Promise<boolean> => {
  // Always mark deleted locally so it never resurfaces in this session
  const deletedChatIds = getItem<string[]>(STORAGE_KEYS.DELETED_CHAT_MSG_IDS, []);
  if (!deletedChatIds.includes(messageId)) {
    deletedChatIds.push(messageId);
    setItem(STORAGE_KEYS.DELETED_CHAT_MSG_IDS, deletedChatIds);
  }

  // Remove immediately from local VIP_CHAT cache
  const messages = getItem<ChatMessage[]>(STORAGE_KEYS.VIP_CHAT, []);
  const updated = messages.filter(m => m.id !== messageId);
  setItem(STORAGE_KEYS.VIP_CHAT, updated);

  if (mode === 'everyone') {
    // Instant broadcast deletion across all open tabs and devices
    broadcastRealtimeEvent('delete_message', { message_id: messageId, type: 'vip' });

    const supabase = getSupabaseClient();
    if (supabase) {
      supabase.from('vip_messages').delete().eq('id', messageId).then(() => { }, () => { });
    }
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

/* ==========================================================================
   POST COMMENTS ENGINE (REAL-TIME WORKING)
   ========================================================================== */

export const getPostComments = (postId: string): PostComment[] => {
  const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
  const users = getRealUsers();
  const userMap = new Map<string, Profile>();
  users.forEach(u => userMap.set(u.id, u));

  return comments
    .filter(c => c.post_id === postId)
    .map(c => ({
      ...c,
      user: userMap.get(c.user_id) || c.user,
      reply_to_user: c.reply_to_user_id ? userMap.get(c.reply_to_user_id) : undefined,
    }))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
};

export const addPostComment = async (
  postId: string,
  userId: string,
  text: string,
  parentCommentId?: string | null,
  replyToUserId?: string | null,
  replyToUsername?: string
): Promise<PostComment | null> => {
  const cleanText = text.trim();
  if (!cleanText) return null;

  const users = getRealUsers();
  const author = users.find(u => u.id === userId);
  if (!author) return null;

  const restriction = isUserPostingRestricted(author);
  if (restriction.restricted) {
    throw new Error(restriction.reason || 'You are restricted from posting comments.');
  }

  const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
  const commentId = `comment_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const replyUser = replyToUserId ? users.find(u => u.id === replyToUserId) : undefined;

  const newComment: PostComment = {
    id: commentId,
    post_id: postId,
    user_id: userId,
    text: cleanText,
    created_at: new Date().toISOString(),
    user: author,
    parent_comment_id: parentCommentId || null,
    reply_to_user_id: replyToUserId || null,
    reply_to_username: replyToUsername || (replyUser ? replyUser.username : undefined),
    reply_to_user: replyUser,
  };

  comments.push(newComment);
  setItem(STORAGE_KEYS.POST_COMMENTS, comments);

  // Update post's comments_count
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const pIdx = posts.findIndex(p => p.id === postId);
  if (pIdx !== -1) {
    posts[pIdx].comments_count = (posts[pIdx].comments_count || 0) + 1;
    setItem(STORAGE_KEYS.POSTS, posts);

    // Notify post author if commenter is not post author
    if (posts[pIdx].user_id !== userId) {
      addNotification({
        user_id: posts[pIdx].user_id,
        actor_id: userId,
        post_id: postId,
        type: 'comment',
      });
    }

    // If this is a reply to another comment author and they are different from post author and current user, notify them too!
    if (replyToUserId && replyToUserId !== userId && replyToUserId !== posts[pIdx].user_id) {
      addNotification({
        user_id: replyToUserId,
        actor_id: userId,
        post_id: postId,
        type: 'comment',
      });
    }

    // Auto-extract @mentions in comment text
    const commentMentions = cleanText.match(/@([a-zA-Z0-9_]+)/g);
    if (commentMentions) {
      const mentionedUsernames = new Set(commentMentions.map(m => m.replace('@', '').toLowerCase().trim()));
      mentionedUsernames.forEach(uname => {
        const mentionedUser = users.find(u => u.username.toLowerCase() === uname);
        if (mentionedUser && mentionedUser.id !== userId && mentionedUser.id !== (posts[pIdx]?.user_id) && mentionedUser.id !== replyToUserId) {
          addNotification({
            user_id: mentionedUser.id,
            actor_id: userId,
            post_id: postId,
            type: 'tag',
          });
        }
      });
    }
  }

  // 1. Instant Realtime Broadcast to all connected clients & tabs
  broadcastRealtimeEvent('new_comment', newComment);

  // 2. Persist to Supabase Cloud DB with multi-level schema fallback
  await saveCommentToCloud(newComment);

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return newComment;
};

export const deletePostComment = async (
  commentId: string,
  actorUserId: string
): Promise<boolean> => {
  const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
  const cIdx = comments.findIndex(c => c.id === commentId);
  if (cIdx === -1) return false;

  const targetComment = comments[cIdx];
  const users = getRealUsers();
  const actor = users.find(u => u.id === actorUserId);
  const isAdmin = isUserAdmin(actor);

  if (!isAdmin && targetComment.user_id !== actorUserId) {
    return false;
  }

  comments.splice(cIdx, 1);
  setItem(STORAGE_KEYS.POST_COMMENTS, comments);

  // Decrement post comments_count
  const posts = getItem<Post[]>(STORAGE_KEYS.POSTS, []);
  const pIdx = posts.findIndex(p => p.id === targetComment.post_id);
  if (pIdx !== -1) {
    posts[pIdx].comments_count = Math.max(0, (posts[pIdx].comments_count || 1) - 1);
    setItem(STORAGE_KEYS.POSTS, posts);
  }

  // 1. Instant Realtime Broadcast
  broadcastRealtimeEvent('delete_comment', { comment_id: commentId, post_id: targetComment.post_id });

  // 2. Supabase delete
  const supabase = getSupabaseClient();
  if (supabase) {
    await supabase.from('replies').delete().eq('id', commentId);
  }

  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

/* ==========================================================================
   ADMIN PASSWORD RESET, CONTENT MODERATION, REPORTS & PLATFORM CONTROLS
   ========================================================================== */

export const adminResetUserPassword = async (
  targetUserId: string,
  newPassword: string,
  actorIdentifier?: string
): Promise<{ success: boolean; message: string }> => {
  if (actorIdentifier && !isUserAdmin(actorIdentifier)) {
    return { success: false, message: 'Unauthorized: Admin privileges required.' };
  }
  if (!newPassword || newPassword.trim().length < 6) {
    return { success: false, message: 'New password must be at least 6 characters.' };
  }

  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const idx = users.findIndex(u => u.id === targetUserId);
  if (idx === -1) {
    return { success: false, message: 'User not found.' };
  }

  const hashed = await hashPassword(newPassword.trim());
  users[idx] = {
    ...users[idx],
    password_hash: hashed,
    updated_at: new Date().toISOString(),
  };
  setItem(STORAGE_KEYS.REAL_USERS, users);
  await saveProfileToCloud(users[idx]);
  await syncWithServer();
  window.dispatchEvent(new Event('aether_storage_sync'));

  return { success: true, message: `Password reset for @${users[idx].username}.` };
};

export const getAllComments = (): PostComment[] => {
  const comments = getItem<PostComment[]>(STORAGE_KEYS.POST_COMMENTS, []);
  const users = getRealUsers();
  const userMap = new Map<string, Profile>();
  users.forEach(u => userMap.set(u.id, u));

  return comments
    .map(c => ({
      ...c,
      user: userMap.get(c.user_id) || c.user,
      reply_to_user: c.reply_to_user_id ? userMap.get(c.reply_to_user_id) : undefined,
    }))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
};

export const getContentReports = (): ContentReport[] => {
  return getItem<ContentReport[]>(STORAGE_KEYS.REPORTS, []).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
};

export const submitContentReport = async (data: {
  reporter_id: string;
  target_type: 'post' | 'reply' | 'user';
  target_id: string;
  reason: string;
  details?: string;
}): Promise<ContentReport> => {
  const reports = getItem<ContentReport[]>(STORAGE_KEYS.REPORTS, []);
  const newReport: ContentReport = {
    id: `rpt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    reporter_id: data.reporter_id,
    target_type: data.target_type,
    target_id: data.target_id,
    reason: data.reason,
    details: data.details || '',
    status: 'open',
    resolved_by: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  reports.unshift(newReport);
  setItem(STORAGE_KEYS.REPORTS, reports);

  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('reports').upsert(newReport).then(() => { }, () => { });
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return newReport;
};

export const adminResolveReport = async (
  reportId: string,
  status: 'resolved' | 'dismissed',
  adminId: string
): Promise<boolean> => {
  if (!isUserAdmin(adminId)) return false;
  const reports = getItem<ContentReport[]>(STORAGE_KEYS.REPORTS, []);
  const idx = reports.findIndex(r => r.id === reportId);
  if (idx === -1) return false;

  const now = new Date().toISOString();
  reports[idx] = {
    ...reports[idx],
    status,
    resolved_by: adminId,
    updated_at: now,
  };
  setItem(STORAGE_KEYS.REPORTS, reports);

  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('reports').update({ status, resolved_by: adminId, updated_at: now }).eq('id', reportId).then(() => { }, () => { });
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};

export const DEFAULT_PLATFORM_SETTINGS: PlatformSettings = {
  id: 'global',
  signups_enabled: true,
  maintenance_mode: false,
  pinned_announcement: '',
  announcement_active: false,
};

export const getPlatformSettings = (): PlatformSettings => {
  const saved = getItem<PlatformSettings | null>(STORAGE_KEYS.PLATFORM_SETTINGS, null);
  return saved ? { ...DEFAULT_PLATFORM_SETTINGS, ...saved } : DEFAULT_PLATFORM_SETTINGS;
};

export const updatePlatformSettings = async (
  updates: Partial<PlatformSettings>,
  actorIdentifier?: string
): Promise<PlatformSettings> => {
  if (actorIdentifier && !isUserAdmin(actorIdentifier)) {
    throw new Error('Unauthorized: Admin privileges required.');
  }

  const current = getPlatformSettings();
  const next: PlatformSettings = {
    ...current,
    ...updates,
    id: 'global',
    updated_at: new Date().toISOString(),
  };

  setItem(STORAGE_KEYS.PLATFORM_SETTINGS, next);

  const supabase = getSupabaseClient();
  if (supabase) {
    supabase.from('platform_settings').upsert(next, { onConflict: 'id' }).then(() => { }, () => { });
  }

  await broadcastRealtimeEvent('platform_settings_updated', next);
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return next;
};

/* ==========================================================================
   DIRECT MESSAGES (1-ON-1 DM) ENGINE
   ========================================================================== */

export const getDirectMessages = (userA: string, userB: string): DirectMessage[] => {
  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
  const deletedForMe = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_DM_MSG_IDS, []));
  const pairKey = [userA, userB].sort().join('_');
  const pinnedMap = getItem<Record<string, string>>(STORAGE_KEYS.PINNED_DM_MSG_IDS, {});
  const pinnedId = pinnedMap[pairKey];
  const users = getRealUsers();
  const userMap = new Map<string, Profile>();
  users.forEach(u => userMap.set(u.id, u));

  return dms
    .filter(m =>
      !deletedForMe.has(m.id) &&
      !m.is_deleted &&
      ((m.sender_id === userA && m.receiver_id === userB) ||
        (m.sender_id === userB && m.receiver_id === userA))
    )
    .map(m => ({
      ...m,
      is_pinned: m.id === pinnedId,
      sender: userMap.get(m.sender_id),
      receiver: userMap.get(m.receiver_id),
    }))
    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
};

export const getPinnedDirectMessage = (userA: string, userB: string): DirectMessage | null => {
  const pairKey = [userA, userB].sort().join('_');
  const pinnedMap = getItem<Record<string, string>>(STORAGE_KEYS.PINNED_DM_MSG_IDS, {});
  const pinnedId = pinnedMap[pairKey];
  if (!pinnedId) return null;
  const dms = getDirectMessages(userA, userB);
  return dms.find(m => m.id === pinnedId) || null;
};

export const togglePinDirectMessage = (messageId: string, userA: string, userB: string): boolean => {
  const pairKey = [userA, userB].sort().join('_');
  const pinnedMap = getItem<Record<string, string>>(STORAGE_KEYS.PINNED_DM_MSG_IDS, {});
  let isNowPinned = false;
  if (pinnedMap[pairKey] === messageId) {
    delete pinnedMap[pairKey];
  } else {
    pinnedMap[pairKey] = messageId;
    isNowPinned = true;
  }
  setItem(STORAGE_KEYS.PINNED_DM_MSG_IDS, pinnedMap);
  broadcastRealtimeEvent('pin_dm_message', { pairKey, pinned_id: pinnedMap[pairKey] || null });
  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return isNowPinned;
};

/**
 * Update active presence heartbeat for a user
 */
export const updateUserPresence = (userId: string): void => {
  if (!userId) return;
  const presenceMap = getItem<Record<string, number>>(STORAGE_KEYS.USER_PRESENCE, {});
  presenceMap[userId] = Date.now();
  setItem(STORAGE_KEYS.USER_PRESENCE, presenceMap);
  broadcastRealtimeEvent('presence_heartbeat', { user_id: userId, timestamp: Date.now() });
};

/**
 * Check whether a user is online (active within last 3 minutes or current session user)
 */
export const isUserOnline = (userId: string, currentUserId?: string): boolean => {
  if (!userId) return false;
  if (currentUserId && userId === currentUserId) return true;
  const presenceMap = getItem<Record<string, number>>(STORAGE_KEYS.USER_PRESENCE, {});
  const lastActive = presenceMap[userId];
  if (!lastActive) {
    return false;
  }
  // Online threshold: 3 minutes (180,000 ms)
  return Date.now() - lastActive < 180000;
};

export const resolveProfileOrFallback = (userId: string, embedded?: Partial<Profile> | null): Profile => {
  if (embedded && embedded.id === userId && embedded.username && !embedded.username.startsWith('user__')) {
    return embedded as Profile;
  }
  const users = getItem<Profile[]>(STORAGE_KEYS.REAL_USERS, []);
  const found = users.find(u => u.id === userId);
  if (found && !found.display_name?.startsWith('Member_')) return found;

  const isDlicomWallet = userId.startsWith('dlicom_0x') || userId.startsWith('0x');
  const rawAddr = userId.startsWith('dlicom_0x') ? userId.replace('dlicom_', '') : (userId.startsWith('0x') ? userId : '');
  const shortAddr = rawAddr.length > 10 ? `${rawAddr.slice(0, 6)}...${rawAddr.slice(-4)}` : rawAddr;

  const resolvedDisplay = isDlicomWallet
    ? shortAddr
    : (embedded?.display_name && !embedded.display_name.startsWith('Member_') ? embedded.display_name : (embedded?.username && !embedded.username.startsWith('user__') ? embedded.username : 'Creator'));

  const resolvedUsername = isDlicomWallet
    ? `dlicom_${rawAddr.slice(2, 8).toLowerCase()}`
    : (embedded?.username && !embedded.username.startsWith('user__') ? embedded.username : `creator_${userId.replace(/[^a-zA-Z0-9]/g, '').slice(-4).toLowerCase()}`);

  const fallback: Profile = {
    id: userId,
    email: isDlicomWallet ? `${rawAddr}@wallet.dlicom.social` : `${userId.replace(/[^a-zA-Z0-9]/g, '')}@aetherfeed.io`,
    first_name: isDlicomWallet ? 'Dlicom' : 'Aether',
    last_name: 'Member',
    display_name: resolvedDisplay,
    username: resolvedUsername,
    avatar_url: `https://api.dicebear.com/7.x/identicon/svg?seed=${encodeURIComponent(userId || resolvedUsername)}&backgroundColor=0b132b,1c2541,1e293b`,
    banner_url: '',
    banner_size: 'standard',
    bio: isDlicomWallet ? `Verified Dlicom Member • ${shortAddr}` : 'Aether Feed Community Member',
    dlicom_address: rawAddr,
    location: isDlicomWallet ? 'Dlicom Network' : '',
    website: isDlicomWallet ? `https://dlicom.social/user/${rawAddr}` : '',
    is_verified: true,
    is_golden_verified: false,
    is_admin: false,
    followers: [],
    following: [],
    total_votes_received: 0,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return fallback;
};

export const getDmConversations = (currentUserId: string): Array<{
  contact: Profile;
  lastMessage: DirectMessage;
  unreadCount: number;
}> => {
  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
  const deletedForMe = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_DM_MSG_IDS, []));
  const users = getRealUsers();
  const userMap = new Map<string, Profile>();
  users.forEach(u => userMap.set(u.id, u));

  const relevant = dms.filter(m =>
    !deletedForMe.has(m.id) &&
    !m.is_deleted &&
    (m.sender_id === currentUserId || m.receiver_id === currentUserId)
  );

  const contactMap = new Map<string, { lastMsg: DirectMessage; unread: number }>();

  relevant.forEach(m => {
    const otherId = m.sender_id === currentUserId ? m.receiver_id : m.sender_id;
    if (!otherId) return;
    const existing = contactMap.get(otherId);
    const isUnread = m.receiver_id === currentUserId && !m.is_read;

    if (!existing || new Date(m.created_at).getTime() > new Date(existing.lastMsg.created_at).getTime()) {
      contactMap.set(otherId, {
        lastMsg: m,
        unread: (existing?.unread || 0) + (isUnread ? 1 : 0),
      });
    } else if (isUnread) {
      existing.unread += 1;
    }
  });

  const list: Array<{ contact: Profile; lastMessage: DirectMessage; unreadCount: number }> = [];
  contactMap.forEach((val, contactId) => {
    const contact = userMap.get(contactId) || resolveProfileOrFallback(contactId, val.lastMsg.sender?.id === contactId ? val.lastMsg.sender : val.lastMsg.receiver);
    if (contact && contact.id !== currentUserId) {
      list.push({
        contact,
        lastMessage: val.lastMsg,
        unreadCount: val.unread,
      });
    }
  });

  return list.sort((a, b) => new Date(b.lastMessage.created_at).getTime() - new Date(a.lastMessage.created_at).getTime());
};

export const getTotalUnreadDmCount = (currentUserId: string): number => {
  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
  const deletedForMe = new Set(getItem<string[]>(STORAGE_KEYS.DELETED_DM_MSG_IDS, []));
  return dms.filter(m =>
    !deletedForMe.has(m.id) &&
    !m.is_deleted &&
    m.receiver_id === currentUserId &&
    !m.is_read
  ).length;
};

export const sendDirectMessage = async (
  senderId: string,
  receiverId: string,
  text: string
): Promise<DirectMessage | null> => {
  const clean = text.trim();
  if (!clean || senderId === receiverId) return null;

  const sender = resolveProfileOrFallback(senderId);
  const receiver = resolveProfileOrFallback(receiverId);

  const restriction = isUserPostingRestricted(sender);
  if (restriction.restricted) {
    throw new Error(restriction.reason || 'You are restricted from sending messages.');
  }

  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
  const msgId = `dm_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

  const newDm: DirectMessage = {
    id: msgId,
    sender_id: senderId,
    receiver_id: receiverId,
    text: clean,
    created_at: new Date().toISOString(),
    is_read: false,
    sender,
    receiver,
  };

  dms.push(newDm);
  setItem(STORAGE_KEYS.DIRECT_MESSAGES, dms);

  // 1. Instant Realtime Broadcast to receiver
  broadcastRealtimeEvent('new_direct_message', newDm);

  // 2. Create in-app notification for receiver so it shows in Bell flyout
  addNotification({
    user_id: receiverId,
    actor_id: senderId,
    type: 'dm',
  });

  // 3. Sync to Supabase Cloud DB
  const supabase = getSupabaseClient();
  if (supabase) {
    // Ensure both profiles exist in Supabase Cloud
    saveProfileToCloud(sender);
    saveProfileToCloud(receiver);

    supabase.from('direct_messages').upsert({
      id: newDm.id,
      sender_id: newDm.sender_id,
      receiver_id: newDm.receiver_id,
      text: newDm.text,
      created_at: newDm.created_at,
      is_read: false,
    }, { onConflict: 'id' }).then(() => { }, (err) => {
      console.warn('[Aether Supabase] DM save notice:', err);
    });
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return newDm;
};

export const markDirectMessagesAsRead = async (
  currentUserId: string,
  contactUserId: string
): Promise<void> => {
  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
  let hasChanges = false;

  dms.forEach(m => {
    if (m.receiver_id === currentUserId && m.sender_id === contactUserId && !m.is_read) {
      m.is_read = true;
      hasChanges = true;
    }
  });

  // Also mark any 'dm' type notifications from this contact as read
  const notifs = getItem<NotificationItem[]>(STORAGE_KEYS.NOTIFICATIONS, []);
  let notifChanged = false;
  notifs.forEach(n => {
    if (n.user_id === currentUserId && n.actor_id === contactUserId && n.type === 'dm' && !n.is_read) {
      n.is_read = true;
      notifChanged = true;
    }
  });
  if (notifChanged) {
    setItem(STORAGE_KEYS.NOTIFICATIONS, notifs);
  }

  if (hasChanges) {
    setItem(STORAGE_KEYS.DIRECT_MESSAGES, dms);
    window.dispatchEvent(new Event('aether_storage_sync'));
    if (syncChannel) syncChannel.postMessage('sync');

    // 1. Broadcast to sender that messages have been read (triggers double blue ticks)
    broadcastRealtimeEvent('read_direct_message', {
      viewerId: currentUserId,
      senderId: contactUserId,
    });

    // 2. Persist to Supabase
    const supabase = getSupabaseClient();
    if (supabase) {
      supabase
        .from('direct_messages')
        .update({ is_read: true })
        .eq('receiver_id', currentUserId)
        .eq('sender_id', contactUserId)
        .then(() => { }, () => { });
    }
  }
};

export const deleteDirectMessage = async (
  messageId: string,
  mode: 'everyone' | 'me',
  userId: string
): Promise<boolean> => {
  // Always mark deleted locally so it never resurfaces in this session
  const deletedDmIds = getItem<string[]>(STORAGE_KEYS.DELETED_DM_MSG_IDS, []);
  if (!deletedDmIds.includes(messageId)) {
    deletedDmIds.push(messageId);
    setItem(STORAGE_KEYS.DELETED_DM_MSG_IDS, deletedDmIds);
  }

  // Remove immediately from local DIRECT_MESSAGES cache
  const dms = getItem<DirectMessage[]>(STORAGE_KEYS.DIRECT_MESSAGES, []);
  const updated = dms.filter(m => m.id !== messageId);
  setItem(STORAGE_KEYS.DIRECT_MESSAGES, updated);

  if (mode === 'everyone') {
    // Broadcast deletion across all connected tabs & devices
    broadcastRealtimeEvent('delete_message', { message_id: messageId, type: 'dm' });

    const supabase = getSupabaseClient();
    if (supabase) {
      supabase.from('direct_messages').delete().eq('id', messageId).then(() => { }, () => { });
    }
  }

  window.dispatchEvent(new Event('aether_storage_sync'));
  if (syncChannel) syncChannel.postMessage('sync');
  return true;
};
