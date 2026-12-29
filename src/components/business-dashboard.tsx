"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabaseBrowserClient } from "@/lib/supabase";

type Tab = "resumen" | "materia" | "clientes" | "pedidos" | "compras";
type PaymentState = "No" | "Parcialmente" | "Sí";

type Product = {
  id: number;
  nombre_producto: string;
  stock: number;
  precio: number;
};

type PublicProduct = Pick<Product, "id" | "nombre_producto" | "stock">;

type Material = {
  id: number;
  materia_prima: string;
  cantidad: number;
};

type Customer = {
  id: number;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
};

type Order = {
  id: number;
  cliente_id: number;
  valor: number;
  fecha: string;
  entregado: boolean;
  pago: PaymentState;
  deuda: number;
};

type Purchase = {
  id: number;
  materia_prima_id: number;
  cantidad_comprada: number;
  fecha: string;
  total: number;
};

type OrderLine = {
  producto_id: string;
  cantidad: number;
};

const navigation: { id: Tab; label: string; symbol: string }[] = [
  { id: "resumen", label: "Resumen", symbol: "⌂" },
  { id: "materia", label: "Materia prima", symbol: "◈" },
  { id: "clientes", label: "Clientes", symbol: "♙" },
  { id: "pedidos", label: "Pedidos", symbol: "▤" },
  { id: "compras", label: "Compras", symbol: "＋" },
];

const currency = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

