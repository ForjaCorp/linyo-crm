import { prisma } from "@linyo/database";
import { WHATSAPP_PROVIDER, type WhatsAppProvider } from "@linyo/whatsapp-provider";
import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from "@nestjs/common";

const RECONCILIATION_INTERVAL_MS = 60_000;

@Injectable()
export class WhatsappStatusReconciliationService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsappStatusReconciliationService.name);
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;

  constructor(@Inject(WHATSAPP_PROVIDER) private readonly provider: WhatsAppProvider) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.reconcile(), RECONCILIATION_INTERVAL_MS);
    this.timer.unref?.();
    void this.reconcile();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async reconcile() {
    if (this.running) return;
    this.running = true;
    try {
      let updated = 0;
      let checked = 0;
      const workspaces = await prisma.workspace.findMany({ select: { id: true } });
      for (const workspace of workspaces) {
        const accounts = await prisma.whatsAppAccount.findMany({
          where: { workspaceId: workspace.id },
          orderBy: { updatedAt: "asc" },
        });
        checked += accounts.length;
        for (const account of accounts) {
          try {
            const { status } = await this.provider.getConnectionStatus(account.evolutionInstanceId);
            const stableConnected =
              account.status === "CONNECTED" && ["CONNECTING", "DISCONNECTED"].includes(status);
            const stableDisconnected = account.status === "DISCONNECTED" && status === "CONNECTED";
            if (!stableConnected && !stableDisconnected && status !== account.status) {
              await prisma.whatsAppAccount.updateMany({
                where: { id: account.id, workspaceId: workspace.id },
                data: { status },
              });
              updated += 1;
            }
          } catch (error) {
            this.logger.warn(
              `WhatsApp status reconciliation failed for account ${account.id}: ${error instanceof Error ? error.name : "unknown error"}`,
            );
          }
        }
      }
      this.logger.log(`WhatsApp status reconciliation checked=${checked} updated=${updated}`);
    } catch (error) {
      this.logger.error(
        `WhatsApp status reconciliation failed: ${error instanceof Error ? error.name : "unknown error"}`,
      );
    } finally {
      this.running = false;
    }
  }
}
