import { WAIT_KEY, parseWait } from '@app/shared/utils/wait-config';
import { Item } from '../../domain/models/item';
import { IOnceExecutor } from '../../domain/entities/node-executor';
export class WaitExecutor implements IOnceExecutor {
  readonly key = WAIT_KEY;
  readonly runMode = 'once';
  parseConfig = parseWait;
  execute({ items }: { items: Item[] }) {
    return Promise.resolve(
      items.map(({ json }, pairedItem) => ({ json, pairedItem })),
    );
  }
}
