"use client";

import { useState, useCallback } from "react";
import { useKeyboardShortcuts } from "@/lib/hooks/useKeyboardShortcuts";
import KeyboardShortcutsHelp from "./KeyboardShortcutsHelp";

export default function KeyboardShortcutsProvider({ children, role }) {
  const [isHelpOpen, setIsHelpOpen] = useState(false);

  const showHelp = useCallback(() => {
    setIsHelpOpen(true);
  }, []);

  const closeHelp = useCallback(() => setIsHelpOpen(false), []);
  const shortcuts = useKeyboardShortcuts(showHelp, role, isHelpOpen);

  return (
    <>
      {children}
      <KeyboardShortcutsHelp
        isOpen={isHelpOpen}
        onClose={closeHelp}
        shortcuts={shortcuts}
      />
    </>
  );
}
