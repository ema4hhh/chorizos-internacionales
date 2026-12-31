import { ChangeEvent, useState, type FormEvent } from "react";
import type { Customer, Order, Product, OrderLine, PaymentState } from "./types";
import { currency, formatDate } from "./types";
import type { SupabaseClient } from "@supabase/supabase-js";

type OrdersViewProps = {
  customers: Customer[];
  orders: Order[];
  products: Product[];
  supabase: SupabaseClient | null;
  refreshAdminData: () => Promise<void>;
  showFeedback: (message: string, type: "error" | "success") => void;
};

export default function OrdersView({
  customers,
  orders,
  products,
  supabase,
  refreshAdminData,
  showFeedback,
}: OrdersViewProps) {
  const [lines, setLines] = useState<OrderLine[]>([{ producto_id: "", cantidad: 1 }]);
  const [payment, setPayment] = useState<PaymentState>("No");
  const [partialDebt, setPartialDebt] = useState("");
  const [saving, setSaving] = useState(false);

  const total = lines.reduce((sum, line) => {
    const product = products.find((item) => item.id === Number(line.producto_id));
    return sum + (product?.precio ?? 0) * (Number(line.cantidad) || 0);
  }, 0);

  async function checkOrder(event: ChangeEvent<HTMLInputElement, HTMLInputElement>, orderId: number) {
    if (!supabase) return;

    setSaving(true);

    const { error } = await supabase
      .from("pedidos")
      .update({ "entregado":  event.target.checked})
      .eq("id", orderId)

    if (error) {
      showFeedback(error.message, "error")
    } else {
      showFeedback("Pedido actualizado", "success");
      await refreshAdminData();
    }

    setSaving(false)
  }

  async function deleteOrder(orderId: number) {
    if (!supabase) return;

    setSaving(true);

    const { error } = await supabase
      .from("pedidos")
      .delete()
      .eq("id", orderId)

    if (error) {
      showFeedback(error.message, "error")
    } else {
      showFeedback("Pedido actualizado", "success");
      await refreshAdminData();
    }

    setSaving(false)
  }

  async function setOrderPayment(event: PaymentState, order: Order) {

    if (!supabase) return;

    setSaving(true);

    const orderId = order.id

    const inputElement = document.getElementById(String(orderId)) as HTMLInputElement

    const deuda = event === "Sí" ? 0 : event === "No" ? order.valor : Number(inputElement.value) ?? order.valor

    const { data, error } = await supabase
      .from("pedidos")
      .update({ "pago": event, "deuda":  deuda})
      .eq("id", orderId)
      .select()

    if (error) {
      showFeedback(error.message, "error")
    } else {
      showFeedback("Pedido actualizado", "success");
      await refreshAdminData();
    }

    setSaving(false)
  }

  async function handleOrderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const formData = new FormData(event.currentTarget);
    const customerId = Number(formData.get("cliente_id"));
    const validLines = lines.filter(
      (line) => line.producto_id && Number.isInteger(line.cantidad) && line.cantidad > 0,
    );

    if (!customerId || validLines.length === 0 || validLines.length !== lines.length) {
      showFeedback("Selecciona el cliente y completa los productos del pedido.", "error");
      return;
    }

    const orderTotal = validLines.reduce((sum, line) => {
      const product = products.find((item) => item.id === Number(line.producto_id));
      return sum + (product?.precio ?? 0) * line.cantidad;
    }, 0);

    const debt =
      payment === "No"
        ? orderTotal
        : payment === "Sí"
          ? 0
          : Number(partialDebt);

    if (
      payment === "Parcialmente" &&
      (!Number.isInteger(debt) || debt <= 0 || debt >= orderTotal)
    ) {
      showFeedback("Para un pago parcial, la deuda debe ser mayor a $0 y menor al total.", "error");
      return;
    }

    setSaving(true);

    const fecha = new Date()
    const año = fecha.getFullYear()
    const mes = fecha.getMonth() + 1
    const dia = fecha.getDay()
    const formatDate = año + "-" + mes + "-" + dia

    let error: unknown;
    await Promise.all(
      lines.map(async (line) => {
        let pedidoRes;
        try {
          const { data, error } = await supabase
            .from('pedidos')
            .insert(
              {
                cliente_id: customerId,
                valor: total,
                fecha: formatDate,
                pago: payment,
                deuda: debt
              },
            )
            .select()
          pedidoRes = data
        } catch (err) {
          error = err
        }
        if (pedidoRes) {
          try {
            const { data, error } = await supabase
              .from('producto_pedidos')
              .insert(
                {
                  pedido_id: pedidoRes[0].id,
                  producto_id: line.producto_id,
                  cantidad: line.cantidad,
                  precio_unitario: products.find((item) => item.id === Number(line.producto_id))?.precio ?? 0
                },
              )
          } catch (err) {
            error = err
          }
          try {
            const productoStock = products.find((producto) => producto.id === Number(line.producto_id))?.stock

            if (productoStock) {
              const { data, error } = await supabase
                .from('productos')
                .update(
                  {
                    "stock": productoStock - line.cantidad
                  },
                )
                .eq("id", line.producto_id)
            }
          } catch (err) {
            error = err
          }
        }

      })
    )

    /* const { error } = await supabase.from('pedidos').insert([{
      p_cliente_id: customerId,
      p_items: validLines.map((line) => ({
        producto_id: Number(line.producto_id),
        cantidad: line.cantidad,
      })),
      p_pago: payment,
      p_deuda: debt,
    }]); */

    if (error) {
      showFeedback("Hubo un error", "error");
    } else {
      setLines([{ producto_id: "", cantidad: 1 }]);
      setPayment("No");
      setPartialDebt("");
      showFeedback("Pedido registrado y stock de productos actualizado.", "success");
      await refreshAdminData();
    }
    setSaving(false);
  }

  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar pedido</h2></div>
        <form className="form-body" onSubmit={handleOrderSubmit}>
          <label className="form-field">
            Cliente
            <select defaultValue="" name="cliente_id" required>
              <option disabled value="">Selecciona un cliente</option>
              {customers.map((customer) => (
                <option key={customer.id} value={customer.id}>{customer.nombre}</option>
              ))}
            </select>
            {customers.length === 0 && <small>Registra un cliente antes de crear un pedido.</small>}
          </label>
          <div className="item-list">
            {lines.map((line, index) => (
              <div className="item-line" key={index}>
                <label className="form-field">
                  Producto
                  <select
                    onChange={(event) => {
                      const next = [...lines];
                      next[index] = { ...line, producto_id: event.target.value };
                      setLines(next);
                    }}
                    required
                    value={line.producto_id}
                  >
                    <option value="">Selecciona</option>
                    {products.map((product) => (
                      <option
                        disabled={product.stock < 1}
                        key={product.id}
                        value={product.id}
                      >
                        {product.nombre_producto} · {product.stock} disponibles
                      </option>
                    ))}
                  </select>
                </label>
                <label className="form-field">
                  Cantidad
                  <input
                    min="1"
                    onChange={(event) => {
                      const next = [...lines];
                      next[index] = { ...line, cantidad: Number(event.target.value) };
                      setLines(next);
                    }}
                    required
                    type="number"
                    value={line.cantidad}
                  />
                </label>
                <button
                  aria-label="Quitar producto"
                  className="remove-button"
                  disabled={lines.length === 1}
                  onClick={() => setLines(lines.filter((_, lineIndex) => lineIndex !== index))}
                  type="button"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            className="button button-secondary"
            onClick={() => setLines([...lines, { producto_id: "", cantidad: 1 }])}
            type="button"
          >
            + Agregar producto
          </button>
          <div className="row-between total-line">
            <span>Total del pedido</span>
            <span>{currency.format(total)}</span>
          </div>
          <div className="form-row">
            <label className="form-field">
              Estado de pago
              <select
                onChange={(event) => setPayment(event.target.value as PaymentState)}
                value={payment}
              >
                <option value="No">No pagado</option>
                <option value="Parcialmente">Parcialmente</option>
                <option value="Sí">Pagado</option>
              </select>
            </label>
            <label className="form-field">
              Deuda
              <input
                disabled={payment !== "Parcialmente"}
                max={Math.max(total - 1, 0)}
                min="1"
                onChange={(event) => setPartialDebt(event.target.value)}
                placeholder={payment === "No" ? currency.format(total) : "0"}
                step="1"
                type="number"
                value={partialDebt}
              />
            </label>
          </div>
          <small className="muted">
            El stock se descuenta al confirmar. No se puede crear un pedido con más unidades que las disponibles.
          </small>
          <button
            className="button button-primary"
            disabled={saving || customers.length === 0 || products.length === 0}
            type="submit"
          >
            {saving ? "Guardando..." : "Confirmar pedido"}
          </button>
        </form>
      </section>
      <section className="card table-card">
        <div className="section-heading"><h2>Pedidos recientes</h2></div>
        {orders.length === 0 ? (
          <p className="empty-state">Aún no se han registrado pedidos.</p>
        ) : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Fecha</th><th>Cliente</th><th>Total</th><th>Pago</th><th>Deuda</th><th>Entregado</th><th>Cancelar</th></tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>{formatDate(order.fecha)}</td>
                    <td>{customers.find((customer) => customer.id === order.cliente_id)?.nombre ?? `#${order.cliente_id}`}</td>
                    <td>{currency.format(order.valor)}</td>
                    <td>
                      <select
                        value={order.pago}
                        className={`status${order.pago === "Sí" ? " status-paid" : order.pago === "Parcialmente" ? " status-partial" : ""}`}
                        onChange={(event) => setOrderPayment(event.target.value as PaymentState, order)}
                        name="payment_status"
                      >
                        <option value="No">No</option>
                        <option value="Parcialmente">Parcialmente</option>
                        <option value="Si">Sí</option>
                      </select>
                    </td>
                    <td>
                      <input
                        className="form-field"
                        id={String(order.id)}
                        max={Math.max(order.deuda - 1, 0)}
                        min="1"
                        placeholder={payment === "No" ? currency.format(order.deuda) : "0"}
                        step="1"
                        type="number"
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        onChange={(event) => checkOrder(event, order.id)}
                      />
                    </td>
                    <td>
                      <button
                        aria-label="Quitar pedido"
                        className="remove-button"
                        onClick={() => deleteOrder(order.id)}
                        type="button"
                      >
                        ×
                      </button>
                    </td>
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
