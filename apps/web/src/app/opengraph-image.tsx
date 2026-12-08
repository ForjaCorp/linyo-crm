import { ImageResponse } from "next/og";

export const alt = "Linyo: CRM para equipes que vendem serviços pelo WhatsApp";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const colors = {
  canvas: "hsl(32 100% 98%)",
  ink: "hsl(291 63% 10%)",
  onChrome: "hsl(0 0% 94%)",
  action: "hsl(24 85% 50%)",
  inkSoft: "hsl(300 10% 40%)",
};

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: "68px",
        background: colors.canvas,
        color: colors.ink,
        fontFamily: "sans-serif",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 38, fontWeight: 700 }}
      >
        <svg aria-hidden="true" width="54" height="54" viewBox="0 0 96 96">
          <rect width="96" height="96" rx="26" fill={colors.ink} />
          <path
            d="M30 20V54C30 62.8 35.2 68 44 68H58"
            stroke={colors.onChrome}
            strokeWidth="13"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="74" cy="68" r="8" fill={colors.action} />
        </svg>
        linyo
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ fontSize: 26, color: colors.inkSoft }}>
          CRM para pequenos negócios de serviço
        </div>
        <div style={{ maxWidth: 980, fontSize: 68, fontWeight: 700, lineHeight: 1.06 }}>
          Seu time vende pelo WhatsApp. Organize cada oportunidade.
        </div>
      </div>
      <div style={{ fontSize: 24, color: colors.inkSoft }}>Conversas · Contatos · Funil</div>
    </div>,
    size,
  );
}
