import type { Response } from 'express';
import type { RealtimeGateway } from '../../application/ports.js';
import type { LiveConnections } from '../../presentation/http/ports.js';

/** Server-Sent Events: тримає відкриті з'єднання й миттєво надсилає сповіщення у вкладки читача. */
export class SseHub implements RealtimeGateway, LiveConnections {
  private readonly connections = new Map<number, Set<Response>>();

  connect(userId: number, response: Response): void {
    response.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    response.write(': connected\n\n');

    const group = this.connections.get(userId) ?? new Set();
    group.add(response);
    this.connections.set(userId, group);

    const heartbeat = setInterval(() => response.write(': ping\n\n'), 25_000);
    response.on('close', () => {
      clearInterval(heartbeat);
      group.delete(response);
      if (group.size === 0) this.connections.delete(userId);
    });
  }

  send(userId: number, event: string, data: unknown): void {
    for (const response of this.connections.get(userId) ?? []) {
      response.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  }
}
