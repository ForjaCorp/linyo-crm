import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AuthProvider } from "@/context/auth-context";

const hostGrotesk = localFont({
  src: [
    {
      path: "../../public/forja-assets/fonts/host-grotesk-400.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/forja-assets/fonts/host-grotesk-600.ttf",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-host-grotesk",
});

const roboto = localFont({
  src: [
    {
      path: "../../public/forja-assets/fonts/roboto-400.ttf",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../public/forja-assets/fonts/roboto-500.ttf",
      weight: "500",
      style: "normal",
    },
  ],
  variable: "--font-roboto",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://app.linyo.forjacorp.com"),
  title: {
    default: "Linyo | CRM simples para equipes que vendem pelo WhatsApp",
    template: "%s",
  },
  description:
    "Organize conversas, contatos e oportunidades em um funil visual com o CRM simples para equipes que vendem pelo WhatsApp.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={`${hostGrotesk.variable} ${roboto.variable}`}>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
