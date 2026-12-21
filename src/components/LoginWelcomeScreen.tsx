import { useEffect, useRef, useState } from 'react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from '@firebase/auth';
import { ArrowLeft, Headphones, Mic, ShieldAlert, Smartphone, Sparkles, X } from 'lucide-react';
import { COVER_IMAGES } from '../lib/catalog';
import {
  auth,
  facebookProvider,
  googleProvider,
  twitterProvider,
} from '../lib/firebase';
import { LioCoinIcon } from './LioCoinIcon';

interface LoginWelcomeScreenProps {
  onSuccess: (message: string) => void;
}

type ProviderKey = 'google' | 'facebook' | 'twitter' | 'phone';

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';
const LAST_SIGN_KEY = 'lio_play_last_auth';

const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/ringed-skein-n3x0l/authentication/providers';

function mapAuthError(err: unknown, providerLabel: string): { msg: string; needsConsole: boolean } {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return {
      msg: `${providerLabel} abhi Firebase Console mein ON nahi hai. Neeche "Open Firebase Console" se enable karein, ya Google se turant login karein.`,
      needsConsole: true,
    };
  }
  if (code === 'auth/billing-not-enabled') {
    return {
      msg: 'Real SMS OTP ke liye Firebase Blaze plan chahiye. Free testing ke liye Console → Sign-in method → Phone → "Phone numbers for testing" add karein.',
      needsConsole: true,
    };
  }
  if (code === 'auth/captcha-check-failed') {
    return {
      msg: 'reCAPTCHA verify nahi hua. Domain Firebase Authorized Domains mein add karke dobara try karein.',
      needsConsole: true,
    };
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return {
      msg: 'Is email se pehle se doosre login method par account bana hai.',
      needsConsole: false,
    };
  }
  if (code === 'auth/popup-closed-by-user') {
    return {
      msg: 'Sign-in popup band ho gaya. Dobara try karein.',
      needsConsole: false,
    };
  }
  if (code === 'auth/invalid-phone-number') {
    return {
      msg: 'Valid mobile number daalein (e.g. 9876543210).',
      needsConsole: false,
    };
  }
  if (code === 'auth/invalid-verification-code') {
    return {
      msg: 'Galat OTP code hai. Check karke dobara enter karein.',
      needsConsole: false,
    };
  }
  if (code === 'auth/too-many-requests') {
    return {
      msg: 'Bahut zyada attempts ho gaye. Thodi der baad try karein.',
      needsConsole: false,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      msg: 'Ye domain Firebase Console → Authentication → Settings → Authorized domains mein add karein.',
      needsConsole: true,
    };
  }
  return {
    msg: err instanceof Error ? err.message : `${providerLabel} sign-in fail hua.`,
    needsConsole: false,
  };
}

function getSavedLastSign(): ProviderKey {
  try {
    const val = window.localStorage.getItem(LAST_SIGN_KEY);
    if (val === 'google' || val === 'facebook' || val === 'twitter' || val === 'phone') {
      return val;
    }
  } catch {
    // Ignore storage errors
  }
  return 'phone';
}

