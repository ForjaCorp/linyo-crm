import { Injectable, InternalServerErrorException } from "@nestjs/common";
import {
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
}

interface EvolutionMessageResponse {
  key?: {
    id?: string;
  };
  id?: string;
  [key: string]: unknown;
}

@Injectable()
export class EvolutionWhatsAppProvider implements WhatsAppProvider {
  private readonly apiUrl: string;
  private readonly apiKey: string;

  constructor() {
    this.apiUrl = process.env.EVOLUTION_API_URL || "";
    this.apiKey = process.env.EVOLUTION_API_KEY || "";
  }

  private async fetchEvolution<T = Record<string, unknown>>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    if (!this.apiUrl || !this.apiKey) {
      throw new InternalServerErrorException("Evolution API configuration is missing.");
    }

    const url = `${this.apiUrl}${endpoint}`;

    const headers = {
      "Content-Type": "application/json",
      apikey: this.apiKey,
      ...options.headers,
    };

    try {
      const response = await fetch(url, { ...options, headers });

      if (!response.ok) {
        const errorData = await response.text();
        throw new InternalServerErrorException(
          `Evolution API error: ${response.status} - ${errorData}`,
        );
      }

      if (response.status === 204) {
        return {} as T;
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof InternalServerErrorException) {
        throw error;
      }
      throw new InternalServerErrorException(
        `Failed to connect to Evolution API: ${(error as Error).message}`,
      );
    }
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
    } catch (error) {
      return { status: "ERROR" };
    }
  }

  async createOrConnectInstance(instanceName: string): Promise<WhatsAppInstanceConnection> {
    try {
      const response = await this.fetchEvolution<EvolutionInstanceResponse>("/instance/create", {
        method: "POST",
        body: JSON.stringify({
          instanceName,
          token: instanceName,
          qrcode: true,
        }),
      });

      return {
        instanceId: response.instance?.instanceName || instanceName,
        status: this.mapStatus(response.instance?.status || "connecting"),
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to create instance: ${(error as Error).message}`,
      );
    }
  }

  async getQRCode(instanceId: string): Promise<WhatsAppQRCode> {
    try {
      const response = await this.fetchEvolution<EvolutionQRCodeResponse>(
        `/instance/connect/${instanceId}`,
      );
      return {
        base64: response.base64,
        code: response.code,
      };
    } catch (error) {
      throw new InternalServerErrorException(
        `Failed to fetch QR Code: ${(error as Error).message}`,
      );
    }
  }

  async sendTextMessage(params: SendTextMessageParams): Promise<WhatsAppMessageResult> {
    try {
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
    } catch (error) {
      throw new InternalServerErrorException(`Failed to send message: ${(error as Error).message}`);
    }
  }
}
