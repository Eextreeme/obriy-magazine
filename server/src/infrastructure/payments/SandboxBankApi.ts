import { randomUUID } from 'node:crypto';

/**
 * Навчальний «банк». Імітує стороннє SDK зі своїми назвами, одиницями та кодами відповідей,
 * на які журнал вплинути не може. Справжніх грошей і карток тут немає.
 */

export interface BankTransaction {
  /** Сума в гривнях рядком, наприклад «149.00». */
  total: string;
  currency: 'UAH';
  memo: string;
  cardToken: string;
}

export interface BankResponse {
  /** «00» = успіх, решта = коди відмов. */
  resultCode: '00' | '51' | '14';
  rrn: string;
}

export class SandboxBankApi {
  /** Тестові токени: tok_success, tok_no_funds, будь-який інший вважається невідомою карткою. */
  async executeTransaction(transaction: BankTransaction): Promise<BankResponse> {
    await new Promise((resolve) => setTimeout(resolve, 50)); // затримка мережі
    const rrn = randomUUID().slice(0, 12).toUpperCase();
    if (transaction.cardToken === 'tok_success') return { resultCode: '00', rrn };
    if (transaction.cardToken === 'tok_no_funds') return { resultCode: '51', rrn };
    return { resultCode: '14', rrn };
  }
}
