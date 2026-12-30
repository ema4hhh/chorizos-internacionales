"use client";

import { useEffect, useMemo, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/_lib/supabase";
import Header from "./header";
import AnonHome from "./anon-home";
import Admin from "./admin/admin";
import type { AnonProduct } from "./admin/types";

export default function BusinessDashboard() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [configReady, setConfigReady] = useState(!supabase);
  const [loadingProducts, setLoadingProducts] = useState(Boolean(supabase));
  const [anonProducts, setAnonProducts] = useState<AnonProduct[]>([]);
  const [loginOpen, setLoginOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState<"error" | "success">("success");

  const isAdmin = session?.user.app_metadata.rol === "administrador";

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const loadAnonProducts = async () => {
      const { data, error } = await supabase
        .from("productos")
        .select("id,nombre_producto,stock")
        .order("nombre_producto");

      if (!active) return;

      if (error) {
        setFeedback(error.message);
        setFeedbackType("error");
      } else {
        setAnonProducts(data ?? []);
      }

      setLoadingProducts(false);
    };

    void loadAnonProducts();
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setFeedback(error.message);
        setFeedbackType("error");
      } else if (data.session?.user.app_metadata.rol === "administrador") {
        setSession(data.session);
      }
      setConfigReady(true);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (nextSession?.user.app_metadata.rol === "administrador") {
        setSession(nextSession);
      } else {
        setSession(null);
      }
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, [supabase]);

  async function handleLogout() {
    if (!supabase) return;
    setFeedback("");
    const { error } = await supabase.auth.signOut();
    if (error) {
      setFeedback(error.message);
      setFeedbackType("error");
      return;
    }
    setSession(null);
  }

  return (
    <div className="shell">
      <Header
        isAdmin={isAdmin}
        userEmail={session?.user.email}
        onLogout={handleLogout}
        onToggleLogin={() => setLoginOpen((open) => !open)}
      />

      {isAdmin ? (
        <Admin supabase={supabase} />
      ) : (
        <AnonHome
          loadingProducts={loadingProducts}
          anonProducts={anonProducts}
          configReady={configReady}
          supabase={supabase}
          feedback={feedback}
          feedbackType={feedbackType}
          loginOpen={loginOpen}
          onLoginSuccess={(session) => {
            setSession(session);
            setLoginOpen(false);
            setFeedback("");
          }}
        />
      )}
    </div>
  );
}
