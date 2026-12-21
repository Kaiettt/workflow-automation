import { Injectable } from '@nestjs/common';
import { IOnceExecutor } from '../../../domain/entities/node-executor';
import { MAIN_OUTPUT } from '../../../domain/entities/workflow-execution.entity';
import { isPlainObject, Item } from '../../../domain/models/item';
import { NodeConfigResolver } from '../node-config-resolver';
import { NodeRunParams } from '../node-runner';

@Injectable()
export class OnceExecutionStrategy {
  constructor(private readonly configResolver: NodeConfigResolver) {}

  async execute(
    executor: IOnceExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
    reportProgress?: (progress: Record<string, unknown>) => Promise<void>,
  ): Promise<Map<string, Item[]>> {
    const secret = await this.configResolver.resolveCredential(
      executor,
      rawConfig,
      params.credentialOwnerId,
    );
    const resolve = (currentItem: Item, currentIndex: number) =>
      this.configResolver.resolveItemConfig(
        executor,
        rawConfig,
        params.configSchema,
        {
          runs: params.runs,
          names: params.names,
          currentItem,
          currentIndex,
          currentSources: params.inputSources,
        },
      );
    const configs = executor.resolveEach?.(rawConfig)
      ? params.items.map(resolve)
      : undefined;
    if (configs?.length === 0) return new Map([[MAIN_OUTPUT, []]]);
    const config = configs
      ? configs[0]
      : resolve(params.items[0] ?? { json: {} }, 0);
    const output = await executor.execute({
      config,
      ...(configs ? { configs, reportProgress } : {}),
      items: params.items,
      ...(params.inputSources?.some((source) => source.targetHandle)
        ? { inputSources: params.inputSources }
        : {}),
      credential: secret,
    });

    if (
      !Array.isArray(output) ||
      !output.every((item) => isPlainObject(item) && isPlainObject(item.json))
    ) {
      throw new Error('Node returned an invalid list of items');
    }

    return new Map([[MAIN_OUTPUT, output]]);
  }
}
