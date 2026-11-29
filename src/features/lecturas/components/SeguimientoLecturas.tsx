"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  exportUrl,
  fetchCatalogos,
  fetchSeguimiento,
  fetchTodasLasRutas,
  type LecturaLector,
  type SeguimientoRuta,
} from "../api";
import SuggestField from "./SuggestField";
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
  const [sugerencias, setSugerencias] = useState<{ value: string; label: string }[]>([]);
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

  useEffect(() => {
    let active = true;
    fetchTodasLasRutas({ fecha, zona })
      .then((result) => {
        if (!active) return;
        setSugerencias(result.rutas.map((ruta) => ({
          value: ruta.routId,
          label: `${ruta.routId}${ruta.zona ? ` · ${ruta.zona}` : ""}`,
        })));
      })
      .catch(() => {
        if (active) setSugerencias([]);
      });
    return () => {
      active = false;
    };
  }, [fecha, zona]);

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
        <SuggestField
          label="Zona"
          value={zona}
          emptyLabel="Todas"
          placeholder="Buscar zona"
          options={zonas.map((item) => ({ value: item, label: item }))}
          onChange={(value) => { setPage(1); setZona(value); }}
        />
        <SuggestField
          label="ROUT_ID"
          value={routId}
          placeholder="Todos los ciclos"
          options={sugerencias}
          onQuery={(text) => { setPage(1); setRoutId(text); }}
          onChange={(value) => { setPage(1); setRoutId(value); }}
        />
        <SuggestField
          label="Lector"
          value={lectorId}
          emptyLabel="Todos"
          placeholder="Buscar lector"
          options={lectores.map((lector) => ({
            value: lector.id,
            label: `${lector.codigo}${lector.nombre ? ` — ${lector.nombre}` : ""}`,
          }))}
          onChange={(value) => { setPage(1); setLectorId(value); }}
        />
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
