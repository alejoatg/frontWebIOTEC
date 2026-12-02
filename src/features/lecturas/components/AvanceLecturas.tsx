"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  exportAvanceUrl,
  exportLecturasUrl,
  fetchAvance,
  fetchCatalogos,
  fetchTodasLasRutas,
  type AvanceRuta,
  type LecturaLector,
  type RutaLista,
} from "../api";
import SuggestField from "./SuggestField";
import styles from "../lecturas.module.scss";

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

const ESTADOS = [
  { value: "con_avance", label: "Con avance o completados" },
  { value: "en_avance", label: "En avance" },
  { value: "completado", label: "Completados" },
  { value: "sin_avance", label: "Sin avance" },
  { value: "todos", label: "Todos" },
];

export default function AvanceLecturas() {
  const router = useRouter();
  const [zona, setZona] = useState("");
  const [routId, setRoutId] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [estado, setEstado] = useState("con_avance");
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [catalogoRutas, setCatalogoRutas] = useState<RutaLista[]>([]);
  const [rutas, setRutas] = useState<AvanceRuta[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [descargando, setDescargando] = useState<"ciclos" | "lecturas" | null>(null);

  const load = useCallback(async () => {
    setError("");
    const [catalogos, lista] = await Promise.all([
      fetchCatalogos(),
      fetchAvance({ zona, routId, lectorId, estado, page }),
    ]);
    setZonas(catalogos.zonas);
    setLectores(catalogos.lectores);
    setRutas(lista.rutas);
    setTotal(lista.total);
  }, [zona, routId, lectorId, estado, page]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  useEffect(() => {
    let active = true;
    fetchTodasLasRutas({ fecha: today() })
      .then((result) => {
        if (active) setCatalogoRutas(result.rutas);
      })
      .catch(() => {
        if (active) setCatalogoRutas([]);
      });
    return () => {
      active = false;
    };
  }, []);

  const sugerencias = catalogoRutas
    .filter((ruta) => !zona || ruta.zona === zona)
    .map((ruta) => ({
      value: ruta.routId,
      label: `${ruta.routId}${ruta.zona ? ` · ${ruta.zona}` : ""}`,
    }));

  function abrir(ruta: AvanceRuta) {
    const fecha = ruta.fecha || today();
    router.push(`/dashboard/lecturas/detalle?rutaId=${ruta.id}&fecha=${fecha}&origen=avance`);
  }

  async function descargar(tipo: "ciclos" | "lecturas") {
    setDescargando(tipo);
    setError("");
    try {
      const response = await fetch(
        tipo === "ciclos"
          ? exportAvanceUrl({ zona, routId, lectorId, estado })
          : exportLecturasUrl({ zona, routId, lectorId }),
        { credentials: "include" },
      );
      if (!response.ok) {
        setError("No se pudo descargar el Excel");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = tipo === "ciclos" ? "avance-lecturas.xlsx" : "lecturas.xlsx";
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setDescargando(null);
    }
  }

  return (
    <div>
      <p className={styles.muted}>
        Por defecto se muestran los ciclos que ya tienen lecturas o que están completados.
      </p>
      <div className={styles.toolbar}>
        <SuggestField
          label="Zona"
          value={zona}
          emptyLabel="Todas"
          placeholder="Buscar zona"
          options={zonas.map((item) => ({ value: item, label: item }))}
          onChange={(value) => { setPage(1); setZona(value); }}
        />
        <SuggestField
          label="Ruta"
          value={routId}
          placeholder="Todas las rutas"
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
        <label className={styles.field}>
          Estado
          <select
            className={`${styles.select} ${styles.selectFilled}`}
            value={estado}
            onChange={(event) => { setPage(1); setEstado(event.target.value); }}
          >
            {ESTADOS.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <button className={styles.secondary} type="button" disabled={descargando != null} onClick={() => void descargar("ciclos")}>
          {descargando === "ciclos" ? "Descargando…" : "Descargar ciclos"}
        </button>
        <button className={styles.button} type="button" disabled={descargando != null} onClick={() => void descargar("lecturas")}>
          {descargando === "lecturas" ? "Descargando…" : "Descargar lecturas"}
        </button>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Fecha</th>
            <th>Ruta</th>
            <th>Zona</th>
            <th>Lector</th>
            <th>Avance</th>
            <th>Estado</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {rutas.length === 0 ? (
            <tr>
              <td colSpan={7} className={styles.muted}>No hay ciclos para estos filtros.</td>
            </tr>
          ) : rutas.map((ruta) => (
            <tr key={`${ruta.id}:${ruta.fecha ?? "sin-fecha"}`} className={styles.clickRow} onClick={() => abrir(ruta)}>
              <td>{ruta.fecha ?? "—"}</td>
              <td>{ruta.routId}</td>
              <td>{ruta.zona ?? "—"}</td>
              <td>{ruta.lector ? `${ruta.lector.codigo}${ruta.lector.nombre ? ` — ${ruta.lector.nombre}` : ""}` : "—"}</td>
              <td>
                {ruta.leidas} / {ruta.total} ({ruta.porcentaje}%)
                <div className={ruta.porcentaje >= 100 ? `${styles.bar} ${styles.barDone}` : styles.bar}>
                  <span style={{ width: `${Math.min(100, ruta.porcentaje)}%` }} />
                </div>
              </td>
              <td>{ruta.estado}</td>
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
        <span className={styles.muted}>Página {page} · {total} ciclos</span>
        <button className={styles.secondary} type="button" disabled={page * 40 >= total} onClick={() => setPage((value) => value + 1)}>
          Siguiente
        </button>
      </div>
    </div>
  );
}
