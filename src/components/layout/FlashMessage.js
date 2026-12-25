"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useNotifications } from "@/lib/notifications";

export default function FlashMessage() {
  // Hooks must be called before any conditional return
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showNotification } = useNotifications();

  useEffect(() => {
    const flashType = searchParams.get("flash");
    const flashMessage = searchParams.get("message");

    if (flashType && flashMessage) {
      showNotification({
        type: flashType,
        message: flashMessage,
      });

      // Clear the flash params from URL without triggering navigation
      const params = new URLSearchParams(searchParams.toString());
      params.delete("flash");
      params.delete("message");

      const newUrl = `${window.location.pathname}${
        params.toString() ? `?${params.toString()}` : ""
      }`;

      router.replace(newUrl, { scroll: false });
    }
  }, [router, searchParams, showNotification]);

  return null;
}
