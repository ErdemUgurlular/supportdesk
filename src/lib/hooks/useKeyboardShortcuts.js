"use client";

import { useEffect, useMemo } from "react";
import { usePathname } from "next/navigation";

export function useKeyboardShortcuts(onShowHelp, isAdmin = false) {
  const pathname = usePathname();

  const shortcuts = useMemo(() => {
    const base = [
      { keys: ["g", "d"], description: "Go to Dashboard", href: "/dashboard" },
      { keys: ["?"], description: "Show keyboard shortcuts", action: onShowHelp },
    ];

    // Dashboard with admin access - show admin shortcuts
    if (pathname === "/dashboard" && isAdmin) {
      return [
        ...base,
        { keys: ["g", "t"], description: "Go to My Tickets", href: "/tickets" },
        { keys: ["g", "n"], description: "Create new ticket", href: "/tickets/new" },
        { keys: ["g", "a"], description: "Go to Admin Dashboard", href: "/admin/tickets" },
        { keys: ["g", "u"], description: "Manage Users", href: "/admin/users" },
        { keys: ["g", "r"], description: "View Reports", href: "/admin/reports" },
      ];
    }

    if (pathname.startsWith("/tickets") || pathname === "/dashboard") {
      return [
        ...base,
        { keys: ["g", "t"], description: "Go to My Tickets", href: "/tickets" },
        { keys: ["g", "n"], description: "Create new ticket", href: "/tickets/new" },
      ];
    }

    if (pathname.startsWith("/assigned-tickets")) {
      return [
        ...base,
        { keys: ["g", "t"], description: "Go to Assigned Tickets", href: "/assigned-tickets" },
      ];
    }

    if (pathname.startsWith("/admin")) {
      return [
        ...base,
        { keys: ["g", "a"], description: "Go to Admin Dashboard", href: "/admin/tickets" },
        { keys: ["g", "u"], description: "Manage Users", href: "/admin/users" },
        { keys: ["g", "r"], description: "View Reports", href: "/admin/reports" },
      ];
    }

    return base;
  }, [pathname, onShowHelp, isAdmin]);

  useEffect(() => {
    const keyBuffer = [];
    const BUFFER_TIMEOUT = 1000;

    function handleKeyDown(event) {
      // Ignore if typing in input/textarea/select
      const target = event.target;
      const isInput = target.tagName === "INPUT" || 
                      target.tagName === "TEXTAREA" || 
                      target.tagName === "SELECT" ||
                      target.isContentEditable;
      
      if (isInput) return;

      // Handle single key shortcuts - support both "?" (Shift+/) and "/" 
      if ((event.key === "?" || event.key === "/") && !event.metaKey && !event.ctrlKey) {
        event.preventDefault();
        onShowHelp();
        return;
      }

      // Handle sequence shortcuts (g + key)
      if (event.key.length === 1 && !event.metaKey && !event.ctrlKey && !event.altKey) {
        keyBuffer.push(event.key.toLowerCase());
        
        // Check for matches
        for (const shortcut of shortcuts) {
          if (shortcut.keys.length === keyBuffer.length &&
              shortcut.keys.every((k, i) => k === keyBuffer[i])) {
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
        const hasPrefix = shortcuts.some(s => 
          s.keys.length > keyBuffer.length &&
          s.keys.slice(0, keyBuffer.length).every((k, i) => k === keyBuffer[i])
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
  }, [shortcuts, onShowHelp]);

  return shortcuts;
}

export function formatShortcut(keys) {
  return keys.map(k => k.toUpperCase()).join(" + ");
}
