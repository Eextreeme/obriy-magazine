import { NotFoundError } from '../../domain/shared/errors.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { CampaignRepository, Clock } from '../ports.js';
import type { AdView } from '../reading/ArticleReader.js';

/** Рекламні інтеграції партнерів: вибір банера, покази й переходи. */
export class AdService {
  constructor(
    private readonly campaigns: CampaignRepository,
    private readonly clock: Clock,
    private readonly random: () => number = Math.random,
  ) {}

  /** Випадкова чинна кампанія для рубрики або null, якщо читач має підписку. */
  pick(viewer: Viewer, categoryId: number | null): AdView | null {
    if (!viewer.seesAds) return null;
    const now = this.clock.now().toISOString();
    const running = this.campaigns.findRunning(now, categoryId);
    const campaign = running[Math.floor(this.random() * running.length)];
    if (!campaign) return null;

    this.campaigns.addEvent(campaign.id, 'impression', now);
    return {
      campaignId: campaign.id,
      partnerName: campaign.partnerName,
      title: campaign.title,
      text: campaign.text,
      imageUrl: campaign.imageUrl,
    };
  }

  /** Фіксує перехід і повертає адресу партнера. */
  click(campaignId: number): { url: string } {
    const campaign = this.campaigns.findById(campaignId);
    if (!campaign) throw new NotFoundError('Рекламну кампанію не знайдено');
    this.campaigns.addEvent(campaignId, 'click', this.clock.now().toISOString());
    return { url: campaign.linkUrl };
  }
}
