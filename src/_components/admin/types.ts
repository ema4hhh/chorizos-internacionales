export type Tab = "resumen" | "materia" | "clientes" | "pedidos" | "compras";
export type PaymentState = "No" | "Parcialmente" | "Sí";

export type Product = {
  id: number;
  nombre_producto: string;
  stock: number;
  precio: number;
};

export type AnonProduct = Pick<Product, "id" | "nombre_producto" | "stock">;

export type Material = {
  id: number;
  materia_prima: string;
  cantidad: number;
};

export type Customer = {
  id: number;
  nombre: string;
  telefono: string | null;
  direccion: string | null;
};

export type Order = {
  id: number;
  cliente_id: number;
  valor: number;
  fecha: string;
  entregado: boolean;
  pago: PaymentState;
  deuda: number;
};

export type Purchase = {
  id: number;
  materia_prima_id: number;
  cantidad_comprada: number;
  fecha: string;
  total: number;
  distribuidor: string;
};

export type OrderLine = {
  producto_id: string;
  cantidad: number;
};

export const currency = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}
