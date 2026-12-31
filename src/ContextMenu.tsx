import React, { useCallback, useRef, useState } from 'react';
import { useReactFlow, type Node, type Edge } from '@xyflow/react';
import { encodeFlowToParam } from './shareCodec';

export interface MenuPosition {
  screenX: number;
  screenY: number;
  flowX: number;
  flowY: number;
}

export interface ContextMenuProps {
  menu: MenuPosition | null;
  onClose: () => void;
  maxNodesLimit: number;
  storageKey: string;
  initialNodes?: Node[];
  initialEdges?: Edge[];
}

/**
 * 统一封装 PC 端右键 + 移动端长按空白处呼出菜单的交互逻辑
 */
export function useCanvasContextMenu() {
  const { screenToFlowPosition } = useReactFlow();
  const [menu, setMenu] = useState<MenuPosition | null>(null);

  const longPressTimerRef = useRef<number | null>(null);
  const touchStartPosRef = useRef<{ x: number; y: number } | null>(null);

  const openMenuAt = useCallback(
    (clientX: number, clientY: number) => {
      const flowPos = screenToFlowPosition({ x: clientX, y: clientY });
      setMenu({
        screenX: Math.min(clientX, window.innerWidth - 180),
        screenY: Math.min(clientY, window.innerHeight - 220),
        flowX: flowPos.x,
        flowY: flowPos.y,
      });
    },
    [screenToFlowPosition]
  );

  const closeMenu = useCallback(() => {
    setMenu(null);
  }, []);

  const clearLongPress = useCallback(() => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
  }, []);

  const onPaneContextMenu = useCallback(
    (event: React.MouseEvent | MouseEvent) => {
      event.preventDefault();
      openMenuAt(event.clientX, event.clientY);
    },
    [openMenuAt]
  );

  const onTouchStartCapture = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (e.touches.length !== 1) {
        clearLongPress();
        return;
      }
      const target = e.target as HTMLElement;
      if (
        target.closest(
          '.react-flow__node, .react-flow__edge, .rf-floating-popover, .rf-context-menu, .rf-github-badge, .react-flow__controls, .react-flow__minimap'
        )
      ) {
        return;
      }

      const touch = e.touches[0];
      const clientX = touch.clientX;
      const clientY = touch.clientY;
      touchStartPosRef.current = { x: clientX, y: clientY };

      clearLongPress();
      longPressTimerRef.current = window.setTimeout(() => {
        openMenuAt(clientX, clientY);
      }, 450);
    },
    [openMenuAt, clearLongPress]
  );

  const onTouchMoveCapture = useCallback(
    (e: React.TouchEvent<HTMLDivElement>) => {
      if (!touchStartPosRef.current || e.touches.length !== 1) {
        clearLongPress();
        return;
      }
      const touch = e.touches[0];
      const dx = Math.abs(touch.clientX - touchStartPosRef.current.x);
      const dy = Math.abs(touch.clientY - touchStartPosRef.current.y);
      if (dx > 8 || dy > 8) {
        clearLongPress();
      }
    },
    [clearLongPress]
  );

  return {
    menu,
    closeMenu,
    onPaneContextMenu,
    touchHandlers: {
      onTouchStartCapture,
      onTouchMoveCapture,
      onTouchEndCapture: clearLongPress,
      onTouchCancelCapture: clearLongPress,
    },
  };
}

/**
 * 右键菜单组件（内置添加新的节点、分享链接、导出图片、重置画布事件）
 */
export function ContextMenu({
  menu,
  onClose,
  maxNodesLimit,
  storageKey,
  initialNodes = [],
  initialEdges = [],
}: ContextMenuProps) {
  const { getNodes, getEdges, setNodes, setEdges } = useReactFlow();

  if (!menu) return null;

  const handleAddNode = () => {
    const currentNodes = getNodes();
    onClose();

    if (currentNodes.length >= maxNodesLimit) {
      alert(`最多支持添加 ${maxNodesLimit} 个节点`);
      return;
    }

    setNodes((nds) => {
      let index = nds.length + 1;
      let newId = `n${index}`;
      while (nds.some((n) => n.id === newId)) {
        index++;
        newId = `n${index}`;
      }

      const maxZ = nds.reduce((max, n) => Math.max(max, n.zIndex || 1), 1);
      const cleared = nds.map((n) => ({ ...n, selected: false }));

      const newNode: Node = {
        id: newId,
        type: 'editable',
        position: { x: Math.round(menu.flowX), y: Math.round(menu.flowY) },
        data: { label: `节点${index}` },
        zIndex: maxZ + 1,
        selected: true,
      };

      return [...cleared, newNode];
    });
  };

  const handleCopyShareUrl = async () => {
    const currentNodes = getNodes();
    const currentEdges = getEdges();
    onClose();

    const compressed = await encodeFlowToParam(currentNodes, currentEdges);
    const url = new URL(window.location.href);
    url.searchParams.set('d', compressed);
    url.hash = '';
    const shareUrl = url.toString();

    try {
      await navigator.clipboard.writeText(shareUrl);
      alert(`分享链接已复制到剪贴板！（总长度：${shareUrl.length} 字符）`);
    } catch {
      window.prompt('请复制以下分享链接：', shareUrl);
    }
  };

  const handleExportImage = async (format: 'png' | 'svg') => {
    const currentNodes = getNodes();
    onClose();
  
    setNodes((nds) => nds.map((n) => ({ ...n, selected: false })));
    setEdges((eds) => eds.map((e) => ({ ...e, selected: false })));
  
    const { downloadFlowImage } = await import('./exportImage');
    requestAnimationFrame(() => {
      downloadFlowImage(currentNodes, format);
    });
  };

  const handleResetCanvas = () => {
    onClose();
    localStorage.removeItem(storageKey);
    setNodes(initialNodes);
    setEdges(initialEdges);
  };

  return (
    <div
      className="rf-context-menu nodrag nopan nowheel"
      style={{ top: menu.screenY, left: menu.screenX, touchAction: 'pan-y'}}
      onTouchStart={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
      onWheel={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      <button className="rf-context-menu-item" onClick={handleAddNode}>
        ➕ 添加新的节点
      </button>
      <button className="rf-context-menu-item" onClick={handleCopyShareUrl}>
        🔗 复制分享链接
      </button>
      <button className="rf-context-menu-item" onClick={() => handleExportImage('png')}>
        🖼️ 导出高清 PNG
      </button>
      <button className="rf-context-menu-item" onClick={() => handleExportImage('svg')}>
        📐 导出矢量 SVG
      </button>
      <button className="rf-context-menu-item" onClick={handleResetCanvas}>
        🔄 重置默认画布
      </button>
    </div>
  );
}
