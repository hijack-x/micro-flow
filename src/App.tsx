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
  ConnectionMode,
  type Node,
  type Edge,
  type Connection,
  type ReactFlowProps
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import './index.css';

import {
  CustomConnectionLine,
  ReconnectingContext,
} from './CustomConnectionLine';
import { EditableNode } from './EditableNode';
import { EditableEdge } from './EditableEdge';
import { ContextMenu, useCanvasContextMenu } from './ContextMenu';
import { GithubBadge } from './GithubBadge';
import { decodeFlowFromParam } from './shareCodec';
import { HelpButton } from './HelpModal';
import { config } from './config';

import { useSelectAll } from './useSelectAll';

// 画布快捷键控制器（不渲染任何 DOM）
function FlowShortcuts() {
  useSelectAll();
  return null;
}

const nodeTypes = { editable: EditableNode };
const edgeTypes = { editable: EditableEdge };

function loadLocalStorageFlow(itemKey:string): { nodes: Node[]; edges: Edge[] } {
  try {
    const raw = localStorage.getItem(itemKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        return { nodes: parsed.nodes, edges: parsed.edges };
      }
    }
  } catch (err) {
    console.error('读取 localStorage 流程图失败:', err);
  }
  return { nodes: config.initialNodes, edges: config.initialEdges };
}

function FlowCanvas() {
  const localData = useMemo(() => loadLocalStorageFlow(config.storageKey), []);
  const [nodes, setNodes, onNodesChange] = useNodesState(localData.nodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(localData.edges);
  const { fitView } = useReactFlow();

  const { menu, closeMenu, onPaneContextMenu, touchHandlers } = useCanvasContextMenu();
  const [reconnectingEdge, setReconnectingEdge] = useState<Edge | null>(null);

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
      localStorage.setItem(config.storageKey, JSON.stringify(serializedData));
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

  // 拖动结束时触发：取消被拖动节点的选中状态
  const onNodeDragStop: NonNullable<ReactFlowProps['onNodeDragStop']> = useCallback(
    (_event, draggedNode, draggedNodes) => {
      const draggedIds = new Set(draggedNodes.map((n) => n.id));
      draggedIds.add(draggedNode.id);

      setNodes((nds) =>
        nds.map((node) =>
          draggedIds.has(node.id) ? { ...node, selected: false } : node
        )
      );
    },
    [setNodes]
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
		  onNodeDragStop={onNodeDragStop}
          onConnect={onConnect}
          onReconnect={onReconnect}
          onReconnectStart={onReconnectStart}
          onReconnectEnd={onReconnectEnd}
          reconnectRadius={config.reconnectRadius}
          connectionRadius={config.connectionRadius}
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
          <FlowShortcuts />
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
        <GithubBadge href={config.repoUrl} />
      </div>

      <ContextMenu
        menu={menu}
        onClose={closeMenu}
        storageKey={config.storageKey}
        maxNodesLimit={config.maxNodesLimit}
        initialNodes={config.initialNodes}
        initialEdges={config.initialEdges}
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
