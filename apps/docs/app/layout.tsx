import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Linyo CRM Docs",
  description: "Documentação do Linyo CRM",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
