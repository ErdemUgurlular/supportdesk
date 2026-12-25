"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import NavLink from "./NavLink";

import LogoutButton from "@/components/layout/LogoutButton";
import ThemeToggle from "./ThemeToggle";

import styles from "./MainNavigation.module.css";

export default function MainNavigationClient({ user, links }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  // Close menu when clicking outside
  useEffect(() => {
    if (!isMenuOpen) return;

    function handleClickOutside(event) {
      const clickedDropdown = dropdownRef.current?.contains(event.target);
      const clickedButton = buttonRef.current?.contains(event.target);

      if (!clickedDropdown && !clickedButton) {
        setIsMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isMenuOpen]);

  // Close menu on Escape key
  useEffect(() => {
    if (!isMenuOpen) return;

    function handleKeyDown(event) {
      if (event.key === "Escape") {
        setIsMenuOpen(false);
        buttonRef.current?.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isMenuOpen]);

  return (
    <header className={styles.header}>
      <div className={styles.navigationContainer}>
        <Link href="/" className={styles.logo} aria-label="SupportDesk Home">
          <span className={styles.logoIcon} aria-hidden="true">
            S
          </span>
          <span>SupportDesk</span>
        </Link>

        {/* Desktop Navigation */}
        <nav className={styles.desktopNav} aria-label="Main navigation">
          <ul className={styles.navigationList}>
            {links.map((link) => (
              <li key={link.href}>
                <NavLink href={link.href}>{link.label}</NavLink>
              </li>
            ))}

            {user && (
              <>
                <li>
                  <ThemeToggle />
                </li>
                <li>
                  <LogoutButton className={styles.logoutButton} />
                </li>
              </>
            )}
          </ul>
        </nav>

        {/* Hamburger Menu Button - Mobile Only */}
        <button
          ref={buttonRef}
          className={styles.menuButton}
          onClick={() => setIsMenuOpen((prev) => !prev)}
          aria-expanded={isMenuOpen}
          aria-controls="navigation-menu"
          aria-label={
            isMenuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          type="button"
        >
          <span className={styles.menuIcon} aria-hidden="true">
            {isMenuOpen ? (
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6L6 18M6 6l12 12" />
              </svg>
            ) : (
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M3 12h18M3 6h18M3 18h18" />
              </svg>
            )}
          </span>
          <span className={styles.menuLabel}>Menu</span>
        </button>

        {/* Mobile Navigation Dropdown */}
        <div
          ref={dropdownRef}
          id="navigation-menu"
          className={`${styles.mobileNav} ${isMenuOpen ? styles.navOpen : ""}`}
          aria-label="Mobile navigation"
        >
          <ul className={styles.navigationList}>
            {links.map((link) => (
              <li key={link.href}>
                <NavLink href={link.href} onClick={() => setIsMenuOpen(false)}>
                  {link.label}
                </NavLink>
              </li>
            ))}

            {user && (
              <>
                <li>
                  <ThemeToggle />
                </li>
                <li>
                  <LogoutButton
                    className={styles.logoutButton}
                    onClick={() => setIsMenuOpen(false)}
                  />
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </header>
  );
}
