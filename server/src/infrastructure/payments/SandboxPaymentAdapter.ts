import type { PaymentGateway, PaymentRequest, PaymentResult } from '../../application/ports.js';
import type { BankResponse, SandboxBankApi } from './SandboxBankApi.js';

const MESSAGES: Record<BankResponse['resultCode'], string> = {
  '00': 'Оплату прийнято',
  '51': 'На картці недостатньо коштів. Спробуйте іншу картку',
  '14': 'Банк не впізнав картку. Перевірте дані або оберіть іншу картку',
};

/**
 * Патерн ADAPTER (Адаптер).
 *
 * Журнал працює з інтерфейсом PaymentGateway (копійки, succeeded: boolean), а банк очікує гривні
 * рядком і повертає коди. Адаптер перекладає запит і відповідь. Для LiqPay чи Stripe знадобиться
 * лише ще один адаптер, а SubscriptionFacade не зміниться.
 */
export class SandboxPaymentAdapter implements PaymentGateway {
  constructor(private readonly bank: SandboxBankApi) {}

  async charge({ amount, description, methodToken }: PaymentRequest): Promise<PaymentResult> {
    const response = await this.bank.executeTransaction({
      total: (amount / 100).toFixed(2),
      currency: 'UAH',
      memo: description,
      cardToken: methodToken,
    });
    return {
      succeeded: response.resultCode === '00',
      reference: response.rrn,
      message: MESSAGES[response.resultCode],
    };
  }
}
