"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/features/auth/hooks/useAuth";
import styles from "./LecturasNav.module.scss";

const LINKS = [
  { href: "/dashboard/lecturas/avance", label: "Avance de Lecturas" },
  { href: "/dashboard/lecturas/toma", label: "Seguimiento" },
  { href: "/dashboard/lecturas/detalle", label: "Detalle de ciclo" },
  { href: "/dashboard/lecturas/carga", label: "Carga de rutas", admin: true },
  { href: "/dashboard/lecturas/ciclos", label: "Carga de ciclos" },
  { href: "/dashboard/lecturas/agenda", label: "Agenda" },
];

export default function LecturasNav() {
  const pathname = usePathname();
  const { user } = useAuth();
  const links = LINKS.filter((link) => !link.admin || user?.role === "ADMIN");
  return (
    <nav className={styles.nav} aria-label="Lecturas">
      {links.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link key={link.href} href={link.href} className={active ? styles.active : styles.link}>
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
