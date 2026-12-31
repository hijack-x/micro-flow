import { useEffect } from 'react';
import {
  useKeyPress,
  useReactFlow,
  useReactFlowStoreApi,
} from '@xyflow/react';

export function useSelectAll() {
  // 1. 直接从 useReactFlow() 中解构出 getNodesBounds，删去顶层 import
  const { setNodes, setEdges, getNodes, getNodesBounds } = useReactFlow();
  const store = useReactFlowStoreApi();
  const isSelectAllPressed = useKeyPress(['Control+a', 'Meta+a']);

  useEffect(() => {
    if (!isSelectAllPressed) return;

    const activeEl = document.activeElement as HTMLElement | null;
    const isTyping =
      activeEl?.tagName === 'INPUT' ||
      activeEl?.tagName === 'TEXTAREA' ||
      activeEl?.isContentEditable;

    if (isTyping) return;

    const allNodes = getNodes();
    const selectableNodes = allNodes.filter((n) => n.selectable !== false);

    setNodes((nodes) =>
      nodes.map((node) =>
        node.selectable === false || node.selected
          ? node
          : { ...node, selected: true }
      )
    );

    setEdges((edges) =>
      edges.map((edge) =>
        edge.selectable === false || edge.selected
          ? edge
          : { ...edge, selected: true }
      )
    );

    if (selectableNodes.length > 0) {
      // 2. 调用实例上的 getNodesBounds，内部会自动关联 nodeLookup
      const bounds = getNodesBounds(selectableNodes);

      store.selectionStore.setState({
        userSelectionRect: {
          ...bounds,
          startX: bounds.x,
          startY: bounds.y,
        },
      });

      store.optionsStore.setState({
        nodesSelectionActive: true,
      });

      requestAnimationFrame(() => {
        const selectionEl = document.querySelector(
          '.react-flow__nodesselection-rect'
        ) as HTMLElement | null;
        const paneEl = document.querySelector(
          '.react-flow__pane'
        ) as HTMLElement | null;

        (selectionEl || paneEl)?.focus({ preventScroll: true });
      });
    }
  }, [isSelectAllPressed, setNodes, setEdges, getNodes, getNodesBounds, store]);
}

