import type { Metadata } from "next";
import LandingPage from "./landing-page";

export const metadata: Metadata = {
  title: "Linyo | CRM simples para equipes que vendem pelo WhatsApp",
  description:
    "Organize conversas, contatos e oportunidades em um funil visual. O CRM simples para equipes que vendem pelo WhatsApp.",
  openGraph: {
    title: "Linyo | CRM simples para equipes que vendem pelo WhatsApp",
    description: "Organize conversas, contatos e oportunidades em um funil visual.",
    locale: "pt_BR",
    type: "website",
  },
};

export default function HomePage() {
  return <LandingPage />;
}
