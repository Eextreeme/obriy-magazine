import { ConflictError, NotFoundError } from '../../domain/shared/errors.js';
import type { Offer } from '../../domain/shared/types.js';
import type { EventBus } from '../events/EventBus.js';
import type { Clock, OfferRepository, PartnerRepository } from '../ports.js';

/** Акції партнерів. Після публікації про акцію дізнаються всі, хто дозволив такі сповіщення. */
export class OfferService {
  constructor(
    private readonly offers: OfferRepository,
    private readonly partners: PartnerRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  publish(id: number): Offer {
    const offer = this.offers.findById(id);
    if (!offer) throw new NotFoundError('Акцію не знайдено');
    if (offer.publishedAt) throw new ConflictError('Цю акцію вже опубліковано');
    const now = this.clock.now().toISOString();
    if (offer.validUntil <= now) throw new ConflictError('Строк акції вже минув. Змініть дату «Діє до»');

    const published = this.offers.update(id, { publishedAt: now });
    this.events.publish({
      type: 'offer.published',
      offerId: id,
      title: offer.title,
      partnerName: this.partners.findById(offer.partnerId)?.name ?? '',
      promoCode: offer.promoCode,
    });
    return published;
  }
}
