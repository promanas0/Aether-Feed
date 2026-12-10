import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  AtSign,
  User,
  ArrowRight,
  Layers,
  AlertCircle,
  Eye,
  EyeOff,
  CheckCircle2,
  Loader2,
  KeyRound,
  Mail,
  Phone,
  ArrowLeft,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { Profile, ToastMessage } from '../../types';
import {
  authenticateUserByUsername,
  registerUserWithUsername,
  checkUsernameAvailable,
  normalizeUsername,
  lookupUserForRecovery,
  createPasswordChangeOtp,
  verifyPasswordChangeOtp,
  getPlatformSettings,
} from '../../lib/storage';
import { sendRealVerificationEmail } from '../../lib/emailService';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: Profile) => void;
  initialMode?: 'login' | 'signup';
  promptMessage?: string | null;
  addToast?: (title: string, desc?: string, type?: ToastMessage['type']) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
  initialMode = 'login',
  promptMessage = null,
  addToast,
}) => {
  const [mode, setMode] = useState<'login' | 'signup' | 'forgot'>(initialMode);

  // Login State (Username + Password only)
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  // Sign Up State (Full Name + Unique Username + Password only)
  const [fullName, setFullName] = useState('');
  const [signUpUsername, setSignUpUsername] = useState('');
  const [signUpPassword, setSignUpPassword] = useState('');
  const [showSignUpPass, setShowSignUpPass] = useState(false);
  const [isSigningUp, setIsSigningUp] = useState(false);

  // Real-time Username Availability State
  const [usernameStatus, setUsernameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    normalized: string;
    message?: string;
  }>({ checking: false, available: null, normalized: '' });

  // Forgot Password / Recovery State
  const [recoveryUsername, setRecoveryUsername] = useState('');
  const [recoveryStep, setRecoveryStep] = useState<'lookup' | 'channel' | 'verify'>('lookup');
  const [recoveryInfo, setRecoveryInfo] = useState<{
    userId: string;
    username: string;
    recoveryEmail: string;
    recoveryPhone: string;
    hasEmail: boolean;
    hasPhone: boolean;
    maskedEmail?: string;
    maskedPhone?: string;
  } | null>(null);
  const [selectedChannel, setSelectedChannel] = useState<'email' | 'phone'>('email');
  const [recoveryOtp, setRecoveryOtp] = useState('');
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [resetNewPass, setResetNewPass] = useState('');
  const [resetConfirmPass, setResetConfirmPass] = useState('');
  const [showResetPass, setShowResetPass] = useState(false);
  const [isRecovering, setIsRecovering] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const platformSettings = getPlatformSettings();

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg(null);
      setInfoMsg(null);
      setRecoveryStep('lookup');
      setRecoveryInfo(null);
      setDevPreviewCode(null);
    }
  }, [isOpen, initialMode]);

  // Real-time debounced username uniqueness validation
  useEffect(() => {
    if (mode !== 'signup') return;
    const raw = signUpUsername.trim();
    if (!raw) {
      setUsernameStatus({ checking: false, available: null, normalized: '' });
      return;
    }

    const norm = normalizeUsername(raw);
    if (norm.length < 3) {
      setUsernameStatus({
        checking: false,
        available: false,
        normalized: norm,
        message: 'Username must be at least 3 characters (letters, numbers, underscores).',
      });
      return;
    }

    let cancelled = false;
    setUsernameStatus({ checking: true, available: null, normalized: norm });

    const timer = setTimeout(async () => {
      const res = await checkUsernameAvailable(raw);
      if (!cancelled) {
        setUsernameStatus({
          checking: false,
          available: res.available,
          normalized: res.normalized,
          message: res.available ? `@${res.normalized} is available` : res.reason,
        });
      }
    }, 250);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [signUpUsername, mode]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!loginUsername.trim() || !loginPassword) {
      setErrorMsg('Please enter both your username and password.');
      return;
    }

    setIsLoggingIn(true);
    const res = await authenticateUserByUsername(loginUsername, loginPassword);
    setIsLoggingIn(false);

    if (res.success && res.user) {
      addToast?.('Welcome Back', `Signed in as @${res.user.username}.`, 'success');
      onAuthSuccess(res.user);
      onClose();
    } else {
      setErrorMsg(res.message);
    }
  };

  const handleSignUpSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!platformSettings.signups_enabled) {
      setErrorMsg('New account sign-ups are currently disabled by the Administrator.');
      return;
    }

    if (!fullName.trim() || fullName.trim().length < 2) {
      setErrorMsg('Please enter your Full Name.');
      return;
    }

    if (!signUpUsername.trim()) {
      setErrorMsg('Please choose a unique @username.');
      return;
    }

    if (usernameStatus.available === false) {
      setErrorMsg(usernameStatus.message || 'Please choose an available username.');
      return;
    }

    if (signUpPassword.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }

    setIsSigningUp(true);
    const res = await registerUserWithUsername({
      name: fullName.trim(),
      username: signUpUsername.trim(),
      password: signUpPassword,
    });
    setIsSigningUp(false);

    if (res.success && res.user) {
      addToast?.('Account Created', `Welcome to Aether Feed, @${res.user.username}!`, 'success');
      onAuthSuccess(res.user);
      onClose();
    } else {
      setErrorMsg(res.message);
    }
  };

  const handleLookupRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (!recoveryUsername.trim()) {
      setErrorMsg('Enter your @username to locate your recovery options.');
      return;
    }

    setIsRecovering(true);
    const res = await lookupUserForRecovery(recoveryUsername);
    setIsRecovering(false);

    if (!res.found || !res.user) {
      setErrorMsg(`No account found for @${normalizeUsername(recoveryUsername) || recoveryUsername.trim()}.`);
      return;
    }

    if (!res.hasEmail && !res.hasPhone) {
      setErrorMsg(
        `No recovery email or phone number is linked to @${res.user.username}. Please contact a platform Admin to reset your password.`
      );
      return;
    }

    setRecoveryInfo({
      userId: res.user.id,
      username: res.user.username,
      recoveryEmail: res.user.recovery_email || '',
      recoveryPhone: res.user.recovery_phone || '',
      hasEmail: res.hasEmail,
      hasPhone: res.hasPhone,
      maskedEmail: res.maskedEmail,
      maskedPhone: res.maskedPhone,
    });
    setSelectedChannel(res.hasEmail ? 'email' : 'phone');
    setRecoveryStep('channel');
  };

  const handleSendRecoveryOtp = async () => {
    if (!recoveryInfo) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setIsRecovering(true);

    const contact = selectedChannel === 'email' ? recoveryInfo.recoveryEmail : recoveryInfo.recoveryPhone;
    const { otp_code } = createPasswordChangeOtp(recoveryInfo.userId, contact, selectedChannel);

    if (selectedChannel === 'email') {
      const emailRes = await sendRealVerificationEmail({
        toEmail: contact,
        toName: `@${recoveryInfo.username}`,
        otpCode: otp_code,
      });
      setInfoMsg(
        emailRes.success
          ? `Verification code sent to ${recoveryInfo.maskedEmail}.`
          : `Verification code generated for ${recoveryInfo.maskedEmail}.`
      );
      setDevPreviewCode(otp_code);
    } else {
      setInfoMsg(`SMS verification code generated for ${recoveryInfo.maskedPhone}.`);
      setDevPreviewCode(otp_code);
    }

    setIsRecovering(false);
    setRecoveryStep('verify');
  };

  const handleCompletePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoveryInfo) return;
    setErrorMsg(null);

    if (!recoveryOtp.trim() || recoveryOtp.trim().length < 6) {
      setErrorMsg('Please enter the 6-digit verification code.');
      return;
    }
    if (resetNewPass.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    if (resetNewPass !== resetConfirmPass) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsRecovering(true);
    const res = await verifyPasswordChangeOtp(recoveryInfo.userId, recoveryOtp.trim(), resetNewPass);
    setIsRecovering(false);

    if (res.success) {
      addToast?.('Password Reset', 'Your password has been updated. You can now sign in.', 'success');
      setLoginUsername(recoveryInfo.username);
      setLoginPassword('');
      setMode('login');
      setRecoveryStep('lookup');
      setRecoveryOtp('');
      setResetNewPass('');
      setResetConfirmPass('');
      setDevPreviewCode(null);
      setInfoMsg('Password reset successfully! Sign in with your new password.');
    } else {
      setErrorMsg(res.message);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B132B]/90 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="relative w-full max-w-md bg-[#1C2541] border border-[#334155] rounded-3xl shadow-2xl overflow-hidden flex flex-col">
        {/* Header Bar */}
        <div className="p-5 sm:p-6 pb-4 flex items-center justify-between border-b border-[#334155]/60 bg-[#1E293B]/70">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center shadow-glow-sm">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-white tracking-wide">
                {mode === 'login'
                  ? 'Sign In to Aether Feed'
                  : mode === 'signup'
                  ? 'Create Your Account'
                  : 'Reset Password'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {mode === 'login'
                  ? 'Use your @username and password'
                  : mode === 'signup'
                  ? 'Quick sign-up — no email or phone required'
                  : 'Verify via linked recovery email or phone'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-[#334155] transition-colors cursor-pointer"
            aria-label="Close auth modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {/* Guest Interception Context Banner */}
          {promptMessage && mode !== 'forgot' && (
            <div className="p-3 bg-blue-950/60 border border-blue-500/40 rounded-2xl text-xs text-blue-200 flex items-center gap-2.5">
              <Sparkles className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="font-medium">{promptMessage}</span>
            </div>
          )}

          {/* Mode Tabs (Login vs Sign Up) */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 p-1 bg-[#0B132B] border border-[#334155] rounded-xl">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  mode === 'login'
                    ? 'bg-blue-600 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className={`py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                  mode === 'signup'
                    ? 'bg-blue-600 text-white shadow-glow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Sign Up
              </button>
            </div>
          )}

          {/* Error & Info Banners */}
          {errorMsg && (
            <div className="p-3 bg-rose-950/50 border border-rose-500/40 rounded-xl text-rose-300 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoMsg && (
            <div className="p-3 bg-emerald-950/40 border border-emerald-500/40 rounded-xl text-emerald-300 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {/* LOGIN FORM (Username + Password only) */}
          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Username
                </label>
                <div className="relative">
                  <AtSign className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    autoFocus
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="your_username"
                    className="w-full pl-9 pr-3.5 py-2.5 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 font-mono transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold text-slate-300">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setRecoveryUsername(loginUsername);
                      setRecoveryStep('lookup');
                      setErrorMsg(null);
                      setInfoMsg(null);
                    }}
                    className="text-[11px] font-semibold text-blue-400 hover:text-blue-300 cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showLoginPass ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="w-full pl-9 pr-10 py-2.5 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPass(!showLoginPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    aria-label={showLoginPass ? 'Hide password' : 'Show password'}
                  >
                    {showLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoggingIn}
                className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-glow transition-all active:scale-95 cursor-pointer"
              >
                {isLoggingIn ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing In...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </form>
          )}

          {/* SIGN UP FORM (Full Name + Unique Username + Password only) */}
          {mode === 'signup' && (
            <>
              {!platformSettings.signups_enabled ? (
                <div className="p-4 bg-amber-950/40 border border-amber-500/40 rounded-2xl text-amber-200 text-xs flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-300">Registrations Paused</p>
                    <p className="mt-1 text-amber-200/80">
                      New account sign-ups are temporarily disabled by the Administrator. Existing users can still log in.
                    </p>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSignUpSubmit} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Full Name (Display Name)
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        autoFocus
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g. Alex Rivera"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Username <span className="text-slate-400 font-normal">(Unique @handle)</span>
                    </label>
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        value={signUpUsername}
                        onChange={(e) => setSignUpUsername(e.target.value)}
                        placeholder="alex_rivera"
                        className={`w-full pl-9 pr-9 py-2.5 bg-[#0B132B] border rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none font-mono transition-all ${
                          usernameStatus.available === true
                            ? 'border-emerald-500 focus:border-emerald-400'
                            : usernameStatus.available === false
                            ? 'border-rose-500 focus:border-rose-400'
                            : 'border-[#334155] focus:border-blue-500'
                        }`}
                      />
                      <div className="absolute right-3 top-1/2 -translate-y-1/2">
                        {usernameStatus.checking && (
                          <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />
                        )}
                        {!usernameStatus.checking && usernameStatus.available === true && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        )}
                        {!usernameStatus.checking && usernameStatus.available === false && (
                          <AlertCircle className="w-4 h-4 text-rose-400" />
                        )}
                      </div>
                    </div>
                    {usernameStatus.message && (
                      <p
                        className={`text-[11px] mt-1 font-mono ${
                          usernameStatus.available ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {usernameStatus.message}
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Password <span className="text-slate-400 font-normal">(Min 6 characters)</span>
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type={showSignUpPass ? 'text' : 'password'}
                        required
                        value={signUpPassword}
                        onChange={(e) => setSignUpPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="w-full pl-9 pr-10 py-2.5 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-blue-500 transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowSignUpPass(!showSignUpPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                        aria-label={showSignUpPass ? 'Hide password' : 'Show password'}
                      >
                        {showSignUpPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isSigningUp || usernameStatus.checking || usernameStatus.available === false}
                    className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-glow transition-all active:scale-95 cursor-pointer"
                  >
                    {isSigningUp ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Creating Account...</span>
                      </>
                    ) : (
                      <>
                        <span>Create Account</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </>
                    )}
                  </button>

                  <p className="text-[11px] text-slate-400 text-center pt-1">
                    You can optionally link a recovery email or phone later in Settings &rarr; Security & Recovery.
                  </p>
                </form>
              )}
            </>
          )}

          {/* FORGOT PASSWORD / RECOVERY FLOW */}
          {mode === 'forgot' && (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg(null);
                  setInfoMsg(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400 hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back to Login</span>
              </button>

              {recoveryStep === 'lookup' && (
                <form onSubmit={handleLookupRecovery} className="space-y-3.5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Enter your @username
                    </label>
                    <div className="relative">
                      <AtSign className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        required
                        autoFocus
                        value={recoveryUsername}
                        onChange={(e) => setRecoveryUsername(e.target.value)}
                        placeholder="your_username"
                        className="w-full pl-9 pr-3.5 py-2.5 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white font-mono focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={isRecovering}
                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-glow cursor-pointer"
                  >
                    {isRecovering ? <Loader2 className="w-4 h-4 animate-spin" /> : <KeyRound className="w-4 h-4" />}
                    <span>Find Recovery Options</span>
                  </button>
                </form>
              )}

              {recoveryStep === 'channel' && recoveryInfo && (
                <div className="space-y-3.5">
                  <p className="text-xs text-slate-300">
                    Choose a linked recovery contact for <strong className="text-white font-mono">@{recoveryInfo.username}</strong> to verify your identity:
                  </p>

                  <div className="space-y-2">
                    {recoveryInfo.hasEmail && (
                      <button
                        type="button"
                        onClick={() => setSelectedChannel('email')}
                        className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                          selectedChannel === 'email'
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B132B] border-[#334155] text-slate-300'
                        }`}
                      >
                        <Mail className="w-4 h-4 text-blue-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold">Recovery Email</p>
                          <p className="text-[11px] font-mono text-slate-400">{recoveryInfo.maskedEmail}</p>
                        </div>
                      </button>
                    )}

                    {recoveryInfo.hasPhone && (
                      <button
                        type="button"
                        onClick={() => setSelectedChannel('phone')}
                        className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                          selectedChannel === 'phone'
                            ? 'bg-blue-600/20 border-blue-500 text-white'
                            : 'bg-[#0B132B] border-[#334155] text-slate-300'
                        }`}
                      >
                        <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold">Recovery Phone</p>
                          <p className="text-[11px] font-mono text-slate-400">{recoveryInfo.maskedPhone}</p>
                        </div>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleSendRecoveryOtp}
                    disabled={isRecovering}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-glow cursor-pointer"
                  >
                    {isRecovering ? 'Sending Code...' : 'Send 6-Digit Verification Code'}
                  </button>
                </div>
              )}

              {recoveryStep === 'verify' && recoveryInfo && (
                <form onSubmit={handleCompletePasswordReset} className="space-y-3.5">
                  {devPreviewCode && (
                    <div className="p-2.5 bg-blue-950/60 border border-blue-500/40 rounded-xl text-[11px] text-blue-200 font-mono text-center">
                      Verification Code: <strong className="text-white tracking-widest">{devPreviewCode}</strong>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      6-Digit Verification Code
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={recoveryOtp}
                      onChange={(e) => setRecoveryOtp(e.target.value)}
                      placeholder="123456"
                      className="w-full px-3 py-2 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-sm font-mono tracking-widest text-white text-center focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      New Password
                    </label>
                    <div className="relative">
                      <input
                        type={showResetPass ? 'text' : 'password'}
                        required
                        value={resetNewPass}
                        onChange={(e) => setResetNewPass(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full px-3 py-2 pr-10 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowResetPass(!showResetPass)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                      >
                        {showResetPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type={showResetPass ? 'text' : 'password'}
                      required
                      value={resetConfirmPass}
                      onChange={(e) => setResetConfirmPass(e.target.value)}
                      placeholder="Re-enter new password"
                      className="w-full px-3 py-2 bg-[#0B132B] border border-[#334155] focus:border-blue-500 rounded-xl text-xs text-white focus:outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isRecovering}
                    className="w-full py-2.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-glow cursor-pointer"
                  >
                    {isRecovering ? 'Updating Password...' : 'Reset Password'}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
