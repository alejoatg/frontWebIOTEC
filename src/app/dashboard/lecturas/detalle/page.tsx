"use client";

import { Suspense } from "react";
import { Card } from "@/components";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { canAccessLecturas } from "@/features/dashboard/constants/nav";
import { DetalleCiclo, LecturasNav } from "@/features/lecturas";
import styles from "../page.module.scss";

export default function DetalleCicloPage() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!canAccessLecturas(user?.role, user?.employee?.workProcess)) {
    return (
      <Card title="Lecturas">
        <p>No tiene permiso para este módulo.</p>
      </Card>
    );
  }
  return (
    <div className={styles.page}>
      <LecturasNav />
      <Card title="Detalle de ciclo">
        <Suspense fallback={<p>Cargando…</p>}>
          <DetalleCiclo />
        </Suspense>
      </Card>
    </div>
  );
}
