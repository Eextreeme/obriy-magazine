import type { Poll, PollProps } from '../../domain/engagement/Poll.js';
import { NotFoundError } from '../../domain/shared/errors.js';
import type { Viewer } from '../../domain/shared/Viewer.js';
import type { Clock, PollRepository } from '../ports.js';

export interface PollView extends PollProps {
  isOpen: boolean;
  totalVotes: number;
  /** Варіанти, за які проголосував поточний читач. */
  myVotes: number[];
}

export class PollService {
  constructor(
    private readonly polls: PollRepository,
    private readonly clock: Clock,
  ) {}

  list(viewer: Viewer): PollView[] {
    return this.polls.list().map((poll) => this.toView(poll, viewer));
  }

  get(id: number, viewer: Viewer): PollView {
    return this.toView(this.require(id), viewer);
  }

  vote(id: number, optionIds: number[], viewer: Viewer & { id: number }): PollView {
    const now = this.clock.now();
    const alreadyVoted = this.polls.votesOf(id, viewer.id).length > 0;
    const accepted = this.require(id).accept(optionIds, alreadyVoted, now);
    this.polls.addVotes(id, accepted, viewer.id, now.toISOString());
    return this.get(id, viewer);
  }

  private require(id: number): Poll {
    const poll = this.polls.findById(id);
    if (!poll) throw new NotFoundError('Опитування не знайдено');
    return poll;
  }

  private toView(poll: Poll, viewer: Viewer): PollView {
    return {
      ...poll.props,
      isOpen: poll.isOpenAt(this.clock.now()),
      totalVotes: poll.props.options.reduce((sum, option) => sum + option.votes, 0),
      myVotes: viewer.id === null ? [] : this.polls.votesOf(poll.props.id, viewer.id),
    };
  }
}
