import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Chorizos Internacionales | Gestión",
  description: "Inventario, clientes, pedidos y compras de la empresa.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
