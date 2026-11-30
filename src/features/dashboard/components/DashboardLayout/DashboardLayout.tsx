"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import {
  PanelLeftClose,
  PanelLeft,
  LogOut,
  Users,
  FileText,
  Bike,
  Home,
  BookOpen,
  Clock,
  IdCard,
  Timer,
  Zap,
  ClipboardList,
  Gauge,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { getLogoutUrl } from "@/lib/auth";
import { APP_TITLE } from "@/lib/branding";
import { useAuth } from "@/features/auth/hooks/useAuth";
import { EmployeeLinkBanner } from "@/features/auth/components/EmployeeLinkBanner";
import { getNavItemsForRole } from "../../constants/nav";
import {
  isExternoDashboardPathAllowed,
  isExternoRole,
} from "@/features/formularios/lib/externoAccess";
import styles from "./DashboardLayout.module.scss";

const ICON_MAP = {
  Home,
  PanelLeftClose,
  PanelLeft,
  LogOut,
  Users,
  FileText,
  Bike,
  BookOpen,
  Clock,
  IdCard,
  Timer,
  Zap,
  ClipboardList,
  Gauge,
} as const;

export interface DashboardLayoutProps {
  children: React.ReactNode;
  title?: string;
}

export default function DashboardLayout({
  children,
  title = APP_TITLE,
}: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, refetch } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const isExterno = isExternoRole(user?.role);
  const needsEmployeeLink = user && !user.employeeLinked && !isExterno;
  const navItems = getNavItemsForRole(user?.role, user?.employee?.workProcess);

  useEffect(() => {
    if (!isExterno || !pathname) return;
    if (!isExternoDashboardPathAllowed(pathname)) {
      router.replace("/dashboard/flujos");
    }
  }, [isExterno, pathname, router]);

  return (
    <div className={styles.wrapper}>
      <header className={styles.header}>
        <div className={styles.headerLeft}>
          <Link
            href={isExterno ? "/dashboard/flujos" : "/dashboard"}
            className={styles.brandLink}
            aria-label="Inicio"
          >
            <BrandLogo width={32} className={styles.brandLogo} />
          </Link>
          <h1 className={styles.title}>{title}</h1>
        </div>

        <div className={styles.headerRight}>
          {user && (
            <>
              <div className={styles.userInfo}>
                {user.picture && (
                  <Image
                    src={user.picture}
                    alt=""
                    width={32}
                    height={32}
                    className={styles.avatar}
                  />
                )}
                <span className={styles.userName}>{user.name}</span>
              </div>
              <a
                href={getLogoutUrl()}
                className={styles.logoutLink}
                aria-label="Cerrar sesión"
              >
                <LogOut size={22} aria-hidden />
              </a>
            </>
          )}
        </div>
      </header>

      <div className={styles.body}>
        <aside
          className={`${styles.sidebar} ${sidebarCollapsed ? styles.sidebarCollapsed : ""}`}
          aria-label="Navegación principal"
        >
          <button
            type="button"
            className={styles.collapseBtn}
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            aria-expanded={!sidebarCollapsed}
            aria-label={sidebarCollapsed ? "Expandir menú" : "Colapsar menú"}
          >
            {sidebarCollapsed ? (
              <PanelLeft size={22} aria-hidden />
            ) : (
              <PanelLeftClose size={22} aria-hidden />
            )}
          </button>
          <nav className={styles.sidebarNav}>
            {navItems.map((item) => {
              const Icon = ICON_MAP[item.icon as keyof typeof ICON_MAP] ?? Home;
              const isActive =
                pathname === item.path || pathname.startsWith(`${item.path}/`);
              return (
                <Link
                  key={item.path + item.label}
                  href={item.path}
                  className={`${styles.sidebarLink} ${isActive ? styles.sidebarLinkActive : ""}`}
                  title={item.label}
                >
                  <Icon size={22} aria-hidden />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main className={styles.main}>
          {needsEmployeeLink ? <EmployeeLinkBanner onLinked={refetch} /> : null}
          {children}
        </main>
      </div>

      <nav
        className={styles.bottomNav}
        aria-label="Navegación móvil"
        role="navigation"
      >
        {navItems.map((item) => {
          const Icon = ICON_MAP[item.icon as keyof typeof ICON_MAP] ?? Home;
          const isActive =
            pathname === item.path || pathname.startsWith(`${item.path}/`);
          return (
            <Link
              key={item.path + item.label}
              href={item.path}
              className={`${styles.bottomNavLink} ${isActive ? styles.bottomNavLinkActive : ""}`}
              title={item.label}
            >
              <Icon size={24} aria-hidden />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
