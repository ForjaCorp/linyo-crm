import type { Metadata } from "next";
import LandingPage from "./landing-page";

export const metadata: Metadata = {
  title: "CRM para equipes que vendem serviços pelo WhatsApp | Linyo",
  description:
    "Organize conversas, contatos e oportunidades do seu time em um CRM com inbox compartilhada e funil visual.",
  alternates: { canonical: "https://app.linyo.forjacorp.com/" },
  openGraph: {
    title: "CRM para equipes que vendem serviços pelo WhatsApp | Linyo",
    description:
      "Organize conversas, contatos e oportunidades do seu time em um CRM com inbox compartilhada e funil visual.",
    locale: "pt_BR",
    type: "website",
    url: "https://app.linyo.forjacorp.com/",
    siteName: "Linyo",
  },
  twitter: {
    card: "summary_large_image",
    title: "CRM para equipes que vendem serviços pelo WhatsApp | Linyo",
    description:
      "Organize conversas, contatos e oportunidades do seu time em um CRM com inbox compartilhada e funil visual.",
    images: ["/opengraph-image"],
  },
};

export default function HomePage() {
  return <LandingPage />;
}
