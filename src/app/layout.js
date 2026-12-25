import "./globals.css";
import { Suspense } from "react";
import { ThemeProvider } from "@/lib/context/ThemeContext";
import { NotificationProvider } from "@/lib/notifications";
import ToastContainer from "@/components/layout/ToastContainer";
import FlashMessage from "@/components/layout/FlashMessage";

export const metadata = {
  title: "SupportDesk",
  description: "A web application that helps IT support management",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body>
        <ThemeProvider>
          <NotificationProvider>
            {children}
            <ToastContainer />
            <Suspense fallback={null}>
              <FlashMessage />
            </Suspense>
          </NotificationProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
