import React, { useCallback, useEffect, useState } from 'react';
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  MiniMap,
  Panel,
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

import { EditableNode, EditableEdge, CustomConnectionLine , ReconnectingContext} from './CustomElements';
import { encodeFlowToParam, decodeFlowFromParam } from './shareCodec';
import { downloadFlowImage } from './exportImage';
import { GithubBadge } from './GithubBadge';

const STORAGE_KEY = 'flow_data';
const MAX_NODES_LIMIT = 200;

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
    data: { pathType: 'default', arrowType: 'arrowclosed' },
    markerEnd: { type: MarkerType.ArrowClosed },
  },
];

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

const [reconnectingEdge, setReconnectingEdge] = useState<Edge | null>(null);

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

  const onReconnect = useCallback(
    (oldEdge: Edge, newConnection: Connection) =>
      setEdges((eds) => {
        const updated = reconnectEdge(oldEdge, newConnection, eds);
        return updated.map((e) =>
          e.id === oldEdge.id ? { ...e, hidden: false } : e
        );
      }),
    [setEdges]
  );


  const onReconnectStart = useCallback(
    (_: React.MouseEvent, edge: Edge) => {
      setReconnectingEdge(edge);
      // 拖动端点期间临时隐藏原连线，消除旧箭头残影
      setEdges((eds) =>
        eds.map((e) => (e.id === edge.id ? { ...e, hidden: true } : e))
      );
    },
    [setEdges]
  );

  const onReconnectEnd = useCallback(
    (_: MouseEvent | TouchEvent, edge: Edge) => {
      setReconnectingEdge(null);
      setEdges((eds) =>
        eds.map((e) => (e.id === edge.id ? { ...e, hidden: false } : e))
      );
    },
    [setEdges]
  );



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
    if (nodes.length >= MAX_NODES_LIMIT) {
      alert(`最多支持添加 ${MAX_NODES_LIMIT} 个节点`);
      setMenu(null);
      return;
    }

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

  const handleExportImage = async (format: 'png' | 'svg') => {
    setMenu(null);
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
    setEdges((eds) => eds.map((e) => ({ ...e, selected: false })));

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

  // 记录移动端长按计时器与初始触摸坐标
  const longPressTimerRef = React.useRef<number | null>(null);
  const touchStartPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

    const handleTouchStartCapture = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1) {
        clearLongPress();
        return;
      }
      const target = e.target as HTMLElement;
      // 只要不是点在节点、连线、弹窗、控制栏或菜单上，全部视为画布空白处
      if (
        target.closest(
          '.react-flow__node, .react-flow__edge, .rf-floating-popover, .rf-context-menu, .react-flow__panel, .react-flow__controls, .react-flow__minimap'
        )
      ) {
        return;
      }

      const touch = e.touches[0];
      const clientX = touch.clientX;
      const clientY = touch.clientY;
      touchStartPosRef.current = { x: clientX, y: clientY };

      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        const flowPos = screenToFlowPosition({ x: clientX, y: clientY });
        setMenu({
          screenX: Math.min(clientX, window.innerWidth - 180),
          screenY: Math.min(clientY, window.innerHeight - 220),
          flowX: flowPos.x,
          flowY: flowPos.y,
        });
      }, 450);
    },
    [screenToFlowPosition, clearLongPress]
  );


  const handleTouchMove = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!touchStartPosRef.current || e.touches.length !== 1) {
        clearLongPress();
        return;
      }
      const touch = e.touches[0];
      const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
      const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
      // 手指移动超过 8px 说明用户在拖拽平移画布，取消长按菜单
      if (dx > 8 || dy > 8) {
        clearLongPress();
      }
    },
    [clearLongPress]
  );


  const isTouchDevice = React.useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    []
  );

  return (
    <div
      style={{ width: '100vw', height: '100dvh', position: 'relative', overflow: 'hidden', touchAction: 'none' }}
      onContextMenu={(e) => e.preventDefault()}
      onTouchStartCapture={handleTouchStartCapture}
      onTouchMoveCapture={handleTouchMove}
      onTouchEndCapture={clearLongPress}
      onTouchCancelCapture={clearLongPress}
    >
    <ReconnectingContext.Provider value={reconnectingEdge}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        connectionLineComponent={CustomConnectionLine}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onReconnect={onReconnect}
        onReconnectStart={onReconnectStart}
        onReconnectEnd={onReconnectEnd}
        reconnectRadius={isTouchDevice ? 24 : 8}
        connectionRadius={isTouchDevice ? 24 : 20}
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
        <Panel position="top-right" className="rf-github-badge">
          <GithubBadge href="https://github.com/hijack-x/micro-flow/" />
        </Panel>
      </ReactFlow>
    </ReconnectingContext.Provider>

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
