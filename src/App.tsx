import React, { useCallback, useEffect, useMemo, useState } from 'react';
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

import {
  EditableNode,
  EditableEdge,
  CustomConnectionLine,
  ReconnectingContext,
} from './CustomElements';
import { ContextMenu, useCanvasContextMenu } from './ContextMenu';
import { GithubBadge } from './GithubBadge';
import { decodeFlowFromParam } from './shareCodec';
import { HelpButton } from './HelpModal';

const STORAGE_KEY = 'flow_data';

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
  const localData = useMemo(() => loadLocalStorageFlow(), []);
  const [nodes, setNodes, onNodesChange] = useNodesState(localData.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(localData.edges);
  const { fitView } = useReactFlow();

  const { menu, closeMenu, onPaneContextMenu, touchHandlers } = useCanvasContextMenu();
  const [reconnectingEdge, setReconnectingEdge] = useState<Edge | null>(null);

  const isTouchDevice = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    []
  );

  // 初始化时检查 URL 查询参数 (?d=...)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const compressed = params.get('d');
    if (!compressed) return;

    decodeFlowFromParam(compressed).then((sharedFlow) => {
      if (sharedFlow) {
        setNodes(sharedFlow.nodes);
        setEdges(sharedFlow.edges);

        params.delete('d');
        const newSearch = params.toString();
        const cleanUrl = `${window.location.pathname}${newSearch ? `?${newSearch}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', cleanUrl);

        requestAnimationFrame(() => fitView({ duration: 300 }));
      }
    });
  }, [setNodes, setEdges, fitView]);

  // 自动序列化保存至 localStorage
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

  // 校验连接有效性：禁止同一节点的同一个锚点连接自己
  const isValidConnection = useCallback(
    (connection: Edge | Connection) => {
      if (
        connection.source === connection.target &&
        (connection.sourceHandle || null) === (connection.targetHandle || null)
      ) {
        return false;
      }
      return true;
    },
    []
  );

  const onConnect = useCallback(
    (params: Connection) =>
      setEdges((eds) => {
        const baseId = `e-${params.source}-${params.sourceHandle}-${params.target}-${params.targetHandle}`;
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

  const onReconnectStart = useCallback(
    (_: React.MouseEvent, edge: Edge) => {
      setReconnectingEdge(edge);
      setEdges((eds) =>
        eds.map((e) => (e.id === edge.id ? { ...e, hidden: true } : e))
      );
    },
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

  const onReconnectEnd = useCallback(
    (_: MouseEvent | TouchEvent, edge: Edge) => {
      setReconnectingEdge(null);
      setEdges((eds) =>
        eds.map((e) => (e.id === edge.id ? { ...e, hidden: false } : e))
      );
    },
    [setEdges]
  );

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
      }}
      onContextMenu={(e) => e.preventDefault()}
      {...touchHandlers}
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
          onPaneClick={closeMenu}
          connectionMode={ConnectionMode.Loose}
          isValidConnection={isValidConnection}
          deleteKeyCode={['Delete', 'Backspace']}
          elevateNodesOnSelect={false}
          elevateEdgesOnSelect={false}
          fitView
        >
          <Background />
          <Controls />
          <MiniMap />
        </ReactFlow>
      </ReconnectingContext.Provider>

      <div
        className="rf-github-badge"
        style={{
          position: 'absolute',
          top: 'calc(16px + env(safe-area-inset-top, 0px))',
          right: 'calc(16px + env(safe-area-inset-right, 0px))',
          zIndex: 1000,
          pointerEvents: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: '8px',
        }}
      >
        <HelpButton />
        <GithubBadge href="https://github.com/hijack-x/micro-flow" />
      </div>

      <ContextMenu
        menu={menu}
        onClose={closeMenu}
        storageKey={STORAGE_KEY}
        initialNodes={initialNodes}
        initialEdges={initialEdges}
      />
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
