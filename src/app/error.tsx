"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import ErrorDisplay from "@/components/layout/ErrorDisplay";

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const message = error?.message || "An unexpected error occurred.";
  let type: "error" | "warning" | "info" | "success" = "error";
  let details: string | undefined;

  if (error?.digest) {
    details = error.digest;
  }

  if (message.toLowerCase().includes("not found")) {
    type = "error";
  } else if (message.toLowerCase().includes("unauthorized")) {
    type = "error";
  } else if (message.toLowerCase().includes("timeout")) {
    type = "error";
  } else if (message.toLowerCase().includes("network")) {
    type = "error";
  } else if (message.toLowerCase().includes("xss")) {
    type = "error";
  } else if (message.toLowerCase().includes("rate limit")) {
    type = "error";
  }

  const errorInfo = {
    message,
    type,
    details,
  };

  const handleReset = () => {
    reset();
  };
  const router = useRouter();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background p-6">
      <div className="max-w-lg w-full text-center">
        <ErrorDisplay
          message={errorInfo.message}
          type={errorInfo.type}
          title="Something went wrong"
          dismissible={false}
        />
        {errorInfo.details && (
          <p className="mt-4 text-xs text-muted-foreground">
            Debug: {errorInfo.details}
          </p>
        )}
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            onClick={() => reset()}
            className="flex items-center gap-2 px-4 py-2 rounded-md border border-border bg-background hover:bg-muted text-foreground transition-colors"
          >
            Try again
          </button>
          <button
            onClick={() => {
              router.push("/login");
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-md border border-border bg-background hover:bg-muted text-foreground transition-colors"
          >
            Go to Login
          </button>
        </div>
      </div>
    </main>
  );
}
