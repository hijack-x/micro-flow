import React from 'react';
import { createPortal } from 'react-dom';
import {
  Handle,
  Position,
  NodeToolbar,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getStraightPath,
  getSmoothStepPath,
  useReactFlow,
  useViewport,
  useOnSelectionChange,
  type NodeProps,
  type EdgeProps,
  type Edge,
  type ConnectionLineComponentProps,
} from '@xyflow/react';

// 监听当前画布总选中元素数量，仅当总选中数 === 1 且自身被选中时返回 true
function useIsSingleSelected(selected?: boolean) {
  const [totalSelected, setTotalSelected] = React.useState(0);

  useOnSelectionChange({
    onChange: React.useCallback(({ nodes, edges }) => {
      setTotalSelected(nodes.length + edges.length);
    }, []),
  });

  return Boolean(selected) && totalSelected <= 1;
}

// 公共辅助函数：根据节点内部 handleBounds，精确计算锚点外边缘中点坐标
function getHandleEdgePoint(
  node: any,
  handle: any,
  position: Position,
  fallbackX: number,
  fallbackY: number
): [number, number] {
  if (!node || !handle) {
    return [fallbackX, fallbackY];
  }

  const absPos = node.internals?.positionAbsolute ?? node.position;
  const allHandles = [
    ...(node.internals?.handleBounds?.source ?? []),
    ...(node.internals?.handleBounds?.target ?? []),
  ];
  const matched = allHandles.find((h) => h.id === handle.id) ?? handle;

  const hX = absPos.x + matched.x;
  const hY = absPos.y + matched.y;

  switch (position) {
    case Position.Top:
      return [hX + matched.width / 2, hY];
    case Position.Bottom:
      return [hX + matched.width / 2, hY + matched.height];
    case Position.Left:
      return [hX, hY + matched.height / 2];
    case Position.Right:
      return [hX + matched.width, hY + matched.height / 2];
    default:
      return [fallbackX, fallbackY];
  }
}


