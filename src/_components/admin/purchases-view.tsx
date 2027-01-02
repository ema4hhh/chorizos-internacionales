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
    const materialName = String(formData.get("materia_prima") ?? "").trim().toLowerCase();
    const quantity = Number(formData.get("cantidad"));
    const total = Number(formData.get("total"));
    const distribuidor = String(formData.get("distribuidor")).trim().toLowerCase()
    if (!materialName || !Number.isFinite(quantity) || quantity <= 0 ||
      !Number.isInteger(total) || total < 0) {
      showFeedback("Revisa la materia prima, la cantidad y el total.", "error");
      setSaving(false);
      return;
    }

    const { data: existingMaterial, error: lookupError } = await supabase
      .from("materiales")
      .select("id,cantidad")
      .eq("materia_prima", materialName)
      .maybeSingle();

    if (lookupError) {
      showFeedback(lookupError.message, "error");
      setSaving(false);
      return;
    }

    let materialId: number;

    if (existingMaterial) {
      materialId = existingMaterial.id;
      const { error: updateError } = await supabase
        .from("materiales")
        .update({ cantidad: Number(existingMaterial.cantidad) + quantity })
        .eq("id", materialId);

      if (updateError) {
        showFeedback(updateError.message, "error");
        setSaving(false);
        return;
      }
    } else {
      const { data: newMaterial, error: materialError } = await supabase
        .from("materiales")
        .insert({ materia_prima: materialName, cantidad: quantity })
        .select("id")
        .single();

      if (materialError) {
        showFeedback(materialError.message, "error");
        setSaving(false);
        return;
      }

      materialId = newMaterial.id;
    }

    const { error: purchaseError } = await supabase.from("compras").insert({
      materia_prima_id: materialId,
      cantidad_comprada: quantity,
      total,
      distribuidor
    });

    if (purchaseError) {
      showFeedback(purchaseError.message, "error");
      setSaving(false);
      return;
    }

    form.reset();
    showFeedback("Compra registrada y stock de materia prima actualizado.", "success");
    await refreshAdminData();
    setSaving(false);
  }

  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar compra</h2></div>
        <form className="form-body" onSubmit={handlePurchaseSubmit} autoComplete="off" >
          <div className="form-row">
            <label className="form-field">
              Materia prima
              <input list="materias-primas" name="materia_prima" required />
              <datalist id="materias-primas">
                {materials.map((material) => (
                  <option key={material.id} value={material.materia_prima} />
                ))}
              </datalist>
            </label>
            <label className="form-field">
              Distribuidor
              <input list="distribuidores" name="distribuidor" />
              <datalist id="distribuidores">
                {[...new Set(purchases.map(purchase => purchase.distribuidor))].map((distribuidor) => (
                  <option key={distribuidor} value={distribuidor} />
                ))}
              </datalist>
            </label>
          </div>
          <div className="form-row">
            <label className="form-field">
              Cantidad comprada (gr)
              <input min="0.01" name="cantidad" required step="any" type="number" />
            </label>
            <label className="form-field">
              Total pagado
              <input min="0" name="total" required step="1" type="number" />
            </label>
          </div>
          <button
            className="button button-primary"
            disabled={saving}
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
              <thead><tr><th>Fecha</th><th>Materia prima</th><th>Cantidad</th><th>Total</th><th>Distribuidor</th></tr></thead>
              <tbody>
                {purchases.map((purchase) => (
                  <tr key={purchase.id}>
                    <td>{formatDate(purchase.fecha)}</td>
                    <td>{materials.find((material) => material.id === purchase.materia_prima_id)?.materia_prima ?? `#${purchase.materia_prima_id}`}</td>
                    <td>{purchase.cantidad_comprada}</td>
                    <td>{currency.format(purchase.total)}</td>
                    <td>{ purchase.distribuidor }</td>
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