export default function BusinessDashboard() {
  const supabase = useMemo(() => getSupabaseBrowserClient(), []);
  const [session, setSession] = useState<Session | null>(null);
  const [configReady, setConfigReady] = useState(!supabase);
  const [loadingProducts, setLoadingProducts] = useState(Boolean(supabase));
  const [loadingAdmin, setLoadingAdmin] = useState(false);
  const [publicProducts, setPublicProducts] = useState<PublicProduct[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>("resumen");
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState<"error" | "success">("success");
  const [saving, setSaving] = useState(false);
  const [orderLines, setOrderLines] = useState<OrderLine[]>([
    { producto_id: "", cantidad: 1 },
  ]);
  const [orderPayment, setOrderPayment] = useState<PaymentState>("No");
  const [partialDebt, setPartialDebt] = useState("");

  const isAdmin = session?.user.app_metadata.rol === "administrador";

  const refreshAdminData = useCallback(async () => {
    if (!supabase) return;

    const [productResult, materialResult, customerResult, orderResult, purchaseResult] =
      await Promise.all([
        supabase
          .from("productos")
          .select("id,nombre_producto,stock,precio")
          .order("nombre_producto"),
        supabase.from("materiales").select("id,materia_prima,cantidad").order("materia_prima"),
        supabase.from("clientes").select("id,nombre,telefono,direccion").order("nombre"),
        supabase
          .from("pedidos")
          .select("id,cliente_id,valor,fecha,entregado,pago,deuda")
          .order("fecha", { ascending: false })
          .limit(50),
        supabase
          .from("compras")
          .select("id,materia_prima_id,cantidad_comprada,fecha,total")
          .order("fecha", { ascending: false })
          .limit(50),
      ]);

    const failed = [
      productResult.error,
      materialResult.error,
      customerResult.error,
      orderResult.error,
      purchaseResult.error,
    ].find(Boolean);

    if (failed) {
      setFeedback(failed.message);
      setFeedbackType("error");
    } else {
      setProducts(productResult.data ?? []);
      setMaterials(materialResult.data ?? []);
      setCustomers(customerResult.data ?? []);
      setOrders(orderResult.data ?? []);
      setPurchases(purchaseResult.data ?? []);
    }

    setLoadingAdmin(false);
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;

    let active = true;
    const loadPublicProducts = async () => {
      const { data, error } = await supabase
        .from("productos")
        .select("id,nombre_producto,stock")
        .order("nombre_producto");

      if (!active) return;

      if (error) {
        setFeedback(error.message);
        setFeedbackType("error");
      } else {
        setPublicProducts(data ?? []);
      }

      setLoadingProducts(false);
    };

    void loadPublicProducts();
    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setLoginError(error.message);
      } else if (data.session?.user.app_metadata.rol === "administrador") {
        setLoadingAdmin(true);
        setSession(data.session);
        void refreshAdminData();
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
  }, [refreshAdminData, supabase]);

  function showFeedback(message: string, type: "error" | "success") {
    setFeedback(message);
    setFeedbackType(type);
  }

  async function handleLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setSaving(true);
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
    } else {
      setLoadingAdmin(true);
      setSession(data.session);
      setLoginOpen(false);
      setActiveTab("resumen");
      setFeedback("");
      void refreshAdminData();
    }

    setSaving(false);
  }

  async function handleLogout() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) {
      showFeedback(error.message, "error");
      return;
    }
    setSession(null);
    setLoadingAdmin(false);
    setActiveTab("resumen");
    setProducts([]);
    setMaterials([]);
    setCustomers([]);
    setOrders([]);
    setPurchases([]);
  }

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

  async function handleOrderSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const formData = new FormData(event.currentTarget);
    const customerId = Number(formData.get("cliente_id"));
    const validLines = orderLines.filter(
      (line) => line.producto_id && Number.isInteger(line.cantidad) && line.cantidad > 0,
    );

    if (!customerId || validLines.length === 0 || validLines.length !== orderLines.length) {
      showFeedback("Selecciona el cliente y completa los productos del pedido.", "error");
      return;
    }

    const total = validLines.reduce((sum, line) => {
      const product = products.find((item) => item.id === Number(line.producto_id));
      return sum + (product?.precio ?? 0) * line.cantidad;
    }, 0);
    const debt =
      orderPayment === "No"
        ? total
        : orderPayment === "Sí"
          ? 0
          : Number(partialDebt);

    if (
      orderPayment === "Parcialmente" &&
      (!Number.isInteger(debt) || debt <= 0 || debt >= total)
    ) {
      showFeedback("Para un pago parcial, la deuda debe ser mayor a $0 y menor al total.", "error");
      return;
    }

    setSaving(true);
    const { error } = await supabase.rpc("registrar_pedido", {
      p_cliente_id: customerId,
      p_items: validLines.map((line) => ({
        producto_id: Number(line.producto_id),
        cantidad: line.cantidad,
      })),
      p_pago: orderPayment,
      p_deuda: debt,
    });

    if (error) {
      showFeedback(error.message, "error");
    } else {
      setOrderLines([{ producto_id: "", cantidad: 1 }]);
      setOrderPayment("No");
      setPartialDebt("");
      showFeedback("Pedido registrado y stock de productos actualizado.", "success");
      await refreshAdminData();
    }
    setSaving(false);
  }

  const pageTitle =
    activeTab === "resumen"
      ? "Resumen"
      : activeTab === "materia"
        ? "Materia prima"
        : activeTab === "clientes"
          ? "Clientes"
          : activeTab === "pedidos"
            ? "Pedidos"
            : "Compras";

  const orderTotal = orderLines.reduce((sum, line) => {
    const product = products.find((item) => item.id === Number(line.producto_id));
    return sum + (product?.precio ?? 0) * (Number(line.cantidad) || 0);
  }, 0);

  return (
    <div className="shell">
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
              <span className="muted">{session?.user.email}</span>
              <button className="button button-secondary" onClick={handleLogout} type="button">
                Cerrar sesión
              </button>
            </>
          ) : (
            <button
              className="button button-secondary"
              onClick={() => {
                setLoginError("");
                setLoginOpen((open) => !open);
              }}
              type="button"
            >
              Ingresar como administrador
            </button>
          )}
        </div>
      </header>

      {isAdmin ? (
        <div className="admin-layout">
          <aside className="sidebar card" aria-label="Navegación de administración">
            <p className="sidebar-label">Administración</p>
            {navigation.map((item) => (
              <button
                className={`nav-link${activeTab === item.id ? " active" : ""}`}
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setFeedback("");
                }}
                type="button"
              >
                <span className="nav-symbol" aria-hidden="true">{item.symbol}</span>
                {item.label}
              </button>
            ))}
          </aside>

          <main className="admin-content">
            <div className="page-header">
              <p className="eyebrow">Panel de administración</p>
              <h1 className="page-title">{pageTitle}</h1>
              <p className="page-description">
                Gestiona el inventario y las operaciones diarias de tu negocio.
              </p>
            </div>

            {feedback && (
              <p className={`feedback feedback-${feedbackType}`} role="status">{feedback}</p>
            )}
            {loadingAdmin ? (
              <div className="card loading-state">Cargando información...</div>
            ) : (
              <>
                {activeTab === "resumen" && (
                  <Overview
                    products={products}
                    materials={materials}
                    customers={customers}
                    orders={orders}
                    onNavigate={setActiveTab}
                  />
                )}
                {activeTab === "materia" && <MaterialsView materials={materials} />}
                {activeTab === "clientes" && (
                  <CustomersView
                    customers={customers}
                    onSubmit={handleCustomerSubmit}
                    saving={saving}
                  />
                )}
                {activeTab === "pedidos" && (
                  <OrdersView
                    customers={customers}
                    orders={orders}
                    products={products}
                    lines={orderLines}
                    setLines={setOrderLines}
                    payment={orderPayment}
                    setPayment={setOrderPayment}
                    partialDebt={partialDebt}
                    setPartialDebt={setPartialDebt}
                    total={orderTotal}
                    onSubmit={handleOrderSubmit}
                    saving={saving}
                  />
                )}
                {activeTab === "compras" && (
                  <PurchasesView
                    materials={materials}
                    purchases={purchases}
                    onSubmit={handlePurchaseSubmit}
                    saving={saving}
                  />
                )}
              </>
            )}
          </main>
        </div>
      ) : (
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
            ) : publicProducts.length > 0 ? (
              <div className="stock-list">
                {publicProducts.map((product) => (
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

          {loginOpen && (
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
                  disabled={saving || !supabase}
                  type="submit"
                >
                  {saving ? "Ingresando..." : "Iniciar sesión"}
                </button>
              </form>
            </div>
          )}
        </main>
      )}
    </div>
  );
}

