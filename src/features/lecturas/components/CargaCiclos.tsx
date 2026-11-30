"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  fetchCalendario,
  fetchCatalogos,
  fetchTodasLasRutas,
  programarRuta,
  quitarProgramacion,
  type DiaCalendario,
  type LecturaLector,
  type RutaLista,
} from "../api";
import SuggestField from "./SuggestField";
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

function enZona(dia: DiaCalendario, zona: string): DiaCalendario {
  if (!zona) return dia;
  const items = dia.items.filter((item) => item.zona === zona);
  return {
    ...dia,
    items,
    ciclos: items.length,
    lectores: new Set(items.map((item) => item.lector.id)).size,
  };
}

export default function CargaCiclos() {
  const [mes, setMes] = useState(currentMonth);
  const [dias, setDias] = useState<DiaCalendario[]>([]);
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [zona, setZona] = useState("");
  const [fecha, setFecha] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [rutaId, setRutaId] = useState("");
  const [rutas, setRutas] = useState<RutaLista[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const cells = useMemo(() => calendarCells(mes), [mes]);
  const visibles = useMemo(
    () => dias.map((dia) => enZona(dia, zona)).filter((dia) => dia.ciclos > 0),
    [dias, zona],
  );
  const porDia = useMemo(() => new Map(visibles.map((dia) => [dia.fecha, dia])), [visibles]);
  const elegido = fecha ? porDia.get(fecha) : undefined;
  const ocupados = useMemo(() => {
    const map = new Map<string, { fecha: string; lector: string }>();
    for (const dia of dias) {
      for (const item of dia.items) {
        const nombre = item.lector.nombre ? `${item.lector.codigo} — ${item.lector.nombre}` : item.lector.codigo;
        const actual = map.get(item.rutaId);
        if (!actual || (actual.fecha === fecha && dia.fecha !== fecha)) {
          map.set(item.rutaId, { fecha: dia.fecha, lector: nombre });
        }
      }
    }
    return map;
  }, [dias, fecha]);

  const load = useCallback(async () => {
    setError("");
    const [calendario, catalogos] = await Promise.all([fetchCalendario(mes), fetchCatalogos()]);
    setDias(calendario.dias);
    setZonas(catalogos.zonas);
    setLectores(catalogos.lectores);
  }, [mes]);

  useEffect(() => {
    load().catch((err: Error) => setError(err.message));
  }, [load]);

  useEffect(() => {
    if (!fecha) {
      setRutas([]);
      setRutaId("");
      return;
    }
    let active = true;
    fetchTodasLasRutas({ fecha, zona })
      .then((result) => {
        if (!active) return;
        setRutas(result.rutas);
        setRutaId((current) => {
          const keep = result.rutas.some((ruta) => ruta.id === current);
          if (!keep) setLectorId("");
          return keep ? current : "";
        });
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [fecha, zona]);

  function elegirCiclo(id: string) {
    setRutaId(id);
    if (!id) {
      setLectorId("");
      return;
    }
    const ruta = rutas.find((item) => item.id === id);
    setLectorId(ruta?.programacion?.lector.id || ruta?.defaultLector?.id || "");
  }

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

  const totalCiclos = visibles.reduce((sum, dia) => sum + dia.ciclos, 0);
  const totalLectores = new Set(visibles.flatMap((dia) => dia.items.map((item) => item.lector.id))).size;

  return (
    <div>
      <p className={styles.muted}>
        Un ciclo llega al teléfono solo si aquí se le asigna una fecha y un lector. En el mes queda
        en una sola jornada: para moverlo a otro día, primero quítelo de la fecha en que está.
      </p>
      <div className={styles.toolbar}>
        <SuggestField
          label="Zona"
          value={zona}
          emptyLabel="Todas"
          placeholder="Buscar zona"
          options={zonas.map((item) => ({ value: item, label: item }))}
          onChange={setZona}
        />
      </div>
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
            <SuggestField
              label="Zona"
              value={zona}
              emptyLabel="Todas"
              placeholder="Filtrar por zona"
              options={zonas.map((item) => ({ value: item, label: item }))}
              onChange={setZona}
            />
            <SuggestField
              label="Ciclo"
              value={rutaId}
              placeholder="Todos los ciclos"
              options={rutas.map((ruta) => {
                const ocupado = ocupados.get(ruta.id);
                const enOtraJornada = Boolean(ocupado && ocupado.fecha !== fecha);
                const base = `${ruta.routId}${ruta.zona ? ` · ${ruta.zona}` : ""} · ${ruta.puntos} puntos`;
                return {
                  value: ruta.id,
                  disabled: enOtraJornada,
                  label: enOtraJornada
                    ? `${base} · Asignado el ${ocupado?.fecha} a ${ocupado?.lector}`
                    : base,
                };
              })}
              onChange={elegirCiclo}
            />
            <SuggestField
              label="Lector"
              value={lectorId}
              placeholder="Buscar lector"
              options={lectores.map((lector) => ({
                value: lector.id,
                label: `${lector.codigo}${lector.nombre ? ` — ${lector.nombre}` : ""}`,
              }))}
              onChange={setLectorId}
            />
            <button
              className={styles.button}
              type="button"
              disabled={busy || !rutaId || !lectorId || Boolean(ocupados.get(rutaId) && ocupados.get(rutaId)?.fecha !== fecha)}
              onClick={() => void asignar()}
            >
              Asignar esta fecha
            </button>
          </div>
          <p className={styles.muted}>
            {rutas.length} ciclos{zona ? ` en ${zona}` : ""}. Si el ciclo tiene lector asociado, queda cargado y puede cambiarlo antes de asignar. Los que ya tienen jornada en el mes aparecen como asignados y no se pueden elegir.
          </p>
          {elegido && elegido.items.length > 0 ? (
            <ul className={styles.dayList}>
              {elegido.items.map((item) => (
                <li key={item.id}>
                  <span>
                    {item.routId}
                    {item.zona ? ` · ${item.zona}` : ""}
                    {" · "}
                    {item.lector.codigo}{item.lector.nombre ? ` — ${item.lector.nombre}` : ""}
                  </span>
                  <button className={styles.secondary} type="button" onClick={() => void quitar(item.id)}>Quitar</button>
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.muted}>Este día todavía no tiene ciclos{zona ? " en esa zona" : ""}.</p>
          )}
        </div>
      ) : (
        <p className={styles.muted}>Pulse un día del calendario para asignar o revisar sus ciclos.</p>
      )}
    </div>
  );
}
