import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  addEdge,
  reconnectEdge,
  useNodesState,
  useEdgesState,
  useReactFlow,
  MarkerType,
  ConnectionMode,
  type Node,
  type Edge,
  type Connection,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './index.css';

import { EditableNode, EditableEdge, CustomConnectionLine } from './CustomElements';
import { encodeFlowToParam, decodeFlowFromParam } from './shareCodec';
import { downloadFlowImage } from './exportImage';

const STORAGE_KEY = 'react_flow_diagram_data_v2';

const nodeTypes = { editable: EditableNode };
const edgeTypes = { editable: EditableEdge };

const initialNodes: Node[] = [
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
];

const initialEdges: Edge[] = [
  {
    id: 'e-n1-n2',
    source: 'n1',
    sourceHandle: 'bottom',
    target: 'n2',
    targetHandle: 'top',
    type: 'editable',
    data: { pathType: 'default' },
    markerEnd: { type: MarkerType.ArrowClosed },
  },
];

// 同步读取 localStorage 缓存
function loadLocalStorageFlow(): { nodes: Node[]; edges: Edge[] } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        return { nodes: parsed.nodes, edges: parsed.edges };
      }
    }
  } catch (err) {
    console.error('读取 localStorage 流程图失败:', err);
  }
  return { nodes: initialNodes, edges: initialEdges };
}

