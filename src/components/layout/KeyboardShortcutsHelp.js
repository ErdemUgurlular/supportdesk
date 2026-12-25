"use client";

import { useEffect, useRef } from "react";
import { formatShortcut } from "@/lib/hooks/useKeyboardShortcuts";

import styles from "./KeyboardShortcutsHelp.module.css";

export default function KeyboardShortcutsHelp({ isOpen, onClose, shortcuts }) {
  const dialog = useRef(null);
  useEffect(() => {
    if (!isOpen) return;
    const el = dialog.current;
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    if (el.showModal) el.showModal();
    else el.open = true;
    document.body.style.overflow = "hidden";
    const close = el.querySelector("button");
    close.focus();
    function keydown(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
      if (event.key === "Tab") {
        const targets = el.querySelectorAll(
          "button:not([disabled]),[href],[tabindex='0']",
        );
        const first = targets[0],
          last = targets[targets.length - 1];
        if (
          event.shiftKey
            ? document.activeElement === first
            : document.activeElement === last
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }
    document.addEventListener("keydown", keydown);
    return () => {
      document.removeEventListener("keydown", keydown);
      el.close?.();
      document.body.style.overflow = overflow;
      previous?.focus();
    };
  }, [isOpen, onClose]);
  if (!isOpen) return null;

  const groupedShortcuts = shortcuts.reduce((acc, shortcut) => {
    const group = shortcut.href ? "Navigation" : "Actions";
    if (!acc[group]) acc[group] = [];
    acc[group].push(shortcut);
    return acc;
  }, {});

  return (
    <dialog
      ref={dialog}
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

        <div
          className={styles.content}
          tabIndex={0}
          role="region"
          aria-label="Shortcut list"
        >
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
    </dialog>
  );
}
