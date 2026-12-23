import { Injectable } from '@nestjs/common';
import { IPerItemExecutor } from '../../../domain/entities/node-executor';
import { MAIN_OUTPUT } from '../../../domain/entities/workflow-execution.entity';
import { isPlainObject, Item, RoutedItem } from '../../../domain/models/item';
import { NodeConfigResolver } from '../node-config-resolver';
import { ItemRunError } from '../node-execution-observer';
import { NodeRunParams } from '../node-runner';

@Injectable()
export class PerItemExecutionStrategy {
  constructor(private readonly configResolver: NodeConfigResolver) {}

  async execute(
    executor: IPerItemExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
  ): Promise<Map<string, Item[]>> {
    const outputs = this.createOutputs(params);
    if (params.items.length === 0) return outputs;

    this.validateItemLimit(executor, rawConfig, params.items.length);
    const credential = await this.configResolver.resolveCredential(
      executor,
      rawConfig,
      params.credentialOwnerId,
    );

    for (let index = 0; index < params.items.length; index += 1) {
      await this.processItem(
        executor,
        rawConfig,
        params,
        credential,
        outputs,
        index,
      );
    }
    return outputs;
  }

  private createOutputs(params: NodeRunParams): Map<string, Item[]> {
    return new Map(
      (params.outputKeys ?? [MAIN_OUTPUT]).map((key) => [key, []]),
    );
  }

  private validateItemLimit(
    executor: IPerItemExecutor,
    rawConfig: Record<string, unknown>,
    itemCount: number,
  ): void {
    const limit = executor.maxItems?.(rawConfig);
    if (limit && itemCount > limit.limit) {
      throw new Error(
        `Node received ${itemCount} items, which exceeds ${limit.reason}`,
      );
    }
  }

  private async processItem(
    executor: IPerItemExecutor,
    rawConfig: Record<string, unknown>,
    params: NodeRunParams,
    credential: unknown,
    outputs: Map<string, Item[]>,
    index: number,
  ): Promise<void> {
    try {
      const config = this.configResolver.resolveItemConfig(
        executor,
        rawConfig,
        params.configSchema,
        {
          runs: params.runs,
          names: params.names,
          currentItem: params.items[index],
          currentIndex: index,
          currentSources: params.inputSources,
        },
      );
      const result = await executor.executeItem({
        config,
        item: params.items[index],
        credential,
        context: {
          workflowId: params.workflowId,
          executionId: params.executionId,
        },
      });
      this.routeResult(result, outputs, index);
    } catch (error) {
      throw new ItemRunError(
        error instanceof Error ? error.message : 'Node execution failed',
        {
          total_items: params.items.length,
          processed: index,
          failed_at_index: index,
        },
        { cause: error },
      );
    }
  }

  private routeResult(
    result: unknown,
    outputs: Map<string, Item[]>,
    index: number,
  ): void {
    let entries: readonly unknown[] = [];
    if (result !== null && result !== undefined) {
      entries = Array.isArray(result) ? (result as unknown[]) : [result];
    }

    for (const entry of entries) {
      const routed = entry instanceof RoutedItem;
      const json = routed ? entry.json : entry;
      if (!isPlainObject(json)) {
        throw new Error('Node returned an invalid item');
      }

      const outputKey = routed ? entry.output : MAIN_OUTPUT;
      const target = outputs.get(outputKey);
      if (!target) {
        throw new Error(
          `Node returned an item for an unknown output "${outputKey}"`,
        );
      }
      target.push({ json, pairedItem: index });
    }
  }
}
