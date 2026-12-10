import React from 'react';
import {
  Home,
  Users,
  Trophy,
  User,
  Settings,
  LogOut,
  UserCheck,
  Crown,
  MessageSquare,
  LogIn,
  Sparkles,
} from 'lucide-react';
import type { Profile, ActiveView } from '../../types';
import { isUserAdmin } from '../../lib/storage';
import { VerifiedBadge } from '../ui/VerifiedBadge';

interface LeftSidebarProps {
  currentUser: Profile | null;
  activeView: ActiveView;
  unreadDmCount?: number;
  onViewChange: (view: ActiveView) => void;
  onOpenMyProfile: () => void;
  onOpenSettings: () => void;
  onSignOut: () => void;
  onOpenAuthModal?: (mode?: 'login' | 'signup', prompt?: string) => void;
  onOpenAccountSwitcher?: () => void;
  onOpenAdminPanel?: () => void;
  onCopyDlicomAddress?: (addr: string) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  currentUser,
  activeView,
  unreadDmCount = 0,
  onViewChange,
  onOpenMyProfile,
  onSignOut,
  onOpenAuthModal,
  onOpenAdminPanel,
}) => {
  const isGolden = Boolean(currentUser && (currentUser.is_golden_verified || isUserAdmin(currentUser)));

  const navItems: Array<{ id: ActiveView; label: string; icon: React.ComponentType<{ className?: string }>; requiresAuth?: boolean }> = [
    { id: 'feed', label: 'Home Feed', icon: Home },
    { id: 'following_feed', label: 'Following Feed', icon: Users, requiresAuth: true },
    { id: 'dms', label: 'Direct Messages', icon: UserCheck, requiresAuth: true },
    { id: 'leaderboard', label: 'Top Leaderboard', icon: Trophy },
  ];

  if (isGolden) {
    navItems.splice(3, 0, { id: 'chat', label: 'Aether Chat', icon: MessageSquare, requiresAuth: true });
  }

  return (
    <aside className="w-64 xl:w-72 shrink-0 hidden lg:block sticky top-20 h-[calc(100vh-6rem)] space-y-3 select-none">
      {/* Current User Card OR Guest Prompt Card */}
      {currentUser ? (
        <div className="p-3 bg-[#1C2541] border border-[#334155] rounded-2xl space-y-2.5">
          <div onClick={onOpenMyProfile} className="flex items-center gap-3 cursor-pointer group">
            <img
              src={currentUser.avatar_url}
              alt={currentUser.display_name}
              className="w-10 h-10 rounded-xl object-cover border border-slate-700 group-hover:border-blue-500 transition-colors shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <h3 className="text-xs font-bold text-white truncate group-hover:text-blue-400 transition-colors">
                  {currentUser.display_name}
                </h3>
                <VerifiedBadge user={currentUser} />
              </div>
              <p className="text-[11px] text-slate-400 font-mono truncate">@{currentUser.username}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4 bg-[#1C2541] border border-blue-500/30 rounded-2xl space-y-3">
          <div className="flex items-center gap-2 text-blue-300">
            <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
            <h3 className="text-xs font-extrabold text-white">Join Aether Feed</h3>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Browsing as guest. Sign in or create a quick @username account to post, like, reply, and repost.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => onOpenAuthModal?.('login')}
              className="py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold shadow-glow-sm transition-all cursor-pointer flex items-center justify-center gap-1"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Login</span>
            </button>
            <button
              onClick={() => onOpenAuthModal?.('signup')}
              className="py-2 px-3 bg-[#0B132B] hover:bg-[#2A3756] border border-[#334155] text-slate-200 rounded-xl text-xs font-bold transition-all cursor-pointer"
            >
              Sign Up
            </button>
          </div>
        </div>
      )}

      {/* Primary Navigation Links */}
      <nav className="p-2 bg-[#1C2541] border border-[#334155] rounded-2xl space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;

          return (
            <button
              key={item.id}
              onClick={() => {
                if (item.requiresAuth && !currentUser) {
                  onOpenAuthModal?.('login', `Sign in to view your ${item.label}.`);
                  return;
                }
                onViewChange(item.id);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
                isActive ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-[#1E293B]'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="flex-1">{item.label}</span>
              {item.id === 'dms' && unreadDmCount > 0 && currentUser && (
                <span className="px-2 py-0.5 rounded-full bg-blue-500 text-white font-mono text-[10px] font-bold shadow-glow-sm animate-pulse">
                  {unreadDmCount > 99 ? '99+' : unreadDmCount}
                </span>
              )}
            </button>
          );
        })}

        {/* My Profile Link */}
        {currentUser && (
          <button
            onClick={onOpenMyProfile}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
              activeView === 'profile' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-[#1E293B]'
            }`}
          >
            <User className="w-4 h-4 shrink-0" />
            <span>My Profile</span>
          </button>
        )}

        {/* Admin Dashboard (role === 'admin' Exclusive) */}
        {currentUser && isUserAdmin(currentUser) && onOpenAdminPanel && (
          <button
            onClick={onOpenAdminPanel}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold text-rose-300 hover:text-white bg-rose-950/40 hover:bg-rose-900/60 border border-rose-500/40 transition-all text-left cursor-pointer"
          >
            <Crown className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="flex-1">Admin Dashboard</span>
          </button>
        )}
      </nav>

      {/* Secondary Controls */}
      {currentUser && (
        <div className="p-2 bg-[#1C2541] border border-[#334155] rounded-2xl space-y-1">
          <button
            onClick={() => onViewChange('settings')}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition-all text-left cursor-pointer ${
              activeView === 'settings' ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-300 hover:text-white hover:bg-[#1E293B]'
            }`}
          >
            <Settings className="w-4 h-4 text-slate-400 shrink-0" />
            <span>Settings</span>
          </button>

          <button
            onClick={onSignOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-400 hover:text-white hover:bg-rose-600/20 transition-all text-left cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-rose-400 shrink-0" />
            <span>Sign Out</span>
          </button>
        </div>
      )}

      {/* Official Ecosystem Badge */}
      <div className="px-3 py-1.5 text-center">
        <p className="text-[10px] tracking-wider uppercase font-semibold text-slate-500 flex items-center justify-center gap-1.5 font-mono">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
          <span>
            by <strong className="text-blue-400 font-bold">Dlicom SocialFi</strong>
          </span>
        </p>
      </div>
    </aside>
  );
};
