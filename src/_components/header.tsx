import { useState } from "react";

type HeaderProps = {
  isAdmin: boolean;
  userEmail?: string;
  onLogout: () => void;
  onToggleLogin: () => void;
};

export default function Header({ isAdmin, userEmail, onLogout, onToggleLogin }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="topbar">
      <div className="brand">
        <div className="brand-mark" aria-hidden="true">✦</div>
        <div>
          <p className="brand-title">Chorizos Internacionales</p>
          <p className="brand-caption">Tradición hecha con cuidado</p>
        </div>
      </div>
      <div className="top-actions">
        {isAdmin ? (
          <>
            <span className="muted">{userEmail}</span>
            <button className="button button-secondary" onClick={onLogout} type="button">
              Cerrar sesión
            </button>
          </>
        ) : (
          <button
            className="button button-secondary"
            onClick={onToggleLogin}
            type="button"
          >
            Ingresar como administrador
          </button>
        )}
      </div>
    </header>
  );
}
