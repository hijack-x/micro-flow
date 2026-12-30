import { toPng, toSvg } from 'html-to-image';
import { getNodesBounds, getViewportForBounds, type Node } from '@xyflow/react';

export async function downloadFlowImage(
  nodes: Node[],
  format: 'png' | 'svg' = 'png'
) {
  if (nodes.length === 0) {
    alert('当前画布没有节点，无法导出图片');
    return;
  }

  // 获取 React Flow 的核心视口 DOM 元素
  const viewportEl = document.querySelector('.react-flow__viewport') as HTMLElement | null;
  if (!viewportEl) return;

  // 1. 计算所有节点的包围盒，并留出 40px 边距
  const padding = 40;
  const nodesBounds = getNodesBounds(nodes);
  const imageWidth = Math.max(400, Math.round(nodesBounds.width + padding * 2));
  const imageHeight = Math.max(300, Math.round(nodesBounds.height + padding * 2));

  // 2. 计算适配图片尺寸的变换参数（缩放固定为 1，保证原始清晰度）
  const viewport = getViewportForBounds(
    nodesBounds,
    imageWidth,
    imageHeight,
    0.5,
    2,
    padding
  );

  // 3. 过滤掉不需要出现在导出图片中的浮动编辑框或控制组件
  const filter = (domNode: HTMLElement) => {
    if (!domNode?.classList) return true;
    return (
      !domNode.classList.contains('rf-floating-popover') &&
      !domNode.classList.contains('react-flow__minimap') &&
      !domNode.classList.contains('react-flow__controls') &&
      !domNode.classList.contains('rf-github-badge')
    );
  };

  const options = {
    backgroundColor: '#ffffff',
    width: imageWidth,
    height: imageHeight,
    pixelRatio: 2, // 2倍高清分辨率，放大文字和箭头依然锐利
    filter,
    style: {
      width: `${imageWidth}px`,
      height: `${imageHeight}px`,
      transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
    },
  };

  try {
    const dataUrl =
      format === 'svg'
        ? await toSvg(viewportEl, options)
        : await toPng(viewportEl, options);

    const link = document.createElement('a');
    link.download = `flowchart-${Date.now()}.${format}`;
    link.href = dataUrl;
    link.click();
  } catch (err) {
    console.error('导出图片失败:', err);
    alert('导出图片失败，请检查控制台错误信息');
  }
}
