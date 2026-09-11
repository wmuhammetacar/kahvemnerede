type Listener = (data: string) => void;

class EventBus {
  private channels = new Map<string, Set<Listener>>();

  subscribe(channel: string, listener: Listener): () => void {
    if (!this.channels.has(channel)) {
      this.channels.set(channel, new Set());
    }
    this.channels.get(channel)!.add(listener);

    return () => {
      this.channels.get(channel)?.delete(listener);
      if (this.channels.get(channel)?.size === 0) {
        this.channels.delete(channel);
      }
    };
  }

  publish(channel: string, data: string) {
    const listeners = this.channels.get(channel);
    if (listeners) {
      for (const listener of listeners) {
        listener(data);
      }
    }
  }
}

export const eventBus = new EventBus();

// Per-process connection caps for SSE streams. Single-instance deployments only;
// a multi-instance deployment needs a shared store (e.g. Redis) for these limits.
const connectionCounts = new Map<string, number>();

function acquireConnection(key: string, max: number): boolean {
  const current = connectionCounts.get(key) ?? 0;
  if (current >= max) return false;
  connectionCounts.set(key, current + 1);
  return true;
}

function releaseConnection(key: string) {
  const current = connectionCounts.get(key) ?? 0;
  if (current <= 1) {
    connectionCounts.delete(key);
  } else {
    connectionCounts.set(key, current - 1);
  }
}

const MAX_DISPLAY_CONNECTIONS = 20;
export function acquireDisplayConnection(branchId: string): boolean {
  return acquireConnection(`display:${branchId}`, MAX_DISPLAY_CONNECTIONS);
}
export function releaseDisplayConnection(branchId: string) {
  releaseConnection(`display:${branchId}`);
}

const MAX_ORDER_STREAMS_PER_USER = 5;
export function acquireOrderStream(userId: string): boolean {
  return acquireConnection(`orders:${userId}`, MAX_ORDER_STREAMS_PER_USER);
}
export function releaseOrderStream(userId: string) {
  releaseConnection(`orders:${userId}`);
}

const MAX_TRACK_STREAMS_PER_TOKEN = 5;
export function acquireTrackStream(token: string): boolean {
  return acquireConnection(`track:${token}`, MAX_TRACK_STREAMS_PER_TOKEN);
}
export function releaseTrackStream(token: string) {
  releaseConnection(`track:${token}`);
}
