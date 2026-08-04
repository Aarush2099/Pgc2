import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User } from "@supabase/supabase-js";

export type Profile = {
  id: string;
  email: string;
  full_name: string | null;
  role: "student" | "admin";
  country: string | null;
  school: string | null;
  points: number | null;
  participant_number: string | null;
};

type Ctx = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<Ctx>({
  user: null, profile: null, loading: true,
  refresh: async () => {}, signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  async function loadProfile(uid: string, authUser?: User | null) {
    const cols = "id,email,full_name,country,school,points,participant_number";
    let { data } = await supabase.from("profiles").select(cols).eq("id", uid).maybeSingle();

    // Self-heal: if the profile row is missing (e.g. signup trigger didn't run),
    // create it from the auth user metadata so pages don't hang on "Loading…".
    if (!data) {
      const u = authUser ?? (await supabase.auth.getUser()).data.user;
      if (u && u.id === uid) {
        const meta = (u.user_metadata ?? {}) as Record<string, string | undefined>;
        await supabase.from("profiles").insert({
          id: uid,
          email: u.email ?? "",
          full_name: meta.full_name ?? (u.email ? u.email.split("@")[0] : null),
          country: meta.country ?? null,
          school: meta.school ?? null,
        });
        const retry = await supabase.from("profiles").select(cols).eq("id", uid).maybeSingle();
        data = retry.data;
      }
    }

    if (!data) { setProfile(null); return; }
    const { data: roleRow } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", uid)
      .eq("role", "admin")
      .maybeSingle();
    setProfile({ ...(data as Omit<Profile, "role">), role: roleRow ? "admin" : "student" });
  }

  async function refresh() {
    const { data } = await supabase.auth.getUser();
    setUser(data.user ?? null);
    if (data.user) await loadProfile(data.user.id, data.user);
    else setProfile(null);
  }

  useEffect(() => {
    let mounted = true;
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (!mounted) return;
      const u = data.session?.user ?? null;
      setUser(u);
      if (u) await loadProfile(u.id, u);
      setLoading(false);
    })();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== "SIGNED_IN" && event !== "SIGNED_OUT" && event !== "USER_UPDATED") return;
      const u = session?.user ?? null;
      setUser(u);
      if (u) {
        // defer to avoid deadlock inside listener
        setTimeout(() => loadProfile(u.id, u), 0);
      } else {
        setProfile(null);
      }
    });
    return () => { mounted = false; sub.subscription.unsubscribe(); };
  }, []);

  const signOut = async () => { await supabase.auth.signOut(); };

  return (
    <AuthCtx.Provider value={{ user, profile, loading, refresh, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
