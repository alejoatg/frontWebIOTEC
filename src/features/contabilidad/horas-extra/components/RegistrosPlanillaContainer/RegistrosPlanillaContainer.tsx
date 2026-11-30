"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { canReviewOvertime, canSeeOvertimeMoney } from "@/features/dashboard/constants/nav";
import {
  downloadAuthenticatedFile,
  fetchBatches,
  fetchEntries,
  fetchPlanillaFacets,
  planillaExportExcelUrl,
  rejectEntry,
  type OvertimeBatch,
  type OvertimeEntryRow,
} from "../../api/overtimeApi";
import {
  MONEY_FIELD_IDS,
  SPREADSHEET_COLUMNS,
  type SpreadsheetColumn,
} from "../../lib/entrySpreadsheet";
import {
  OVERTIME_STATUS_OPTIONS,
  overtimeStatusLabel,
} from "../../lib/overtimeStatus";
import CorrectEntryModal from "../CorrectEntryModal/CorrectEntryModal";
import EmployeeFilterField from "../EmployeeFilterField/EmployeeFilterField";
import PeriodSelector from "../PeriodSelector/PeriodSelector";
import PlanillaRowActions from "../PlanillaRowActions/PlanillaRowActions";
import styles from "./RegistrosPlanillaContainer.module.scss";
import shared from "../../styles/shared.module.scss";

interface Filters {
  workDateFrom: string;
  workDateTo: string;
  documentNumber: string;
  batchId: string;
  fileName: string;
  zoneName: string;
  processName: string;
  submittedById: string;
}

const EMPTY_FILTERS: Filters = {
  workDateFrom: "",
  workDateTo: "",
  documentNumber: "",
  batchId: "",
  fileName: "",
  zoneName: "",
  processName: "",
  submittedById: "",
};

function columnClass(col: SpreadsheetColumn, extra?: string) {
  const parts = [extra];
  if (col.narrow === "date") parts.push(styles.narrowDate);
  if (col.narrow === "qty") parts.push(styles.narrowQty);
  if (col.narrow === "person") parts.push(styles.stackPerson);
  if (col.narrow === "schedule") parts.push(styles.stackSchedule);
  if (col.narrow === "org") parts.push(styles.stackOrg);
  if (col.narrow === "place") parts.push(styles.narrowPlace);
  if (col.align === "right") parts.push(styles.numCell);
  return parts.filter(Boolean).join(" ") || undefined;
}

function statusClass(status: string) {
  switch (status) {
    case "PENDING":
      return shared.badgePending;
    case "APPROVED":
      return shared.badgeApproved;
    case "REJECTED":
      return shared.badgeRejected;
    case "VOIDED":
      return shared.badgeVoided;
    default:
      return shared.badgeSuperseded;
  }
}

