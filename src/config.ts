import { MarkerType, type Edge, type Node } from '@xyflow/react';

const config = {
  /** 应用名称 */
  appName: 'Micro Flow',
  /** GitHub 仓库地址 */
  repoUrl: 'https://github.com/hijack-x/micro-flow',
  /** localStorage 存储键名 */
  storageKey: 'flow_data',
  /** 最大允许添加节点数量 */
  maxNodesLimit: 200,
  /** 移动端触摸热区 / 磁吸半径 */
  touchRadius: 24,
  /** 桌面端默认重连 / 磁吸半径 */
  desktopReconnectRadius: 8,
  desktopConnectionRadius: 20,

  /** 默认初始节点 */
  initialNodes: [
    {
      id: 'n1',
      type: 'editable',
      position: { x: 300, y: 120 },
      data: { label: '节点1' },
      zIndex: 1,
    },
    {
      id: 'n2',
      type: 'editable',
      position: { x: 300, y: 280 },
      data: { label: '节点2' },
      zIndex: 2,
    },
  ] as Node[],

  /** 默认初始连线 */
  initialEdges: [
    {
      id: 'e-n1-n2',
      source: 'n1',
      sourceHandle: 'bottom',
      target: 'n2',
      targetHandle: 'top',
      type: 'editable',
      data: { pathType: 'default', arrowType: 'arrowclosed' },
      markerEnd: { type: MarkerType.ArrowClosed },
    },
  ] as Edge[],
} as const;

export default config;