export function LoginWelcomeScreen({ onSuccess }: LoginWelcomeScreenProps) {
  const [lastSign, setLastSign] = useState<ProviderKey>(() => getSavedLastSign());
  const [busy, setBusy] = useState<ProviderKey | 'otp' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errorNeedsConsole, setErrorNeedsConsole] = useState(false);

  const [phoneModalOpen, setPhoneModalOpen] = useState(false);
  const [phoneStep, setPhoneStep] = useState<'phone' | 'otp'>('phone');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');

  const [infoModal, setInfoModal] = useState<'help' | 'terms' | 'privacy' | null>(null);

  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = 'lio-play-welcome-recaptcha';

  useEffect(() => {
    return () => {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore cleanup errors
        }
        recaptchaRef.current = null;
      }
    };
  }, []);

  const rememberProvider = (key: ProviderKey) => {
    setLastSign(key);
    try {
      window.localStorage.setItem(LAST_SIGN_KEY, key);
    } catch {
      // Ignore storage errors
    }
  };

  const handleProviderSignIn = async (providerKey: 'google' | 'facebook' | 'twitter') => {
    setError(null);
    setBusy(providerKey);
    try {
      if (providerKey === 'google') {
        await signInWithPopup(auth, googleProvider);
      } else if (providerKey === 'facebook') {
        await signInWithPopup(auth, facebookProvider);
      } else {
        await signInWithPopup(auth, twitterProvider);
      }
      rememberProvider(providerKey);
      onSuccess('Welcome to Lio Play! New accounts receive 500 Lio Coin.');
    } catch (err) {
      const label =
        providerKey === 'google'
          ? 'Google'
          : providerKey === 'facebook'
            ? 'Facebook'
            : 'Twitter (X)';
      const mapped = mapAuthError(err, label);
      setError(mapped.msg);
      setErrorNeedsConsole(mapped.needsConsole);
    } finally {
      setBusy(null);
    }
  };

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const digits = phoneInput.replace(/\D/g, '');
    if (digits.length < 7 || digits.length > 15) {
      setError('Valid mobile number enter karein (7–15 digits).');
      return;
    }
    const fullNumber = `${countryCode}${digits}`;
    setBusy('phone');
    try {
      if (!recaptchaRef.current) {
        recaptchaRef.current = new RecaptchaVerifier(auth, recaptchaContainerId, {
          size: 'invisible',
        });
      }
      const confirmation = await signInWithPhoneNumber(
        auth,
        fullNumber,
        recaptchaRef.current,
      );
      confirmationRef.current = confirmation;
      setPhoneStep('otp');
    } catch (err) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore
        }
        recaptchaRef.current = null;
      }
      const mapped = mapAuthError(err, 'Mobile OTP');
      setError(mapped.msg);
      setErrorNeedsConsole(mapped.needsConsole);
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!confirmationRef.current) {
      setPhoneStep('phone');
      return;
    }
    const code = otpInput.replace(/\D/g, '');
    if (code.length < 6) {
      setError('6-digit OTP code enter karein.');
      return;
    }
    setBusy('otp');
    try {
      await confirmationRef.current.confirm(code);
      rememberProvider('phone');
      setPhoneModalOpen(false);
      onSuccess('Mobile verified! Welcome to Lio Play.');
    } catch (err) {
      const mapped = mapAuthError(err, 'OTP Verification');
      setError(mapped.msg);
      setErrorNeedsConsole(mapped.needsConsole);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-hidden bg-[#1D0F18] text-[#F7F5F0] flex flex-col justify-between select-none">
      {/* Full-bleed Royal Lounge Backdrop */}
      <img
        src={COVER_IMAGES.lounge}
        alt="Lio Play royal lounge"
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-50 scale-105"
      />

      {/* Theatrical Curtains & Plum-Gold Vignette */}
      <div
        className="absolute inset-0 bg-gradient-to-b from-[#2B1222]/80 via-[#251220]/45 to-[#120810]"
        aria-hidden="true"
      />
      <div
        className="absolute inset-y-0 left-0 w-24 sm:w-44 bg-gradient-to-r from-[#3D1221]/90 via-[#2B0F1A]/45 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute inset-y-0 right-0 w-24 sm:w-44 bg-gradient-to-l from-[#3D1221]/90 via-[#2B0F1A]/45 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Warm Central Arch Glow */}
      <div
        className="absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[320px] h-[380px] sm:w-[440px] sm:h-[460px] rounded-full bg-gradient-to-b from-[#F5B731]/25 via-[#9333EA]/20 to-transparent blur-3xl pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Bar: Help Button */}
      <header className="relative z-20 w-full max-w-2xl mx-auto px-5 pt-5 flex items-center justify-between gap-2">
        {/Instagram|FBAN|FBAV/i.test(typeof navigator !== 'undefined' ? navigator.userAgent : '') ? (
          <span className="text-[11px] font-medium text-[#FFE6A3] bg-black/45 px-2.5 py-1 rounded-full">
            Tip: Best in Chrome / Safari
          </span>
        ) : (
          <span />
        )}
        <button
          onClick={() => setInfoModal('help')}
          className="min-h-[38px] px-3.5 rounded-full text-sm font-medium text-[#F7F5F0]/95 hover:text-[#FFE6A3] hover:bg-white/10 transition-colors cursor-pointer"
        >
          Help
        </button>
      </header>

      {/* Center Royal Showcase */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 py-6 text-center">
        <div className="relative w-full max-w-sm flex flex-col items-center">
          {/* Decorative Royal Arch Frame */}
          <div className="relative flex flex-col items-center rounded-t-[160px] rounded-b-[48px] border border-[#E5B869]/30 bg-gradient-to-b from-[#3A1F38]/55 via-[#241222]/55 to-[#180E16]/70 backdrop-blur-[2px] px-8 pt-10 pb-8 shadow-[0_20px_70px_rgba(0,0,0,0.6)] w-full">
            {/* Floating Lio Coins */}
            <div className="absolute -left-3 top-14 -rotate-12 opacity-90 drop-shadow-[0_6px_16px_rgba(245,183,49,0.5)]">
              <LioCoinIcon size="xl" />
            </div>
            <div className="absolute -right-2 top-20 rotate-12 opacity-95 drop-shadow-[0_6px_16px_rgba(245,183,49,0.55)]">
              <LioCoinIcon size="lg" />
            </div>
            <div className="absolute left-6 -bottom-4 -rotate-6 opacity-85 drop-shadow-[0_4px_12px_rgba(245,183,49,0.4)]">
              <LioCoinIcon size="md" />
            </div>
            <div className="absolute right-8 -bottom-3 rotate-12 opacity-90 drop-shadow-[0_4px_12px_rgba(245,183,49,0.4)]">
              <LioCoinIcon size="md" />
            </div>

            {/* Golden Wordmark */}
            <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight bg-gradient-to-b from-[#FFF3C4] via-[#F5B731] to-[#B46910] bg-clip-text text-transparent drop-shadow-[0_4px_14px_rgba(245,183,49,0.35)]">
              Lio Play
            </h1>
            <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#FFE6A3]/85 mt-1">
              Royal Voice Lounge
            </p>

            {/* Emerald Lion Emblem Focal Point */}
            <div className="relative mt-6 mb-5">
              <div
                className="absolute -inset-4 rounded-full bg-emerald-400/25 blur-2xl"
                aria-hidden="true"
              />
              <div
                className="absolute -inset-1 rounded-full bg-gradient-to-b from-[#FDE68A] via-[#F5B731] to-[#92400E]"
                aria-hidden="true"
              />
              <img
                src={LION_LOGO}
                alt="Lio Play Lion Emblem"
                referrerPolicy="no-referrer"
                className="relative w-36 h-36 sm:w-40 sm:h-40 rounded-full object-cover shadow-2xl border-2 border-[#1B1218]"
              />
            </div>

            {/* Quiet Voice Features Trio */}
            <div className="flex items-center justify-center gap-4 text-[11px] font-medium text-[#E5DFEE]/90">
              <span className="flex items-center gap-1">
                <Mic className="w-3.5 h-3.5 text-[#F5B731]" />
                Voice Rooms
              </span>
              <span className="w-1 h-1 rounded-full bg-[#F5B731]/50" />
              <span className="flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#2EC4B6]" />
                Gifts &amp; VIP
              </span>
              <span className="w-1 h-1 rounded-full bg-[#F5B731]/50" />
              <span className="flex items-center gap-1">
                <Headphones className="w-3.5 h-3.5 text-[#F472B6]" />
                Live
              </span>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Stacked Auth Dock */}
      <footer className="relative z-20 w-full max-w-md mx-auto px-6 pb-8 pt-2 space-y-5">
        {error && !phoneModalOpen && (
          <div className="rounded-2xl bg-[#3D1520]/95 border border-[#F45B69]/45 px-4 py-3 space-y-2 text-xs text-[#FFD1D8] shadow-lg">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#F45B69]" />
              <span className="leading-relaxed">{error}</span>
            </div>
            {errorNeedsConsole && (
              <div className="flex flex-wrap items-center gap-3 pl-6">
                <a
                  href={FIREBASE_AUTH_PROVIDERS_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#F5B731] underline font-semibold"
                >
                  Open Firebase Console
                </a>
                <button
                  onClick={() => handleProviderSignIn('google')}
                  className="text-[#7AE5DB] underline font-semibold cursor-pointer"
                >
                  Login with Google
                </button>
              </div>
            )}
          </div>
        )}

        {/* Primary White Pill: Sign in with Google */}
        <button
          onClick={() => handleProviderSignIn('google')}
          disabled={busy !== null}
          className="w-full min-h-[54px] px-6 rounded-full bg-white hover:bg-[#F7F5F0] text-[#141218] text-[15px] font-bold flex items-center justify-center gap-3 shadow-[0_10px_28px_rgba(0,0,0,0.45)] transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer"
        >
          <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.52 12.27c0-.85-.08-1.68-.22-2.48H12v4.69h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.83z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.07 7.94-2.9l-3.88-3c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.27v3.11A12 12 0 0 0 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.3a7.2 7.2 0 0 1 0-4.6V6.59H1.27a12 12 0 0 0 0 10.82l4.01-3.11z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.76 0 3.34.6 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.27 6.59l4.01 3.11C6.23 6.86 8.88 4.75 12 4.75z"
            />
          </svg>
          <span>{busy === 'google' ? 'Connecting...' : 'Sign in with Google'}</span>
        </button>

        {/* 3 Circular Provider Buttons: Facebook · X · Phone */}
        <div className="flex items-start justify-center gap-7">
          {/* Facebook */}
          <div className="relative flex flex-col items-center">
            <button
              onClick={() => handleProviderSignIn('facebook')}
              disabled={busy !== null}
              aria-label="Sign in with Facebook"
              className="w-13 h-13 rounded-full bg-white hover:bg-[#F7F5F0] shadow-lg flex items-center justify-center transition-transform active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <svg className="w-7 h-7 fill-[#1877F2]" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
              </svg>
            </button>
            {lastSign === 'facebook' && (
              <span className="mt-1 px-2 py-0.5 rounded-full bg-[#2EC4B6] text-[#052E16] text-[9px] font-bold leading-none whitespace-nowrap">
                Last Sign
              </span>
            )}
          </div>

          {/* Twitter / X */}
          <div className="relative flex flex-col items-center">
            <button
              onClick={() => handleProviderSignIn('twitter')}
              disabled={busy !== null}
              aria-label="Sign in with X"
              className="w-13 h-13 rounded-full bg-white hover:bg-[#F7F5F0] shadow-lg flex items-center justify-center transition-transform active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-[#0C0B0F] flex items-center justify-center">
                <svg className="w-4 h-4 fill-white" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
                </svg>
              </span>
            </button>
            {lastSign === 'twitter' && (
              <span className="mt-1 px-2 py-0.5 rounded-full bg-[#2EC4B6] text-[#052E16] text-[9px] font-bold leading-none whitespace-nowrap">
                Last Sign
              </span>
            )}
          </div>

          {/* Mobile Phone */}
          <div className="relative flex flex-col items-center">
            <button
              onClick={() => {
                setError(null);
                setPhoneStep('phone');
                setPhoneModalOpen(true);
              }}
              disabled={busy !== null}
              aria-label="Sign in with mobile number"
              className="w-13 h-13 rounded-full bg-white hover:bg-[#F7F5F0] shadow-lg flex items-center justify-center transition-transform active:scale-95 disabled:opacity-60 cursor-pointer"
            >
              <Smartphone className="w-6 h-6 text-[#0EA5E9]" strokeWidth={2.2} />
            </button>
            {lastSign === 'phone' && (
              <span className="mt-1 px-2 py-0.5 rounded-full bg-[#2EC4B6] text-[#052E16] text-[9px] font-bold leading-none whitespace-nowrap">
                Last Sign
              </span>
            )}
          </div>
        </div>

        {/* Legal Consent Footer */}
        <p className="text-center text-[11px] text-[#D6D0DF]/85 leading-relaxed pt-1">
          Login means you agree to{' '}
          <button
            onClick={() => setInfoModal('terms')}
            className="text-[#2EC4B6] underline underline-offset-2 font-medium cursor-pointer"
          >
            Terms of Service
          </button>{' '}
          and{' '}
          <button
            onClick={() => setInfoModal('privacy')}
            className="text-[#2EC4B6] underline underline-offset-2 font-medium cursor-pointer"
          >
            Privacy Policy
          </button>
        </p>
      </footer>

      {/* Mobile Number OTP Modal */}
      {phoneModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setPhoneModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {phoneStep === 'otp' && (
                  <button
                    onClick={() => {
                      setError(null);
                      setPhoneStep('phone');
                    }}
                    aria-label="Back"
                    className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 flex items-center justify-center text-[#F7F5F0] cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                )}
                <div>
                  <h2 className="font-display text-xl font-bold text-[#F7F5F0]">
                    {phoneStep === 'phone' ? 'Mobile Login' : 'Enter OTP'}
                  </h2>
                  <p className="text-xs text-[#A9A4B2]">
                    {phoneStep === 'phone'
                      ? 'We will send a 6-digit SMS code'
                      : `Sent to ${countryCode} ${phoneInput}`}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setPhoneModalOpen(false)}
                aria-label="Close"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {phoneStep === 'phone' ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Country code"
                    className="min-h-[48px] px-3 rounded-xl bg-[#140E12] border border-white/15 text-sm text-[#F7F5F0] tabular-nums"
                  >
                    <option value="+91">+91 IN</option>
                    <option value="+1">+1 US</option>
                    <option value="+44">+44 UK</option>
                    <option value="+971">+971 AE</option>
                    <option value="+92">+92 PK</option>
                    <option value="+880">+880 BD</option>
                  </select>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="9876543210"
                    maxLength={15}
                    className="flex-1 min-h-[48px] px-4 rounded-xl bg-[#140E12] border border-white/15 text-sm text-[#F7F5F0] placeholder-[#6F6A7A] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy === 'phone'}
                  className="w-full min-h-[48px] rounded-full bg-[#F5B731] hover:bg-[#f7c450] text-[#140E07] text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {busy === 'phone' ? 'Sending OTP...' : 'Send OTP Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <input
                  type="text"
                  inputMode="numeric"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit OTP"
                  maxLength={6}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#140E12] border border-white/15 text-center text-lg tracking-[0.35em] font-mono text-[#F7F5F0] placeholder-[#6F6A7A] focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
                />
                <button
                  type="submit"
                  disabled={busy === 'otp'}
                  className="w-full min-h-[48px] rounded-full bg-[#F5B731] hover:bg-[#f7c450] text-[#140E07] text-sm font-bold disabled:opacity-50 cursor-pointer"
                >
                  {busy === 'otp' ? 'Verifying...' : 'Verify & Sign In'}
                </button>
              </form>
            )}

            {error && (
              <div className="rounded-2xl bg-[#3D1520] border border-[#F45B69]/40 p-3.5 space-y-2 text-xs text-[#FFD1D8]">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#F45B69]" />
                  <span className="leading-relaxed">{error}</span>
                </div>
                {errorNeedsConsole && (
                  <div className="flex flex-wrap items-center gap-3 pl-6">
                    <a
                      href={FIREBASE_AUTH_PROVIDERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#F5B731] underline font-semibold"
                    >
                      Open Firebase Console
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setPhoneModalOpen(false);
                        setError(null);
                        handleProviderSignIn('google');
                      }}
                      className="text-[#7AE5DB] underline font-semibold cursor-pointer"
                    >
                      Login with Google
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Help / Terms / Privacy Modal */}
      {infoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInfoModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#F7F5F0]">
                {infoModal === 'help'
                  ? 'Login Help'
                  : infoModal === 'terms'
                    ? 'Terms of Service'
                    : 'Privacy Policy'}
              </h3>
              <button
                onClick={() => setInfoModal(null)}
                aria-label="Close"
                className="min-h-[36px] min-w-[36px] rounded-xl bg-white/8 flex items-center justify-center text-[#A9A4B2] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="text-xs text-[#C9C3D1] leading-relaxed space-y-2.5">
              {infoModal === 'help' ? (
                <>
                  <p>Sign in with <strong className="text-[#FFE6A3]">Google</strong>, <strong className="text-[#FFE6A3]">Facebook</strong>, <strong className="text-[#FFE6A3]">X</strong>, or your <strong className="text-[#FFE6A3]">Mobile Number (OTP)</strong>.</p>
                  <p>Every new Lio Play account automatically receives <strong className="text-[#F5B731]">500 welcome Lio Coin</strong> to explore voice rooms, gifts, and shop items.</p>
                  <p>If a popup does not open, allow popups in your browser settings and try again.</p>
                </>
              ) : infoModal === 'terms' ? (
                <>
                  <p>Be respectful inside Lio Play voice rooms, chats, families, and moments. Harassment or impersonation may lead to account suspension.</p>
                  <p>Lio Coin, VIP plans, and shop items in Test Mode are virtual demo items with no real-world monetary value.</p>
                </>
              ) : (
                <>
                  <p>We only store your display profile, avatar, Lio Coin balance, and room activity needed to run Lio Play.</p>
                  <p>You can control online visibility, recent gifts, and incognito visits anytime under Me → Settings → Privacy.</p>
                </>
              )}
            </div>
            <button
              onClick={() => setInfoModal(null)}
              className="min-h-[42px] w-full rounded-full bg-[#F5B731] text-[#140E07] text-xs font-bold cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}

      {/* Invisible reCAPTCHA mount point for Firebase Phone Auth */}
      <div id={recaptchaContainerId} />
    </div>
  );
}
