import { API_URL } from "@/lib/api";
import { toDateInputValue } from "../lib/dateFormat";

const BASE = `${API_URL}/api/overtime`;

async function request<T>(
  path: string,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include",
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...init?.headers,
    },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg =
      (body as { message?: string | string[] }).message ??
      `Error ${res.status}`;
    throw new Error(Array.isArray(msg) ? msg.join(", ") : String(msg));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function getTemplateDownloadUrl() {
  return `${BASE}/imports/template`;
}

export async function previewImport(year: number, month: number, file: File) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("year", String(year));
  fd.append("month", String(month));
  return request<ImportPreview>(`/imports/preview`, { method: "POST", body: fd });
}

export async function registerImport(year: number, month: number, file: File) {
  const fd = new FormData();
  fd.append("file", file);
  fd.append("year", String(year));
  fd.append("month", String(month));
  return request<ImportRegisterResult>(`/imports/register`, { method: "POST", body: fd });
}

export async function lookupManualEmployee(documentNumber: string) {
  const q = new URLSearchParams({ documentNumber });
  return request<ManualEmployeeLookup>(`/manual/lookup?${q}`);
}

export async function fetchManualEmployees(q: string) {
  const params = new URLSearchParams({ q });
  return request<ManualEmployeeOption[]>(`/manual/employees?${params}`);
}

