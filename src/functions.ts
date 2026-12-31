import React from 'react';
import {
  Position,
  useOnSelectionChange,
  useOptionsStore,
  type OptionsStore,
} from '@xyflow/react';

export function useIsSingleSelected(selected?: boolean) {
  const [totalSelected, setTotalSelected] = React.useState(0);

  // 1. 订阅整体框选状态（Ctrl+A 或 Shift 框选时为 true）
  const isNodesSelectionActive = useOptionsStore(
    (state: OptionsStore) => state.nodesSelectionActive
  );

  useOnSelectionChange({
    onChange: React.useCallback(({ nodes, edges }) => {
      const nextTotal = nodes.length + edges.length;
      // 2. 只有总数真正变化时才更新状态，减少无效重渲染
      setTotalSelected((prev) => (prev === nextTotal ? prev : nextTotal));
    }, []),
  });

  // 3. 增加 !isNodesSelectionActive 判断：处于整体框选态时绝对不弹出单选框
  return Boolean(selected) && !isNodesSelectionActive && totalSelected <= 1;
}


export function offsetPointByPosition(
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