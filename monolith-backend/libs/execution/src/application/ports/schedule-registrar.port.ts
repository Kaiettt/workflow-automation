export interface ScheduleNodeSpec {
  id: string;
  config: Record<string, unknown>;
}

export abstract class ScheduleRegistrar {
  abstract syncWorkflowSchedules(
    workflowId: string,
    versionId: string,
    nodes: ScheduleNodeSpec[],
  ): Promise<void>;

  abstract removeWorkflowSchedules(workflowId: string): Promise<void>;
}
