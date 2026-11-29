"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

const REFRESH_INTERVAL = 10 * 60 * 1000;

export default function SessionRefresher() {
  const router = useRouter();

  useEffect(() => {
    let refreshing = false;
    let disposed = false;

    async function refreshRequest() {
      if (disposed) {
        return;
      }

      const response = await fetch("/api/auth/refresh", {
        method: "POST",
        credentials: "same-origin",
        cache: "no-store",
      });

      if (disposed) {
        return;
      }

      if (response.status === 401) {
        router.replace("/login");
        router.refresh();
        return;
      }

      if (!response.ok) {
        throw new Error("Session refresh request failed.");
      }
    }

    async function refreshSession() {
      if (disposed || refreshing || document.visibilityState !== "visible") {
        return;
      }

      refreshing = true;

      try {
        // Coordinate refresh requests across browser tabs.
        if (navigator.locks?.request) {
          await navigator.locks.request(
            "supportdesk-session-refresh",
            refreshRequest,
          );
        } else {
          // Fallback for browsers without Web Locks support.
          await refreshRequest();
        }
      } catch (error) {
        if (!disposed) {
          console.error("Session refresh error:", error);
        }
      } finally {
        refreshing = false;
      }
    }

    refreshSession();

    const interval = window.setInterval(refreshSession, REFRESH_INTERVAL);

    document.addEventListener("visibilitychange", refreshSession);

    return () => {
      disposed = true;

      window.clearInterval(interval);

      document.removeEventListener("visibilitychange", refreshSession);
    };
  }, [router]);

  return null;
}
