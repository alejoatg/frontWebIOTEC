"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  fetchCalendario,
  fetchCatalogos,
  type CicloAsignado,
  type LecturaLector,
} from "../api";
import SuggestField from "./SuggestField";
import styles from "../lecturas.module.scss";

const WEEK = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const TONES = ["tone0", "tone1", "tone2", "tone3", "tone4", "tone5"] as const;

function todayBogota() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

function addDays(iso: string, days: number) {
  const [year, month, day] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));
  return date.toISOString().slice(0, 10);
}

function mondayOf(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const pad = (new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7;
  return addDays(iso, -pad);
}

function dayNumber(iso: string) {
  return Number(iso.slice(8, 10));
}

function weekTitle(start: string) {
  const end = addDays(start, 6);
  const label = (iso: string) => {
    const [year, month, day] = iso.split("-").map(Number);
    return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("es-CO", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
  };
  return `${label(start)} – ${label(end)} ${end.slice(0, 4)}`;
}

function toneOf(id: string) {
  let hash = 0;
  for (const char of id) hash = (hash + char.charCodeAt(0)) % TONES.length;
  return TONES[hash];
}

export default function AgendaCiclos() {
  const [inicio, setInicio] = useState(() => mondayOf(todayBogota()));
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [zona, setZona] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [items, setItems] = useState<Array<CicloAsignado & { fecha: string }>>([]);
  const [error, setError] = useState("");
  const hoy = todayBogota();
  const dias = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(inicio, index)), [inicio]);

  useEffect(() => {
    fetchCatalogos()
      .then((catalogos) => {
        setZonas(catalogos.zonas);
        setLectores(catalogos.lectores);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  useEffect(() => {
    const meses = [...new Set(dias.map((dia) => dia.slice(0, 7)))];
    let active = true;
    setError("");
    Promise.all(meses.map((mes) => fetchCalendario(mes)))
      .then((months) => {
        if (!active) return;
        const enSemana = new Set(dias);
        const planos = months.flatMap((month) =>
          month.dias.flatMap((dia) => dia.items.map((item) => ({ ...item, fecha: dia.fecha }))),
        );
        setItems(planos.filter((item) => enSemana.has(item.fecha)));
      })
      .catch((err: Error) => {
        if (active) setError(err.message);
      });
    return () => {
      active = false;
    };
  }, [dias]);

  const visibles = useMemo(
    () => items.filter((item) => (!zona || item.zona === zona) && (!lectorId || item.lector.id === lectorId)),
    [items, zona, lectorId],
  );
  const porDia = useMemo(() => {
    const map = new Map<string, Array<CicloAsignado & { fecha: string }>>();
    for (const item of visibles) {
      const list = map.get(item.fecha) ?? [];
      list.push(item);
      map.set(item.fecha, list);
    }
    return map;
  }, [visibles]);
  const resumen = useMemo(() => {
    const map = new Map<string, { lector: LecturaLector; ciclos: number }>();
    for (const item of visibles) {
      const current = map.get(item.lector.id) ?? { lector: item.lector, ciclos: 0 };
      current.ciclos += 1;
      map.set(item.lector.id, current);
    }
    return [...map.values()].sort((a, b) => b.ciclos - a.ciclos || a.lector.codigo.localeCompare(b.lector.codigo, "es"));
  }, [visibles]);

  return (
    <div>
      <p className={styles.muted}>
        Semana de trabajo: cada columna es un día y cada tarjeta es un lector con sus ciclos asignados.
      </p>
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
          label="Lector"
          value={lectorId}
          emptyLabel="Todos"
          placeholder="Filtrar por lector"
          options={lectores.map((lector) => ({
            value: lector.id,
            label: `${lector.codigo}${lector.nombre ? ` — ${lector.nombre}` : ""}`,
          }))}
          onChange={setLectorId}
        />
      </div>
      <div className={styles.monthBar}>
        <button className={styles.secondary} type="button" onClick={() => setInicio((value) => addDays(value, -7))}>
          Semana anterior
        </button>
        <strong>{weekTitle(inicio)}</strong>
        <button className={styles.secondary} type="button" onClick={() => setInicio((value) => addDays(value, 7))}>
          Semana siguiente
        </button>
        <button className={styles.secondary} type="button" onClick={() => setInicio(mondayOf(hoy))}>
          Esta semana
        </button>
        <span className={styles.muted}>{visibles.length} ciclos · {resumen.length} lectores</span>
      </div>
      {error ? <p className={styles.error}>{error}</p> : null}
      {resumen.length > 0 ? (
        <div className={styles.agendaPeople}>
          {resumen.map((item) => (
            <button
              key={item.lector.id}
              type="button"
              className={`${styles.agendaPerson} ${styles[toneOf(item.lector.id)]} ${lectorId === item.lector.id ? styles.agendaPersonOn : ""}`}
              onClick={() => setLectorId((current) => (current === item.lector.id ? "" : item.lector.id))}
            >
              <strong>{item.lector.codigo}</strong>
              <span>{item.ciclos} {item.ciclos === 1 ? "ciclo" : "ciclos"}</span>
            </button>
          ))}
        </div>
      ) : null}
      <div className={styles.calHead}>
        {WEEK.map((day) => <span key={day}>{day}</span>)}
      </div>
      <div className={styles.agenda}>
        {dias.map((fecha, index) => {
          const delDia = porDia.get(fecha) ?? [];
          const porLector = new Map<string, Array<CicloAsignado & { fecha: string }>>();
          for (const item of delDia) {
            const list = porLector.get(item.lector.id) ?? [];
            list.push(item);
            porLector.set(item.lector.id, list);
          }
          return (
            <section key={fecha} className={`${styles.agendaDay} ${fecha === hoy ? styles.agendaToday : ""}`}>
              <header>
                <span>{WEEK[index]} {dayNumber(fecha)}</span>
                <small>{delDia.length}</small>
              </header>
              <div className={styles.agendaBody}>
                {porLector.size === 0 ? <p className={styles.muted}>Sin ciclos</p> : null}
                {[...porLector.values()].map((grupo) => {
                  const lector = grupo[0].lector;
                  return (
                    <article key={lector.id} className={`${styles.agendaCard} ${styles[toneOf(lector.id)]}`}>
                      <strong>{lector.codigo}</strong>
                      <span>{lector.nombre || "Sin nombre"}</span>
                      <ul>
                        {grupo.map((item) => (
                          <li key={item.id}>
                            <Link href={`/dashboard/lecturas/detalle?rutaId=${item.rutaId}&fecha=${fecha}`}>
                              {item.routId}{item.zona ? ` · ${item.zona}` : ""}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </article>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