export async function registerManualEntries(body: {
  year: number;
  month: number;
  rows: ManualEntryPayload[];
}) {
  return request<ImportRegisterResult>(`/manual/register`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

/** Valida digitación sin persistir (incluye cruce de duplicados del periodo). */
export async function previewManualEntries(body: {
  year: number;
  month: number;
  rows: ManualEntryPayload[];
}) {
  return request<ImportPreview>(`/manual/preview`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function fetchManualDraft(ownerUserId?: string) {
  const q = ownerUserId ? `?ownerUserId=${encodeURIComponent(ownerUserId)}` : "";
  return request<ManualDraftResult>(`/manual/draft${q}`);
}

export async function fetchManualDraftViewableUsers() {
  return request<ManualDraftViewableOwner[]>(`/manual/draft/viewable-users`);
}

export async function saveManualDraft(
  year: number,
  month: number,
  rows: Record<string, unknown>[],
) {
  return request<{ updatedAt: string; year: number; month: number }>(`/manual/draft`, {
    method: "PUT",
    body: JSON.stringify({ year, month, rows }),
  });
}

export async function deleteManualDraft() {
  return request<{ cleared: boolean }>(`/manual/draft`, { method: "DELETE" });
}

export async function fetchPeriods() {
  return request<OvertimePeriod[]>("/periods");
}

export async function fetchPeriod(year: number, month: number) {
  return request<OvertimePeriodDetail | null>(`/periods/${year}/${month}`);
}

export async function saveDigitizingLock(year: number, month: number, locked: boolean) {
  return request<OvertimePeriodDetail>(`/periods/${year}/${month}/digitizing-lock`, {
    method: "PUT",
    body: JSON.stringify({ locked }),
  });
}

export async function savePdfCutoff(year: number, month: number, cutoffDate: string | null) {
  return request<OvertimePeriodDetail>(`/periods/${year}/${month}/pdf-cutoff`, {
    method: "PUT",
    body: JSON.stringify({ cutoffDate }),
  });
}

export async function fetchBatches(year: number, month: number) {
  return request<OvertimeBatch[]>(`/batches?year=${year}&month=${month}`);
}

export async function fetchEntries(params: {
  year: number;
  month: number;
  status?: string;
  batchId?: string;
  documentNumber?: string;
  workDateFrom?: string;
  workDateTo?: string;
  zoneName?: string;
  processName?: string;
  submittedById?: string;
  fileName?: string;
  page?: number;
  pageSize?: number;
  includeSuperseded?: boolean;
}) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  if (params.status) q.set("status", params.status);
  if (params.batchId) q.set("batchId", params.batchId);
  if (params.documentNumber) q.set("documentNumber", params.documentNumber);
  if (params.workDateFrom) q.set("workDateFrom", params.workDateFrom);
  if (params.workDateTo) q.set("workDateTo", params.workDateTo);
  if (params.zoneName) q.set("zoneName", params.zoneName);
  if (params.processName) q.set("processName", params.processName);
  if (params.submittedById) q.set("submittedById", params.submittedById);
  if (params.fileName) q.set("fileName", params.fileName);
  if (params.includeSuperseded) q.set("includeSuperseded", "true");
  return request<EntriesPage>(`/entries?${q}`);
}

export async function fetchPlanillaFacets(year: number, month: number) {
  return request<OvertimeListFacets>(
    `/entries/planilla/facets?year=${year}&month=${month}`,
  );
}

/** Excel de la vista planilla (Contabilidad y Admin), con los filtros en pantalla. */
export function planillaExportExcelUrl(params: {
  year: number;
  month: number;
  status?: string;
  batchId?: string;
  documentNumber?: string;
  workDateFrom?: string;
  workDateTo?: string;
  zoneName?: string;
  processName?: string;
  submittedById?: string;
  fileName?: string;
  includeSuperseded?: boolean;
}) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  if (params.status) q.set("status", params.status);
  if (params.batchId) q.set("batchId", params.batchId);
  if (params.documentNumber) q.set("documentNumber", params.documentNumber);
  if (params.workDateFrom) q.set("workDateFrom", params.workDateFrom);
  if (params.workDateTo) q.set("workDateTo", params.workDateTo);
  if (params.zoneName) q.set("zoneName", params.zoneName);
  if (params.processName) q.set("processName", params.processName);
  if (params.submittedById) q.set("submittedById", params.submittedById);
  if (params.fileName) q.set("fileName", params.fileName);
  if (params.includeSuperseded) q.set("includeSuperseded", "true");
  return `${BASE}/entries/planilla/export?${q}`;
}

export interface OvertimeListQuery {
  year: number;
  month: number;
  status?: string;
  documentNumber?: string;
  workDateFrom?: string;
  workDateTo?: string;
  batchId?: string;
  zoneName?: string;
  processName?: string;
  fileName?: string;
  search?: string;
  includeSuperseded?: boolean;
}

function appendOvertimeListQuery(q: URLSearchParams, params: OvertimeListQuery) {
  if (params.status) q.set("status", params.status);
  if (params.documentNumber) q.set("documentNumber", params.documentNumber);
  if (params.workDateFrom) q.set("workDateFrom", params.workDateFrom);
  if (params.workDateTo) q.set("workDateTo", params.workDateTo);
  if (params.batchId) q.set("batchId", params.batchId);
  if (params.zoneName) q.set("zoneName", params.zoneName);
  if (params.processName) q.set("processName", params.processName);
  if (params.fileName) q.set("fileName", params.fileName);
  if (params.search) q.set("search", params.search);
  if (params.includeSuperseded) q.set("includeSuperseded", "true");
}

export interface OvertimeListFacets {
  processes: string[];
  digitizers: Array<{ id: string; name: string; email?: string }>;
  batches: Array<{ id: string; batchCode: string; originalFilename: string | null }>;
}

/** Registros digitados por el usuario autenticado. */
export async function fetchMyEntries(
  params: OvertimeListQuery & { page?: number; pageSize?: number },
) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  appendOvertimeListQuery(q, params);
  return request<EntriesPage>(`/entries/mine?${q}`);
}

export async function fetchMineFacets(year: number, month: number) {
  return request<OvertimeListFacets>(
    `/entries/mine/facets?year=${year}&month=${month}`,
  );
}

/** Excel de mis registros según filtros en pantalla (sin paginación). */
export function myEntriesExportExcelUrl(params: OvertimeListQuery) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  appendOvertimeListQuery(q, params);
  return `${BASE}/entries/mine/export?${q}`;
}

export interface AnalystDigitizer {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
}

export async function fetchMyAnalystDigitizers() {
  return request<AnalystDigitizer[]>("/analyst/digitizers");
}

