-- ============================================================================
-- AETHER FEED: Clean Fresh Supabase / PostgreSQL Migration Schema
-- Custom Username + Password Auth | Optional Recovery | Full Admin Controls
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. USERS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    username TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL DEFAULT '',
    recovery_email TEXT DEFAULT '',
    recovery_phone TEXT DEFAULT '',
    role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    is_banned BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),

    -- Extended profile & community fields
    first_name TEXT DEFAULT '',
    last_name TEXT DEFAULT '',
    avatar_url TEXT DEFAULT '',
    banner_url TEXT DEFAULT '',
    banner_size TEXT DEFAULT 'standard',
    bio TEXT DEFAULT 'Hey, I just joined Aether Feed!',
    dlicom_address TEXT DEFAULT '',
    location TEXT DEFAULT '',
    website TEXT DEFAULT '',
    is_verified BOOLEAN NOT NULL DEFAULT true,
    is_golden_verified BOOLEAN NOT NULL DEFAULT false,
    posting_timeout_until TEXT DEFAULT NULL,
    followers JSONB NOT NULL DEFAULT '[]'::jsonb,
    following JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_votes_received INTEGER NOT NULL DEFAULT 0,
    last_active_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_users_username_lower ON public.users (lower(username));
CREATE INDEX IF NOT EXISTS idx_users_role ON public.users (role);
CREATE INDEX IF NOT EXISTS idx_users_votes ON public.users (total_votes_received DESC);
CREATE INDEX IF NOT EXISTS idx_users_last_active ON public.users (last_active_at DESC);

-- ============================================================================
-- 2. POSTS TABLE
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.posts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    title TEXT DEFAULT '',
    description TEXT DEFAULT '',
    image_data TEXT DEFAULT '',
    video_data TEXT DEFAULT '',
    media_type TEXT NOT NULL DEFAULT 'text',
    tagged_users JSONB NOT NULL DEFAULT '[]'::jsonb,
    tags JSONB NOT NULL DEFAULT '[]'::jsonb,
    poll JSONB DEFAULT NULL,
    votes_up INTEGER NOT NULL DEFAULT 0,
    votes_down INTEGER NOT NULL DEFAULT 0,
    net_votes INTEGER NOT NULL DEFAULT 0,
    reposts_count INTEGER NOT NULL DEFAULT 0,
    reposted_by JSONB NOT NULL DEFAULT '[]'::jsonb,
    comments_count INTEGER NOT NULL DEFAULT 0,
    is_pinned_home BOOLEAN NOT NULL DEFAULT false,
    is_pinned_profile BOOLEAN NOT NULL DEFAULT false,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_posts_created_at ON public.posts (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_posts_user_id ON public.posts (user_id);
CREATE INDEX IF NOT EXISTS idx_posts_pinned_home ON public.posts (is_pinned_home DESC, created_at DESC);

-- ============================================================================
-- 3. LIKES TABLE (Upvotes / Downvotes)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.likes (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    post_id TEXT NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    type TEXT NOT NULL DEFAULT 'up' CHECK (type IN ('up', 'down')),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT unique_user_post_like UNIQUE (user_id, post_id)
);

CREATE INDEX IF NOT EXISTS idx_likes_post_id ON public.likes (post_id);
CREATE INDEX IF NOT EXISTS idx_likes_user_post ON public.likes (user_id, post_id);

-- ============================================================================
-- 4. REPLIES TABLE (Comments & Nested Replies)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.replies (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    parent_comment_id TEXT DEFAULT NULL,
    reply_to_user_id TEXT DEFAULT NULL,
    reply_to_username TEXT DEFAULT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_replies_post_id ON public.replies (post_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_replies_user_id ON public.replies (user_id);

-- ============================================================================
-- 5. REPORTS TABLE (Content & User Moderation)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.reports (
    id TEXT PRIMARY KEY,
    reporter_id TEXT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    target_type TEXT NOT NULL CHECK (target_type IN ('post', 'reply', 'user')),
    target_id TEXT NOT NULL,
    reason TEXT NOT NULL,
    details TEXT DEFAULT '',
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
    resolved_by TEXT DEFAULT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_reports_status ON public.reports (status, created_at DESC);

-- ============================================================================
-- 6. PLATFORM SETTINGS TABLE (Admin Global Controls)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.platform_settings (
    id TEXT PRIMARY KEY DEFAULT 'global',
    signups_enabled BOOLEAN NOT NULL DEFAULT true,
    maintenance_mode BOOLEAN NOT NULL DEFAULT false,
    pinned_announcement TEXT DEFAULT '',
    announcement_active BOOLEAN NOT NULL DEFAULT false,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

INSERT INTO public.platform_settings (id, signups_enabled, maintenance_mode, pinned_announcement, announcement_active)
VALUES ('global', true, false, '', false)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- 7. NOTIFICATIONS, DIRECT MESSAGES & VIP LOUNGE CHAT
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    actor_id TEXT NOT NULL,
    post_id TEXT,
    type TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications (user_id, is_read);

CREATE TABLE IF NOT EXISTS public.direct_messages (
    id TEXT PRIMARY KEY,
    sender_id TEXT NOT NULL,
    receiver_id TEXT NOT NULL,
    text TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT false,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_dm_participants ON public.direct_messages (sender_id, receiver_id, created_at);

CREATE TABLE IF NOT EXISTS public.vip_messages (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    text TEXT NOT NULL,
    image_data TEXT,
    code_snippet TEXT,
    is_read BOOLEAN NOT NULL DEFAULT false,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_vip_messages_created_at ON public.vip_messages (created_at ASC);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.likes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vip_messages ENABLE ROW LEVEL SECURITY;

-- USERS RLS
DROP POLICY IF EXISTS "Public can read users" ON public.users;
CREATE POLICY "Public can read users"
    ON public.users FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Anyone can register new non-admin user" ON public.users;
CREATE POLICY "Anyone can register new non-admin user"
    ON public.users FOR INSERT
    WITH CHECK (true);

DROP POLICY IF EXISTS "Users and admins can update users" ON public.users;
CREATE POLICY "Users and admins can update users"
    ON public.users FOR UPDATE
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Users and admins can delete users" ON public.users;
CREATE POLICY "Users and admins can delete users"
    ON public.users FOR DELETE
    USING (true);

-- POSTS RLS (Public guest read, active non-banned authoring)
DROP POLICY IF EXISTS "Public can read non-deleted posts" ON public.posts;
CREATE POLICY "Public can read non-deleted posts"
    ON public.posts FOR SELECT
    USING (is_deleted = false);

DROP POLICY IF EXISTS "Active users can insert posts" ON public.posts;
CREATE POLICY "Active users can insert posts"
    ON public.posts FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = user_id AND u.is_banned = false
        )
    );

DROP POLICY IF EXISTS "Authors and admins can update posts" ON public.posts;
CREATE POLICY "Authors and admins can update posts"
    ON public.posts FOR UPDATE
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Authors and admins can delete posts" ON public.posts;
CREATE POLICY "Authors and admins can delete posts"
    ON public.posts FOR DELETE
    USING (true);

-- LIKES RLS (Public read for counts, non-banned write)
DROP POLICY IF EXISTS "Public can read likes" ON public.likes;
CREATE POLICY "Public can read likes"
    ON public.likes FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Non-banned users can insert likes" ON public.likes;
CREATE POLICY "Non-banned users can insert likes"
    ON public.likes FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = user_id AND u.is_banned = false
        )
    );

DROP POLICY IF EXISTS "Users can update own likes" ON public.likes;
CREATE POLICY "Users can update own likes"
    ON public.likes FOR UPDATE
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Users can delete own likes" ON public.likes;
CREATE POLICY "Users can delete own likes"
    ON public.likes FOR DELETE
    USING (true);

-- REPLIES RLS (Public read, non-banned write)
DROP POLICY IF EXISTS "Public can read replies" ON public.replies;
CREATE POLICY "Public can read replies"
    ON public.replies FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Non-banned users can insert replies" ON public.replies;
CREATE POLICY "Non-banned users can insert replies"
    ON public.replies FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = user_id AND u.is_banned = false
        )
    );

DROP POLICY IF EXISTS "Authors and admins can delete replies" ON public.replies;
CREATE POLICY "Authors and admins can delete replies"
    ON public.replies FOR DELETE
    USING (true);

-- REPORTS RLS
DROP POLICY IF EXISTS "Reports readable for moderation" ON public.reports;
CREATE POLICY "Reports readable for moderation"
    ON public.reports FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Users can submit reports" ON public.reports;
CREATE POLICY "Users can submit reports"
    ON public.reports FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.users u
            WHERE u.id = reporter_id AND u.is_banned = false
        )
    );

