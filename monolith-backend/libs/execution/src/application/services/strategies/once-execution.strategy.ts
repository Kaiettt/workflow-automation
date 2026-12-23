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
    const credential = await this.resolveCredential(
      executor,
      rawConfig,
      params,
    );
    const configs = this.resolveConfigs(executor, rawConfig, params);
    if (configs?.length === 0) return new Map([[MAIN_OUTPUT, []]]);

    const output = await this.executeNode(
      executor,
      rawConfig,
      params,
      credential,
      configs,
      reportProgress,
    );
    this.validateOutput(output);
    return new Map([[MAIN_OUTPUT, output]]);
  }

  private resolveCredential(
    executor: IOnceExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
  ): Promise<unknown> {
    return this.configResolver.resolveCredential(
      executor,
      rawConfig,
      params.credentialOwnerId,
    );
  }

  private resolveConfigs(
    executor: IOnceExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
  ): unknown[] | undefined {
    if (!executor.resolveEach?.(rawConfig)) return undefined;

    return params.items.map((item, index) =>
      this.resolveItemConfig(executor, rawConfig, params, item, index),
    );
  }

  private resolveItemConfig(
    executor: IOnceExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
    item: Item,
    index: number,
  ): unknown {
    return this.configResolver.resolveItemConfig(
      executor,
      rawConfig,
      params.configSchema,
      {
        runs: params.runs,
        names: params.names,
        currentItem: item,
        currentIndex: index,
        currentSources: params.inputSources,
      },
    );
  }

  private async executeNode(
    executor: IOnceExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
    credential: unknown,
    configs: unknown[] | undefined,
    reportProgress?: (progress: Record<string, unknown>) => Promise<void>,
  ): Promise<unknown> {
    const config = configs
      ? configs[0]
      : this.resolveItemConfig(
          executor,
          rawConfig,
          params,
          params.items[0] ?? { json: {} },
          0,
        );

    return executor.execute({
      config,
      ...(configs ? { configs, reportProgress } : {}),
      items: params.items,
      ...(params.inputSources?.some((source) => source.targetHandle)
        ? { inputSources: params.inputSources }
        : {}),
      credential,
    });
  }

  private validateOutput(output: unknown): asserts output is Item[] {
    if (
      !Array.isArray(output) ||
      !output.every((item) => isPlainObject(item) && isPlainObject(item.json))
    ) {
      throw new Error('Node returned an invalid list of items');
    }
  }
}
