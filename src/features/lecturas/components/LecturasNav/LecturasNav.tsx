"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import styles from "./LecturasNav.module.scss";

const LINKS = [
  { href: "/dashboard/lecturas/toma", label: "Toma de lecturas" },
  { href: "/dashboard/lecturas/ciclos", label: "Configuración de ciclos" },
];

export default function LecturasNav() {
  const pathname = usePathname();
  return (
    <nav className={styles.nav} aria-label="Lecturas">
      {LINKS.map((link) => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <Link
            key={link.href}
            href={link.href}
            className={active ? styles.active : styles.link}
          >
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}
