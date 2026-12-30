import { type FormEvent, useState, useMemo } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "../_lib/supabase";

type LoginProps = {
  onLoginSuccess: (session: Session) => void;
};

export default function Login({ onLoginSuccess }: LoginProps) {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true);
    setLoginError("");

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      setLoginError("No se pudo iniciar sesión. Revisa el correo y la contraseña.");
    } else if (data.user.app_metadata.rol !== "administrador") {
      await supabase.auth.signOut();
      setLoginError("Esta cuenta no tiene permisos de administrador.");
    } else if (data.session) {
      onLoginSuccess(data.session);
    }

    setLoading(false);
  }

  return (
    <div className="login-panel" role="dialog" aria-modal="true" aria-labelledby="login-title">
      <h2 id="login-title">Acceso administrador</h2>
      <p>Ingresa con la cuenta autorizada de Supabase Auth.</p>
      <form className="form-body" onSubmit={handleLogin}>
        <label className="form-field">
          Correo electrónico
          <input autoComplete="username" name="email" required type="email" />
        </label>
        <label className="form-field">
          Contraseña
          <input autoComplete="current-password" name="password" required type="password" />
        </label>
        {loginError && <p className="feedback feedback-error">{loginError}</p>}
        <button
          className="button button-primary"
          disabled={loading || !supabase}
          type="submit"
        >
          {loading ? "Ingresando..." : "Iniciar sesión"}
        </button>
      </form>
    </div>
  );
}
