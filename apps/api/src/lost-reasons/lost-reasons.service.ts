import { LostReason, prisma } from "@linyo/database";
import { Injectable } from "@nestjs/common";

export interface GetLostReasonsParams {
  workspaceId: string;
}

@Injectable()
export class LostReasonsService {
  async getActiveLostReasons(params: GetLostReasonsParams): Promise<LostReason[]> {
    const { workspaceId } = params;

    return await prisma.lostReason.findMany({
      where: {
        workspaceId,
        isActive: true,
      },
      orderBy: {
        position: "asc",
      },
    });
  }
}
