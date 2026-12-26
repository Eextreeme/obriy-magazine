/** Базова помилка предметної області: HTTP-шар перетворює її на відповідь із кодом status. */
export class DomainError extends Error {
  constructor(
    message: string,
    readonly status: number = 400,
    readonly code: string = 'bad_request',
  ) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends DomainError {
  constructor(message = 'Запис не знайдено') {
    super(message, 404, 'not_found');
  }
}

export class UnauthorizedError extends DomainError {
  constructor(message = 'Увійдіть, щоб продовжити') {
    super(message, 401, 'unauthorized');
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'Недостатньо прав для цієї дії') {
    super(message, 403, 'forbidden');
  }
}

export class ConflictError extends DomainError {
  constructor(message: string) {
    super(message, 409, 'conflict');
  }
}

export class PaymentDeclinedError extends DomainError {
  constructor(message: string) {
    super(message, 402, 'payment_declined');
  }
}

export class ValidationError extends DomainError {
  constructor(
    message: string,
    /** Шлях до поля, наприклад content.1.text. */
    readonly field: string,
  ) {
    super(message, 422, 'validation_error');
  }
}