export async function fetchGroupEntries(
  params: OvertimeListQuery & {
    digitizerId?: string;
    page?: number;
    pageSize?: number;
  },
) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 50),
  });
  appendOvertimeListQuery(q, params);
  if (params.digitizerId) q.set("digitizerId", params.digitizerId);
  return request<EntriesPage>(`/entries/group?${q}`);
}

export async function fetchGroupFacets(year: number, month: number, digitizerId?: string) {
  const q = new URLSearchParams({ year: String(year), month: String(month) });
  if (digitizerId) q.set("digitizerId", digitizerId);
  return request<OvertimeListFacets>(`/entries/group/facets?${q}`);
}

export function groupEntriesExportExcelUrl(
  params: OvertimeListQuery & { digitizerId?: string },
) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  appendOvertimeListQuery(q, params);
  if (params.digitizerId) q.set("digitizerId", params.digitizerId);
  return `${BASE}/entries/group/export?${q}`;
}

export async function fetchEntry(id: string) {
  return request<OvertimeEntryRow>(`/entries/${id}`);
}

export async function approveEntry(id: string, accountingNote?: string) {
  const note = accountingNote?.trim();
  return request(`/entries/${id}/approve`, {
    method: "POST",
    body: JSON.stringify(note ? { accountingNote: note } : {}),
  });
}

export async function changeEntryStatus(
  id: string,
  status: "PENDING" | "REJECTED" | "VOIDED" | "SUPERSEDED",
  accountingNote: string,
) {
  return request(`/entries/${id}/status`, {
    method: "POST",
    body: JSON.stringify({ status, accountingNote }),
  });
}

export async function rejectEntry(id: string, accountingNote: string) {
  return request(`/entries/${id}/reject`, {
    method: "POST",
    body: JSON.stringify({ accountingNote }),
  });
}

export async function voidEntry(id: string, accountingNote?: string) {
  return request(`/entries/${id}/void`, {
    method: "POST",
    body: JSON.stringify({ accountingNote: accountingNote || undefined }),
  });
}

export async function importAccountingWorkbook(file: File, recalculateOpenPeriod = false) {
  const fd = new FormData();
  fd.append("file", file);
  if (recalculateOpenPeriod) fd.append("recalculateOpenPeriod", "true");
  return request<AccountingImportResult>(`/accounting/import`, {
    method: "POST",
    body: fd,
  });
}

/** @deprecated use importAccountingWorkbook */
export const importCompensationParams = importAccountingWorkbook;

export async function fetchAccountingCatalog(search?: string) {
  const q = search ? `?search=${encodeURIComponent(search)}` : "";
  return request<AccountingCatalogItem[]>(`/accounting/catalog${q}`);
}

export async function fetchAccountingAssignments(search?: string) {
  const q = search ? `?search=${encodeURIComponent(search)}` : "";
  return request<AccountingAssignment[]>(`/accounting/assignments${q}`);
}

export async function previewRecalculateForCatalog(catalogId: string) {
  return request<RecalculatePreview>(`/accounting/catalog/${catalogId}/recalculate-preview`);
}

export async function updateAccountingCatalog(
  id: string,
  data: { monthlySalary?: number; payrollFactor?: number; recalculateOpenPeriod?: boolean },
) {
  return request<UpdateCatalogResult>(`/accounting/catalog/${id}`, {
    method: "PATCH",
    body: JSON.stringify(data),
  });
}

export async function updateAccountingAssignment(employeeId: string, catalogId: string) {
  return request(`/accounting/assignments/${employeeId}`, {
    method: "PATCH",
    body: JSON.stringify({ catalogId }),
  });
}

export async function fetchConsolidations(year: number, month: number) {
  return request<Consolidation[]>(`/consolidations?year=${year}&month=${month}`);
}

/** Excel de registros APPROVED con liquidación (Contabilidad/Admin). */
export function consolidationsApprovedExcelUrl(year: number, month: number) {
  return `${BASE}/consolidations/export/approved?year=${year}&month=${month}`;
}

export async function closePeriod(year: number, month: number) {
  return request<ClosePeriodResult>(`/periods/${year}/${month}/close`, {
    method: "POST",
  });
}

