import { useState } from "react";
import type { Session } from "@supabase/supabase-js";
import Login from "./login";

type PublicProduct = {
  id: number;
  nombre_producto: string;
  stock: number;
};

type AnonHomeProps = {
  loadingProducts: boolean;
  publicProducts: PublicProduct[];
  configReady: boolean;
  supabase: unknown;
  feedback: string;
  feedbackType: "error" | "success";
  loginOpen: boolean;
  onToggleLogin: () => void;
  onLoginSuccess: (session: Session) => void;
};

export default function AnonHome({
  loadingProducts,
  publicProducts,
  configReady,
  supabase,
  feedback,
  feedbackType,
  loginOpen,
  onToggleLogin,
  onLoginSuccess,
}: AnonHomeProps) {
  const [searchTerm, setSearchTerm] = useState("");

  const filteredProducts = publicProducts.filter((product) =>
    product.nombre_producto.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <main className="public-layout">
      <section className="hero">
        <div>
          <p className="eyebrow">Hechos para compartir</p>
          <h1>El sabor de lo bien hecho.</h1>
          <p className="hero-copy">
            Elaboramos chorizos con dedicación, buenos ingredientes y una receta que reúne
            a todos alrededor de la mesa.
          </p>
        </div>
        <p className="hero-note">
          Consulta la disponibilidad de nuestros productos. Para pedidos, comunícate con
          nuestro equipo.
        </p>
      </section>

      <section className="card stock-panel" aria-labelledby="stock-heading">
        <div className="section-heading">
          <div>
            <p className="eyebrow">Disponibilidad</p>
            <h2 id="stock-heading">Stock de productos</h2>
          </div>
          <span className="unit">Paquetes disponibles</span>
        </div>
        {loadingProducts ? (
          <div className="loading-state">Consultando disponibilidad...</div>
        ) : filteredProducts.length > 0 ? (
          <div className="stock-list">
            {filteredProducts.map((product) => (
              <div className="stock-row" key={product.id}>
                <span className="stock-name">
                  <span className="sausage-dot" aria-hidden="true" />
                  {product.nombre_producto}
                </span>
                <span className="stock-number">
                  {product.stock} <span className="unit">paquetes</span>
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            {configReady
              ? "No hay productos disponibles para mostrar."
              : "Conecta Supabase para consultar el inventario."}
          </div>
        )}
      </section>

      {!supabase && (
        <p className="config-warning">
          Falta configurar Supabase. Copia <code>.env.example</code> a <code>.env.local</code>
          y completa los valores de conexión.
        </p>
      )}
      {feedback && (
        <p className={`feedback feedback-${feedbackType}`} role="status">{feedback}</p>
      )}
      <p className="public-footer">
        La información de inventario se actualiza al consultar la base de datos.
      </p>

      {loginOpen && <Login onLoginSuccess={onLoginSuccess} />}
    </main>
  );
}
