import React, { createContext, useState, useEffect, useContext, ReactNode, useCallback } from 'react';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { User } from '../types';
import { supabase, AUTH_STORAGE_KEY, PHOTO_BUCKET } from '../lib/supabase';
import { disablePush } from '../utils/push';
import { uploadPhoto, getPhotoUrl } from '../services/plantsRepo';
import { clearOfflineData, flushPending, pendingCount, readJson, writeJson } from '../services/offlineStore';
import { APP_URL } from '../config';
import { shrinkPhoto } from '../utils/photo';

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
  deleteAccount: (password: string) => Promise<void>;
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

// The last logged-in user, kept so Peave opens straight away and without internet.
// Only used while Supabase's own login is still on this device for the same person.
const SAVED_USER_KEY = 'peave_saved_user';
type SavedUser = Omit<User, 'avatarUrl'> & { avatarPath?: string | null };

const readSavedUser = (): SavedUser | null => {
  const saved = readJson<SavedUser>(SAVED_USER_KEY);
  const login = readJson<{ user?: { id?: string } }>(AUTH_STORAGE_KEY);
  return saved?.id && saved.id === login?.user?.id ? saved : null;
};

const toUser = async (s: SavedUser): Promise<User> => ({
  id: s.id,
  name: s.name,
  email: s.email,
  avatarUrl: s.avatarPath ? (await getPhotoUrl(s.avatarPath)) || undefined : undefined,
});

const dataUrlToBlob = async (dataUrl: string) => (await fetch(dataUrl)).blob();

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isPasswordRecovery, setIsPasswordRecovery] = useState(false);

  // Build our User object from the Supabase session + the profiles table
  const loadUser = useCallback(async (session: Session | null) => {
    if (!session?.user) {
      localStorage.removeItem(SAVED_USER_KEY);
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
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('name, avatar_path')
        .eq('id', authUser.id)
        .maybeSingle();
      const saved = error ? readSavedUser() : null; // offline: keep the name and photo we already know
      const user: SavedUser = saved ?? {
        ...basicUser,
        name: profile?.name || basicUser.name,
        avatarPath: profile?.avatar_path,
      };
      if (!error) writeJson(SAVED_USER_KEY, user);
      setCurrentUser(await toUser(user));
    } catch (err) {
      console.error('Could not load your profile', err);
      setCurrentUser(basicUser); // still let the user in
    }
  }, []);

  useEffect(() => {
    // Never leave the app stuck on a blank screen: stop "loading" after 8 seconds no matter what
    const safety = setTimeout(() => setLoading(false), 8000);
    (async () => {
      const saved = readSavedUser();
      if (saved) {
        // Open straight away with the known user; the login is checked right after
        const { avatarPath: _avatarPath, ...user } = saved;
        setCurrentUser(user);
        setLoading(false);
      }
      try {
        const { data, error } = await supabase.auth.getSession();
        // An expired login can't be renewed without internet: stay logged in until we're back online
        if (!data.session && saved && error && isAuthRetryableFetchError(error)) {
          setCurrentUser(await toUser(saved));
          return;
        }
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
    const userId = currentUser?.id;
    if (userId) {
      await flushPending(userId).catch(() => null);
      if (pendingCount(userId) > 0 && !window.confirm(
        'Some changes to your plants are not saved online yet. If you log out now, they will be lost. Log out anyway?',
      )) return;
    }
    // This device should stop getting this person's plant reminders once they log out
    await disablePush().catch(err => console.warn('Could not turn off reminders on logout', err));
    const { error } = await supabase.auth.signOut();
    if (error) await supabase.auth.signOut({ scope: 'local' }); // offline: still log out this device
    localStorage.removeItem(SAVED_USER_KEY);
    setCurrentUser(null);
    if (userId) await clearOfflineData(userId);
  };

  /** Delete the account and everything in it (supabase/functions/delete-account), then clean this device. */
  const deleteAccount = async (password: string) => {
    if (!currentUser) throw new Error('No user is currently logged in.');
    const { id, email } = currentUser;
    const { error } = await supabase.functions.invoke('delete-account', { body: { password } });
    if (error) {
      const body = await (error as { context?: Response }).context?.json?.().catch(() => null);
      throw new Error(body?.error || 'Your account could not be deleted. Please check your internet connection and try again.');
    }
    await disablePush().catch(() => undefined);
    await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
    [SAVED_USER_KEY, `plants_${email}`, `plants_${email}_imported_backup`].forEach(key => localStorage.removeItem(key));
    setCurrentUser(null);
    await clearOfflineData(id);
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

    const newPath = avatarDataUrl ? await uploadPhoto(await shrinkPhoto(await dataUrlToBlob(avatarDataUrl), 512), 'avatar') : null;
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
    deleteAccount,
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