export default function RegistrosPlanillaContainer() {
  const { user } = useAuth();
  const canSeeMoney = canSeeOvertimeMoney(user?.role);
  const canDownload = canReviewOvertime(user?.role);
  const columns = useMemo(
    () =>
      canSeeMoney
        ? SPREADSHEET_COLUMNS
        : SPREADSHEET_COLUMNS.filter((col) => !MONEY_FIELD_IDS.has(col.id)),
    [canSeeMoney],
  );
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [status, setStatus] = useState("");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<Filters>(EMPTY_FILTERS);
  const [batches, setBatches] = useState<OvertimeBatch[]>([]);
  const [processes, setProcesses] = useState<string[]>([]);
  const [digitizers, setDigitizers] = useState<Array<{ id: string; name: string; email?: string }>>([]);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<OvertimeEntryRow[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [correctId, setCorrectId] = useState<string | null>(null);
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState("");
  const [exporting, setExporting] = useState(false);
  const topScrollRef = useRef<HTMLDivElement>(null);
  const topSpacerRef = useRef<HTMLDivElement>(null);
  const gridWrapRef = useRef<HTMLDivElement>(null);
  const syncingScroll = useRef(false);

  const loadBatches = useCallback(async () => {
    try {
      setBatches(await fetchBatches(year, month));
    } catch {
      setBatches([]);
    }
  }, [year, month]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchEntries({
        year,
        month,
        status: status || undefined,
        batchId: appliedFilters.batchId || undefined,
        documentNumber: appliedFilters.documentNumber || undefined,
        workDateFrom: appliedFilters.workDateFrom || undefined,
        workDateTo: appliedFilters.workDateTo || undefined,
        zoneName: appliedFilters.zoneName || undefined,
        processName: appliedFilters.processName || undefined,
        submittedById: appliedFilters.submittedById || undefined,
        fileName: appliedFilters.fileName || undefined,
        includeSuperseded: status === "SUPERSEDED",
        page,
        pageSize: 100,
      });
      setItems(data.items);
      setTotalPages(data.totalPages);
      setTotal(data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error al cargar");
    } finally {
      setLoading(false);
    }
  }, [year, month, status, appliedFilters, page]);

  useEffect(() => {
    loadBatches();
  }, [loadBatches]);

  useEffect(() => {
    fetchPlanillaFacets(year, month)
      .then((data) => {
        setProcesses(data.processes);
        setDigitizers(data.digitizers);
      })
      .catch(() => {
        setProcesses([]);
        setDigitizers([]);
      });
  }, [year, month]);

  useEffect(() => {
    load();
  }, [load]);

  const syncTopSpacerWidth = useCallback(() => {
    const wrap = gridWrapRef.current;
    const spacer = topSpacerRef.current;
    if (!wrap || !spacer) return;
    const table = wrap.querySelector("table");
    spacer.style.width = `${table?.scrollWidth ?? wrap.scrollWidth}px`;
  }, []);

  useEffect(() => {
    syncTopSpacerWidth();
    const wrap = gridWrapRef.current;
    if (!wrap) return;
    const ro = new ResizeObserver(() => syncTopSpacerWidth());
    ro.observe(wrap);
    const table = wrap.querySelector("table");
    if (table) ro.observe(table);
    return () => ro.disconnect();
  }, [items, columns, syncTopSpacerWidth]);

  function handleTopScroll() {
    if (syncingScroll.current) return;
    const top = topScrollRef.current;
    const wrap = gridWrapRef.current;
    if (!top || !wrap) return;
    syncingScroll.current = true;
    wrap.scrollLeft = top.scrollLeft;
    syncingScroll.current = false;
  }

  function handleGridScroll() {
    if (syncingScroll.current) return;
    const top = topScrollRef.current;
    const wrap = gridWrapRef.current;
    if (!top || !wrap) return;
    syncingScroll.current = true;
    top.scrollLeft = wrap.scrollLeft;
    syncingScroll.current = false;
  }

  function applyFilters() {
    setAppliedFilters(filters);
    setPage(1);
  }

  function clearFilters() {
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
  }

  function handlePlanillaChange(batchId: string) {
    const batch = batches.find((b) => b.id === batchId);
    setFilters((prev) => ({
      ...prev,
      batchId,
      fileName: batch?.originalFilename ?? prev.fileName,
    }));
  }

  function handleArchivoChange(fileName: string) {
    const batch = batches.find((b) => b.originalFilename === fileName);
    setFilters((prev) => ({
      ...prev,
      fileName,
      batchId: batch?.id ?? "",
    }));
  }

  async function handleReject() {
    if (!rejectId || !rejectNote.trim()) return;
    try {
      await rejectEntry(rejectId, rejectNote.trim());
      setRejectId(null);
      setRejectNote("");
      await load();
    } catch (e) {
      alert(e instanceof Error ? e.message : "Error al rechazar");
    }
  }

  const uniqueFiles = [
    ...new Set(
      batches
        .map((b) => b.originalFilename)
        .filter((name): name is string => Boolean(name)),
    ),
  ];

  return (
    <div>
      <PeriodSelector
        year={year}
        month={month}
        onChange={(y, m) => {
          setYear(y);
          setMonth(m);
          setPage(1);
          setFilters(EMPTY_FILTERS);
          setAppliedFilters(EMPTY_FILTERS);
        }}
      />

      <div className={styles.filtersPanel}>
        <div className={styles.filtersGrid}>
          <label className={styles.filterField}>
            <span>Proceso</span>
            <select
              value={filters.processName}
              onChange={(e) => setFilters((f) => ({ ...f, processName: e.target.value }))}
            >
              <option value="">Todos</option>
              {processes.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className={`${styles.filterField} ${styles.filterUser}`}>
            <span>Usuario que digitó</span>
            <select
              value={filters.submittedById}
              onChange={(e) => setFilters((f) => ({ ...f, submittedById: e.target.value }))}
            >
              <option value="">Todos</option>
              {digitizers.map((person) => (
                <option key={person.id} value={person.id}>
                  {person.email ? `${person.name} · ${person.email}` : person.name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.filterField}>
            <span>Desde</span>
            <input
              type="date"
              value={filters.workDateFrom}
              onChange={(e) => setFilters((f) => ({ ...f, workDateFrom: e.target.value }))}
            />
          </label>
          <label className={styles.filterField}>
            <span>Hasta</span>
            <input
              type="date"
              value={filters.workDateTo}
              onChange={(e) => setFilters((f) => ({ ...f, workDateTo: e.target.value }))}
            />
          </label>
          <div className={styles.filterField}>
            <label htmlFor="filter-document">Cédula</label>
            <EmployeeFilterField
              value={filters.documentNumber}
              onChange={(v) => setFilters((f) => ({ ...f, documentNumber: v }))}
              placeholder="Cédula o nombre"
            />
          </div>
          <label className={styles.filterField}>
            <span>Planilla</span>
            <select
              value={filters.batchId}
              onChange={(e) => handlePlanillaChange(e.target.value)}
            >
              <option value="">Todas</option>
              {batches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.batchCode}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.filterField}>
            <span>Archivo</span>
            <select
              value={filters.fileName}
              onChange={(e) => handleArchivoChange(e.target.value)}
            >
              <option value="">Todos</option>
              {uniqueFiles.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className={styles.filterField}>
            <span>Zona</span>
            <input
              type="text"
              placeholder="Ej. NORTE"
              value={filters.zoneName}
              onChange={(e) => setFilters((f) => ({ ...f, zoneName: e.target.value }))}
            />
          </label>
          <label className={styles.filterField}>
            <span>Estado</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              {OVERTIME_STATUS_OPTIONS.map((s) => (
                <option key={s || "all"} value={s}>
                  {s ? overtimeStatusLabel(s) : "Vigentes (sin corregidos)"}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className={styles.filtersActions}>
          <Button type="button" size="sm" onClick={applyFilters}>
            Filtrar
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={clearFilters}>
            Limpiar
          </Button>
          <span className={styles.count}>{total} registro(s)</span>
          <Link href="/dashboard/contabilidad/horas-extra/registros">
            <Button type="button" variant="outline" size="sm">
              Vista resumida
            </Button>
          </Link>
          <Button type="button" variant="outline" size="sm" onClick={load}>
            Actualizar
          </Button>
          {canDownload && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={exporting}
              onClick={async () => {
                setExporting(true);
                setError(null);
                try {
                  await downloadAuthenticatedFile(
                    planillaExportExcelUrl({
                      year,
                      month,
                      status: status || undefined,
                      batchId: appliedFilters.batchId || undefined,
                      documentNumber: appliedFilters.documentNumber || undefined,
                      workDateFrom: appliedFilters.workDateFrom || undefined,
                      workDateTo: appliedFilters.workDateTo || undefined,
                      zoneName: appliedFilters.zoneName || undefined,
                      processName: appliedFilters.processName || undefined,
                      submittedById: appliedFilters.submittedById || undefined,
                      fileName: appliedFilters.fileName || undefined,
                      includeSuperseded: status === "SUPERSEDED",
                    }),
                    `planilla-${year}-${String(month).padStart(2, "0")}.xlsx`,
                  );
                } catch (e) {
                  setError(e instanceof Error ? e.message : "Error al exportar");
                } finally {
                  setExporting(false);
                }
              }}
            >
              {exporting ? "Generando Excel…" : "Descargar Excel"}
            </Button>
          )}
        </div>
      </div>

      {loading && <div className={shared.loading}>Cargando planilla…</div>}
      {error && <div className={shared.error}>{error}</div>}

      {!loading && !error && (
        <>
          <div
            className={styles.topScroll}
            ref={topScrollRef}
            onScroll={handleTopScroll}
            aria-hidden="true"
          >
            <div className={styles.topScrollSpacer} ref={topSpacerRef} />
          </div>
          <div
            className={styles.spreadsheetWrapper}
            ref={gridWrapRef}
            onScroll={handleGridScroll}
          >
            <table className={styles.spreadsheet}>
              <thead>
                <tr>
                  {columns.map((col) => (
                    <th key={col.id} title={col.header} className={columnClass(col)}>
                      {col.headerLines ? (
                        <span className={styles.headerStack}>
                          {col.headerLines.map((line) => (
                            <span key={line}>{line}</span>
                          ))}
                        </span>
                      ) : (
                        col.header
                      )}
                    </th>
                  ))}
                  <th className={styles.stickyActions}>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={columns.length + 1}>Sin registros</td>
                  </tr>
                ) : (
                  items.map((entry) => (
                    <tr key={entry.id}>
                      {columns.map((col) => {
                        const lines = col.getLines?.(entry);
                        const raw = col.getValue(entry);
                        const display =
                          col.id === "status" ? (
                            <span className={`${shared.badge} ${statusClass(entry.status)}`}>
                              {overtimeStatusLabel(entry.status)}
                            </span>
                          ) : lines ? (
                            <span className={styles.cellStack}>
                              {lines.map((line, index) => (
                                <span key={`${col.id}-${index}`}>{line}</span>
                              ))}
                            </span>
                          ) : (
                            (raw ?? "")
                          );
                        return (
                          <td
                            key={col.id}
                            className={columnClass(col)}
                            title={typeof raw === "string" ? raw : undefined}
                          >
                            {display}
                          </td>
                        );
                      })}
                      <td className={styles.stickyActions}>
                        <PlanillaRowActions
                          entry={entry}
                          onReject={setRejectId}
                          onCorrect={setCorrectId}
                          onActionComplete={load}
                        />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className={shared.pagination}>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Anterior
            </Button>
            <span>
              Página {page} de {totalPages}
            </span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Siguiente
            </Button>
          </div>
        </>
      )}

      <CorrectEntryModal
        entryId={correctId ?? ""}
        open={Boolean(correctId)}
        onClose={() => setCorrectId(null)}
        onSuccess={() => {
          setCorrectId(null);
          load();
        }}
      />

      {rejectId && (
        <div className={styles.rejectOverlay} role="dialog" aria-modal="true">
          <div className={styles.rejectDialog}>
            <h3>Rechazar registro</h3>
            <p>Observación contabilidad (obligatoria):</p>
            <textarea
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              rows={4}
            />
            <div className={styles.rejectActions}>
              <Button type="button" size="sm" onClick={handleReject}>
                Confirmar rechazo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setRejectId(null);
                  setRejectNote("");
                }}
              >
                Cancelar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
