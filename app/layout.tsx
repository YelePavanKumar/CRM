import "./globals.css";
import type { Metadata } from "next";
import "bootstrap/dist/css/bootstrap.min.css";
import ClientLayoutWrapper from "./components/ClientLayoutWrapper";

export const metadata: Metadata = {
  title: "Techfluent Solutions Pvt Ltd - Embedding Values",
  description: "Techfluent Solutions Pvt Ltd - Embedding Values",
  icons: {
    icon: [
      { url: "/techfluent_logo.png", type: "image/png" },
    ],
    shortcut: "/techfluent_logo.png",
    apple: "/techfluent_logo.png",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <head>
        <link rel="icon" href="/techfluent-logo.png" type="image/png" />
      </head>
      <body className="ui-compact" suppressHydrationWarning>
        <ClientLayoutWrapper>{children}</ClientLayoutWrapper>
      </body>
    </html>
  );
}
