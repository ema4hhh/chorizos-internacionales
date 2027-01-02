"use client";

import { useCallback, useEffect, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import Sidebar from "./sidebar";
import OverviewView from "./overview-view";
import MaterialsView from "./materials-view";
import CustomersView from "./customers-view";
import OrdersView from "./orders-view";
import PurchasesView from "./purchases-view";
import type { Tab, Product, Material, Customer, Order, Purchase } from "./types";

type AdminProps = {
  supabase: SupabaseClient | null;
};

export default function Admin({ supabase }: AdminProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<Material[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [activeTab, setActiveTab] = useState<Tab>("resumen");
  const [loadingAdmin, setLoadingAdmin] = useState(true);
  const [feedback, setFeedback] = useState("");
  const [feedbackType, setFeedbackType] = useState<"error" | "success">("success");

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
          .select("id,materia_prima_id,cantidad_comprada,fecha,total,distribuidor")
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
    void refreshAdminData();
  }, [refreshAdminData]);

  function showFeedback(message: string, type: "error" | "success") {
    setFeedback(message);
    setFeedbackType(type);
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

  return (
    <div className="admin-layout">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          setFeedback("");
        }}
      />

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
              <OverviewView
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
                supabase={supabase}
                refreshAdminData={refreshAdminData}
                showFeedback={showFeedback}
              />
            )}
            {activeTab === "pedidos" && (
              <OrdersView
                customers={customers}
                orders={orders}
                products={products}
                supabase={supabase}
                refreshAdminData={refreshAdminData}
                showFeedback={showFeedback}
              />
            )}
            {activeTab === "compras" && (
              <PurchasesView
                materials={materials}
                purchases={purchases}
                supabase={supabase}
                refreshAdminData={refreshAdminData}
                showFeedback={showFeedback}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}
