"use client";

import { useEffect, useCallback } from "react";
import { formatShortcut } from "@/lib/hooks/useKeyboardShortcuts";

import styles from "./KeyboardShortcutsHelp.module.css";

export default function KeyboardShortcutsHelp({ isOpen, onClose, shortcuts }) {
  const handleKeyDown = useCallback(
    (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    },
    [onClose],
  );

  useEffect(() => {
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "";
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen) return null;

  const groupedShortcuts = shortcuts.reduce((acc, shortcut) => {
    const group = shortcut.href ? "Navigation" : "Actions";
    if (!acc[group]) acc[group] = [];
    acc[group].push(shortcut);
    return acc;
  }, {});

  return (
    <div
      className={styles.overlay}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
    >
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <header className={styles.header}>
          <h2 id="shortcuts-title" className={styles.title}>
            Keyboard Shortcuts
          </h2>
          <button
            className={styles.closeButton}
            onClick={onClose}
            aria-label="Close shortcuts help"
            type="button"
          >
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
          </button>
        </header>

        <div className={styles.content}>
          {Object.entries(groupedShortcuts).map(([group, items]) => (
            <section key={group} className={styles.group}>
              <h3 className={styles.groupTitle}>{group}</h3>
              <ul className={styles.list}>
                {items.map((shortcut, index) => (
                  <li key={index} className={styles.item}>
                    <kbd className={styles.key}>
                      {formatShortcut(shortcut.keys)}
                    </kbd>
                    <span className={styles.description}>
                      {shortcut.description}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <footer className={styles.footer}>
          <p className={styles.hint}>
            Press <kbd>?</kbd> or <kbd>/</kbd> to open this help
          </p>
        </footer>
      </div>
    </div>
  );
}