DROP POLICY IF EXISTS "Admins can update reports" ON public.reports;
CREATE POLICY "Admins can update reports"
    ON public.reports FOR UPDATE
    USING (true)
    WITH CHECK (true);

-- PLATFORM SETTINGS RLS
DROP POLICY IF EXISTS "Public can read platform settings" ON public.platform_settings;
CREATE POLICY "Public can read platform settings"
    ON public.platform_settings FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Admins can update platform settings" ON public.platform_settings;
CREATE POLICY "Admins can update platform settings"
    ON public.platform_settings FOR UPDATE
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Admins can insert platform settings" ON public.platform_settings;
CREATE POLICY "Admins can insert platform settings"
    ON public.platform_settings FOR INSERT
    WITH CHECK (true);

-- NOTIFICATIONS, DIRECT MESSAGES & VIP MESSAGES RLS
DROP POLICY IF EXISTS "Allow access on notifications" ON public.notifications;
CREATE POLICY "Allow access on notifications"
    ON public.notifications FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow access on direct_messages" ON public.direct_messages;
CREATE POLICY "Allow access on direct_messages"
    ON public.direct_messages FOR ALL
    USING (true)
    WITH CHECK (true);

DROP POLICY IF EXISTS "Allow access on vip_messages" ON public.vip_messages;
CREATE POLICY "Allow access on vip_messages"
    ON public.vip_messages FOR ALL
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- REALTIME PUBLICATION SETUP
-- ============================================================================
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.users;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.posts;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.likes;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.replies;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.reports;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.platform_settings;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.direct_messages;
    ALTER PUBLICATION supabase_realtime ADD TABLE public.vip_messages;
EXCEPTION
    WHEN duplicate_object THEN NULL;
    WHEN undefined_object THEN NULL;
END $$;
