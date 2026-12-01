"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components";
import { fetchPeriod, saveDigitizingLock } from "../../api/overtimeApi";
import PeriodSelector from "../PeriodSelector/PeriodSelector";
import styles from "./ParametrosContainer.module.scss";

export default function BloqueoDigitacionPanel() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [locked, setLocked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setError(null);
    fetchPeriod(year, month)
      .then((period) => {
        if (!active) return;
        setLocked(Boolean(period?.digitizingLocked));
      })
      .catch((e: unknown) => {
        if (!active) return;
        setLocked(false);
        setError(e instanceof Error ? e.message : "No se pudo cargar el bloqueo");
      });
    return () => {
      active = false;
    };
  }, [year, month]);

  async function save(next: boolean) {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const saved = await saveDigitizingLock(year, month, next);
      setLocked(Boolean(saved.digitizingLocked));
      setMessage(
        saved.digitizingLocked
          ? "Mes bloqueado. Quien intente digitar recibe el error Mes bloqueado."
          : "Mes desbloqueado. Ya se puede digitar.",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar el bloqueo");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={styles.cutoff}>
      <h3 className={styles.cutoffTitle}>Bloqueo de digitación</h3>
      <p className={styles.intro}>
        Impide digitar y cargar planillas de ese mes sin cerrarlo. Aprobar, corregir y
        generar PDF siguen disponibles. El intento de digitar responde Mes bloqueado.
      </p>
      <PeriodSelector
        year={year}
        month={month}
        hideCounts
        onChange={(nextYear, nextMonth) => {
          setYear(nextYear);
          setMonth(nextMonth);
          setMessage(null);
        }}
      />
      <div className={styles.cutoffRow}>
        <p className={styles.intro}>
          Estado: <strong>{locked ? "Bloqueado" : "Se puede digitar"}</strong>
        </p>
        {locked ? (
          <Button type="button" size="sm" variant="outline" disabled={saving} onClick={() => void save(false)}>
            {saving ? "Guardando…" : "Desbloquear mes"}
          </Button>
        ) : (
          <Button type="button" size="sm" disabled={saving} onClick={() => void save(true)}>
            {saving ? "Guardando…" : "Bloquear mes"}
          </Button>
        )}
      </div>
      {message && <p className={styles.cutoffOk}>{message}</p>}
      {error && <p className={styles.cutoffError}>{error}</p>}
    </section>
  );
}
