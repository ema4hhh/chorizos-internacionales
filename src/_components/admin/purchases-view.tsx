import { useState, type FormEvent } from "react";
import type { Material, Purchase } from "./types";
import { currency, formatDate } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

type PurchasesViewProps = {
  materials: Material[];
  purchases: Purchase[];
  supabase: SupabaseClient | null;
  refreshAdminData: () => Promise<void>;
  showFeedback: (message: string, type: "error" | "success") => void;
};

export default function PurchasesView({
  materials,
  purchases,
  supabase,
  refreshAdminData,
  showFeedback,
}: PurchasesViewProps) {
  const [saving, setSaving] = useState(false);

  async function handlePurchaseSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true);
    const form = event.currentTarget;
    const formData = new FormData(form);
    const materialId = Number(formData.get("materia_prima_id"));
    const quantity = Number(formData.get("cantidad"));
    const total = Number(formData.get("total"));
    if (!materialId || !Number.isFinite(quantity) || quantity <= 0 ||
      !Number.isInteger(total) || total < 0) {
      showFeedback("Revisa la materia prima, la cantidad y el total.", "error");
      setSaving(false);
      return;
    }

    const { error } = await supabase.rpc("registrar_compra", {
      p_materia_prima_id: materialId,
      p_cantidad: quantity,
      p_total: total,
    });

    if (error) {
      showFeedback(error.message, "error");
    } else {
      form.reset();
      showFeedback("Compra registrada y stock de materia prima actualizado.", "success");
      await refreshAdminData();
    }
    setSaving(false);
  }

  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar compra</h2></div>
        <form className="form-body" onSubmit={handlePurchaseSubmit}>
          <label className="form-field">
            Materia prima
            <select defaultValue="" name="materia_prima_id" required>
              <option disabled value="">Selecciona una materia prima</option>
              {materials.map((material) => (
                <option key={material.id} value={material.id}>{material.materia_prima}</option>
              ))}
            </select>
          </label>
          <div className="form-row">
            <label className="form-field">
              Cantidad comprada
              <input min="0.01" name="cantidad" required step="any" type="number" />
            </label>
            <label className="form-field">
              Total pagado
              <input min="0" name="total" required step="1" type="number" />
            </label>
          </div>
          {materials.length === 0 && (
            <small className="muted">Primero deben existir materias primas en la base de datos.</small>
          )}
          <button
            className="button button-primary"
            disabled={saving || materials.length === 0}
            type="submit"
          >
            {saving ? "Guardando..." : "Guardar compra"}
          </button>
        </form>
      </section>
      <section className="card table-card">
        <div className="section-heading"><h2>Compras recientes</h2></div>
        {purchases.length === 0 ? (
          <p className="empty-state">Aún no se han registrado compras.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Materia prima</th><th>Cantidad</th><th>Total</th></tr></thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td>{formatDate(purchase.fecha)}</td>
                    <td>{materials.find((material) => material.id === purchase.materia_prima_id)?.materia_prima ?? `#${purchase.materia_prima_id}`}</td>
                    <td>{Number(purchase.cantidad_comprada).toLocaleString("es-CO")}</td>
                    <td>{currency.format(purchase.total)}</td>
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