function FlowCanvas() {
  const localData = React.useMemo(() => loadLocalStorageFlow(), []);
  const [nodes, setNodes, onNodesChange] = useNodesState(localData.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(localData.edges);
  const { screenToFlowPosition, fitView } = useReactFlow();

  const [menu, setMenu] = useState<{
    screenX: number;
    screenY: number;
    flowX: number;
    flowY: number;
  } | null>(null);

// 1. 在 FlowCanvas 组件内新增状态，记录正在拖拽端点的连线属性
const [reconnectingEdge, setReconnectingEdge] = useState<{
  arrowType: string;
  pathType: string;
} | null>(null);

  // 初始化时异步检查 URL 查询参数 (?d=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const compressed = params.get('d');
    if (!compressed) return;

    decodeFlowFromParam(compressed).then((sharedFlow) => {
      if (sharedFlow) {
        setNodes(sharedFlow.nodes);
        setEdges(sharedFlow.edges);

        // 清理地址栏参数，避免后续本地编辑后刷新被旧参数覆盖
        params.delete('d');
        const newSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${newSearch ? `?${newSearch}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', cleanUrl);

        // 恢复后自动居中适配视角
        requestAnimationFrame(() => fitView({ duration: 300 }));
      }
    });
  }, [setNodes, setEdges, fitView]);

  // 每次更新自动序列化保存至 localStorage
  useEffect(() => {
    const serializedData = {
      updatedAt: new Date().toISOString(),
      nodes: nodes.map(({ id, type, position, data, zIndex }) => ({
        id,
        type,
        position: {
          x: Math.round(position.x),
          y: Math.round(position.y),
        },
        data,
        zIndex,
      })),
      edges: edges.map(
        ({
          id,
          source,
          sourceHandle,
          target,
          targetHandle,
          type,
          animated,
          data,
          markerStart,
          markerEnd,
        }) => ({
          id,
          source,
          sourceHandle,
          target,
          targetHandle,
          type,
          animated: Boolean(animated),
          data,
          markerStart,
          markerEnd,
        })
      ),
    };

    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(serializedData));
    } catch (err) {
      console.error('保存流程图到 localStorage 失败:', err);
    }
  }, [nodes, edges]);

const onConnect = useCallback(
  (params: Connection) =>
    setEdges((eds) => {
      const baseId = `e-${params.source}-${params.target}`;
      const edgeId = eds.some((e) => e.id === baseId)
        ? `${baseId}-${Date.now().toString(36)}`
        : baseId;

      return addEdge(
        {
          ...params,
          id: edgeId,
          type: 'editable',
          data: { pathType: 'default', arrowType: 'arrowclosed' },
        },
        eds
      );
    }),
  [setEdges]
);

// 2. 开始拖拽端点时：记录原连线的箭头与线型
const onReconnectStart = useCallback((_: React.MouseEvent, edge: Edge) => {
  const arrowType =
    (edge.data?.arrowType as string) ||
    (edge.markerStart && edge.markerEnd ? 'both' : edge.markerEnd ? 'arrowclosed' : 'none');
  const pathType = (edge.data?.pathType as string) || 'default';
  setReconnectingEdge({ arrowType, pathType });
}, []);

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) =>
      setEdges((eds) => {
        const updated = reconnectEdge(oldEdge, newConnection, eds);
        return updated.map((e) =>
          e.id === oldEdge.id
            ? { ...e, id: `e-${newConnection.source}-${newConnection.target}` }
            : e
        );
      }),
    [setEdges]
  );

// 3. 结束拖拽端点时：清空记录状态
const onReconnectEnd = useCallback(() => {
  setReconnectingEdge(null);
}, []);

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent | MouseEvent) => {
      event.preventDefault();
      const flowPos = screenToFlowPosition({
        x: event.clientX,
        y: event.clientY,
      });
      setMenu({
        screenX: event.clientX,
        screenY: event.clientY,
        flowX: flowPos.x,
        flowY: flowPos.y,
      });
    },
    [screenToFlowPosition]
  );

  const onPaneClick = useCallback(() => {
    setMenu(null);
  }, []);

  const handleAddNodeAtCursor = () => {
    if (!menu) return;

    setNodes((nds) => {
      let index = nds.length + 1;
      let newId = `n${index}`;
      while (nds.some((n) => n.id === newId)) {
        index++;
        newId = `n${index}`;
      }

      const maxZ = nds.reduce((max, n) => Math.max(max, n.zIndex || 1), 1);
      const cleared = nds.map((n) => ({ ...n, selected: false }));

      const newNode: Node = {
        id: newId,
        type: 'editable',
        position: { x: Math.round(menu.flowX), y: Math.round(menu.flowY) },
        data: { label: `节点${index}` },
        zIndex: maxZ + 1,
        selected: true,
      };

      return [...cleared, newNode];
    });

    setMenu(null);
  };

  // 异步压缩并复制分享链接
  const handleCopyShareUrl = async () => {
    const compressed = await encodeFlowToParam(nodes, edges);
    const url = new URL(window.location.href);
    url.searchParams.set('d', compressed);
    url.hash = '';
    const shareUrl = url.toString();
    setMenu(null);

    try {
      await navigator.clipboard.writeText(shareUrl);
      alert(`分享链接已复制到剪贴板！（总长度：${shareUrl.length} 字符）`);
    } catch {
      window.prompt('请复制以下分享链接：', shareUrl);
    }
  };

// 2. 在 FlowCanvas 组件内添加导出处理函数
const handleExportImage = async (format: 'png' | 'svg') => {
  setMenu(null);
  // 导出前取消选中态，避免把选中框和编辑气泡截进图片
  setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
  setEdges((eds) => eds.map((e) => ({ ...e, selected: false })));

  // 等待一帧 DOM 更新后执行高清截图
  requestAnimationFrame(() => {
    downloadFlowImage(nodes, format);
  });
};

  const handleResetCanvas = () => {
    localStorage.removeItem(STORAGE_KEY);
    setNodes(initialNodes);
    setEdges(initialEdges);
    setMenu(null);
  };

  return (
    <div style={{ width: '100vw', height: '100vh' }} onContextMenu={(e) => e.preventDefault()}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionLineComponent={(props) => (
          <CustomConnectionLine {...props} reconnectingEdge={reconnectingEdge} />
        )}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onReconnect={onReconnect}
        onReconnectStart={onReconnectStart}
        onReconnectEnd={onReconnectEnd}
        reconnectRadius={8}
        onPaneContextMenu={onPaneContextMenu}
        onPaneClick={onPaneClick}
        connectionMode={ConnectionMode.Loose}
        deleteKeyCode={['Delete', 'Backspace']}
        elevateNodesOnSelect={false}
        elevateEdgesOnSelect={false}
        fitView
      >
        <Background />
        <Controls />
        <MiniMap />
      </ReactFlow>

      {menu && (
        <div
          className="rf-context-menu"
          style={{ top: menu.screenY, left: menu.screenX }}
        >
          <button className="rf-context-menu-item" onClick={handleAddNodeAtCursor}>
            ➕ 在此处添加节点
          </button>
          <button className="rf-context-menu-item" onClick={handleCopyShareUrl}>
            🔗 复制分享链接
          </button>
          <button className="rf-context-menu-item" onClick={() => handleExportImage('png')}>
            🖼️ 导出高清 PNG
          </button>
          <button className="rf-context-menu-item" onClick={() => handleExportImage('svg')}>
            📐 导出矢量 SVG
          </button>
          <button className="rf-context-menu-item" onClick={handleResetCanvas}>
            🔄 重置默认画布
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ReactFlowProvider>
      <FlowCanvas />
    </ReactFlowProvider>
  );
}
