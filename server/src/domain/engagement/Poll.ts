import { ConflictError, DomainError } from '../shared/errors.js';

export interface PollOption {
  id: number;
  text: string;
  votes: number;
}

export interface PollProps {
  id: number;
  question: string;
  isMultiple: boolean;
  closesAt: string | null;
  createdAt: string;
  options: PollOption[];
}

export class Poll {
  constructor(readonly props: PollProps) {}

  isOpenAt(now: Date): boolean {
    return this.props.closesAt === null || new Date(this.props.closesAt) > now;
  }

  /** Перевіряє голос і повертає варіанти, які треба записати. */
  accept(optionIds: number[], alreadyVoted: boolean, now: Date): number[] {
    if (!this.isOpenAt(now)) throw new ConflictError('Голосування вже завершено');
    if (alreadyVoted) throw new ConflictError('Ви вже проголосували в цьому опитуванні');

    const unique = [...new Set(optionIds)];
    if (unique.length === 0) throw new DomainError('Оберіть варіант відповіді');
    if (!this.props.isMultiple && unique.length > 1) {
      throw new DomainError('У цьому опитуванні можна обрати лише один варіант');
    }
    if (unique.some((id) => !this.props.options.some((option) => option.id === id))) {
      throw new DomainError('Такого варіанта немає в опитуванні');
    }
    return unique;
  }
}
