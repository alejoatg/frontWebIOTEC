"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components";
import {
  fetchMyPdfFirmas,
  pdfPlantillaFirmasPrintPageUrl,
  signPdfFirma,
  type PdfFirmaItem,
} from "../../api/overtimeApi";
import styles from "./FirmarTsContainer.module.scss";

type Vista = "trabajador" | "supervisor";

const SLOT_LABEL: Record<Vista, string> = {
  trabajador: "Técnico",
  supervisor: "Supervisor",
};

export default function FirmarTsContainer({ vista }: { vista: Vista }) {
  const [items, setItems] = useState<Array<PdfFirmaItem & { signed: boolean }>>([]);
  const [employeeLinked, setEmployeeLinked] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<(PdfFirmaItem & { signed: boolean }) | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMyPdfFirmas(vista);
      setEmployeeLinked(data.employeeLinked);
      setItems(data.items);
    } catch (e) {
      setItems([]);
      setError(e instanceof Error ? e.message : "No se pudieron cargar las planillas");
    } finally {
      setLoading(false);
    }
  }, [vista]);

  useEffect(() => {
    void load();
  }, [load]);

  const pending = items.filter((item) => !item.signed);
  const signed = items.filter((item) => item.signed);
  const monthLabel = new Date().toLocaleDateString("es-CO", { month: "long", year: "numeric" });

  return (
    <div>
      <p className={styles.note}>
        Firma de {SLOT_LABEL[vista]} del mes en curso ({monthLabel}). Si no firma, la planilla
        oficial se sigue generando e imprimiendo igual.
      </p>
      {vista === "trabajador" && !employeeLinked && !loading && (
        <p className={styles.error}>
          Su usuario no está asociado a un trabajador. Sin esa asociación no aparecen planillas.
        </p>
      )}
      {error && <p className={styles.error}>{error}</p>}
      {loading && <p className={styles.note}>Cargando planillas…</p>}
      {!loading && (
        <>
          <Section title="Pendientes de su firma" items={pending} onSign={setSelected} />
          <Section title="Firmadas en el mes" items={signed} onSign={null} />
        </>
      )}
      {selected && (
        <SignDialog
          vista={vista}
          item={selected}
          onClose={() => setSelected(null)}
          onSigned={() => {
            setSelected(null);
            void load();
          }}
        />
      )}
    </div>
  );
}

function Section({
  title,
  items,
  onSign,
}: {
  title: string;
  items: Array<PdfFirmaItem & { signed: boolean }>;
  onSign: ((item: PdfFirmaItem & { signed: boolean }) => void) | null;
}) {
  return (
    <section className={styles.section}>
      <h3>{title}</h3>
      {items.length === 0 ? (
        <p className={styles.note}>Ninguna</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>Código</th>
              <th>Trabajador</th>
              <th>Cédula</th>
              <th>Registros</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>{item.plantillaCode}</td>
                <td>{item.employeeFullName}</td>
                <td>{item.employeeDocumentNumber}</td>
                <td>{item.entryCount}</td>
                <td className={styles.actions}>
                  {onSign && (
                    <Button type="button" size="sm" onClick={() => onSign(item)}>
                      Firmar
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      window.open(pdfPlantillaFirmasPrintPageUrl(item.id), "_blank", "noopener,noreferrer")
                    }
                  >
                    Documento
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}

function SignDialog({
  vista,
  item,
  onClose,
  onSigned,
}: {
  vista: Vista;
  item: PdfFirmaItem;
  onClose: () => void;
  onSigned: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function point(event: React.PointerEvent<HTMLCanvasElement>) {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * canvas.width) / rect.width,
      y: ((event.clientY - rect.top) * canvas.height) / rect.height,
    };
  }

  async function save() {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    setError(null);
    try {
      await signPdfFirma(item.id, { vista, imagePng: canvas.toDataURL("image/png") });
      onSigned();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo guardar la firma");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.backdrop} onClick={onClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        <h3>Firmar como {SLOT_LABEL[vista]}</h3>
        <p className={styles.note}>
          {item.plantillaCode} · {item.employeeFullName} · {item.employeeDocumentNumber}
        </p>
        {error && <p className={styles.error}>{error}</p>}
        <canvas
          ref={canvasRef}
          width={520}
          height={140}
          className={styles.pad}
          onPointerDown={(event) => {
            const canvas = canvasRef.current;
            const pos = point(event);
            if (!canvas || !pos) return;
            const ctx = canvas.getContext("2d");
            if (!ctx) return;
            drawing.current = true;
            canvas.setPointerCapture(event.pointerId);
            ctx.strokeStyle = "#111827";
            ctx.lineWidth = 2;
            ctx.lineCap = "round";
            ctx.beginPath();
            ctx.moveTo(pos.x, pos.y);
          }}
          onPointerMove={(event) => {
            if (!drawing.current) return;
            const pos = point(event);
            const ctx = canvasRef.current?.getContext("2d");
            if (!pos || !ctx) return;
            ctx.lineTo(pos.x, pos.y);
            ctx.stroke();
          }}
          onPointerUp={() => {
            drawing.current = false;
          }}
        />
        <div className={styles.actions}>
          <Button type="button" variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="button" disabled={saving} onClick={() => void save()}>
            {saving ? "Guardando…" : "Guardar firma"}
          </Button>
        </div>
      </div>
    </div>
  );
}
