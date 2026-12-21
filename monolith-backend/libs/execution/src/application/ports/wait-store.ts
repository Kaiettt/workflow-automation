import type { NodeRun } from '../../domain/entities/run-state';
import type { QueuedExecutionJob } from './execution-queue.port';
export interface WaitSnapshot {
  nodeId: string;
  next: number;
  runs: NodeRun[];
  // Output names and counts reconstruct each map from the flattened run.
  groups: Array<[string, number][]>;
}
export interface ResumeClaim {
  snapshot: WaitSnapshot;
  versionId: string;
  startedAt: Date;
}
export abstract class WaitStore {
  abstract pause(
    id: string,
    versionId: string,
    when: Date,
    state: WaitSnapshot,
  ): Promise<QueuedExecutionJob>;
  abstract claim(id: string, token: string): Promise<ResumeClaim | null>;
  abstract due(): Promise<QueuedExecutionJob[]>;
  abstract cancel(id: string, ownerId: string): Promise<boolean>;
  abstract heartbeat(id: string, token: string): Promise<void>;
  abstract failClaim(id: string, token: string): Promise<void>;
}
