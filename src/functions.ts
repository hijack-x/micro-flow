import React from 'react';
import {
  Position,
  useOnSelectionChange,
} from '@xyflow/react';

export function useIsSingleSelected(selected?: boolean) {
  const [totalSelected, setTotalSelected] = React.useState(0);

  useOnSelectionChange({
    onChange: React.useCallback(({ nodes, edges }) => {
      setTotalSelected(nodes.length + edges.length);
    }, []),
  });

  return Boolean(selected) && totalSelected <= 1;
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