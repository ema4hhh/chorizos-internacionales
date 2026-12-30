import { useState, type FormEvent } from "react";
import type { Customer } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

type CustomersViewProps = {
  customers: Customer[];
  supabase: SupabaseClient | null;
  refreshAdminData: () => Promise<void>;
  showFeedback: (message: string, type: "error" | "success") => void;
};

export default function CustomersView({
  customers,
  supabase,
  refreshAdminData,
  showFeedback,
}: CustomersViewProps) {
  const [saving, setSaving] = useState(false);

  async function handleCustomerSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const nombre = String(formData.get("nombre") ?? "").trim();
    const telefono = String(formData.get("telefono") ?? "").trim();
    const direccion = String(formData.get("direccion") ?? "").trim();

    const { error } = await supabase.from("clientes").insert({
      nombre,
      telefono: telefono || null,
      direccion: direccion || null,
    });

    if (error) {
      showFeedback(error.message, "error");
    } else {
      form.reset();
      showFeedback("Cliente registrado.", "success");
      await refreshAdminData();
    }
    setSaving(false);
  }

  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar cliente</h2></div>
        <form className="form-body" onSubmit={handleCustomerSubmit}>
          <label className="form-field">
            Nombre completo
            <input autoComplete="name" maxLength={150} name="nombre" required />
          </label>
          <label className="form-field">
            Teléfono
            <input autoComplete="tel" maxLength={40} name="telefono" type="tel" />
          </label>
          <label className="form-field">
            Dirección
            <input autoComplete="street-address" maxLength={250} name="direccion" />
          </label>
          <button className="button button-primary" disabled={saving} type="submit">
            {saving ? "Guardando..." : "Guardar cliente"}
          </button>
        </form>
      </section>
      <section className="card table-card">
        <div className="section-heading"><h2>Directorio de clientes</h2></div>
        {customers.length === 0 ? (
          <p className="empty-state">Todavía no hay clientes registrados.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Nombre</th><th>Teléfono</th><th>Dirección</th></tr></thead>
              <tbody>
                {customers.map((customer) => (
                  <tr key={customer.id}>
                    <td>{customer.nombre}</td>
                    <td>{customer.telefono || "—"}</td>
                    <td>{customer.direccion || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
