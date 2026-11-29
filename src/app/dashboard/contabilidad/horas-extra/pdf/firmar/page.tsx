"use client";

import { Card } from "@/components";
import { useAuth } from "@/features/auth/hooks/useAuth";
import FirmarTsContainer from "@/features/contabilidad/horas-extra/components/FirmarTsContainer/FirmarTsContainer";

export default function FirmarSupervisorPage() {
  const { user } = useAuth();
  if (user && user.role !== "SUPERVISOR") {
    return <p>Esta firma es solo para el supervisor, sobre las planillas que digitó.</p>;
  }
  return (
    <Card title="Firmar tiempo suplementario">
      <FirmarTsContainer vista="supervisor" />
    </Card>
  );
}
