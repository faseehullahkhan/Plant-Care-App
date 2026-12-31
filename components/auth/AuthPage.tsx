import React, { useState } from 'react';
import { LogoMark } from '../Logo';
import { SKY, phaseFor } from '../DaylightHero';
import { APP_NAME, APP_TAGLINE, PRIVACY_URL } from '../../config';
import { LoginForm } from './LoginForm';
import { SignUpForm } from './SignUpForm';
import { ForgotPasswordForm } from './ForgotPasswordForm';
import { ForgotEmailForm } from './ForgotEmailForm';

type AuthView = 'login' | 'signup' | 'forgot-password' | 'forgot-email';

export const AuthPage: React.FC = () => {
  const [view, setView] = useState<AuthView>('login');

  const renderView = () => {
    switch (view) {
      case 'signup':
        return <SignUpForm onSwitchToLogin={() => setView('login')} />;
      case 'forgot-password':
        return <ForgotPasswordForm onSwitchToLogin={() => setView('login')} />;
       case 'forgot-email':
        return <ForgotEmailForm onSwitchToLogin={() => setView('login')} />;
      case 'login':
      default:
        return <LoginForm onSwitchToSignUp={() => setView('signup')} onForgotPassword={() => setView('forgot-password')} onForgotEmail={() => setView('forgot-email')} />;
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 animate-fade-in"
      style={{ background: SKY[phaseFor(new Date().getHours())].bg }}
    >
        <div className="mx-auto w-full max-w-md">
            <div className="flex justify-center items-center gap-3 mb-6 mx-auto w-fit px-5 py-2 rounded-full bg-white/80 backdrop-blur border border-white/60 shadow-md">
                <LogoMark className="w-9 h-9" variant="color" />
                <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">
                    {APP_NAME}
                </h1>
            </div>
            <p className="text-center font-semibold -mt-2 mb-6" style={{ color: SKY[phaseFor(new Date().getHours())].text }}>{APP_TAGLINE}</p>
            <div className="bg-white/95 dark:bg-slate-800/95 backdrop-blur rounded-[28px] shadow-2xl border border-white/70 dark:border-slate-700 p-6 sm:p-8">
                {renderView()}
            </div>
            <p className="mt-4 text-center text-sm">
                <a href={PRIVACY_URL} target="_blank" rel="noopener" className="inline-block px-3 py-1 rounded-full bg-white/80 text-gray-900 font-semibold underline">Privacy policy</a>
            </p>
        </div>
    </div>
  );
};