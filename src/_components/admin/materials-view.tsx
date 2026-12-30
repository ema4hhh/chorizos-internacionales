import type { Material } from "./types";

type MaterialsViewProps = {
  materials: Material[];
};

export default function MaterialsView({ materials }: MaterialsViewProps) {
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
