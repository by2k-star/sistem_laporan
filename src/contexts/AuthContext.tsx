import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase, ProfileWithRelations } from '../lib/supabase';
import { Session, User } from '@supabase/supabase-js';

interface AuthContextType {
  session: Session | null;
  user: User | null;
  profile: ProfileWithRelations | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  isAdmin: boolean;
  isPimpinan: boolean;
  isKepalaBidang: boolean;
  isStaff: boolean;
  canApprove: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileWithRelations | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchProfile = async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*, roles(*), divisions!profiles_division_id_fkey(*)')
      .eq('id', userId)
      .maybeSingle();

    if (error) {
      console.error('Error fetching profile:', error);
      return null;
    }
    return data as ProfileWithRelations | null;
  };

  useEffect(() => {
    const getInitialSession = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          const profileData = await fetchProfile(session.user.id);
          setProfile(profileData);
        }
      } catch (err) {
        console.error('Error getting session:', err);
        setError('Gagal memuat sesi');
      } finally {
        setLoading(false);
      }
    };

    getInitialSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        setSession(session);
        setUser(session?.user ?? null);

        if (session?.user) {
          (async () => {
            const profileData = await fetchProfile(session.user.id);
            setProfile(profileData);
          })();
        } else {
          setProfile(null);
        }

        if (event === 'SIGNED_OUT') {
          setProfile(null);
        }
      }
    );

    return () => {
      authListener?.subscription.unsubscribe();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    try {
      setError(null);
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        let message = error.message;
        if (message.includes('Invalid login credentials')) {
          message = 'Email atau password salah';
        } else if (message.includes('Email not confirmed')) {
          message = 'Email belum diverifikasi';
        }
        setError(message);
        return { error: message };
      }

      return { error: null };
    } catch (err) {
      const message = 'Gagal masuk ke sistem';
      setError(message);
      return { error: message };
    }
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setProfile(null);
  };

  const roleLevel = profile?.roles?.level ?? 0;

  const value: AuthContextType = {
    session,
    user,
    profile,
    loading,
    error,
    signIn,
    signOut,
    isAdmin: roleLevel >= 100,
    isPimpinan: roleLevel >= 80,
    isKepalaBidang: roleLevel >= 60,
    isStaff: roleLevel >= 40,
    canApprove: roleLevel >= 60,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
