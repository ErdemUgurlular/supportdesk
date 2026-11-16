import "./globals.css";

export const metadata = {
  title: "SupportDesk",
  description: "A web application that helps IT support management",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
