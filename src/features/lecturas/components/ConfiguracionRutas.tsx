"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchCatalogos, fetchRutas, setLectorDefecto, type LecturaLector, type RutaLista } from "../api";
import styles from "../lecturas.module.scss";

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export default function ConfiguracionRutas() {
  const [zona, setZona] = useState("");
  const [routId, setRoutId] = useState("");
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [rutas, setRutas] = useState<RutaLista[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const [catalogos, lista] = await Promise.all([
      fetchCatalogos(),
      fetchRutas({ fecha: today(), zona, routId, page }),
    ]);
    setZonas(catalogos.zonas);
    setLectores(catalogos.lectores);
    setRutas(lista.rutas);
    setTotal(lista.total);
  }, [zona, routId, page]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  return (
    <div>
      <p className={styles.muted}>
        Aquí se deja el lector habitual de cada ruta. En Carga de ciclos ese lector solo puede
        recibir las rutas que tengan su nombre en esta lista.
      </p>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          Zona
          <select
            className={zona ? `${styles.select} ${styles.selectFilled}` : styles.select}
            value={zona}
            onChange={(event) => {
              setPage(1);
              setZona(event.target.value);
            }}
          >
            <option value="">Todas</option>
            {zonas.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label>
        <label className={styles.field}>
          ROUT_ID
          <input
            value={routId}
            placeholder="Buscar ruta"
            onChange={(event) => {
              setPage(1);
              setRoutId(event.target.value);
            }}
          />
        </label>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <table className={styles.table}>
        <thead>
          <tr>
            <th>Ruta</th>
            <th>Zona</th>
            <th>Puntos</th>
            <th>Lector de la ruta</th>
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
                  className={ruta.defaultLector ? `${styles.select} ${styles.selectFilled}` : styles.select}
                  value={ruta.defaultLector?.id ?? ""}
                  onChange={(event) => {
                    const lectorId = event.target.value || null;
                    setLectorDefecto(ruta.id, lectorId)
                      .then(() => load())
                      .catch((err: Error) => setError(err.message));
                  }}
                >
                  <option value="">Sin lector</option>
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
        <span className={styles.muted}>Página {page} · {total} rutas</span>
        <button className={styles.secondary} type="button" disabled={page * 40 >= total} onClick={() => setPage((value) => value + 1)}>
          Siguiente
        </button>
      </div>
    </div>
  );
}
