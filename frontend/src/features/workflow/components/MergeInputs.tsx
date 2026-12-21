import { Handle, Position } from '@xyflow/react';

export function MergeInputs({ editable = true }: { editable?: boolean }) {
  return (
    <>
      {(['left', 'right'] as const).map((port) => (
        <Handle
          key={port}
          id={port}
          type="target"
          position={Position.Left}
          isConnectable={editable}
          style={{ top: port === 'left' ? '27%' : '73%' }}
          className="!size-3 !border-2 !border-white !bg-violet-600"
        >
          <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rounded bg-white/95 px-1 text-[11px] font-semibold text-violet-800">
            {port === 'left' ? 'Trái' : 'Phải'}
          </span>
        </Handle>
      ))}
    </>
  );
}
