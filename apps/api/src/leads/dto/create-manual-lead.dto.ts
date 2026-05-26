import { SourceChannel, SourcePlatform } from "@linyo/database";

export interface CreateManualLeadDto {
  name: string;
  phone: string;
  email?: string;
  sourcePlatform: SourcePlatform;
  sourceChannel: SourceChannel;
  sourcePlatformRaw?: string;
  sourceChannelRaw?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  campaignName?: string;
  adSetName?: string;
  adName?: string;
  observation?: string;
}
