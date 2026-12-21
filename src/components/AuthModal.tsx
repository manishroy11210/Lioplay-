import { useEffect, useRef, useState } from 'react';
import {
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
  type ConfirmationResult,
} from '@firebase/auth';
import { ArrowLeft, Phone, ShieldAlert, X } from 'lucide-react';
import {
  auth,
  facebookProvider,
  googleProvider,
  twitterProvider,
} from '../lib/firebase';

interface AuthModalProps {
  onClose: () => void;
  onSuccess: (message: string) => void;
}

const LION_LOGO = '/assets/aistudio/75249b58a19241f60e4f5ec4ad3b80c4_895d5d41.jpg';

const FIREBASE_AUTH_PROVIDERS_URL =
  'https://console.firebase.google.com/project/ringed-skein-n3x0l/authentication/providers';

function mapAuthError(err: unknown, providerLabel: string): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return `${providerLabel} sign-in abhi Firebase Console mein enable nahi hai. Console → Authentication → Sign-in method se enable karein.`;
  }
  if (code === 'auth/billing-not-enabled') {
    return 'Real SMS OTP ke liye Firebase Blaze plan chahiye. Free testing ke liye Console → Sign-in method → Phone → "Phone numbers for testing" add karein.';
  }
  if (code === 'auth/captcha-check-failed') {
    return 'reCAPTCHA verify nahi hua. Authorized domains mein ye domain add karein.';
  }
  if (code === 'auth/account-exists-with-different-credential') {
    return 'Is email se pehle se doosre login method par account bana hai.';
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Sign-in popup band ho gaya. Dobara try karein.';
  }
  if (code === 'auth/invalid-phone-number') {
    return 'Valid mobile number daalein (e.g. 9876543210).';
  }
  if (code === 'auth/invalid-verification-code') {
    return 'Galat OTP code hai. Check karke dobara enter karein.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Bahut zyada attempts ho gaye. Thodi der baad try karein.';
  }
  if (code === 'auth/unauthorized-domain') {
    return 'Ye domain Firebase Console → Authentication → Settings → Authorized domains mein add karein.';
  }
  return err instanceof Error ? err.message : `${providerLabel} sign-in fail hua.`;
}