export async function correctEntry(id: string, body: CorrectEntryPayload) {
  return request<OvertimeEntryRow>(`/entries/${id}/correct`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function pdfDayUrl(employeeId: string, date: string) {
  return `${BASE}/pdf/employee/${employeeId}/day/${date}`;
}

export function dayPrintPageUrl(employeeId: string, date: string) {
  const d = toDateInputValue(date) || date.slice(0, 10);
  return `/imprimir/horas-extra/dia/${employeeId}/${d}`;
}

export async function fetchDayPrintData(employeeId: string, date: string) {
  const d = toDateInputValue(date) || date.slice(0, 10);
  return request<TsDayPrintData>(`/pdf/employee/${employeeId}/day/${d}/print-data`);
}

export function pdfMonthUrl(employeeId: string, year: number, month: number) {
  return `${BASE}/pdf/employee/${employeeId}/period/${year}/${month}`;
}

export function batchFileUrl(batchId: string) {
  return `${BASE}/batches/${batchId}/file`;
}

export async function fetchBatchPrintData(batchId: string) {
  return request<BatchRegisterPrintData>(`/batches/${batchId}/print-data`);
}

export function batchRegisterPrintPageUrl(batchId: string, autoPrint = false) {
  const q = autoPrint ? "?print=1" : "";
  return `/imprimir/horas-extra/carga/${batchId}${q}`;
}

export async function fetchPdfPlantillaEmployees(
  year: number,
  month: number,
  search?: string,
) {
  const q = new URLSearchParams({
    year: String(year),
    month: String(month),
  });
  if (search?.trim()) q.set("search", search.trim());
  return request<PdfPlantillaEmployee[]>(`/pdf-plantillas/employees?${q}`);
}

export async function fetchPdfPlantillaEligible(params: {
  year: number;
  month: number;
  employeeId: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
    employeeId: params.employeeId,
  });
  if (params.dateFrom) q.set("dateFrom", params.dateFrom);
  if (params.dateTo) q.set("dateTo", params.dateTo);
  return request<PdfPlantillaEligible>(`/pdf-plantillas/eligible?${q}`);
}

export async function fetchPdfPlantillas(params: {
  year: number;
  month: number;
  employeeId?: string;
  documentNumber?: string;
}) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  if (params.employeeId) q.set("employeeId", params.employeeId);
  if (params.documentNumber) q.set("documentNumber", params.documentNumber);
  return request<PdfPlantilla[]>(`/pdf-plantillas?${q}`);
}

export async function fetchPendingDigitizers(year: number, month: number) {
  return request<Array<{ id: string; name: string; email: string }>>(
    `/pdf-plantillas/digitizers-pending?year=${year}&month=${month}`,
  );
}

export async function generatePdfsForDigitizers(
  year: number,
  month: number,
  digitizerIds: string[],
) {
  return request<{
    created: number;
    emailed: number;
    workersWithoutEmail: string[];
    message: string;
  }>(`/pdf-plantillas/generate-for-digitizers`, {
    method: "POST",
    body: JSON.stringify({ year, month, digitizerIds }),
  });
}

export async function generatePdfBatch(year: number, month: number) {
  return request<{
    created: number;
    emailed: number;
    workersWithoutEmail: string[];
    message: string;
  }>(`/pdf-plantillas/generate-batch`, {
    method: "POST",
    body: JSON.stringify({ year, month }),
  });
}