function Overview({
  products,
  materials,
  customers,
  orders,
  onNavigate,
}: {
  products: Product[];
  materials: Material[];
  customers: Customer[];
  orders: Order[];
  onNavigate: (tab: Tab) => void;
}) {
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

function MaterialsView({ materials }: { materials: Material[] }) {
  return (
    <section className="card table-card">
      <div className="section-heading">
        <div>
          <h2>Existencias de materia prima</h2>
          <span className="unit">Consulta privada para el administrador</span>
        </div>
      </div>
      {materials.length === 0 ? (
        <p className="empty-state">No hay materias primas registradas.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Materia prima</th><th>Cantidad disponible</th></tr></thead>
            <tbody>
              {materials.map((material) => (
                <tr key={material.id}>
                  <td>{material.materia_prima}</td>
                  <td>{Number(material.cantidad).toLocaleString("es-CO")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function CustomersView({
  customers,
  onSubmit,
  saving,
}: {
  customers: Customer[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
}) {
  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar cliente</h2></div>
        <form className="form-body" onSubmit={onSubmit}>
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

function OrdersView({
  customers,
  orders,
  products,
  lines,
  setLines,
  payment,
  setPayment,
  partialDebt,
  setPartialDebt,
  total,
  onSubmit,
  saving,
}: {
  customers: Customer[];
  orders: Order[];
  products: Product[];
  lines: OrderLine[];
  setLines: (lines: OrderLine[]) => void;
  payment: PaymentState;
  setPayment: (payment: PaymentState) => void;
  partialDebt: string;
  setPartialDebt: (value: string) => void;
  total: number;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
}) {
  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar pedido</h2></div>
        <form className="form-body" onSubmit={onSubmit}>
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
              <thead><tr><th>Fecha</th><th>Cliente</th><th>Total</th><th>Pago</th><th>Deuda</th></tr></thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>{formatDate(order.fecha)}</td>
                    <td>{customers.find((customer) => customer.id === order.cliente_id)?.nombre ?? `#${order.cliente_id}`}</td>
                    <td>{currency.format(order.valor)}</td>
                    <td>
                      <span className={`status${order.pago === "Sí" ? " status-paid" : order.pago === "Parcialmente" ? " status-partial" : ""}`}>
                        {order.pago}
                      </span>
                    </td>
                    <td>{currency.format(order.deuda)}</td>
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

function PurchasesView({
  materials,
  purchases,
  onSubmit,
  saving,
}: {
  materials: Material[];
  purchases: Purchase[];
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  saving: boolean;
}) {
  return (
    <div className="two-column">
      <section className="card form-card">
        <div className="section-heading"><h2>Registrar compra</h2></div>
        <form className="form-body" onSubmit={onSubmit}>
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
