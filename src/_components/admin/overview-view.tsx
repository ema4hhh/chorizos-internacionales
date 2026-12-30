import type { Product, Material, Customer, Order, Tab } from "./types";
import { currency, formatDate } from "./types";

type OverviewViewProps = {
  products: Product[];
  materials: Material[];
  customers: Customer[];
  orders: Order[];
  onNavigate: (tab: Tab) => void;
};

export default function OverviewView({
  products,
  materials,
  customers,
  orders,
  onNavigate,
}: OverviewViewProps) {
  const packages = products.reduce((sum, product) => sum + product.stock, 0);
  const latestOrders = orders.slice(0, 5);

  return (
    <>
      <div className="metrics">
        <article className="card metric">
          <p className="metric-label">Paquetes producidos disponibles</p>
          <p className="metric-value">{packages}</p>
          <p className="metric-note">En {products.length} productos</p>
        </article>
        <article className="card metric">
          <p className="metric-label">Materias primas</p>
          <p className="metric-value">{materials.length}</p>
          <p className="metric-note">Tipos registrados</p>
        </article>
        <article className="card metric">
          <p className="metric-label">Clientes</p>
          <p className="metric-value">{customers.length}</p>
          <p className="metric-note">En tu directorio</p>
        </article>
      </div>
      <div className="two-column">
        <section className="card table-card">
          <div className="section-heading">
            <h2>Stock de productos</h2>
            <button className="button button-secondary" onClick={() => onNavigate("pedidos")} type="button">
              Crear pedido
            </button>
          </div>
          {products.length === 0 ? (
            <p className="empty-state">Todavía no hay productos registrados.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Producto</th><th>Paquetes</th><th>Precio</th></tr></thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td>{product.nombre_producto}</td>
                      <td>{product.stock}</td>
                      <td>{currency.format(product.precio)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="card table-card">
          <div className="section-heading">
            <h2>Pedidos recientes</h2>
            <button className="button button-secondary" onClick={() => onNavigate("clientes")} type="button">
              Nuevo cliente
            </button>
          </div>
          {latestOrders.length === 0 ? (
            <p className="empty-state">Aún no se han registrado pedidos.</p>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Fecha</th><th>Cliente</th><th>Valor</th></tr></thead>
                <tbody>
                  {latestOrders.map((order) => (
                    <tr key={order.id}>
                      <td>{formatDate(order.fecha)}</td>
                      <td>{customers.find((customer) => customer.id === order.cliente_id)?.nombre ?? `Cliente #${order.cliente_id}`}</td>
                      <td>{currency.format(order.valor)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
