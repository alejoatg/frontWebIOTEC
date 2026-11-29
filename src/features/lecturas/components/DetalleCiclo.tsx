"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import {
  corregirCaptura,
  fetchCatalogos,
  fetchDetalle,
  type LecturaNovedad,
  type VisitaDetalle,
} from "../api";
import styles from "../lecturas.module.scss";

interface Fila {
  key: string;
  consecutivo: string;
  medidor: string;
  tipo: string;
  nombre: string;
  direccion: string;
  capturaId: string | null;
  lectura: string;
  novedad: string;
  otro: string;
  fotoUrl: string | null;
}

function filasDe(visitas: VisitaDetalle[]): Fila[] {
  return visitas.flatMap((visita) =>
    visita.puntos.map((punto) => ({
      key: punto.id,
      consecutivo: visita.consecutivo ?? "",
      medidor: visita.medidor,
      tipo: punto.tipoCodigo,
      nombre: visita.nombreUsuario,
      direccion: visita.direccion,
      capturaId: punto.captura?.id ?? null,
      lectura: punto.captura?.lectura?.toString() ?? "",
      novedad: punto.captura ? String(punto.captura.novedadCodigo ?? 100) : "",
      otro: punto.captura?.novedadOtro ?? "",
      fotoUrl: punto.captura?.fotoUrl ?? null,
    })),
  );
}

export default function DetalleCiclo() {
  const params = useSearchParams();
  const rutaId = params.get("rutaId") ?? "";
  const fecha = params.get("fecha") ?? "";
  const { user } = useAuth();
  const puedeCorregir = user?.role === "ADMIN" || user?.role === "SUPERVISOR";
  const [routId, setRoutId] = useState("");
  const [filas, setFilas] = useState<Fila[]>([]);
  const [novedades, setNovedades] = useState<LecturaNovedad[]>([]);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState("");
  const novedadPorCodigo = useMemo(() => new Map(novedades.map((item) => [String(item.codigo), item])), [novedades]);

  useEffect(() => {
    if (!rutaId || !fecha) return;
    let active = true;
    setError("");
    Promise.all([fetchDetalle(rutaId, fecha), fetchCatalogos()])
      .then(([detail, catalogos]) => {
        if (!active) return;
        setRoutId(detail.ruta.routId);
        setFilas(filasDe(detail.visitas));
        setNovedades(catalogos.novedades);
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [rutaId, fecha]);

  function patch(key: string, change: Partial<Fila>) {
    setFilas((current) => current.map((fila) => (fila.key === key ? { ...fila, ...change } : fila)));
  }

  async function guardar(fila: Fila) {
    if (!fila.capturaId) return;
    setSaving(fila.key);
    setError("");
    try {
      const novedad = novedadPorCodigo.get(fila.novedad);
      await corregirCaptura(fila.capturaId, {
        lectura: fila.lectura.trim() === "" ? null : Number(fila.lectura),
        novedadCodigo: Number(fila.novedad || 100),
        novedadOtro: novedad?.esOtro ? fila.otro : null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving("");
    }
  }

  if (!rutaId || !fecha) {
    return (
      <p className={styles.muted}>
        Elija un ciclo en <Link href="/dashboard/lecturas/toma">Seguimiento</Link>.
      </p>
    );
  }

  return (
    <div>
      <div className={styles.monthBar}>
        <Link href={`/dashboard/lecturas/toma`} className={styles.secondary}>Volver</Link>
        <strong>Ruta {routId || "…"}</strong>
        <span className={styles.muted}>{fecha} · {filas.length} lecturas</span>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <div className={styles.sheetWrap}>
        <table className={styles.sheet}>
          <thead>
            <tr>
              <th>N.º</th>
              <th>Medidor</th>
              <th>Tipo</th>
              <th>Usuario</th>
              <th>Dirección</th>
              <th>Lectura</th>
              <th>Novedad</th>
              <th>Otro</th>
              <th>Foto</th>
              {puedeCorregir ? <th></th> : null}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => {
              const novedad = novedadPorCodigo.get(fila.novedad);
              const bloqueada = !puedeCorregir || !fila.capturaId;
              return (
                <tr key={fila.key}>
                  <td>{fila.consecutivo}</td>
                  <td>{fila.medidor}</td>
                  <td>{fila.tipo}</td>
                  <td>{fila.nombre}</td>
                  <td>{fila.direccion}</td>
                  <td>
                    <input
                      className={styles.cellInput}
                      inputMode="numeric"
                      disabled={bloqueada}
                      placeholder={fila.capturaId ? "" : "Sin toma"}
                      value={fila.lectura}
                      onChange={(event) => patch(fila.key, { lectura: event.target.value })}
                    />
                  </td>
                  <td>
                    <select
                      className={styles.selectCompact}
                      disabled={bloqueada}
                      value={fila.capturaId ? fila.novedad || "100" : ""}
                      onChange={(event) => patch(fila.key, { novedad: event.target.value })}
                    >
                      {fila.capturaId ? null : <option value="">—</option>}
                      {novedades.map((item) => (
                        <option key={item.codigo} value={item.codigo}>{item.codigo} {item.nombre}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {novedad?.esOtro ? (
                      <input
                        className={styles.cellInput}
                        disabled={bloqueada}
                        value={fila.otro}
                        onChange={(event) => patch(fila.key, { otro: event.target.value })}
                      />
                    ) : "—"}
                  </td>
                  <td>
                    {fila.fotoUrl ? <a href={fila.fotoUrl} target="_blank" rel="noreferrer">Ver</a> : "—"}
                  </td>
                  {puedeCorregir ? (
                    <td>
                      <button
                        className={styles.secondary}
                        type="button"
                        disabled={!fila.capturaId || saving === fila.key}
                        onClick={() => void guardar(fila)}
                      >
                        {saving === fila.key ? "…" : "Guardar"}
                      </button>
                    </td>
                  ) : null}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
