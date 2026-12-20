export abstract class RedisReadinessPort {
  abstract ping(): Promise<void>;
}
