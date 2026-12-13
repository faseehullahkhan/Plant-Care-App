import React, { createContext, useState, useEffect, useContext, ReactNode, useCallback } from 'react';
import type { Session } from '@supabase/supabase-js';
import { User } from '../types';
import { supabase, PHOTO_BUCKET } from '../lib/supabase';
import { disablePush } from '../utils/push';
import { uploadPhoto, getPhotoUrl } from '../services/plantsRepo';
import { APP_URL } from '../config';

// Real accounts with Supabase Auth: passwords are hashed on Supabase's servers and never stored in the browser.

interface SignupResult {
  needsEmailConfirmation: boolean;
}

interface AuthContextType {
  currentUser: User | null;
  loading: boolean;
  isPasswordRecovery: boolean; // true after the user opens a "reset password" email link
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string) => Promise<SignupResult>;
  logout: () => Promise<void>;
  updateUser: (name: string, email: string) => Promise<{ emailChangePending: boolean }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  updateAvatar: (avatarDataUrl: string | null) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  setNewPassword: (newPassword: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Turn Supabase's technical errors into plain messages
const friendly = (message: string) => {
  if (/invalid login credentials/i.test(message)) return 'Wrong email or password.';
  if (/email not confirmed/i.test(message)) return 'Please confirm your email first. Check your inbox for the link.';
  if (/already registered|already exists/i.test(message)) return 'An account with this email already exists.';
  if (/rate limit|too many/i.test(message)) return 'Too many tries. Please wait a few minutes and try again.';
  if (/password should be|weak password/i.test(message)) return 'Please choose a stronger password (at least 8 characters).';
  return message;
};

const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  // Build our User object from the Supabase session + the profiles table
  const loadUser = useCallback(async (session: Session | null) => {
    if (!session?.user) {
      setCurrentUser(null);
      return;
    }
    const authUser = session.user;
    const basicUser: User = {
      id: authUser.id,
      email: authUser.email ?? '',
      name: (authUser.user_metadata?.name as string) || 'Friend',
    };
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('name, avatar_path')
        .eq('id', authUser.id)
        .maybeSingle();
      setCurrentUser({
        ...basicUser,
        name: profile?.name || basicUser.name,
        avatarUrl: profile?.avatar_path ? await getPhotoUrl(profile.avatar_path) : undefined,
      });
    } catch (err) {
      console.error('Could not load your profile', err);
      setCurrentUser(basicUser); // still let the user in
    }
  }, []);

  useEffect(() => {
    // Never leave the app stuck on a blank screen: stop "loading" after 8 seconds no matter what
    const safety = setTimeout(() => setLoading(false), 8000);
    (async () => {
      try {
        const { data } = await supabase.auth.getSession();
        await loadUser(data.session);
      } catch (err) {
        console.error('Could not restore your login', err);
      } finally {
        clearTimeout(safety);
        setLoading(false);
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setIsPasswordRecovery(true);
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') {
        // Run outside the callback (Supabase recommends not awaiting inside it)
        setTimeout(() => { loadUser(session); }, 0);
      }
    });
    return () => listener.subscription.unsubscribe();
  }, [loadUser]);

  const login = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (error) throw new Error(friendly(error.message));
  };

  const signup = async (name: string, email: string, password: string): Promise<SignupResult> => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { name: name.trim() },                 // copied into the profiles table automatically
        emailRedirectTo: APP_URL,     // where the confirmation link sends them
      },
    });
    if (error) throw new Error(friendly(error.message));
    // Supabase hides whether the email already exists; an empty identities list means it does
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      throw new Error('An account with this email already exists.');
    }
    return { needsEmailConfirmation: !data.session };
  };

  const logout = async () => {
    // This device should stop getting this person's plant reminders once they log out
    await disablePush().catch(err => console.warn('Could not turn off reminders on logout', err));
    await supabase.auth.signOut();
    setCurrentUser(null);
  };

  const updateUser = async (name: string, email: string) => {
    if (!currentUser) throw new Error('No user is currently logged in.');
    const trimmedName = name.trim();
    if (trimmedName !== currentUser.name) {
      const { error } = await supabase.from('profiles').update({ name: trimmedName }).eq('id', currentUser.id);
      if (error) throw new Error('Could not update your name. Please try again.');
    }
    let emailChangePending = false;
    if (email.trim().toLowerCase() !== currentUser.email.toLowerCase()) {
      const { error } = await supabase.auth.updateUser({ email: email.trim() }, { emailRedirectTo: APP_URL });
      if (error) throw new Error(friendly(error.message));
      emailChangePending = true; // Supabase emails a confirmation link first
    }
    setCurrentUser(prev => (prev ? { ...prev, name: trimmedName } : prev));
    return { emailChangePending };
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    if (!currentUser) throw new Error('No user is currently logged in.');
    // Check the current password first
    const { error: checkError } = await supabase.auth.signInWithPassword({ email: currentUser.email, password: currentPassword });
    if (checkError) throw new Error('The current password you entered is incorrect.');
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(friendly(error.message));
  };

  const updateAvatar = async (avatarDataUrl: string | null) => {
    if (!currentUser) throw new Error('No user is currently logged in.');
    const { data: profile } = await supabase.from('profiles').select('avatar_path').eq('id', currentUser.id).maybeSingle();
    const oldPath = profile?.avatar_path as string | null | undefined;

    const newPath = avatarDataUrl ? await uploadPhoto(await dataUrlToBlob(avatarDataUrl), 'avatar') : null;
    const { error } = await supabase.from('profiles').update({ avatar_path: newPath }).eq('id', currentUser.id);
    if (error) throw new Error('Could not save your photo. Please try again.');
    if (oldPath) await supabase.storage.from(PHOTO_BUCKET).remove([oldPath]);

    const avatarUrl = newPath ? await getPhotoUrl(newPath) : undefined;
    setCurrentUser(prev => (prev ? { ...prev, avatarUrl } : prev));
  };

  const sendPasswordReset = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: APP_URL });
    if (error) throw new Error(friendly(error.message));
  };

  const setNewPassword = async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw new Error(friendly(error.message));
    setIsPasswordRecovery(false);
  };

  const value: AuthContextType = {
    currentUser,
    loading,
    isPasswordRecovery,
    login,
    signup,
    logout,
    updateUser,
    changePassword,
    updateAvatar,
    sendPasswordReset,
    setNewPassword,
  };

  return (
    <AuthContext.Provider value={value}>
      {!loading && children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
