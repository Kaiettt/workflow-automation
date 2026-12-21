import { NodeCategory, PrismaClient } from '@prisma/client';
import { GOOGLE_SHEET_READ_ROWS_CONFIG_SCHEMA } from './mvp-node-schemas';
export async function seedWorkflowNodes(prisma: PrismaClient) {
  const nodes = [
    {
      id: '44444444-4444-4444-4444-444444444474',
      key: 'control.wait',
      displayName: 'Chờ',
      category: NodeCategory.DATA_PROCESSING,
      icon: 'clock',
      color: '#B45309',
      description:
        'Tạm dừng toàn bộ lượt chạy rồi tiếp tục với dữ liệu hiện tại.',
      configSchema: {
        type: 'object',
        'x-propertyOrder': ['mode', 'durationSeconds', 'until'],
        properties: {
          mode: {
            type: 'string',
            title: 'Cách chờ',
            enum: ['duration', 'until'],
            'x-enumLabels': {
              duration: 'Theo thời lượng',
              until: 'Đến thời điểm',
            },
            default: 'duration',
          },
          durationSeconds: {
            type: 'integer',
            title: 'Số giây (1 đến 2.592.000)',
            minimum: 1,
            maximum: 2592000,
            'x-hideWhen': { field: 'mode', in: ['until'] },
          },
          until: {
            type: 'string',
            title: 'Thời điểm có múi giờ',
            'x-placeholder': '2030-01-01T09:00:00+07:00',
            'x-hideWhen': { field: 'mode', in: ['duration'] },
          },
        },
      },
    },

    {
      id: '44444444-4444-4444-4444-444444444473',
      key: 'data.mergeByKey',
      displayName: 'Hợp nhất',
      description:
        'Ghép từng mục bên Trái với tối đa một mục bên Phải theo khóa.',
      category: NodeCategory.DATA_PROCESSING,
      icon: 'merge',
      color: '#7C3AED',
      configSchema: {
        type: 'object',
        required: ['leftKey', 'rightKey'],
        'x-propertyOrder': ['leftKey', 'rightKey', 'mode', 'outputField'],
        properties: {
          leftKey: {
            type: 'string',
            title: 'Khóa bên Trái',
            'x-placeholder': 'customerId',
          },
          rightKey: {
            type: 'string',
            title: 'Khóa bên Phải',
            'x-placeholder': 'id',
          },
          mode: {
            type: 'string',
            title: 'Cách ghép',
            enum: ['left', 'inner'],
            'x-enumLabels': {
              left: 'Giữ tất cả mục bên Trái',
              inner: 'Chỉ giữ mục khớp',
            },
            default: 'left',
          },
          outputField: {
            type: 'string',
            title: 'Trường chứa dữ liệu bên Phải',
            default: 'customer',
          },
        },
      },
    },

    {
      id: '44444444-4444-4444-4444-444444444471',
      key: 'data.splitOut',
      displayName: 'Tách mảng',
      icon: 'split',
      color: '#0891B2',
      category: NodeCategory.DATA_PROCESSING,
      description: 'Tách từng phần tử trong mảng thành một mục riêng',
      configSchema: {
        type: 'object',
        required: ['fieldPath'],
        'x-propertyOrder': ['fieldPath', 'outputField', 'keepParent'],
        properties: {
          fieldPath: {
            type: 'string',
            title: 'Đường dẫn tới mảng',
            'x-placeholder': 'products',
          },
          outputField: {
            type: 'string',
            title: 'Tên trường đầu ra',
            default: 'line',
          },
          keepParent: {
            type: 'boolean',
            title: 'Giữ các trường còn lại',
            default: true,
          },
        },
      },
    },
    {
      id: '44444444-4444-4444-4444-444444444472',
      key: 'data.removeDuplicates',
      displayName: 'Loại trùng',
      icon: 'filter',
      color: '#059669',
      category: NodeCategory.DATA_PROCESSING,
      description: 'Giữ mục đầu tiên cho mỗi khóa trong danh sách đầu vào',
      configSchema: {
        type: 'object',
        required: ['keyPaths'],
        properties: {
          keyPaths: {
            type: 'string',
            title: 'Các khóa cách nhau bằng dấu phẩy',
            'x-placeholder': 'orderId, line.lineId',
          },
        },
      },
    },
  ];
  await prisma.$transaction(async (tx) => {
    for (const { id, ...node } of nodes) {
      const data = {
        ...node,
        inputSchema: { type: 'object' },
        outputSchema: { type: 'object' },
      };
      await tx.nodeTypeDefinition.upsert({
        where: { key: node.key },
        create: { id, ...data, connectorId: null, isActive: true },
        update: data,
      });
    }
    await tx.nodeTypeDefinition.update({
      where: { key: 'integration.google_sheet.readRows' },
      data: {
        configSchema: GOOGLE_SHEET_READ_ROWS_CONFIG_SCHEMA,
        displayName: 'Google Sheets',
        description: 'Đọc, tìm, thêm hoặc cập nhật hàng trong bảng tính',
      },
    });
  });
}
if (require.main === module) {
  const prisma = new PrismaClient();
  seedWorkflowNodes(prisma)
    .then(() => console.log('Đã cập nhật 5 mục trong danh mục.'))
    .catch(() => {
      console.error('Không cập nhật được danh mục.');
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
