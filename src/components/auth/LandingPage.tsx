import React from 'react';
import { AuthModal } from './AuthModal';
import type { Profile, ToastMessage, ThemeMode } from '../../types';

interface LandingPageProps {
  onAuthSuccess: (user: Profile) => void;
  addToast: (title: string, desc?: string, type?: ToastMessage['type']) => void;
  themeMode?: ThemeMode;
  onThemeToggle?: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onAuthSuccess, addToast }) => {
  return (
    <AuthModal
      isOpen={true}
      onClose={() => {}}
      onAuthSuccess={onAuthSuccess}
      addToast={addToast}
    />
  );
};
