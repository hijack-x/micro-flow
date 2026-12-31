import { useEffect } from 'react';
import {
  useKeyPress,
  useReactFlow,
  useReactFlowStoreApi,
} from '@xyflow/react';

export function useSelectAll() {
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

    if (selectableNodes.length > 0) {
      const bounds = getNodesBounds(selectableNodes);

      // 1. 先激活整体多选状态，提前拦截单选编辑框的弹出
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
    }

    // 2. 再批量更新节点和连线的 selected 状态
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
