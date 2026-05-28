import type {
  SendTextMessageParams,
  WhatsAppConnectionStatus,
  WhatsAppInstanceConnection,
  WhatsAppMessageResult,
  WhatsAppProvider,
  WhatsAppProviderStatus,
  WhatsAppQRCode,
} from "./whatsapp-provider.interface";

interface EvolutionInstanceResponse {
  instance?: {
    state?: string;
    status?: string;
    instanceName?: string;
  };
  state?: string;
  status?: string;
}

interface EvolutionQRCodeResponse {
  base64?: string;
  code?: string;
  count?: number;
  pairingCode?: string;
}

interface EvolutionMessageResponse {
  key?: {
    id?: string;
  };
  id?: string;
  [key: string]: unknown;
}

export class EvolutionWhatsAppProvider implements WhatsAppProvider {
  private readonly apiUrl: string;
  private readonly apiKey: string;

  constructor() {
    this.apiUrl = process.env.EVOLUTION_API_URL || "";
    this.apiKey = process.env.EVOLUTION_API_KEY || "";
  }

  private buildEvolutionHeaders(options: RequestInit = {}) {
    return {
      "Content-Type": "application/json",
      apikey: this.apiKey,
      ...options.headers,
    };
  }

  private async requestEvolution(endpoint: string, options: RequestInit = {}): Promise<Response> {
    if (!this.apiUrl || !this.apiKey) {
      throw new Error("Evolution API configuration is missing.");
    }

    const url = `${this.apiUrl}${endpoint}`;

    try {
      return await fetch(url, { ...options, headers: this.buildEvolutionHeaders(options) });
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }

      throw new Error("Failed to connect to Evolution API.");
    }
  }

  private async fetchEvolution<T = Record<string, unknown>>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const response = await this.requestEvolution(endpoint, options);

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Evolution API error: ${response.status} - ${errorData}`);
    }

    if (response.status === 204) {
      return {} as T;
    }

    return (await response.json()) as T;
  }

  private async configureWebhook(instanceName: string): Promise<void> {
    const webhookUrl = process.env.EVOLUTION_WEBHOOK_URL;

    if (!webhookUrl) {
      return;
    }

    await this.fetchEvolution(`/webhook/set/${encodeURIComponent(instanceName)}`, {
      method: "POST",
      body: JSON.stringify({
        webhook: {
          enabled: true,
          url: webhookUrl,
          webhookByEvents: false,
          webhookBase64: false,
          events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"],
        },
      }),
    });
  }

  private mapStatus(evolutionState: string): WhatsAppProviderStatus {
    switch (evolutionState) {
      case "open":
        return "CONNECTED";
      case "connecting":
        return "CONNECTING";
      case "close":
        return "DISCONNECTED";
      case "refused":
        return "ERROR";
      default:
        return "DISCONNECTED";
    }
  }

  async getConnectionStatus(instanceId: string): Promise<WhatsAppConnectionStatus> {
    try {
      const response = await this.fetchEvolution<EvolutionInstanceResponse>(
        `/instance/connectionState/${instanceId}`,
      );
      return {
        status: this.mapStatus(response.instance?.state || response.state || ""),
      };
    } catch {
      return { status: "ERROR" };
    }
  }

  async createOrConnectInstance(instanceName: string): Promise<WhatsAppInstanceConnection> {
    const response = await this.fetchEvolution<EvolutionInstanceResponse>("/instance/create", {
      method: "POST",
      body: JSON.stringify({
        instanceName,
        token: instanceName,
        qrcode: true,
        integration: "WHATSAPP-BAILEYS",
      }),
    });

    await this.configureWebhook(response.instance?.instanceName || instanceName);

    return {
      instanceId: response.instance?.instanceName || instanceName,
      status: this.mapStatus(response.instance?.status || "connecting"),
    };
  }

  async getQRCode(instanceId: string): Promise<WhatsAppQRCode> {
    const response = await this.fetchEvolution<EvolutionQRCodeResponse>(
      `/instance/connect/${instanceId}`,
    );

    return {
      qrCode: response.base64 || response.code || null,
      pairingCode: response.pairingCode || null,
    };
  }

  async disconnectInstance(instanceName: string): Promise<void> {
    const response = await this.requestEvolution(
      `/instance/logout/${encodeURIComponent(instanceName)}`,
      {
        method: "DELETE",
      },
    );

    if (response.status === 404) {
      return;
    }

    if (!response.ok) {
      const errorData = await response.text();
      throw new Error(`Evolution API error: ${response.status} - ${errorData}`);
    }
  }

  async sendTextMessage(params: SendTextMessageParams): Promise<WhatsAppMessageResult> {
    const response = await this.fetchEvolution<EvolutionMessageResponse>(
      `/message/sendText/${params.instanceId}`,
      {
        method: "POST",
        body: JSON.stringify({
          number: params.to,
          text: params.text,
        }),
      },
    );

    return {
      providerMessageId: response.key?.id || response.id,
      rawPayload: response as Record<string, unknown>,
    };
  }
}
