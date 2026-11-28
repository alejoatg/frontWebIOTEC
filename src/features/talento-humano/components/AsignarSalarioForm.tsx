"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components";
import { assignEmployeeSalary, fetchEmployee, fetchSalaryCatalog } from "../api/hrApi";
import type { SalaryCatalogItem } from "../types";
import styles from "./AgregarTrabajadorForm.module.scss";

function catalogOptionLabel(item: SalaryCatalogItem): string {
  const area = item.area ?? "—";
  const process = item.processName ?? "—";
  const salary = Number(item.monthlySalary).toLocaleString("es-CO");
  return `${item.jobTitle} — ${area}/${process} ($${salary})`;
}

interface Props {
  employeeId: string;
}

export default function AsignarSalarioForm({ employeeId }: Props) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [catalog, setCatalog] = useState<SalaryCatalogItem[]>([]);
  const [catalogId, setCatalogId] = useState("");
  const [catalogFilter, setCatalogFilter] = useState("");
  const [startDate, setStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchEmployee(employeeId), fetchSalaryCatalog()])
      .then(([employee, items]) => {
        if (cancelled) return;
        setName(employee.fullName);
        setDocumentNumber(employee.documentNumber);
        setCatalog(items);
        if (employee.currentContract?.startDate) {
          setStartDate(employee.currentContract.startDate.slice(0, 10));
        }
        if (employee.accountingCatalog?.id) {
          setCatalogId(employee.accountingCatalog.id);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "No se pudo cargar el trabajador");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [employeeId]);

  const selected = catalog.find((item) => item.id === catalogId) ?? null;

  const filteredCatalog = useMemo(() => {
    const term = catalogFilter.trim().toLowerCase();
    const base = term
      ? catalog.filter((item) => catalogOptionLabel(item).toLowerCase().includes(term))
      : catalog;
    if (selected && !base.some((item) => item.id === selected.id)) {
      return [selected, ...base];
    }
    return base;
  }, [catalog, catalogFilter, selected]);

  function goToList() {
    router.push("/dashboard/talento-humano/trabajadores");
    router.refresh();
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!catalogId) {
      setError("Selecciona un cargo-salario del catálogo");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await assignEmployeeSalary(employeeId, {
        catalogId,
        startDate,
      });
      goToList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al asignar el salario");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className={styles.loading}>
        <div className={styles.spinner} />
        <span>Cargando trabajador...</span>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={(event) => void handleSubmit(event)} noValidate>
      {error ? <p className={styles.bannerError}>{error}</p> : null}
      <section className={styles.section}>
        <h3 className={styles.sectionTitle}>
          {name || "Trabajador"}
          {documentNumber ? ` · ${documentNumber}` : ""}
        </h3>
        <p>
          Asocia el trabajador a un cargo-salario del catálogo (el mismo de Contabilidad).
          El sueldo se toma de ese ítem.
        </p>
        {catalog.length === 0 ? (
          <p className={styles.bannerError}>
            No hay cargos-salario en el catálogo. Contabilidad debe crearlos o importarlos
            primero.
          </p>
        ) : (
          <div className={styles.grid}>
            <div className={styles.field} style={{ gridColumn: "1 / -1" }}>
              <label className={styles.label} htmlFor="catalog-filter">
                Buscar cargo
              </label>
              <input
                id="catalog-filter"
                className={styles.input}
                value={catalogFilter}
                onChange={(event) => setCatalogFilter(event.target.value)}
                placeholder="Cargo, área o proceso…"
              />
            </div>
            <div className={styles.field} style={{ gridColumn: "1 / -1" }}>
              <label className={styles.label} htmlFor="salary-catalog">
                Cargo / salario *
              </label>
              <select
                id="salary-catalog"
                className={styles.select}
                value={catalogId}
                onChange={(event) => setCatalogId(event.target.value)}
              >
                <option value="">Seleccione un cargo-salario</option>
                {filteredCatalog.map((item) => (
                  <option key={item.id} value={item.id}>
                    {catalogOptionLabel(item)}
                  </option>
                ))}
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="salary-amount">
                Salario mensual
              </label>
              <input
                id="salary-amount"
                className={styles.input}
                value={
                  selected
                    ? `$${Number(selected.monthlySalary).toLocaleString("es-CO")}`
                    : "—"
                }
                readOnly
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="salary-start">
                Vigente desde
              </label>
              <input
                id="salary-start"
                className={styles.input}
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
              />
            </div>
          </div>
        )}
      </section>
      <div className={styles.actions}>
        <Button type="button" variant="outline" onClick={goToList} disabled={submitting}>
          Omitir por ahora
        </Button>
        <Button type="submit" disabled={submitting || catalog.length === 0}>
          {submitting ? "Guardando..." : "Guardar asignación"}
        </Button>
      </div>
    </form>
  );
}
