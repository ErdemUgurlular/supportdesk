"use client";

import { useEffect, useMemo } from "react";
import { navigationItems } from "@/lib/navigation-items";

const navigationKeys = {
  "/dashboard": "d",
  "/tickets": "t",
  "/assigned-tickets": "t",
  "/tickets/new": "n",
  "/admin/tickets": "a",
  "/admin/users": "u",
  "/admin/reports": "r",
};

export function useKeyboardShortcuts(onShowHelp, role, disabled = false) {
  const shortcuts = useMemo(() => {
    const links = navigationItems[role] ?? [];
    return [
      ...links
        .filter(({ href }) => navigationKeys[href])
        .map(({ label, href }) => ({
          keys: ["g", navigationKeys[href]],
          description: "Go to " + label,
          href,
        })),
      {
        keys: ["?"],
        description: "Show keyboard shortcuts",
        action: onShowHelp,
      },
    ];
  }, [role, onShowHelp]);

  useEffect(() => {
    if (disabled) return;
    const keyBuffer = [];
    const BUFFER_TIMEOUT = 1000;

    function handleKeyDown(event) {
      // Ignore if typing in input/textarea/select
      const target = event.target;
      const isInput =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable;

      if (isInput) return;

      // Handle single key shortcuts - support both "?" (Shift+/) and "/"
      if (
        (event.key === "?" || event.key === "/") &&
        !event.metaKey &&
        !event.ctrlKey
      ) {
        event.preventDefault();
        onShowHelp();
        return;
      }

      // Handle sequence shortcuts (g + key)
      if (
        event.key.length === 1 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey
      ) {
        keyBuffer.push(event.key.toLowerCase());

        // Check for matches
        for (const shortcut of shortcuts) {
          if (
            shortcut.keys.length === keyBuffer.length &&
            shortcut.keys.every((k, i) => k === keyBuffer[i])
          ) {
            event.preventDefault();
            keyBuffer.length = 0;

            if (shortcut.action) {
              shortcut.action();
            } else if (shortcut.href) {
              window.location.href = shortcut.href;
            }
            return;
          }
        }

        // Clear buffer if no match possible
        const hasPrefix = shortcuts.some(
          (s) =>
            s.keys.length > keyBuffer.length &&
            s.keys
              .slice(0, keyBuffer.length)
              .every((k, i) => k === keyBuffer[i]),
        );

        if (!hasPrefix) {
          keyBuffer.length = 0;
        }

        // Clear buffer after timeout
        setTimeout(() => {
          keyBuffer.length = 0;
        }, BUFFER_TIMEOUT);
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [shortcuts, onShowHelp, disabled]);

  return shortcuts;
}

export function formatShortcut(keys) {
  return keys.map((k) => k.toUpperCase()).join(" + ");
}
