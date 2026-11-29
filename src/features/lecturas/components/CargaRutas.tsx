"use client";

import { useState } from "react";
import { importarPadron } from "../api";
import styles from "../lecturas.module.scss";

export default function CargaRutas() {
  const [error, setError] = useState("");
  const [ok, setOk] = useState("");
  const [busy, setBusy] = useState(false);

  async function onImport(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    setOk("");
    try {
      const result = await importarPadron(file);
      setOk(
        `Importados ${result.puntos} puntos, ${result.rutas} rutas y ${result.lectores} lectores. Duplicados omitidos: ${result.duplicadosOmitidos}. Empleados vinculados: ${result.empleadosVinculados}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo importar");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <p className={styles.muted}>
        Sube el Excel del padrón. Cada ROUT_ID queda como una ruta. Si el medidor trae activo y
        reactivo, se guardan los dos puntos.
      </p>
      <label className={styles.field}>
        Archivo Excel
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
      {busy ? <p className={styles.muted}>Importando…</p> : null}
      {error ? <p className={styles.error}>{error}</p> : null}
      {ok ? <p className={styles.ok}>{ok}</p> : null}
    </div>
  );
}
