import { MarkerType, type Edge, type Node } from '@xyflow/react';

const isTouchDevice = (typeof window !== 'undefined') && window.matchMedia('(pointer: coarse)').matches;

export const config = {
  /** 应用名称 */
  appName: 'Micro Flow',

  /** GitHub 仓库地址 */
  repoUrl: 'https://github.com/hijack-x/micro-flow',

  /** localStorage 存储键名 */
  storageKey: 'flow_data',

  /** 最大允许添加节点数量 */
  maxNodesLimit: 200,

  /** 剪头长度 */
  arrowLength: 6,

  /** 拉出连线靠近目标节点锚点时的自动磁吸半径 */
  connectionRadius: isTouchDevice ? 24 : 20,

  /** 连线两端重新连接时的端点抓取热区半径 */
  reconnectRadius: isTouchDevice ? 24 : 8,

  /** 连线点击响应宽度 */
  edgeClickResponseWidth: isTouchDevice ? 36 : 20,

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
      animated: true,
      data: { pathType: 'default', arrowType: 'arrowclosed' },
      markerEnd: { type: MarkerType.ArrowClosed },
    },
  ] as Edge[],
};