// ================= 自定义节点 =================
export function EditableNode({ id, data, selected }: NodeProps) {
  const { setNodes, deleteElements } = useReactFlow();

  const isSingleSelected = useIsSingleSelected(selected);

  const updateLabel = (newLabel: string) => {
    setNodes((nds) =>
      nds.map((n) => (n.id === id ? { ...n, data: { ...n.data, label: newLabel } } : n))
    );
  };

  const handleStyle: React.CSSProperties = {
    width: 5,
    height: 5,
    minWidth: 5,
    minHeight: 5,
    background: '#2563eb',
    border: '1px solid #fff',
  };

  return (
    <div
      style={{
        boxSizing: 'border-box',
        width: 140,
        padding: '10px 14px',
        borderRadius: '6px',
        background: '#fff',
        border: selected ? '1px solid #f50' : '1px solid #1a192b',
        fontSize: '13px',
        lineHeight: '1.45',
        textAlign: 'center',
      }}
    >
      <NodeToolbar isVisible={isSingleSelected} position={Position.Top} offset={14}>
        <div className="rf-floating-popover nodrag nopan">
          <div className="rf-popover-header">
            <span>编辑节点</span>
            <span
              className="rf-hint rf-delete-btn"
              onClick={() => deleteElements({ nodes: [{ id }] })}
              title="点击删除此节点"
            >
              点击删除
            </span>
          </div>
          <div className="rf-popover-row" style={{ alignItems: 'flex-start' }}>
            <label style={{ marginTop: '4px' }}>文本:</label>
            <textarea
              rows={3}
              maxLength={100}
              value={String(data.label || '')}
              onChange={(e) => updateLabel(e.target.value)}
              placeholder="输入内容，支持回车换行"
              style={{ textAlign: 'center' }}
            />
          </div>
        </div>
      </NodeToolbar>

      <Handle id="top" type="source" position={Position.Top} style={handleStyle} />
      <Handle id="right" type="source" position={Position.Right} style={handleStyle} />
      <Handle id="bottom" type="source" position={Position.Bottom} style={handleStyle} />
      <Handle id="left" type="source" position={Position.Left} style={handleStyle} />

      <div style={{ wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>
        {String(data.label || '')}
      </div>
    </div>
  );
}

// 辅助函数：根据锚点方向，将线条端点向外退让 offset 像素，给箭头留出物理空间
function offsetPointByPosition(
  x: number,
  y: number,
  position: Position,
  offset: number
): [number, number] {
  switch (position) {
    case Position.Top:
      return [x, y - offset];
    case Position.Bottom:
      return [x, y + offset];
    case Position.Left:
      return [x - offset, y];
    case Position.Right:
      return [x + offset, y];
    default:
      return [x, y];
  }
}

// 统一的箭头物理尺寸（markerWidth=6, viewBox=10x10 且三角画满到 x=10 -> 实际长度精准等于 6px）
const ARROW_LENGTH = 6;

// 新增：用于安全传递当前正在重连的连线状态，避免内联组件导致 React Flow 重复挂载预览线
export const ReconnectingContext = React.createContext<Edge | null>(null);

// ================= 拖拽拉线与重连预览线（同源坐标读取，零偏差） =================
export function CustomConnectionLine({
  fromX,
  fromY,
  fromPosition,
  fromNode,
  fromHandle,
  toX,
  toY,
  toPosition,
  toNode,
  toHandle,
}: ConnectionLineComponentProps) {
  const reconnectingEdge = React.useContext(ReconnectingContext);

  const arrowType = reconnectingEdge
    ? (reconnectingEdge.data?.arrowType as string) ?? 'arrowclosed'
    : 'arrowclosed';
  const pathType = reconnectingEdge
    ? (reconnectingEdge.data?.pathType as string) || 'default'
    : 'default';

  const origHasStartArrow = arrowType === 'both';
  const origHasEndArrow = arrowType === 'arrowclosed' || arrowType === 'both';

  // 判断预览线的固定端是否为原连线的起点
  let isFromOriginalSource = true;
  if (reconnectingEdge && fromNode) {
    const sameNodeAsSource = fromNode.id === reconnectingEdge.source;
    const sameHandleAsSource =
      (fromHandle?.id || null) === (reconnectingEdge.sourceHandle || null);
    isFromOriginalSource = sameNodeAsSource && sameHandleAsSource;
  }

  const showFromArrow = isFromOriginalSource ? origHasStartArrow : origHasEndArrow;
  const showToArrow = isFromOriginalSource ? origHasEndArrow : origHasStartArrow;

  // 判断当前磁吸到的目标锚点是否就是起始锚点本身
  const isSameAnchor =
    Boolean(fromNode && toNode && fromNode.id === toNode.id) &&
    (fromHandle?.id || null) === (toHandle?.id || null);

  // 如果是起始锚点自身，忽略其磁吸状态
  const effectiveToHandle = isSameAnchor ? null : toHandle;


  // 1. 计算固定端（from 端）的精确坐标与箭头退让
  const [finalSourceX, finalSourceY] = getHandleEdgePoint(
    fromNode,
    fromHandle,
    fromPosition,
    fromX,
    fromY
  );
  const [adjFromX, adjFromY] = showFromArrow
    ? offsetPointByPosition(finalSourceX, finalSourceY, fromPosition, ARROW_LENGTH)
    : [finalSourceX, finalSourceY];

  // 2. 计算目标端（to 端）的精确坐标与箭头退让
  const [finalTargetX, finalTargetY] = effectiveToHandle
    ? getHandleEdgePoint(toNode, effectiveToHandle, toPosition, toX, toY)
    : [toX, toY];

  const [adjToX, adjToY] =
    showToArrow && effectiveToHandle
      ? offsetPointByPosition(finalTargetX, finalTargetY, toPosition, ARROW_LENGTH)
      : [finalTargetX, finalTargetY];

  // 手指刚按下或停留在起始锚点极近范围内（< 6px）时隐藏预览线
  const dist = Math.hypot(adjToX - adjFromX, adjToY - adjFromY);
  if (dist < 6) {
    return null;
  }


  let edgePath = '';
  if (pathType === 'straight') {
    [edgePath] = getStraightPath({
      sourceX: adjFromX,
      sourceY: adjFromY,
      targetX: adjToX,
      targetY: adjToY,
    });
  } else if (pathType === 'step') {
    [edgePath] = getSmoothStepPath({
      sourceX: adjFromX,
      sourceY: adjFromY,
      sourcePosition: fromPosition,
      targetX: adjToX,
      targetY: adjToY,
      targetPosition: toPosition,
      borderRadius: 0,
    });
  } else if (pathType === 'smoothstep') {
    [edgePath] = getSmoothStepPath({
      sourceX: adjFromX,
      sourceY: adjFromY,
      sourcePosition: fromPosition,
      targetX: adjToX,
      targetY: adjToY,
      targetPosition: toPosition,
    });
  } else {
    [edgePath] = getBezierPath({
      sourceX: adjFromX,
      sourceY: adjFromY,
      sourcePosition: fromPosition,
      targetX: adjToX,
      targetY: adjToY,
      targetPosition: toPosition,
      curvature: 0.25,
    });
  }

  return (
    <g>
      <defs>
        <marker
          id="preview-arrow-end"
          viewBox="0 0 10 10"
          refX={effectiveToHandle ? '0' : '9'}
          refY="5"
          markerWidth={ARROW_LENGTH}
          markerHeight={ARROW_LENGTH}
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#f50" />
        </marker>
        <marker
          id="preview-arrow-start"
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth={ARROW_LENGTH}
          markerHeight={ARROW_LENGTH}
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#f50" />
        </marker>
      </defs>
      <path
        fill="none"
        stroke="#f50"
        strokeWidth={1.5}
        d={edgePath}
        markerStart={showFromArrow ? 'url(#preview-arrow-start)' : undefined}
        markerEnd={showToArrow ? 'url(#preview-arrow-end)' : undefined}
      />
    </g>
  );
}

// ================= 自定义连线（锚点 <- 箭头 <- 线 零缝隙物理衔接） =================
export function EditableEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  style = {},
  markerEnd,
  markerStart,
  selected,
  animated,
  data,
}: EdgeProps) {
  const { setEdges, deleteElements } = useReactFlow();
  const isTouchDevice = React.useMemo(
    () => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches,
    []
  );
  const { x: panX, y: panY, zoom } = useViewport();
  const labelRef = React.useRef<HTMLDivElement | null>(null);
  const [labelHeight, setLabelHeight] = React.useState(0);

  const pathType = (data?.pathType as string) || 'default';
  const label = (data?.label as string) || '';

  const currentArrow =
    (data?.arrowType as string) ||
    (markerStart && markerEnd
      ? 'both'
      : markerEnd === undefined && data?.arrowType === 'none'
      ? 'none'
      : 'arrowclosed');

  React.useLayoutEffect(() => {
    if (label && labelRef.current) {
      setLabelHeight(labelRef.current.offsetHeight);
    } else {
      setLabelHeight(0);
    }
  }, [label, selected]);

  const hasStartArrow = currentArrow === 'both';
  const hasEndArrow = currentArrow === 'arrowclosed' || currentArrow === 'both';

  const [adjSourceX, adjSourceY] = hasStartArrow
    ? offsetPointByPosition(sourceX, sourceY, sourcePosition, ARROW_LENGTH)
    : [sourceX, sourceY];

  const [adjTargetX, adjTargetY] = hasEndArrow
    ? offsetPointByPosition(targetX, targetY, targetPosition, ARROW_LENGTH)
    : [targetX, targetY];

  let edgePath = '';
  let labelX = 0;
  let labelY = 0;

  if (pathType === 'straight') {
    [edgePath, labelX, labelY] = getStraightPath({
      sourceX: adjSourceX,
      sourceY: adjSourceY,
      targetX: adjTargetX,
      targetY: adjTargetY,
    });
  } else if (pathType === 'step') {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX: adjSourceX,
      sourceY: adjSourceY,
      sourcePosition,
      targetX: adjTargetX,
      targetY: adjTargetY,
      targetPosition,
      borderRadius: 0,
    });
  } else if (pathType === 'smoothstep') {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX: adjSourceX,
      sourceY: adjSourceY,
      sourcePosition,
      targetX: adjTargetX,
      targetY: adjTargetY,
      targetPosition,
    });
  } else {
    [edgePath, labelX, labelY] = getBezierPath({
      sourceX: adjSourceX,
      sourceY: adjSourceY,
      sourcePosition,
      targetX: adjTargetX,
      targetY: adjTargetY,
      targetPosition,
      curvature: 0.25,
    });
  }

  const updateEdgeConfig = (updates: {
    label?: string;
    pathType?: string;
    arrow?: string;
    animated?: boolean;
  }) => {
    setEdges((eds) =>
      eds.map((e) => {
        if (e.id !== id) return e;
        const nextArrow = updates.arrow ?? currentArrow;
        return {
          ...e,
          animated: updates.animated ?? e.animated,
          data: {
            ...e.data,
            pathType: updates.pathType ?? pathType,
            arrowType: nextArrow,
            label: updates.label !== undefined ? updates.label : label,
          },
        };
      })
    );
  };

  const strokeColor = selected ? '#f50' : '#64748b';
  const endMarkerId = `arrow-end-${id}-${selected ? 'sel' : 'norm'}`;
  const startMarkerId = `arrow-start-${id}-${selected ? 'sel' : 'norm'}`;

  const resolvedMarkerEnd = hasEndArrow ? `url(#${endMarkerId})` : undefined;
  const resolvedMarkerStart = hasStartArrow ? `url(#${startMarkerId})` : undefined;

  const bottomOffsetPx = labelHeight / 2 + 16;
  const rfContainer = selected ? document.querySelector('.react-flow') : null;
  const screenX = labelX * zoom + panX;
  const screenY = labelY * zoom + panY;

  const isSingleSelected = useIsSingleSelected(selected);

  return (
    <>
      <defs>
        <marker
          id={endMarkerId}
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth={ARROW_LENGTH}
          markerHeight={ARROW_LENGTH}
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill={strokeColor} />
        </marker>
        <marker
          id={startMarkerId}
          viewBox="0 0 10 10"
          refX="0"
          refY="5"
          markerWidth={ARROW_LENGTH}
          markerHeight={ARROW_LENGTH}
          markerUnits="userSpaceOnUse"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill={strokeColor} />
        </marker>
      </defs>

      <BaseEdge
        path={edgePath}
        markerEnd={resolvedMarkerEnd}
        markerStart={resolvedMarkerStart}
        interactionWidth={isTouchDevice ? 36 : 20}
        style={{
          ...style,
          strokeWidth: 1.5,
          stroke: strokeColor,
        }}
      />

      <EdgeLabelRenderer>
        {label && (
          <div
            ref={labelRef}
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px,${labelY}px)`,
              pointerEvents: 'all',
              backgroundColor: '#ffffff',
            }}
            className={`rf-edge-label ${selected ? 'selected' : ''}`}
          >
            {label}
          </div>
        )}
      </EdgeLabelRenderer>

      {isSingleSelected &&
        rfContainer &&
        createPortal(
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate(${screenX}px, ${screenY}px) translate(-50%, calc(-100% - ${bottomOffsetPx}px))`,
              pointerEvents: 'all',
              zIndex: 9999,
            }}
            className="rf-floating-popover nodrag nopan"
          >
            <div className="rf-popover-header">
              <span>编辑连线</span>
              <span
                className="rf-hint rf-delete-btn"
                onClick={() => deleteElements({ edges: [{ id }] })}
                title="点击删除此连线"
              >
                点击删除
              </span>
            </div>
            <div className="rf-popover-row" style={{ alignItems: 'flex-start' }}>
              <label style={{ marginTop: '4px' }}>文本:</label>
              <textarea
                rows={2}
                maxLength={100}
                value={label}
                placeholder="输入连线说明，支持回车换行"
                onChange={(e) => updateEdgeConfig({ label: e.target.value })}
                style={{ textAlign: 'center', minHeight: '42px' }}
              />
            </div>
            <div className="rf-popover-row">
              <label>样式:</label>
              <select
                value={pathType}
                onChange={(e) => updateEdgeConfig({ pathType: e.target.value })}
              >
                <option value="default">贝塞尔曲线</option>
                <option value="straight">直线</option>
                <option value="step">折线</option>
                <option value="smoothstep">平滑折线</option>
              </select>
            </div>
            <div className="rf-popover-row">
              <label>箭头:</label>
              <select
                value={currentArrow}
                onChange={(e) => updateEdgeConfig({ arrow: e.target.value })}
              >
                <option value="arrowclosed">单向实心箭头 (➔)</option>
                <option value="both">双向实心箭头 (↔)</option>
                <option value="none">无箭头 (—)</option>
              </select>
            </div>
            <div className="rf-popover-row">
              <label style={{ display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(animated)}
                  onChange={(e) => updateEdgeConfig({ animated: e.target.checked })}
                />
                流动动画
              </label>
            </div>
          </div>,
          rfContainer
        )}
    </>
  );
}
