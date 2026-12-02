import { API_URL } from "@/lib/api";

const BASE = `${API_URL}/api/lecturas`;

async function readError(response: Response, fallback: string): Promise<string> {
  const body = await response.json().catch(() => ({}));
  const msg = (body as { message?: string | string[] }).message;
  if (Array.isArray(msg)) return msg.join(", ");
  if (typeof msg === "string" && msg) return msg;
  return fallback;
}

async function getJson<T>(path: string): Promise<T> {
  const response = await fetch(`${BASE}${path}`, { credentials: "include" });
  if (!response.ok) throw new Error(await readError(response, "No se pudo consultar lecturas"));
  return response.json();
}

export interface LecturaLector {
  id: string;
  codigo: string;
  nombre: string | null;
  cedula?: string | null;
}

export interface LecturaNovedad {
  codigo: number;
  nombre: string;
  exigeLectura: boolean;
  esOtro: boolean;
}

export interface CatalogosLecturas {
  novedades: LecturaNovedad[];
  tipos: { codigo: string; nombre: string }[];
  zonas: string[];
  lectores: LecturaLector[];
}

export interface RutaLista {
  id: string;
  routId: string;
  zona: string | null;
  puntos: number;
  defaultLector: LecturaLector | null;
  programacion: { id: string; lector: LecturaLector } | null;
}

export interface SeguimientoRuta {
  id: string;
  routId: string;
  zona: string | null;
  lector: LecturaLector | null;
  total: number;
  leidas: number;
  porcentaje: number;
}

export interface CapturaDetalle {
  id: string;
  lectura: number | null;
  novedadCodigo: number | null;
  novedadNombre: string | null;
  novedadOtro: string | null;
  fotoUrl: string | null;
  motivo?: string | null;
  corregidoPor?: string | null;
  correctedAt: string | null;
  syncedAt: string | null;
}

export interface VisitaDetalle {
  medidor: string;
  nombreUsuario: string;
  direccion: string;
  municipio: string;
  zona: string;
  area: string;
  consecutivo: string | null;
  puntos: {
    id: string;
    idProducto?: string;
    idCliente?: string;
    tipoCodigo: string;
    tipoNombre: string;
    captura: CapturaDetalle | null;
  }[];
}

export interface LecturaManualItem {
  id: string;
  medidor: string;
  tipoCodigo: string;
  tipoNombre: string;
  lectura: number | null;
  novedadCodigo: number | null;
  novedadNombre: string | null;
  novedadOtro: string | null;
  fotoUrl: string | null;
  lector: LecturaLector | null;
}

export function fetchManuales(fecha: string, lectorId?: string) {
  const query = new URLSearchParams({ fecha });
  if (lectorId) query.set("lectorId", lectorId);
  return getJson<{ fecha: string; items: LecturaManualItem[] }>(`/manuales?${query.toString()}`);
}

export function fetchCatalogos() {
  return getJson<CatalogosLecturas>("/catalogos");
}

export async function fetchTodasLasRutas(params: { fecha: string; zona?: string }) {
  const pageSize = 1000;
  const first = await fetchRutas({ ...params, page: 1, pageSize });
  const rutas = [...first.rutas];
  const pages = Math.ceil(first.total / pageSize);
  for (let page = 2; page <= pages; page += 1) {
    const next = await fetchRutas({ ...params, page, pageSize });
    rutas.push(...next.rutas);
  }
  return { total: first.total, rutas };
}

export function fetchRutas(params: { fecha: string; zona?: string; routId?: string; page?: number; pageSize?: number }) {
  const query = new URLSearchParams({
    fecha: params.fecha,
    page: String(params.page ?? 1),
    pageSize: String(params.pageSize ?? 40),
  });
  if (params.zona) query.set("zona", params.zona);
  if (params.routId) query.set("routId", params.routId);
  return getJson<{ total: number; rutas: RutaLista[] }>(`/rutas?${query.toString()}`);
}

export interface AvanceRuta {
  id: string;
  fecha: string | null;
  routId: string;
  zona: string | null;
  lector: LecturaLector | null;
  total: number;
  leidas: number;
  porcentaje: number;
  estado: string;
}

export function fetchAvance(params: {
  zona?: string;
  routId?: string;
  lectorId?: string;
  estado?: string;
  page?: number;
}) {
  const query = new URLSearchParams({
    page: String(params.page ?? 1),
    pageSize: "40",
    estado: params.estado || "con_avance",
  });
  if (params.zona) query.set("zona", params.zona);
  if (params.routId) query.set("routId", params.routId);
  if (params.lectorId) query.set("lectorId", params.lectorId);
  return getJson<{ total: number; rutas: AvanceRuta[] }>(`/avance?${query.toString()}`);
}

