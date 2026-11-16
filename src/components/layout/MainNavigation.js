import Link from "next/link";
import NavLink from "./NavLink";

import LogoutButton from "@/components/layout/LogoutButton";
import { getCurrentUser } from "@/lib/auth";
import { navigationItems } from "@/lib/navigation-items";

import styles from "./MainNavigation.module.css";
import { Suspense } from "react";

async function MainNavigationContent(params) {
  // Retrieve the authenticated user from the server.
  const user = await getCurrentUser();

  // Determine the navigation role.
  const role = user?.role ?? "guest";

  // Retrieve role-specific navigation links.
  const links = navigationItems[role] ?? navigationItems.guest;

  return (
    <header className={styles.header}>
      <div className={styles.navigationContainer}>
        <Link href="/" className={styles.logo}>
          <span className={styles.logoIcon}>S</span>
          <span>SupportDesk</span>
        </Link>

        <nav className={styles.navigation} aria-label="Main navigation">
          <ul className={styles.navigationList}>
            {links.map((link) => (
              <li key={link.href}>
                <NavLink href={link.href}>{link.label}</NavLink>
              </li>
            ))}

            {user && (
              <li>
                <LogoutButton className={styles.logoutButton} />
              </li>
            )}
          </ul>
        </nav>
      </div>
    </header>
  );
}

export default function MainNavigation() {
  return (
    <Suspense>
      <MainNavigationContent />
    </Suspense>
  );
}
