"use client";

import { Toaster } from "sonner";

// Top-centre on purpose: the bottom-right corner belongs to Tara.
export function AppToaster() {
  return (
    <Toaster
      position="top-center"
      offset={88}
      mobileOffset={{ top: 80, left: 16, right: 16 }}
      toastOptions={{
        style: {
          background: "var(--color-panel)",
          color: "var(--color-text)",
          border: "1px solid var(--color-border)",
          borderRadius: "1rem",
          fontFamily: "var(--font-sans)",
          fontSize: "0.875rem",
        },
        classNames: { description: "!text-muted" },
        actionButtonStyle: {
          background: "var(--color-action)",
          color: "var(--color-on-action)",
          borderRadius: "9999px",
          fontWeight: 700,
          height: "2rem",
          padding: "0 0.875rem",
        },
      }}
    />
  );
}