export function exportLecturasUrl(params: { zona?: string; routId?: string; lectorId?: string }) {
  const query = new URLSearchParams();
  if (params.zona) query.set("zona", params.zona);
  if (params.routId) query.set("routId", params.routId);
  if (params.lectorId) query.set("lectorId", params.lectorId);
  const text = query.toString();
  const suffix = text ? `?${text}` : "";
  return `${BASE}/avance/lecturas/export${suffix}`;
}

export function exportAvanceUrl(params: { zona?: string; routId?: string; lectorId?: string; estado?: string }) {
  const query = new URLSearchParams({ estado: params.estado || "con_avance" });
  if (params.zona) query.set("zona", params.zona);
  if (params.routId) query.set("routId", params.routId);
  if (params.lectorId) query.set("lectorId", params.lectorId);
  return `${BASE}/avance/export?${query.toString()}`;
}

export function fetchSeguimiento(params: {
  fecha: string;
  zona?: string;
  routId?: string;
  lectorId?: string;
  page?: number;
}) {
  const query = new URLSearchParams({ fecha: params.fecha, page: String(params.page ?? 1), pageSize: "40" });
  if (params.zona) query.set("zona", params.zona);
  if (params.routId) query.set("routId", params.routId);
  if (params.lectorId) query.set("lectorId", params.lectorId);
  return getJson<{ total: number; rutas: SeguimientoRuta[] }>(`/seguimiento?${query.toString()}`);
}

export function fetchDetalle(rutaId: string, fecha: string) {
  const query = new URLSearchParams({ rutaId, fecha });
  return getJson<{
    fecha: string;
    ruta: { id: string; routId: string };
    visitas: VisitaDetalle[];
  }>(`/detalle?${query.toString()}`);
}

export async function setLectorDefecto(rutaId: string, lectorId: string | null) {
  const response = await fetch(`${BASE}/rutas/${rutaId}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lectorId }),
  });
  if (!response.ok) throw new Error(await readError(response, "No se pudo guardar el lector"));
  return response.json();
}

export async function programarRuta(fecha: string, rutaId: string, lectorId: string) {
  const response = await fetch(`${BASE}/programaciones`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ fecha, rutaId, lectorId }),
  });
  if (!response.ok) throw new Error(await readError(response, "No se pudo programar la ruta"));
  return response.json();
}

export async function quitarProgramacion(id: string) {
  const response = await fetch(`${BASE}/programaciones/${id}`, {
    method: "DELETE",
    credentials: "include",
  });
  if (!response.ok) throw new Error(await readError(response, "No se pudo quitar la programación"));
}

export async function corregirCaptura(
  id: string,
  body: { lectura: number | null; novedadCodigo: number | null; novedadOtro: string | null; motivo: string },
) {
  const response = await fetch(`${BASE}/capturas/${id}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(await readError(response, "No se pudo corregir la lectura"));
  return response.json();
}

export async function importarPadron(file: File) {
  const data = new FormData();
  data.append("file", file);
  const response = await fetch(`${BASE}/import`, { method: "POST", credentials: "include", body: data });
  if (!response.ok) throw new Error(await readError(response, "No se pudo importar el padrón"));
  return response.json() as Promise<{
    puntos: number;
    duplicadosOmitidos: number;
    rutas: number;
    lectores: number;
    empleadosVinculados: number;
  }>;
}

export function exportUrl(params: { fecha: string; zona?: string; routId?: string; lectorId?: string }) {
  const query = new URLSearchParams({ fecha: params.fecha });
  if (params.zona) query.set("zona", params.zona);
  if (params.routId) query.set("routId", params.routId);
  if (params.lectorId) query.set("lectorId", params.lectorId);
  return `${BASE}/export?${query.toString()}`;
}

export interface CicloAsignado {
  id: string;
  rutaId: string;
  routId: string;
  zona: string | null;
  lector: LecturaLector;
}

export interface DiaCalendario {
  fecha: string;
  ciclos: number;
  lectores: number;
  items: CicloAsignado[];
}

export function fetchCalendario(mes: string) {
  return getJson<{ mes: string; dias: DiaCalendario[] }>(`/calendario?mes=${mes}`);
}

export function fetchRutasDeLector(lectorId: string) {
  return getJson<{ rutas: { id: string; routId: string; puntos: number }[] }>(
    `/lectores/${lectorId}/rutas`,
  );
}
