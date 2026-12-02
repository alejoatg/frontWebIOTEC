"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { mediaViewPageUrl } from "@/lib/mediaViewUrl";
import {
  corregirCaptura,
  fetchCatalogos,
  fetchDetalle,
  type LecturaNovedad,
  type VisitaDetalle,
} from "../api";
import SuggestField from "./SuggestField";
import styles from "../lecturas.module.scss";

interface Fila {
  key: string;
  consecutivo: string;
  medidor: string;
  cuenta: string;
  producto: string;
  tipo: string;
  nombre: string;
  direccion: string;
  capturaId: string | null;
  lectura: string;
  novedad: string;
  otro: string;
  fotoUrl: string | null;
  motivo: string;
  corregidoPor: string;
}

function filasDe(visitas: VisitaDetalle[]): Fila[] {
  return visitas.flatMap((visita) =>
    visita.puntos.map((punto) => ({
      key: punto.id,
      consecutivo: visita.consecutivo ?? "",
      medidor: visita.medidor,
      cuenta: punto.idCliente ?? "",
      producto: punto.idProducto ?? "",
      tipo: punto.tipoCodigo,
      nombre: visita.nombreUsuario,
      direccion: visita.direccion,
      capturaId: punto.captura?.id ?? null,
      lectura: punto.captura?.lectura?.toString() ?? "",
      novedad: punto.captura ? String(punto.captura.novedadCodigo ?? 100) : "",
      otro: punto.captura?.novedadOtro ?? "",
      fotoUrl: punto.captura?.fotoUrl ?? null,
      motivo: punto.captura?.motivo ?? "",
      corregidoPor: punto.captura?.corregidoPor ?? "",
    })),
  );
}

function textoNovedad(codigo: string, novedades: LecturaNovedad[]) {
  if (!codigo) return "—";
  const item = novedades.find((novedad) => String(novedad.codigo) === codigo);
  return item ? `${item.codigo} ${item.nombre}` : codigo;
}

