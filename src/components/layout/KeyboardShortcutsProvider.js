"use client";

import { useState, useCallback } from "react";
import { useKeyboardShortcuts } from "@/lib/hooks/useKeyboardShortcuts";
import KeyboardShortcutsHelp from "./KeyboardShortcutsHelp";

export default function KeyboardShortcutsProvider({ children, isAdmin = false }) {
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const showHelp = useCallback(() => {
    setIsHelpOpen(true);
  }, []);

  const shortcuts = useKeyboardShortcuts(showHelp, isAdmin);

  return (
    <>
      {children}
      <KeyboardShortcutsHelp
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
        shortcuts={shortcuts}
      />
    </>
  );
}
