export interface Profile {
  id: string;
  email: string;
  recovery_email?: string;
  recovery_phone?: string;
  first_name: string;
  last_name: string;
  name?: string;
  display_name: string;
  username: string;
  avatar_url: string;
  banner_url?: string;
  banner_size?: 'compact' | 'standard' | 'tall';
  bio: string;
  dlicom_address: string; // e.g., 0x71C4...98A2 or dlicom.id/username
  location?: string;
  website?: string;
  is_verified: boolean;
  is_golden_verified?: boolean; // Exclusive Golden Checkmark badge
  role?: 'user' | 'admin';
  is_admin?: boolean; // Derived / synced from role === 'admin'
  posting_timeout_until?: string; // Timeout ISO date string or 'indefinite'
  is_banned?: boolean; // Account banned status
  followers: string[]; // User IDs who follow this user
  following: string[]; // User IDs this user follows
  total_votes_received: number;
  last_active_at?: string;
  created_at: string;
  updated_at?: string;
  password_hash?: string;
  posts_count?: number;
}

export interface PollOption {
  id: string;
  text: string;
  votes: string[]; // User IDs who voted for this option
}

export interface PollData {
  options: PollOption[];
  total_votes: number;
  ends_at?: string;
}

export interface Post {
  id: string;
  user_id: string;
  title?: string;
  image_data?: string; // Optional for text status posts or photos from folder
  video_data?: string; // Optional video attachment (e.g. mp4, webm)
  media_type?: 'image' | 'video' | 'text';
  description: string;
  tagged_users?: string[]; // User IDs or usernames tagged
  tags?: string[]; // Hashtags (e.g., ['dlicom', 'web3', 'design'])
  poll?: PollData; // Interactive Community Poll
  votes_up: number;
  votes_down: number;
  net_votes: number; // votes_up - votes_down
  reposts_count?: number;
  reposted_by?: string[];
  comments_count?: number;
  is_pinned_home?: boolean; // Pinned globally to home feed by Admin
  is_pinned_profile?: boolean; // Pinned to creator's profile
  created_at: string;
  updated_at?: string;
  is_deleted?: boolean;
  user?: Profile;
}

export interface PostComment {
  id: string;
  post_id: string;
  user_id: string;
  text: string;
  created_at: string;
  parent_comment_id?: string | null;
  reply_to_user_id?: string | null;
  reply_to_username?: string;
  reply_to_user?: Profile;
  user?: Profile;
}

export interface VoteRecord {
  id: string;
  user_id: string;
  post_id: string;
  type: 'up' | 'down';
  created_at: string;
}

export interface ContentReport {
  id: string;
  reporter_id: string;
  target_type: 'post' | 'reply' | 'user';
  target_id: string;
  reason: string;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  resolved_by?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface PlatformSettings {
  id: string;
  signups_enabled: boolean;
  maintenance_mode: boolean;
  pinned_announcement: string;
  announcement_active: boolean;
  updated_at?: string;
}

export interface NotificationItem {
  id: string;
  user_id: string; // Recipient
  actor_id: string; // Sender / poster / voter / follower
  post_id?: string;
  type: 'new_post' | 'vote_up' | 'vote_down' | 'follow' | 'tag' | 'comment' | 'dm' | 'mention' | 'repost';
  is_read: boolean;
  created_at: string;
  actor?: Profile;
  post?: Post;
}

export interface ChatMessage {
  id: string;
  user_id: string;
  text: string;
  image_data?: string;
  code_snippet?: string;
  created_at: string;
  is_read?: boolean;
  is_pinned?: boolean;
  is_deleted?: boolean;
  deleted_for_users?: string[];
  user?: Profile;
}

export interface DirectMessage {
  id: string;
  sender_id: string;
  receiver_id: string;
  text: string;
  created_at: string;
  is_read?: boolean;
  is_pinned?: boolean;
  is_deleted?: boolean;
  deleted_for_users?: string[];
  sender?: Profile;
  receiver?: Profile;
}

export type ThemeMode = 'dark' | 'light';

export type ActiveView = 'feed' | 'following_feed' | 'profile' | 'leaderboard' | 'settings' | 'chat' | 'dms';

export type FeedFilter = 'trending' | 'latest' | 'top_voted';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  type: 'info' | 'success' | 'broadcast' | 'vote';
}
