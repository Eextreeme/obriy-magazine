import { ConflictError } from '../shared/errors.js';

export type IssueItemKind = 'article' | 'poll' | 'quiz';

export interface IssueItem {
  kind: IssueItemKind;
  refId: number;
}

export interface IssueSection {
  title: string;
  items: IssueItem[];
}

export interface IssueProps {
  id: number;
  slug: string;
  number: number;
  title: string;
  period: string;
  coverUrl: string;
  editorNote: string;
  status: 'draft' | 'released';
  releasedAt: string | null;
  createdAt: string;
  sections: IssueSection[];
}

/** Спеціальний випуск. Створюється лише через IssueBuilder або з бази. */
export class Issue {
  constructor(private props: IssueProps) {}

  get id(): number {
    return this.props.id;
  }

  get isReleased(): boolean {
    return this.props.status === 'released';
  }

  release(now: string): void {
    if (this.isReleased) throw new ConflictError('Цей випуск уже вийшов');
    this.props.status = 'released';
    this.props.releasedAt = now;
  }

  /** Замінює вміст чернетки; номер запису та дата створення лишаються. */
  replaceWith(revised: Issue): void {
    if (this.isReleased) throw new ConflictError('Випуск уже вийшов, змінити його не можна');
    const { id, createdAt } = this.props;
    this.props = { ...revised.toProps(), id, createdAt };
  }

  toProps(): IssueProps {
    return structuredClone(this.props);
  }
}