export default function DetalleCiclo() {
  const params = useSearchParams();
  const rutaId = params.get("rutaId") ?? "";
  const volver = params.get("origen") === "avance" ? "/dashboard/lecturas/avance" : "/dashboard/lecturas/toma";
  const fecha = params.get("fecha") ?? "";
  const { user } = useAuth();
  const puedeCorregir = user?.role === "ADMIN" || user?.role === "SUPERVISOR";
  const [routId, setRoutId] = useState("");
  const [filas, setFilas] = useState<Fila[]>([]);
  const [novedades, setNovedades] = useState<LecturaNovedad[]>([]);
  const [error, setError] = useState("");
  const [edicion, setEdicion] = useState<Fila | null>(null);
  const [motivo, setMotivo] = useState("");
  const [saving, setSaving] = useState(false);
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

  function abrir(fila: Fila) {
    setError("");
    setEdicion({ ...fila });
    setMotivo("");
  }

  async function guardar() {
    if (!edicion?.capturaId) return;
    const texto = motivo.trim();
    if (!texto || texto.length > 20) {
      setError("El motivo es obligatorio y admite hasta 20 caracteres");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const novedad = novedadPorCodigo.get(edicion.novedad);
      const saved = await corregirCaptura(edicion.capturaId, {
        lectura: novedad && !novedad.exigeLectura && !novedad.esOtro
          ? null
          : edicion.lectura.trim() === "" ? null : Number(edicion.lectura),
        novedadCodigo: Number(edicion.novedad || 100),
        novedadOtro: novedad?.esOtro ? edicion.otro : null,
        motivo: texto,
      });
      setFilas((current) => current.map((fila) => (
        fila.capturaId === edicion.capturaId
          ? {
              ...fila,
              lectura: saved.lectura == null ? "" : String(saved.lectura),
              novedad: String(saved.novedadCodigo ?? 100),
              otro: saved.novedadOtro ?? "",
              motivo: saved.motivo ?? texto,
              corregidoPor: saved.corregidoPor ?? user?.name ?? "",
            }
          : fila
      )));
      setEdicion(null);
      setMotivo("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar");
    } finally {
      setSaving(false);
    }
  }

  if (!rutaId || !fecha) {
    return (
      <p className={styles.muted}>
        Elija un ciclo en <Link href="/dashboard/lecturas/avance">Avance de lecturas</Link>.
      </p>
    );
  }

  const novedadEdicion = edicion ? novedadPorCodigo.get(edicion.novedad) : undefined;

  return (
    <div>
      <div className={styles.monthBar}>
        <Link href={volver} className={styles.secondary}>Volver</Link>
        <strong>Ruta {routId || "…"}</strong>
        <span className={styles.muted}>{fecha} · {filas.length} lecturas</span>
      </div>
      {error && !edicion ? <p className={styles.error}>{error}</p> : null}
      <div className={styles.sheetWrap}>
        <table className={styles.sheet}>
          <thead>
            <tr>
              <th>N.º</th>
              <th>Medidor</th>
              <th>Cuenta</th>
              <th>Producto</th>
              <th>Tipo</th>
              <th>Usuario</th>
              <th>Dirección</th>
              <th>Lectura</th>
              <th>Novedad</th>
              <th>Otro</th>
              <th>Foto</th>
              <th>Corrección</th>
              {puedeCorregir ? <th></th> : null}
            </tr>
          </thead>
          <tbody>
            {filas.map((fila) => (
              <tr key={fila.key}>
                <td>{fila.consecutivo}</td>
                <td>{fila.medidor}</td>
                <td>{fila.cuenta || "—"}</td>
                <td>{fila.producto || "—"}</td>
                <td>{fila.tipo}</td>
                <td>{fila.nombre}</td>
                <td>{fila.direccion}</td>
                <td>{fila.capturaId ? fila.lectura || "—" : "Sin toma"}</td>
                <td>{fila.capturaId ? textoNovedad(fila.novedad, novedades) : "—"}</td>
                <td>{fila.otro || "—"}</td>
                <td>
                  {fila.fotoUrl ? (
                    <a
                      href={mediaViewPageUrl(fila.fotoUrl, { label: "Detalle de foto" }) ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Detalle de foto
                    </a>
                  ) : "—"}
                </td>
                <td>{fila.corregidoPor ? `${fila.corregidoPor}${fila.motivo ? ` · ${fila.motivo}` : ""}` : "—"}</td>
                {puedeCorregir ? (
                  <td>
                    <button
                      className={styles.secondary}
                      type="button"
                      disabled={!fila.capturaId}
                      onClick={() => abrir(fila)}
                    >
                      Editar
                    </button>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {edicion ? (
        <div className={styles.overlay} onClick={() => { if (!saving) setEdicion(null); }}>
          <div
            className={styles.dialog}
            role="dialog"
            aria-modal="true"
            aria-labelledby="corregir-lectura"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="corregir-lectura">Corregir {edicion.medidor} · {edicion.tipo}</h3>
            <p className={styles.muted}>{edicion.nombre}</p>
            {error ? <p className={styles.error}>{error}</p> : null}
            <label className={styles.field}>
              Lectura
              <input
                inputMode="numeric"
                disabled={Boolean(novedadEdicion && !novedadEdicion.exigeLectura && !novedadEdicion.esOtro)}
                placeholder={novedadEdicion && !novedadEdicion.exigeLectura && !novedadEdicion.esOtro ? "No aplica" : undefined}
                value={novedadEdicion && !novedadEdicion.exigeLectura && !novedadEdicion.esOtro ? "" : edicion.lectura}
                onChange={(event) => setEdicion({ ...edicion, lectura: event.target.value.replace(/\D/g, "") })}
              />
            </label>
            <SuggestField
              label="Novedad"
              value={edicion.novedad || "100"}
              placeholder="Buscar novedad"
              options={novedades.map((item) => ({
                value: String(item.codigo),
                label: `${item.codigo} ${item.nombre}`,
              }))}
              onChange={(value) => {
                const elegida = novedades.find((item) => String(item.codigo) === value);
                setEdicion({
                  ...edicion,
                  novedad: value || "100",
                  otro: value === "9999" ? edicion.otro : "",
                  lectura: elegida && !elegida.exigeLectura && !elegida.esOtro ? "" : edicion.lectura,
                });
              }}
            />
            {novedadEdicion?.esOtro ? (
              <label className={styles.field}>
                Otro
                <input
                  placeholder="Escribe la novedad que no está en el catálogo"
                  value={edicion.otro}
                  onChange={(event) => setEdicion({ ...edicion, otro: event.target.value })}
                />
              </label>
            ) : null}
            <label className={styles.field}>
              Motivo del cambio
              <input
                maxLength={20}
                value={motivo}
                placeholder="Hasta 20 caracteres"
                onChange={(event) => setMotivo(event.target.value.slice(0, 20))}
              />
              <span className={styles.muted}>{motivo.trim().length}/20</span>
            </label>
            <div className={styles.dialogActions}>
              <button className={styles.secondary} type="button" disabled={saving} onClick={() => setEdicion(null)}>
                Cancelar
              </button>
              <button className={styles.button} type="button" disabled={saving || motivo.trim().length === 0} onClick={() => void guardar()}>
                {saving ? "Guardando…" : "Guardar"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
