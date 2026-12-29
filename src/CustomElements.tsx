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
  type NodeProps,
  type EdgeProps,
  type ConnectionLineComponentProps,
} from '@xyflow/react';

// 1. 固定宽度、高度随内容自由扩展的自定义节点
export function EditableNode({ id, data, selected }: NodeProps) {
  const { setNodes } = useReactFlow();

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
      <NodeToolbar isVisible={selected} position={Position.Top} offset={14}>
        <div className="rf-floating-popover nodrag nopan">
          <div className="rf-popover-header">
            <span>编辑节点</span>
            <span className="rf-hint">按 Delete键删除</span>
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

// 2. 拖拽拉线 & 调整锚点时的实时预览线（重连时严格继承原连线箭头与线型）
export function CustomConnectionLine({
  fromX,
  fromY,
  fromPosition,
  toX,
  toY,
  toPosition,
  reconnectingEdge,
}: ConnectionLineComponentProps & {
  reconnectingEdge?: { arrowType: string; pathType: string } | null;
}) {
  const arrowType = reconnectingEdge ? reconnectingEdge.arrowType : 'arrowclosed';
  const pathType = reconnectingEdge ? reconnectingEdge.pathType : 'default';

  let edgePath = '';
  if (pathType === 'straight') {
    [edgePath] = getStraightPath({ sourceX: fromX, sourceY: fromY, targetX: toX, targetY: toY });
  } else if (pathType === 'step') {
    [edgePath] = getSmoothStepPath({
      sourceX: fromX, sourceY: fromY, sourcePosition: fromPosition,
      targetX: toX, targetY: toY, targetPosition: toPosition, borderRadius: 0,
    });
  } else if (pathType === 'smoothstep') {
    [edgePath] = getSmoothStepPath({
      sourceX: fromX, sourceY: fromY, sourcePosition: fromPosition,
      targetX: toX, targetY: toY, targetPosition: toPosition,
    });
  } else {
    [edgePath] = getBezierPath({
      sourceX: fromX, sourceY: fromY, sourcePosition: fromPosition,
      targetX: toX, targetY: toY, targetPosition: toPosition,
    });
  }

  const markerEnd =
    arrowType === 'arrowclosed' || arrowType === 'both' ? 'url(#preview-arrow)' : undefined;
  const markerStart =
    arrowType === 'both' ? 'url(#preview-arrow)' : undefined;

  return (
    <g>
      <defs>
        <marker
          id="preview-arrow"
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#f50" />
        </marker>
      </defs>
      <path
        fill="none"
        stroke="#f50"
        strokeWidth={1.5}
        d={edgePath}
        markerStart={markerStart}
        markerEnd={markerEnd}
      />
    </g>
  );
}

// 3. 带文字标注及稳定实心箭头的自定义连线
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
  const { setEdges } = useReactFlow();
  const { x: panX, y: panY, zoom } = useViewport();
  const labelRef = React.useRef<HTMLDivElement | null>(null);
  const [labelHeight, setLabelHeight] = React.useState(0);

  const pathType = (data?.pathType as string) || 'default';
  const label = (data?.label as string) || '';

  // 优先读取 data.arrowType；若无则兼容旧数据判断，默认永远为 'arrowclosed'（单向实心箭头）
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

  let edgePath = '';
  let labelX = 0;
  let labelY = 0;

  if (pathType === 'straight') {
    [edgePath, labelX, labelY] = getStraightPath({ sourceX, sourceY, targetX, targetY });
  } else if (pathType === 'step') {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition, borderRadius: 0,
    });
  } else if (pathType === 'smoothstep') {
    [edgePath, labelX, labelY] = getSmoothStepPath({
      sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition,
    });
  } else {
    [edgePath, labelX, labelY] = getBezierPath({
      sourceX, sourceY, sourcePosition, targetX, targetY, targetPosition,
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

  // 为每条连线生成独立的箭头 marker ID，颜色严格同步线条（选中 #f50 / 普通 #64748b）
  const strokeColor = selected ? '#f50' : '#64748b';
  const markerId = `arrow-${id}-${selected ? 'sel' : 'norm'}`;
  const resolvedMarkerEnd =
    currentArrow === 'arrowclosed' || currentArrow === 'both'
      ? `url(#${markerId})`
      : undefined;
  const resolvedMarkerStart =
    currentArrow === 'both' ? `url(#${markerId})` : undefined;

  const bottomOffsetPx = labelHeight / 2 + 16;
  const rfContainer = selected ? document.querySelector('.react-flow') : null;
  const screenX = labelX * zoom + panX;
  const screenY = labelY * zoom + panY;

  return (
    <>
      <defs>
        <marker
          id={markerId}
          viewBox="0 0 10 10"
          refX="8"
          refY="5"
          markerWidth="6"
          markerHeight="6"
          orient="auto-start-reverse"
        >
          <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={strokeColor} />
        </marker>
      </defs>

      <BaseEdge
        path={edgePath}
        markerEnd={resolvedMarkerEnd}
        markerStart={resolvedMarkerStart}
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

      {selected &&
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
              <span className="rf-hint">按 Delete键删除</span>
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
