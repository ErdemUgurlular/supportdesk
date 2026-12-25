"use client";

import { useState, useRef, useEffect } from "react";
import {
  useTheme,
  getThemeLabel,
  getThemeIcon,
} from "@/lib/context/ThemeContext";

import styles from "./ThemeToggle.module.css";

export default function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const buttonRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setIsOpen(false);
      buttonRef.current?.focus();
    }
  };

  const options = [
    { value: "system", label: "System", description: "Match OS setting" },
    { value: "light", label: "Light", description: "Always light mode" },
    { value: "dark", label: "Dark", description: "Always dark mode" },
  ];

  return (
    <div
      className={styles.dropdown}
      ref={dropdownRef}
      onKeyDown={handleKeyDown}
    >
      <button
        ref={buttonRef}
        className={styles.button}
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={`Current theme: ${getThemeLabel(theme)}. Click to change.`}
        type="button"
      >
        <span className={styles.icon} aria-hidden="true">
          {getThemeIcon(theme)}
        </span>
        <span className={styles.label}>{getThemeLabel(theme)}</span>
        <svg
          className={styles.chevron}
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>

      {isOpen && (
        <div className={styles.menu} role="listbox" aria-label="Select theme">
          {options.map((option) => (
            <button
              key={option.value}
              className={`${styles.option} ${theme === option.value ? styles.active : ""}`}
              onClick={() => {
                setTheme(option.value);
                setIsOpen(false);
              }}
              role="option"
              aria-selected={theme === option.value}
              type="button"
            >
              <span className={styles.optionIcon} aria-hidden="true">
                {getThemeIcon(option.value)}
              </span>
              <div className={styles.optionContent}>
                <span className={styles.optionLabel}>{option.label}</span>
                <span className={styles.optionDescription}>
                  {option.description}
                </span>
              </div>
              {theme === option.value && (
                <svg
                  className={styles.check}
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
