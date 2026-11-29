"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchCalendario,
  fetchCatalogos,
  fetchRutasDeLector,
  programarRuta,
  quitarProgramacion,
  type DiaCalendario,
  type LecturaLector,
} from "../api";
import styles from "../lecturas.module.scss";

const WEEK = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function currentMonth() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" }).slice(0, 7);
}

function shiftMonth(month: string, delta: number) {
  const [year, value] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, value - 1 + delta, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthTitle(month: string) {
  const [year, value] = month.split("-").map(Number);
  return `${MONTHS[value - 1]} ${year}`;
}

function calendarCells(month: string) {
  const [year, value] = month.split("-").map(Number);
  const first = new Date(Date.UTC(year, value - 1, 1));
  const pad = (first.getUTCDay() + 6) % 7;
  const days = new Date(Date.UTC(year, value, 0)).getUTCDate();
  const cells: Array<{ key: string; day: number } | null> = [];
  for (let index = 0; index < pad; index += 1) cells.push(null);
  for (let day = 1; day <= days; day += 1) {
    cells.push({ key: `${month}-${String(day).padStart(2, "0")}`, day });
  }
  return cells;
}

export default function CargaCiclos() {
  const [mes, setMes] = useState(currentMonth);
  const [dias, setDias] = useState<DiaCalendario[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [fecha, setFecha] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [rutaId, setRutaId] = useState("");
  const [rutas, setRutas] = useState<{ id: string; routId: string; puntos: number }[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cells = useMemo(() => calendarCells(mes), [mes]);
  const porDia = useMemo(() => new Map(dias.map((dia) => [dia.fecha, dia])), [dias]);
  const elegido = fecha ? porDia.get(fecha) : undefined;

  const load = useCallback(async () => {
    setError("");
    const [calendario, catalogos] = await Promise.all([fetchCalendario(mes), fetchCatalogos()]);
    setDias(calendario.dias);
    setLectores(catalogos.lectores);
  }, [mes]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  useEffect(() => {
    if (!lectorId) {
      setRutas([]);
      setRutaId("");
      return;
    }
    fetchRutasDeLector(lectorId)
      .then((result) => {
        setRutas(result.rutas);
        setRutaId((current) => (result.rutas.some((ruta) => ruta.id === current) ? current : ""));
      })
      .catch((err: Error) => setError(err.message));
  }, [lectorId]);

  async function asignar() {
    if (!fecha || !rutaId || !lectorId) return;
    setBusy(true);
    setError("");
    try {
      await programarRuta(fecha, rutaId, lectorId);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo asignar el ciclo");
    } finally {
      setBusy(false);
    }
  }

  async function quitar(id: string) {
    setError("");
    try {
      await quitarProgramacion(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo quitar la fecha");
    }
  }

  const totalCiclos = dias.reduce((sum, dia) => sum + dia.ciclos, 0);
  const totalLectores = new Set(dias.flatMap((dia) => dia.items.map((item) => item.lector.id))).size;

  return (
    <div>
      <p className={styles.muted}>
        Elige un día. Luego selecciona un lector y uno de los ciclos que ya tiene en Configuración de rutas.
        Esa fecha es el día en que va a leer ese ciclo.
      </p>
      <div className={styles.monthBar}>
        <button className={styles.secondary} type="button" onClick={() => { setMes((value) => shiftMonth(value, -1)); setFecha(""); }}>
          Anterior
        </button>
        <strong>{monthTitle(mes)}</strong>
        <button className={styles.secondary} type="button" onClick={() => { setMes((value) => shiftMonth(value, 1)); setFecha(""); }}>
          Siguiente
        </button>
        <span className={styles.muted}>{totalCiclos} ciclos · {totalLectores} lectores en el mes</span>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      <div className={styles.calHead}>
        {WEEK.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className={styles.cal}>
        {cells.map((cell, index) => {
          if (!cell) return <div key={`vacio-${index}`} className={styles.calEmpty} />;
          const dia = porDia.get(cell.key);
          const tone = !dia ? styles.calIdle : dia.ciclos >= 4 ? styles.calHot : styles.calWork;
          return (
            <button
              key={cell.key}
              type="button"
              className={`${styles.calDay} ${tone} ${fecha === cell.key ? styles.calOn : ""}`}
              onClick={() => setFecha(cell.key)}
            >
              <span>{cell.day}</span>
              {dia ? (
                <>
                  <small>{dia.ciclos} {dia.ciclos === 1 ? "ciclo" : "ciclos"}</small>
                  <small>{dia.lectores} {dia.lectores === 1 ? "lector" : "lectores"}</small>
                </>
              ) : null}
            </button>
          );
        })}
      </div>

      {fecha ? (
        <div className={styles.dayPanel}>
          <h3>Asignar el {fecha}</h3>
          <div className={styles.toolbar}>
            <label className={styles.field}>
              Lector
              <select
                className={lectorId ? `${styles.select} ${styles.selectFilled}` : styles.select}
                value={lectorId}
                onChange={(event) => setLectorId(event.target.value)}
              >
                <option value="">Seleccione</option>
                {lectores.map((lector) => (
                  <option key={lector.id} value={lector.id}>
                    {lector.codigo}{lector.nombre ? ` — ${lector.nombre}` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label className={styles.field}>
              Ciclo configurado
              <select
                className={rutaId ? `${styles.select} ${styles.selectFilled}` : styles.select}
                value={rutaId}
                disabled={!lectorId}
                onChange={(event) => setRutaId(event.target.value)}
              >
                <option value="">{lectorId ? "Seleccione la ruta" : "Primero el lector"}</option>
                {rutas.map((ruta) => (
                  <option key={ruta.id} value={ruta.id}>
                    {ruta.routId} · {ruta.puntos} puntos
                  </option>
                ))}
              </select>
            </label>
            <button className={styles.button} type="button" disabled={busy || !rutaId} onClick={() => void asignar()}>
              Asignar esta fecha
            </button>
          </div>
          {lectorId && rutas.length === 0 ? (
            <p className={styles.muted}>Este lector no tiene rutas en Configuración de rutas.</p>
          ) : null}
          {elegido && elegido.items.length > 0 ? (
            <ul className={styles.dayList}>
              {elegido.items.map((item) => (
                <li key={item.id}>
                  <span>{item.routId} · {item.lector.codigo}{item.lector.nombre ? ` — ${item.lector.nombre}` : ""}</span>
                  <button className={styles.secondary} type="button" onClick={() => void quitar(item.id)}>Quitar</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>Este día todavía no tiene ciclos.</p>
          )}
        </div>
      ) : (
        <p className={styles.muted}>Pulse un día del calendario para asignar o revisar sus ciclos.</p>
      )}
    </div>
  );
}