export function AuthModal({ onClose, onSuccess }: AuthModalProps) {
  const [step, setStep] = useState<'providers' | 'phone' | 'otp'>('providers');
  const [countryCode, setCountryCode] = useState('+91');
  const [phoneInput, setPhoneInput] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const confirmationRef = useRef<ConfirmationResult | null>(null);
  const recaptchaRef = useRef<RecaptchaVerifier | null>(null);
  const recaptchaContainerId = 'lio-play-recaptcha';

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
      onSuccess('Signed in to Lio Play! New accounts receive 500 Lio Coin.');
      onClose();
    } catch (err) {
      const label =
        providerKey === 'google'
          ? 'Google'
          : providerKey === 'facebook'
            ? 'Facebook'
            : 'Twitter (X)';
      setError(mapAuthError(err, label));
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
      setStep('otp');
    } catch (err) {
      if (recaptchaRef.current) {
        try {
          recaptchaRef.current.clear();
        } catch {
          // Ignore
        }
        recaptchaRef.current = null;
      }
      setError(mapAuthError(err, 'Mobile OTP'));
    } finally {
      setBusy(null);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!confirmationRef.current) {
      setStep('phone');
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
      onSuccess('Mobile verified! Welcome to Lio Play.');
      onClose();
    } catch (err) {
      setError(mapAuthError(err, 'OTP Verification'));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-[#22171D] border border-[#D4A14E]/35 p-6 space-y-5 shadow-2xl"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            {step !== 'providers' ? (
              <button
                onClick={() => {
                  setError(null);
                  setStep(step === 'otp' ? 'phone' : 'providers');
                }}
                aria-label="Back"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 hover:bg-white/12 flex items-center justify-center text-[#F7F5F0] cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <img
                src={LION_LOGO}
                alt="Lio Play"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover ring-1 ring-emerald-400/60"
              />
            )}
            <div>
              <h2 className="font-display text-xl font-bold text-[#F7F5F0]">
                {step === 'providers'
                  ? 'Join Lio Play'
                  : step === 'phone'
                    ? 'Mobile Number Login'
                    : 'Enter OTP Code'}
              </h2>
              <p className="text-xs text-[#A9A4B2]">
                {step === 'providers'
                  ? 'New accounts get 500 welcome Lio Coin'
                  : step === 'phone'
                    ? 'We will send a 6-digit SMS code'
                    : `Sent to ${countryCode} ${phoneInput}`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close sign in dialog"
            className="min-h-[38px] min-w-[38px] rounded-xl bg-white/8 hover:bg-white/12 flex items-center justify-center text-[#A9A4B2] hover:text-[#F7F5F0] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'providers' && (
          <div className="space-y-3">
            {/* Mobile Number */}
            <button
              onClick={() => {
                setError(null);
                setStep('phone');
              }}
              disabled={busy !== null}
              className="w-full min-h-[48px] px-4 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] hover:from-[#29d669] hover:to-[#18b150] text-[#052E16] text-sm font-bold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <Phone className="w-4 h-4" strokeWidth={2.5} />
              Continue with Mobile Number
            </button>

            {/* Facebook */}
            <button
              onClick={() => handleProviderSignIn('facebook')}
              disabled={busy !== null}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#1877F2] hover:bg-[#1e7ff8] text-white text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878v-6.987h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" />
              </svg>
              {busy === 'facebook' ? 'Connecting...' : 'Continue with Facebook'}
            </button>

            {/* Twitter / X */}
            <button
              onClick={() => handleProviderSignIn('twitter')}
              disabled={busy !== null}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#0C0B0F] hover:bg-[#16141C] border border-white/15 text-[#F7F5F0] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
              {busy === 'twitter' ? 'Connecting...' : 'Continue with Twitter / X'}
            </button>

            <div className="flex items-center gap-3 py-1">
              <div className="h-px flex-1 bg-white/10" />
              <span className="text-[11px] text-[#A9A4B2]">or</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            {/* Google */}
            <button
              onClick={() => handleProviderSignIn('google')}
              disabled={busy !== null}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#F7F5F0] hover:bg-white text-[#141218] text-sm font-semibold flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
              {busy === 'google' ? 'Connecting...' : 'Continue with Google'}
            </button>
          </div>
        )}

        {step === 'phone' && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Country code"
                className="min-h-[48px] px-3 rounded-xl bg-[#140E12] border border-white/15 text-sm text-[#F7F5F0] tabular-nums focus:outline-none focus:ring-1 focus:ring-[#F5B731]"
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
              className="w-full min-h-[48px] rounded-xl bg-[#F5B731] hover:bg-[#f7c450] text-[#140E07] text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {busy === 'phone' ? 'Sending OTP...' : 'Send OTP Code'}
            </button>
          </form>
        )}

        {step === 'otp' && (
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
              className="w-full min-h-[48px] rounded-xl bg-[#F5B731] hover:bg-[#f7c450] text-[#140E07] text-sm font-bold disabled:opacity-50 cursor-pointer"
            >
              {busy === 'otp' ? 'Verifying...' : 'Verify & Sign In'}
            </button>
          </form>
        )}

        {error && (
          <div className="rounded-xl bg-[#F45B69]/15 border border-[#F45B69]/30 p-3 space-y-2 text-xs text-[#FFC4CB]">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#F45B69]" />
              <span className="leading-relaxed">{error}</span>
            </div>
            {(error.includes('Console') || error.includes('Authorized')) && (
              <a
                href={FIREBASE_AUTH_PROVIDERS_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block pl-6 text-[#F5B731] underline font-semibold"
              >
                Open Firebase Console → Sign-in method
              </a>
            )}
          </div>
        )}

        {/* Invisible reCAPTCHA mount point for Firebase Phone Auth */}
        <div id={recaptchaContainerId} />
      </div>
    </div>
  );
}
