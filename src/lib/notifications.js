"use client";

import React from "react";

// =========================================
// NOTIFICATION TYPES
// =========================================

export const NOTIFICATION_TYPES = {
  success: "success",
  error: "error",
  warning: "warning",
  info: "info",
};

// =========================================
// NOTIFICATION CONTEXT
// =========================================

const NotificationContext = React.createContext(null);

// =========================================
// NOTIFICATION PROVIDER
// =========================================

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = React.useState([]);

  const showNotification = React.useCallback((options) => {
    const id = `notification-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const entry = {
      id,
      timestamp: Date.now(),
      ...options,
    };

    setNotifications((prev) => [...prev, entry]);

    // Auto-remove after duration
    const duration = options.duration ?? 5000;
    setTimeout(() => {
      setNotifications((prev) => prev.filter((n) => n.id !== id));
    }, duration);

    return id;
  }, []);

  const dismissNotification = React.useCallback((id) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const dismissAllNotifications = React.useCallback(() => {
    setNotifications([]);
  }, []);

  const value = {
    notifications,
    showNotification,
    dismissNotification,
    dismissAllNotifications,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
}

// =========================================
// HOOK
// =========================================

export function useNotifications() {
  const context = React.useContext(NotificationContext);
  if (!context) {
    // Return no-op implementation for use outside provider (e.g., tests)
    return {
      notifications: [],
      showNotification: () => null,
      dismissNotification: () => null,
      dismissAllNotifications: () => null,
    };
  }
  return context;
}

// =========================================
// CONVENIENCE FUNCTIONS (for use in event handlers)
// =========================================

// These are exported for use inside components that have access to the hook
export function showSuccess(message, _options = {}) {
  // This is a placeholder - actual usage should be through the hook
  console.warn("showSuccess should be called through useNotifications hook");
  return null;
}

export function showError(message, _options = {}) {
  console.warn("showError should be called through useNotifications hook");
  return null;
}

export function showWarning(message, _options = {}) {
  console.warn("showWarning should be called through useNotifications hook");
  return null;
}

export function showInfo(message, _options = {}) {
  console.warn("showInfo should be called through useNotifications hook");
  return null;
}
