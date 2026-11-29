"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  exportUrl,
  fetchCatalogos,
  fetchSeguimiento,
  type LecturaLector,
  type SeguimientoRuta,
} from "../api";
import styles from "../lecturas.module.scss";

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export default function SeguimientoLecturas() {
  const router = useRouter();
  const [fecha, setFecha] = useState(today);
  const [zona, setZona] = useState("");
  const [routId, setRoutId] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [rutas, setRutas] = useState<SeguimientoRuta[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const [catalogos, lista] = await Promise.all([
      fetchCatalogos(),
      fetchSeguimiento({ fecha, zona, routId, lectorId, page }),
    ]);
    setZonas(catalogos.zonas);
    setLectores(catalogos.lectores);
    setRutas(lista.rutas);
    setTotal(lista.total);
  }, [fecha, zona, routId, lectorId, page]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  function abrir(ruta: SeguimientoRuta) {
    router.push(`/dashboard/lecturas/detalle?rutaId=${ruta.id}&fecha=${fecha}`);
  }

  async function descargar() {
    const response = await fetch(exportUrl({ fecha, zona, routId, lectorId }), { credentials: "include" });
    if (!response.ok) {
      setError("No se pudo descargar el Excel");
      return;
    }
    const blob = await response.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `lecturas-${fecha}.xlsx`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          Fecha
          <input type="date" value={fecha} onChange={(event) => { setPage(1); setFecha(event.target.value); }} />
        </label>
        <label className={styles.field}>
          Zona
          <select className={zona ? `${styles.select} ${styles.selectFilled}` : styles.select} value={zona} onChange={(event) => { setPage(1); setZona(event.target.value); }}>
            <option value="">Todas</option>
            {zonas.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          ROUT_ID
          <input value={routId} onChange={(event) => { setPage(1); setRoutId(event.target.value); }} />
        </label>
        <label className={styles.field}>
          Lector
          <select className={lectorId ? `${styles.select} ${styles.selectFilled}` : styles.select} value={lectorId} onChange={(event) => { setPage(1); setLectorId(event.target.value); }}>
            <option value="">Todos</option>
            {lectores.map((lector) => (
              <option key={lector.id} value={lector.id}>
                {lector.codigo}{lector.nombre ? ` — ${lector.nombre}` : ""}
              </option>
            ))}
          </select>
        </label>
        <button className={styles.button} type="button" onClick={() => void descargar()}>
          Descargar Excel
        </button>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Ruta</th>
            <th>Zona</th>
            <th>Lector</th>
            <th>Leídos</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rutas.map((ruta) => (
            <tr key={ruta.id} className={styles.clickRow} onClick={() => abrir(ruta)}>
              <td>{ruta.routId}</td>
              <td>{ruta.zona}</td>
              <td>{ruta.lector ? `${ruta.lector.codigo}${ruta.lector.nombre ? ` — ${ruta.lector.nombre}` : ""}` : "—"}</td>
              <td>{ruta.leidas} / {ruta.total} ({ruta.porcentaje}%)</td>
              <td>
                <button className={styles.secondary} type="button" onClick={(event) => { event.stopPropagation(); abrir(ruta); }}>
                  Ver detalle
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.pager}>
        <button className={styles.secondary} type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
          Anterior
        </button>
        <span className={styles.muted}>Página {page} · {total} rutas</span>
        <button className={styles.secondary} type="button" disabled={page * 40 >= total} onClick={() => setPage((value) => value + 1)}>
          Siguiente
        </button>
      </div>
    </div>
  );
}
