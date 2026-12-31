import React from 'react';
import { createPortal } from 'react-dom';
import {
  Position,
  BaseEdge,
  EdgeLabelRenderer,
  getBezierPath,
  getStraightPath,
  getSmoothStepPath,
  useReactFlow,
  useViewport,
  useOnSelectionChange,
  type EdgeProps,
} from '@xyflow/react';
import { config } from './config';

function useIsSingleSelected(selected?: boolean) {
  const [totalSelected, setTotalSelected] = React.useState(0);

  useOnSelectionChange({
    onChange: React.useCallback(({ nodes, edges }) => {
      setTotalSelected(nodes.length + edges.length);
    }, []),
  });

  return Boolean(selected) && totalSelected <= 1;
}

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

const ARROW_LENGTH = 6;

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
        interactionWidth={config.edgeClickResponseWidth}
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
                删除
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
