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

type Asignacion = CicloAsignado & { fecha: string };

function gruposDe(items: Asignacion[]) {
  const map = new Map<string, Asignacion[]>();
  for (const item of items) {
    const list = map.get(item.lector.id) ?? [];
    list.push(item);
    map.set(item.lector.id, list);
  }
  return [...map.values()].sort((a, b) => a[0].lector.codigo.localeCompare(b[0].lector.codigo, "es"));
}

function dayTitle(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  const label = new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("es-CO", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function AgendaCiclos() {
  const [inicio, setInicio] = useState(() => mondayOf(todayBogota()));
  const [zonas, setZonas] = useState<string[]>([]);
  const [lectores, setLectores] = useState<LecturaLector[]>([]);
  const [zona, setZona] = useState("");
  const [lectorId, setLectorId] = useState("");
  const [items, setItems] = useState<Asignacion[]>([]);
  const [error, setError] = useState("");
  const [diaAbierto, setDiaAbierto] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [abiertos, setAbiertos] = useState<Record<string, boolean>>({});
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
    const map = new Map<string, Asignacion[]>();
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

  function abrirDia(fecha: string) {
    setDiaAbierto(fecha);
    setBusqueda("");
    setAbiertos({});
  }

  const delModal = diaAbierto ? porDia.get(diaAbierto) ?? [] : [];
  const consulta = busqueda.trim().toLowerCase();
  const gruposModal = gruposDe(delModal).flatMap((grupo) => {
    const lector = grupo[0].lector;
    const lectorCoincide = !consulta
      || lector.codigo.toLowerCase().includes(consulta)
      || (lector.nombre ?? "").toLowerCase().includes(consulta);
    const ciclos = lectorCoincide
      ? grupo
      : grupo.filter((item) =>
          item.routId.toLowerCase().includes(consulta)
          || (item.zona ?? "").toLowerCase().includes(consulta),
        );
    return ciclos.length ? [ciclos] : [];
  });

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
          const porLector = gruposDe(delDia);
          return (
            <section key={fecha} className={`${styles.agendaDay} ${fecha === hoy ? styles.agendaToday : ""}`}>
              <header>
                <button type="button" className={styles.agendaOpen} onClick={() => abrirDia(fecha)}>
                  <span>{WEEK[index]} {dayNumber(fecha)}</span>
                  <small>{delDia.length}</small>
                </button>
              </header>
              <div className={styles.agendaBody}>
                {porLector.length === 0 ? <p className={styles.muted}>Sin ciclos</p> : null}
                {porLector.map((grupo) => {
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
      {diaAbierto ? (
        <div className={styles.overlay} onClick={() => setDiaAbierto("")}>
          <div
            className={`${styles.dialog} ${styles.dialogWide}`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="agenda-dia"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="agenda-dia">{dayTitle(diaAbierto)}</h3>
            <p className={styles.muted}>{delModal.length} ciclos · {gruposDe(delModal).length} lectores</p>
            <label className={styles.field}>
              Buscar
              <input
                value={busqueda}
                placeholder="Lector o ciclo"
                onChange={(event) => setBusqueda(event.target.value)}
              />
            </label>
            <div className={styles.accordion}>
              {gruposModal.length === 0 ? <p className={styles.muted}>Nada coincide con la búsqueda.</p> : null}
              {gruposModal.map((grupo) => {
                const lector = grupo[0].lector;
                const abierto = Boolean(consulta) || Boolean(abiertos[lector.id]);
                return (
                  <section key={lector.id} className={`${styles.accordionItem} ${styles[toneOf(lector.id)]}`}>
                    <button
                      type="button"
                      className={styles.accordionHead}
                      onClick={() => setAbiertos((current) => ({ ...current, [lector.id]: !current[lector.id] }))}
                    >
                      <span>
                        <strong>{lector.codigo}</strong>
                        <small>{lector.nombre || "Sin nombre"} · {grupo.length} {grupo.length === 1 ? "ciclo" : "ciclos"}</small>
                      </span>
                      <em>{consulta ? "Coincidencias" : abierto ? "Cerrar" : "Abrir"}</em>
                    </button>
                    {abierto ? (
                      <ul className={styles.accordionList}>
                        {grupo.map((item) => (
                          <li key={item.id}>
                            <Link href={`/dashboard/lecturas/detalle?rutaId=${item.rutaId}&fecha=${diaAbierto}`}>
                              {item.routId}{item.zona ? ` · ${item.zona}` : ""}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </section>
                );
              })}
            </div>
            <div className={styles.dialogActions}>
              <button className={styles.secondary} type="button" onClick={() => setDiaAbierto("")}>
                Cerrar
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
