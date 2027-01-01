import { PubSub } from 'graphql-subscriptions';

const pubSub = new PubSub();
const pending = new Map<number, NodeJS.Timeout>();
const GROUP_MS = 1000;

const topic = (userId: number) => `monitors:${userId}`;

export const subscribeToUser = (userId: number) => pubSub.asyncIterableIterator(topic(userId));

/** Tells the user's open dashboards to update. Checks that finish close together are sent as one update. */
export function announceChange(userId: number): void {
  if (pending.has(userId)) {
    return;
  }
  const timer = setTimeout(() => {
    pending.delete(userId);
    void pubSub.publish(topic(userId), { userId });
  }, GROUP_MS);
  timer.unref();
  pending.set(userId, timer);
}
