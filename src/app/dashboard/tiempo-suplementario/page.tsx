"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card } from "@/components";
import { useAuth } from "@/features/auth/hooks/useAuth";
import FirmarTsContainer from "@/features/contabilidad/horas-extra/components/FirmarTsContainer/FirmarTsContainer";

export default function TiempoSuplementarioFirmaPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;
    if (user && user.role !== "TECNICO") {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  if (loading || user?.role !== "TECNICO") return null;

  return (
    <Card title="Tiempo suplementario">
      <FirmarTsContainer vista="trabajador" />
    </Card>
  );
}
