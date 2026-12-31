import React from 'react';
import {
  Position,
  useOnSelectionChange,
  useOptionsStore
} from '@xyflow/react';

type OptionsState = Parameters<Parameters<typeof useOptionsStore>[0]>[0];

export function useIsSingleSelected(selected?: boolean) {
  const [totalSelected, setTotalSelected] = React.useState(0);

  const isNodesSelectionActive = useOptionsStore(
    (state: OptionsState) => state.nodesSelectionActive
  );

  useOnSelectionChange({
    onChange: React.useCallback(({ nodes, edges }) => {
      const nextTotal = nodes.length + edges.length;
      setTotalSelected((prev) => (prev === nextTotal ? prev : nextTotal));
    }, []),
  });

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