export function pdfPeriodZipUrl(params: {
  year: number;
  month: number;
  employeeId?: string;
  search?: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  if (params.employeeId) q.set("employeeId", params.employeeId);
  if (params.search?.trim()) q.set("search", params.search.trim());
  if (params.dateFrom) q.set("dateFrom", params.dateFrom);
  if (params.dateTo) q.set("dateTo", params.dateTo);
  return `${BASE}/pdf-plantillas/period-zip?${q}`;
}

export async function createPdfPlantilla(body: {
  year: number;
  month: number;
  employeeId: string;
  dateFrom?: string;
  dateTo?: string;
}) {
  return request<PdfPlantilla>(`/pdf-plantillas`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export function pdfPlantillaFileUrl(id: string) {
  return `${BASE}/pdf-plantillas/${id}/pdf`;
}

export function pdfPlantillaPrintPageUrl(id: string, autoPrint = false) {
  const q = autoPrint ? "?print=1" : "";
  return `/imprimir/horas-extra/plantilla/${id}${q}`;
}

export function pdfPlantillaFirmasPrintPageUrl(id: string, autoPrint = false) {
  const q = autoPrint ? "?print=1" : "";
  return `/imprimir/horas-extra/plantilla-firmas/${id}${q}`;
}

export async function deletePdfPlantilla(id: string) {
  return request<{ id: string; plantillaCode: string; releasedEntries: number }>(
    `/pdf-plantillas/${id}`,
    { method: "DELETE" },
  );
}

export interface PdfSignature {
  id: string;
  slot: "TECNICO" | "SUPERVISOR" | "CORDINADOR" | "CONTABILIDAD";
  signerEmail: string;
  signerName: string;
  signerGoogleId: string;
  signerRole: string;
  signedAt: string;
  authChannel: string;
  googleAssertedAt: string | null;
  googleAudience: string | null;
  testMode: boolean;
  imagePng?: string;
}

export interface PdfFirmaItem {
  id: string;
  plantillaCode: string;
  employeeFullName: string;
  employeeDocumentNumber: string;
  entryCount: number;
  generatedAt: string;
  signatures: PdfSignature[];
}

export interface PdfFirmaMine {
  vista: "trabajador" | "supervisor";
  slot: PdfSignature["slot"];
  employeeLinked: boolean;
  items: Array<PdfFirmaItem & { signed: boolean }>;
}

export async function fetchMyPdfFirmas(vista: "trabajador" | "supervisor") {
  const now = new Date();
  const q = new URLSearchParams({
    year: String(now.getFullYear()),
    month: String(now.getMonth() + 1),
    vista,
  });
  return request<PdfFirmaMine>(`/pdf-firmas/mias?${q}`);
}

export async function fetchPdfFirmaDocument(plantillaId: string) {
  return request<TsPlantillaPrintData & { signatures: PdfSignature[] }>(
    `/pdf-firmas/${plantillaId}/firmada`,
  );
}

export async function fetchPdfFirmas(params: {
  year: number;
  month: number;
  search?: string;
  tags?: string[];
}) {
  const q = new URLSearchParams({
    year: String(params.year),
    month: String(params.month),
  });
  if (params.search?.trim()) q.set("search", params.search.trim());
  if (params.tags?.length) q.set("tags", params.tags.join(","));
  return request<{ signingEnabled: boolean; items: PdfFirmaItem[] }>(`/pdf-firmas?${q}`);
}

export async function fetchPdfFirmaDetail(plantillaId: string) {
  return request<{ signingEnabled: boolean } & PdfFirmaItem>(`/pdf-firmas/${plantillaId}`);
}

export async function signPdfFirma(
  plantillaId: string,
  body: { vista: "trabajador" | "supervisor"; imagePng: string; idToken?: string },
) {
  return request<PdfSignature>(`/pdf-firmas/${plantillaId}`, {
    method: "POST",
    body: JSON.stringify(body),
  });
}

export async function fetchPdfPlantillaPrintData(id: string) {
  return request<TsPlantillaPrintData>(`/pdf-plantillas/${id}/print-data`);
}

export async function downloadAuthenticatedFile(url: string, filename: string) {
  const res = await fetch(url, { credentials: "include" });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const msg =
      (body as { message?: string | string[] }).message ??
      `No se pudo descargar el archivo (${res.status})`;
    throw new Error(Array.isArray(msg) ? msg.join(", ") : String(msg));
  }
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  const resolvedName = match?.[1]?.trim() || filename;
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = resolvedName;
  a.click();
  URL.revokeObjectURL(a.href);
}

// ─── Types ───

export interface OvertimePeriod {
  id: string;
  year: number;
  month: number;
  periodCode: string;
  status: "OPEN" | "CLOSED";
  pdfCutoffDate?: string | null;
  digitizingLocked?: boolean;
}

export interface OvertimePeriodDetail extends OvertimePeriod {
  entryCounts?: Record<string, number>;
  pdfIncludedThrough?: string | null;
}

export interface ImportPreview {
  periodCode: string;
  totalRows: number;
  okRows: number;
  warningRows: number;
  errorRows: number;
  hasErrors: boolean;
  rows: Array<{
    excelRowNumber: number;
    documentNumber: string;
    employeeFullName: string | null;
    result: string;
    /** Total en pesos (legacy; la UI de preview usa horas). */
    total?: number;
    categoriesTotal?: number;
    hours?: {
      RD?: number;
      RN?: number;
      TSD?: number;
      TSN?: number;
      HEDD?: number;
      HEND?: number;
      DISPONIBILIDAD?: number;
    };
    messages: Array<{ code: string; severity: string; message: string }>;
  }>;
}

export interface ImportRegisterResult {
  batchId: string;
  batchCode: string;
  periodCode: string;
  entryCount: number;
}

export interface BatchRegisterPrintRow {
  entryCode: string;
  employeeDocumentNumber: string;
  employeeFullName: string;
  workDate: string;
  startTime: string;
  endTime: string;
  hoursRd: number;
  hoursRn: number;
  hoursTsd: number;
  hoursTsn: number;
  hoursHedd: number;
  hoursHend: number;
  hoursDisponibilidad: number;
  /** Ausente cuando el rol no debe ver valores monetarios (SUPERVISOR/CORDINADOR). */
  amountTotal?: number;
  consigna: string;
  commissionMunicipality: string;
  zoneName: string;
  processName: string;
  status: string;
}

export interface BatchRegisterPrintData {
  formTitle: string;
  printedAt: string;
  batchId: string;
  batchCode: string;
  source: "EXCEL" | "MANUAL";
  sourceLabel: string;
  originalFilename: string | null;
  registeredAt: string;
  periodCode: string;
  registeredBy: string;
  entryCount: number;
  /** Ausente cuando el rol no debe ver valores monetarios (SUPERVISOR/CORDINADOR). */
  totalAmount?: number;
  rows: BatchRegisterPrintRow[];
}

export interface OvertimeBatch {
  id: string;
  batchCode: string;
  source?: "EXCEL" | "MANUAL";
  originalFilename: string | null;
  registeredAt: string;
  rowCount: number;
  uploadedBy: { name: string; email: string };
}

export interface ManualEmployeeLookup {
  found: boolean;
  documentNumber: string;
  employeeId?: string;
  fullName?: string;
  isActive?: boolean;
  jobTitle?: string | null;
  processName?: string | null;
  zoneName?: string | null;
  municipality?: string | null;
  /** Ausentes cuando el rol no debe ver valores monetarios (SUPERVISOR/CORDINADOR). */
  monthlySalary?: number | null;
  payrollFactor?: number | null;
}

export interface ManualEmployeeOption {
  employeeId: string;
  documentNumber: string;
  fullName: string;
  isActive: boolean;
  jobTitle?: string | null;
  processName?: string | null;
  zoneName?: string | null;
  municipality?: string | null;
  monthlySalary?: number | null;
  payrollFactor?: number | null;
}

export interface ManualDraftResult {
  readOnly: boolean;
  year: number | null;
  month: number | null;
  rows: Record<string, unknown>[];
  updatedAt: string | null;
  owner: { id: string; name: string; email: string } | null;
}

export interface ManualDraftViewableOwner {
  id: string;
  name: string;
  email: string;
  hasDraft: boolean;
  draftUpdatedAt: string | null;
  draftYear: number | null;
  draftMonth: number | null;
}

export interface ManualEntryPayload {
  documentNumber: string;
  workDate: string;
  startTime: string;
  endTime: string;
  hoursRd: number;
  hoursRn: number;
  hoursTsd: number;
  hoursTsn: number;
  hoursHedd: number;
  hoursHend: number;
  hoursDisponibilidad: number;
  baseMunicipality?: string;
  commissionMunicipality?: string;
  brigadeCode?: string;
  systemName?: string;
  itinerary?: string;
  caseRef?: string;
  workRef?: string;
  ticketRef?: string;
  consigna?: string;
  attachmentRef?: string;
  operationalNote?: string;
}

export interface OvertimeEntry {
  id: string;
  entryCode: string;
  employeeFullName: string;
  employeeDocumentNumber: string;
  employeeId: string;
  workDate: string;
  status: string;
  pdfPlantillaId?: string | null;
  pdfPlantilla?: { id: string; plantillaCode: string; entryCount: number } | null;
  /** Ausente cuando el rol no debe ver valores monetarios (SUPERVISOR/CORDINADOR). */
  amountTotal?: number;
  validationResult: string;
  importBatch?: { batchCode: string };
}

/** Registro con todos los campos para vista planilla / detalle. */
export interface OvertimeEntryRow extends OvertimeEntry {
  entryNumber?: number;
  excelRowNumber?: number | null;
  batchRowNumber?: number | null;
  genderSnapshot?: string | null;
  startTime?: string | null;
  endTime?: string | null;
  hoursRd?: number;
  hoursRn?: number;
  hoursTsd?: number;
  hoursTsn?: number;
  hoursHedd?: number;
  hoursHend?: number;
  hoursDisponibilidad?: number;
  hoursStartEndTotal?: number | null;
  hoursCategoriesTotal?: number | null;
  hoursValidatorDelta?: number | null;
  salarySnapshot?: number;
  hourlyDivisorSnapshot?: number;
  payrollFactorSnapshot?: number;
  amountRd?: number;
  amountRn?: number;
  amountTsd?: number;
  amountTsn?: number;
  amountHedd?: number;
  amountHend?: number;
  amountDisponibilidad?: number;
  amountSubtotal?: number;
  jobPositionName?: string | null;
  processName?: string | null;
  zoneName?: string | null;
  baseMunicipality?: string | null;
  commissionMunicipality?: string | null;
  brigadeCode?: string | null;
  systemName?: string | null;
  itinerary?: string | null;
  caseRef?: string | null;
  workRef?: string | null;
  ticketRef?: string | null;
  consigna?: string | null;
  attachmentRef?: string | null;
  operationalNote?: string | null;
  accountingNote?: string | null;
  validationMessages?: unknown;
  createdAt?: string;
  reviewedAt?: string | null;
  importBatch?: { batchCode: string; originalFilename?: string; registeredAt?: string };
  submittedBy?: { id: string; name: string; email: string };
  reviewedBy?: { id: string; name: string; email: string } | null;
  period?: { periodCode: string; year: number; month: number; status: string };
  correctedFromEntry?: { id: string; entryCode: string; status: string } | null;
  supersededByEntry?: { id: string; entryCode: string; status: string } | null;
}

export interface EntriesPage {
  items: OvertimeEntryRow[];
  total: number;
  page: number;
  totalPages: number;
}

export interface AccountingCatalogItem {
  id: string;
  pivotKey: string;
  jobTitle: string;
  managementUnit: string | null;
  area: string | null;
  processName: string | null;
  monthlySalary: number | string;
  payrollFactor: number | string;
  _count?: { assignments: number };
}

export interface AccountingAssignment {
  id: string;
  employeeId: string;
  catalogId: string;
  zoneName: string | null;
  municipality: string | null;
  employee: {
    id: string;
    documentNumber: string;
    firstName: string;
    lastName: string;
  };
  catalog: AccountingCatalogItem;
}

export interface AccountingImportResult {
  catalogCreated: number;
  catalogUpdated: number;
  catalogUnchanged: number;
  assignmentsCreated: number;
  assignmentsUpdated: number;
  assignmentsUnchanged: number;
  workersNotFound: { documentNumber: string; excelRowNumber: number }[];
  workersUnmatchedCatalog: { documentNumber: string; excelRowNumber: number; pivotKey: string }[];
  recalculatedEntries?: number;
}

export interface UpdateCatalogResult {
  catalog: AccountingCatalogItem;
  financialChanged: boolean;
  recalculatedEntries: number;
}

export interface RecalculatePreview {
  totalAffectedEntries: number;
  byEmployee: Array<{
    employeeId: string;
    documentNumber: string | null;
    fullName: string | null;
    entryCount: number;
    periodCodes: string[];
  }>;
}

export interface RecalculateResult {
  updatedEntries: number;
}

export interface Consolidation {
  id: string;
  employeeId: string;
  employeeFullName: string;
  employeeDocumentNumber: string;
  totalAmountTotal: number | string;
  approvedEntryCount: number;
  period: { periodCode: string };
}

export interface ClosePeriodResult {
  periodCode: string;
  status: string;
  consolidationsCreated: number;
  approvedEntries: number;
  pendingEntriesExcluded: number;
}

export interface CorrectEntryPayload {
  documentNumber?: string;
  workDate?: string;
  startTime?: string;
  endTime?: string;
  hoursRd?: number;
  hoursRn?: number;
  hoursTsd?: number;
  hoursTsn?: number;
  hoursHedd?: number;
  hoursHend?: number;
  hoursDisponibilidad?: number;
  jobPositionName?: string;
  processName?: string;
  zoneName?: string;
  baseMunicipality?: string;
  commissionMunicipality?: string;
  brigadeCode?: string;
  systemName?: string;
  itinerary?: string;
  caseRef?: string;
  workRef?: string;
  ticketRef?: string;
  consigna?: string;
  attachmentRef?: string;
  operationalNote?: string;
  accountingNote: string;
}

export interface TsDayPrintRow {
  workDate: string;
  consigna: string;
  commissionMunicipality: string;
  startTime: string;
  endTime: string;
  hoursDisponibilidad: number;
  hoursTsd: number;
  hoursTsn: number;
  hoursHedd: number;
  hoursHend: number;
  hoursRd: number;
  hoursRn: number;
}

export interface TsDayPrintData {
  formCode: string;
  formVersion: number;
  formTitle: string;
  printedAt: string;
  zoneName: string;
  municipality: string;
  monthLabel: string;
  workDateLabel: string;
  employeeFullName: string;
  employeeDocumentNumber: string;
  processName: string;
  jobPositionName: string;
  rows: TsDayPrintRow[];
}

export interface PdfPlantillaEmployee {
  employeeId: string;
  documentNumber: string;
  fullName: string;
  entryCount: number;
}

export interface PdfPlantilla {
  id: string;
  periodId: string;
  employeeId: string;
  employeeDocumentNumber: string;
  employeeFullName: string;
  plantillaNumber: number;
  plantillaCode: string;
  dateFrom: string | null;
  dateTo: string | null;
  /** Primera y última fecha laboral que trae el PDF. */
  includedFrom?: string | null;
  includedTo?: string | null;
  entryCount: number;
  generatedAt: string;
  generatedBy: { id: string; name: string; email: string };
  period: { periodCode: string; year: number; month: number; status: string };
}

export interface PdfPlantillaEligible {
  period: { id: string; periodCode: string; year: number; month: number };
  employee: { id: string; documentNumber: string; fullName: string };
  dateFrom: string | null;
  dateTo: string | null;
  items: OvertimeEntryRow[];
  total: number;
}

export interface TsPlantillaPrintRow {
  workDate: string;
  consigna: string;
  commissionMunicipality: string;
  startTime: string;
  endTime: string;
  hoursDisponibilidad: number;
  hoursTsd: number;
  hoursTsn: number;
  hoursHedd: number;
  hoursHend: number;
  hoursRd: number;
  hoursRn: number;
  amountTotal: number;
}

export interface TsPlantillaPrintData {
  formCode: string;
  formVersion: number;
  formTitle: string;
  printedAt: string;
  plantillaId: string;
  plantillaCode: string;
  periodCode: string;
  monthLabel: string;
  dateFrom: string | null;
  dateTo: string | null;
  generatedAt: string;
  zoneName: string;
  municipality: string;
  employeeFullName: string;
  employeeDocumentNumber: string;
  processName: string;
  jobPositionName: string;
  entryCount: number;
  totalAmount: number;
  rows: TsPlantillaPrintRow[];
}
