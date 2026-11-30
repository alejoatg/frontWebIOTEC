"use client";

import { Card } from "@/components";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { canAccessLecturas } from "@/features/dashboard/constants/nav";
import { CargaRutas, LecturasNav } from "@/features/lecturas";
import styles from "../page.module.scss";

export default function CargaRutasPage() {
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
      <Card title="Carga de rutas">
        {user?.role === "ADMIN" ? (
          <CargaRutas />
        ) : (
          <p>Solo el administrador puede cargar el padrón de rutas.</p>
        )}
      </Card>
    </div>
  );
}
