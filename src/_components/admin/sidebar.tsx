import type { Tab } from "./types";

const navigation: { id: Tab; label: string; symbol: string }[] = [
  { id: "resumen", label: "Resumen", symbol: "⌂" },
  { id: "materia", label: "Materia prima", symbol: "◈" },
  { id: "clientes", label: "Clientes", symbol: "♙" },
  { id: "pedidos", label: "Pedidos", symbol: "▤" },
  { id: "compras", label: "Compras", symbol: "＋" },
];

type SidebarProps = {
  activeTab: Tab;
  onSelectTab: (tab: Tab) => void;
};

export default function Sidebar({ activeTab, onSelectTab }: SidebarProps) {
  return (
    <aside className="sidebar card" aria-label="Navegación de administración">
      <p className="sidebar-label">Administración</p>
      {navigation.map((item) => (
        <button
          className={`nav-link${activeTab === item.id ? " active" : ""}`}
          key={item.id}
          onClick={() => onSelectTab(item.id)}
          type="button"
        >
          <span className="nav-symbol" aria-hidden="true">{item.symbol}</span>
          {item.label}
        </button>
      ))}
    </aside>
  );
}
