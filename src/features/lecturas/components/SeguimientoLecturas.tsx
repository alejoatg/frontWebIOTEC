"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  corregirCaptura,
  exportUrl,
  fetchCatalogos,
  fetchDetalle,
  fetchSeguimiento,
  type LecturaLector,
  type LecturaNovedad,
  type SeguimientoRuta,
  type VisitaDetalle,
} from "../api";
import styles from "../lecturas.module.scss";

function today() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

export default function SeguimientoLecturas() {
  const { user } = useAuth();
  const puedeCorregir = user?.role === "ADMIN" || user?.role === "SUPERVISOR";
  const [fecha, setFecha] = useState(today);
  const [zona, setZona] = useState("");
  const [routId, setRoutId] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [novedades, setNovedades] = useState<LecturaNovedad[]>([]);
  const [rutas, setRutas] = useState<SeguimientoRuta[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [visitas, setVisitas] = useState<VisitaDetalle[]>([]);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const [catalogos, lista] = await Promise.all([
      fetchCatalogos(),
      fetchSeguimiento({ fecha, zona, routId, lectorId, page }),
    ]);
    setZonas(catalogos.zonas);
    setLectores(catalogos.lectores);
    setNovedades(catalogos.novedades);
    setRutas(lista.rutas);
    setTotal(lista.total);
  }, [fecha, zona, routId, lectorId, page]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  async function abrir(ruta: SeguimientoRuta) {
    setAbierta(ruta.id);
    setError("");
    try {
      const detail = await fetchDetalle(ruta.id, fecha);
      setVisitas(detail.visitas);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo abrir la ruta");
    }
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
          <input type="date" value={fecha} onChange={(event) => { setPage(1); setAbierta(null); setFecha(event.target.value); }} />
        </label>
        <label className={styles.field}>
          Zona
          <select value={zona} onChange={(event) => { setPage(1); setZona(event.target.value); }}>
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
          <select value={lectorId} onChange={(event) => { setPage(1); setLectorId(event.target.value); }}>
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
            <tr key={ruta.id}>
              <td>{ruta.routId}</td>
              <td>{ruta.zona}</td>
              <td>{ruta.lector ? `${ruta.lector.codigo}${ruta.lector.nombre ? ` — ${ruta.lector.nombre}` : ""}` : "—"}</td>
              <td>{ruta.leidas} / {ruta.total} ({ruta.porcentaje}%)</td>
              <td>
                <button className={styles.secondary} type="button" onClick={() => void abrir(ruta)}>
                  Ver lecturas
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

      {abierta ? (
        <div style={{ marginTop: "1.25rem" }}>
          <h3>Detalle de la ruta</h3>
          <p className={styles.muted}>
            Activo y reactivo del mismo medidor aparecen juntos. El porcentaje cuenta cada tipo como un punto.
          </p>
          {visitas.map((visita) => (
            <VisitaCard
              key={visita.medidor}
              visita={visita}
              novedades={novedades}
              puedeCorregir={puedeCorregir}
              onSaved={() => {
                const ruta = rutas.find((item) => item.id === abierta);
                if (ruta) void abrir(ruta);
                void load();
              }}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function VisitaCard({
  visita,
  novedades,
  puedeCorregir,
  onSaved,
}: {
  visita: VisitaDetalle;
  novedades: LecturaNovedad[];
  puedeCorregir: boolean;
  onSaved: () => void;
}) {
  const primera = visita.puntos.find((punto) => punto.captura)?.captura ?? null;
  const [novedadCodigo, setNovedadCodigo] = useState<string>(primera?.novedadCodigo?.toString() ?? "");
  const [otro, setOtro] = useState(primera?.novedadOtro ?? "");
  const [lecturas, setLecturas] = useState<Record<string, string>>(() =>
    Object.fromEntries(visita.puntos.map((punto) => [punto.id, punto.captura?.lectura?.toString() ?? ""])),
  );
  const [error, setError] = useState("");
  const novedad = novedades.find((item) => item.codigo === Number(novedadCodigo));

  async function guardar() {
    setError("");
    try {
      for (const punto of visita.puntos) {
        if (!punto.captura) continue;
        const raw = lecturas[punto.id]?.trim() ?? "";
        await corregirCaptura(punto.captura.id, {
          lectura: raw === "" ? null : Number(raw),
          novedadCodigo: novedadCodigo === "" ? null : Number(novedadCodigo),
          novedadOtro: novedad?.esOtro ? otro : null,
        });
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo corregir");
    }
  }

  return (
    <article className={styles.visita}>
      <strong>{visita.medidor}</strong>
      <div>{visita.nombreUsuario}</div>
      <div className={styles.muted}>{visita.direccion} · {visita.municipio} · {visita.area}</div>
      {visita.puntos.map((punto) => (
        <div key={punto.id} className={styles.row} style={{ marginTop: "0.5rem" }}>
          <label className={styles.field}>
            Lectura {punto.tipoNombre}
            <input
              inputMode="numeric"
              disabled={!puedeCorregir || !punto.captura}
              value={lecturas[punto.id] ?? ""}
              placeholder={punto.captura ? "" : "Sin tomar"}
              onChange={(event) => setLecturas((current) => ({ ...current, [punto.id]: event.target.value }))}
            />
          </label>
        </div>
      ))}
      <div className={styles.row} style={{ marginTop: "0.5rem" }}>
        <label className={styles.field}>
          Novedad
          <select
            disabled={!puedeCorregir || !primera}
            value={novedadCodigo}
            onChange={(event) => setNovedadCodigo(event.target.value)}
          >
            <option value="">Sin novedad</option>
            {novedades.map((item) => (
              <option key={item.codigo} value={item.codigo}>{item.codigo} — {item.nombre}</option>
            ))}
          </select>
        </label>
        {novedad?.esOtro ? (
          <label className={styles.field}>
            Otro
            <input disabled={!puedeCorregir} value={otro} onChange={(event) => setOtro(event.target.value)} />
          </label>
        ) : null}
      </div>
      {primera?.fotoUrl ? (
        <p><a href={primera.fotoUrl} target="_blank" rel="noreferrer">Ver foto</a></p>
      ) : (
        <p className={styles.muted}>Sin foto</p>
      )}
      {puedeCorregir && primera ? (
        <button className={styles.button} type="button" onClick={() => void guardar()}>
          Guardar corrección
        </button>
      ) : null}
      {error ? <p className={styles.error}>{error}</p> : null}
    </article>
  );
}
