import React, { createContext, useContext, useEffect, useState } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import { Profile } from '../lib/types';

interface AuthContextType {
    user: User | null;
    session: Session | null;
    profile: Profile | null;
    loading: boolean;
    isAdmin: boolean;
    signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
    signUp: (email: string, password: string, fullName: string) => Promise<{ error: Error | null }>;
    signOut: () => Promise<void>;
    resetPassword: (email: string) => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [session, setSession] = useState<Session | null>(null);
    const [profile, setProfile] = useState<Profile | null>(null);
    const [loading, setLoading] = useState(true);

    const fetchProfile = async (userId: string) => {
        const { data, error } = await supabase
            .from('profiles')
            .select('*')
            .eq('id', userId)
            .single();

        if (error) {
            console.error('Error fetching profile:', error);
            return null;
        }
        return data as Profile;
    };

    useEffect(() => {
        let mounted = true;

      supabase.auth
          .getSession()
          .then(({ data: { session } }) => {
              if (!mounted) return;
              setSession(session);
              setUser(session?.user ?? null);

              if (session?.user) {
                  fetchProfile(session.user.id)
                      .then((p) => {
                          if (mounted) setProfile(p);
                      })
                      .catch((err) => {
                          console.error('Failed to fetch profile on init:', err);
                      });
              }

              if (mounted) setLoading(false);
          })
          .catch(() => {
              if (mounted) setLoading(false);
          });

      const {
          data: { subscription },
      } = supabase.auth.onAuthStateChange((_event, session) => {
          if (!mounted) return;
          setSession(session);
          setUser(session?.user ?? null);

          if (session?.user) {
              fetchProfile(session.user.id)
                  .then((p) => {
                      if (mounted) setProfile(p);
                  })
                  .catch((err) => {
                      console.error('Failed to fetch profile on auth change:', err);
                  });
          } else {
              setProfile(null);
          }

          if (mounted) setLoading(false);
      });

        return () => {
            mounted = false;
            subscription.unsubscribe();
        };
    }, []);

    const signIn = async (email: string, password: string) => {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        return { error: error as Error | null };
    };

    const signUp = async (email: string, password: string, fullName: string) => {
        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: { full_name: fullName },
            },
        });
        return { error: error as Error | null };
    };

    const signOut = async () => {
        await supabase.auth.signOut();
        setProfile(null);
    };

    const resetPassword = async (email: string) => {
        const { error } = await supabase.auth.resetPasswordForEmail(email);
        return { error: error as Error | null };
    };

    const value: AuthContextType = {
        user,
        session,
        profile,
        loading,
        isAdmin: profile?.role === 'admin',
        signIn,
        signUp,
        signOut,
        resetPassword,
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
