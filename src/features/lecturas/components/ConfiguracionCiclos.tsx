"use client";

import { useCallback, useEffect, useState } from "react";
import {
  fetchCatalogos,
  fetchRutas,
  importarPadron,
  programarRuta,
  quitarProgramacion,
  setLectorDefecto,
  type LecturaLector,
  type RutaLista,
} from "../api";
import styles from "../lecturas.module.scss";

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export default function ConfiguracionCiclos() {
  const [fecha, setFecha] = useState(today);
  const [zona, setZona] = useState("");
  const [routId, setRoutId] = useState("");
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [rutas, setRutas] = useState<RutaLista[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError("");
    const [catalogos, lista] = await Promise.all([
      fetchCatalogos(),
      fetchRutas({ fecha, zona, routId, page }),
    ]);
    setZonas(catalogos.zonas);
    setLectores(catalogos.lectores);
    setRutas(lista.rutas);
    setTotal(lista.total);
  }, [fecha, zona, routId, page]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function onImport(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const result = await importarPadron(file);
      setOk(
        `Importados ${result.puntos} puntos, ${result.rutas} rutas, ${result.lectores} lectores. Duplicados omitidos: ${result.duplicadosOmitidos}. Empleados vinculados: ${result.empleadosVinculados}.`,
      );
      setPage(1);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo importar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className={styles.muted}>
        El ciclo de trabajo es el ROUT_ID. Si un medidor trae activo y reactivo, en la app se leen
        seguidos, en el mismo sitio.
      </p>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          Padrón Excel
          <input
            type="file"
            accept=".xlsx,.xls"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              void onImport(file);
              event.target.value = "";
            }}
          />
        </label>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      {ok ? <p className={styles.ok}>{ok}</p> : null}

      <div className={styles.toolbar}>
        <label className={styles.field}>
          Fecha de programación
          <input
            type="date"
            value={fecha}
            onChange={(event) => {
              setPage(1);
              setFecha(event.target.value);
            }}
          />
        </label>
        <label className={styles.field}>
          Zona
          <select
            value={zona}
            onChange={(event) => {
              setPage(1);
              setZona(event.target.value);
            }}
          >
            <option value="">Todas</option>
            {zonas.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          ROUT_ID
          <input
            value={routId}
            onChange={(event) => {
              setPage(1);
              setRoutId(event.target.value);
            }}
            placeholder="Buscar ruta"
          />
        </label>
      </div>

      <table className={styles.table}>
        <thead>
          <tr>
            <th>Ruta</th>
            <th>Zona</th>
            <th>Puntos</th>
            <th>Lector por defecto</th>
            <th>Programado para la fecha</th>
          </tr>
        </thead>
        <tbody>
          {rutas.map((ruta) => (
            <tr key={ruta.id}>
              <td>{ruta.routId}</td>
              <td>{ruta.zona}</td>
              <td>{ruta.puntos}</td>
              <td>
                <select
                  value={ruta.defaultLector?.id ?? ""}
                  onChange={(event) => {
                    const lectorId = event.target.value || null;
                    setLectorDefecto(ruta.id, lectorId)
                      .then(() => load())
                      .catch((err: Error) => setError(err.message));
                  }}
                >
                  <option value="">Sin defecto</option>
                  {lectores.map((lector) => (
                    <option key={lector.id} value={lector.id}>
                      {lector.codigo}
                      {lector.nombre ? ` — ${lector.nombre}` : ""}
                    </option>
                  ))}
                </select>
              </td>
              <td>
                <select
                  value={ruta.programacion?.lector.id ?? ""}
                  onChange={(event) => {
                    const lectorId = event.target.value;
                    const action = lectorId
                      ? programarRuta(fecha, ruta.id, lectorId)
                      : ruta.programacion
                        ? quitarProgramacion(ruta.programacion.id)
                        : Promise.resolve();
                    action.then(() => load()).catch((err: Error) => setError(err.message));
                  }}
                >
                  <option value="">Usa el defecto</option>
                  {lectores.map((lector) => (
                    <option key={lector.id} value={lector.id}>
                      {lector.codigo}
                      {lector.nombre ? ` — ${lector.nombre}` : ""}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.pager}>
        <button className={styles.secondary} type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>
          Anterior
        </button>
        <span className={styles.muted}>
          Página {page} · {total} rutas
        </span>
        <button
          className={styles.secondary}
          type="button"
          disabled={page * 40 >= total}
          onClick={() => setPage((value) => value + 1)}
        >
          Siguiente
        </button>
      </div>
    </div>
  );
}
