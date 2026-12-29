import { MarkerType, type Node, type Edge } from '@xyflow/react';

const MAX_PARAM_LENGTH = 20480;
const MAX_NODES_LIMIT = 200;
const MAX_EDGES_LIMIT = 200;
const MAX_TEXT_LENGTH = 100;

const HANDLE_TO_CODE: Record<string, string> = {
  top: 't',
  right: 'r',
  bottom: 'b',
  left: 'l',
};
const CODE_TO_HANDLE: Record<string, string> = {
  t: 'top',
  r: 'right',
  b: 'bottom',
  l: 'left',
};

const PATH_TYPES = ['default', 'straight', 'step', 'smoothstep'];
const ARROW_TYPES = ['none', 'arrowclosed', 'both'];

function escapeText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,');
}

function unescapeText(str: string): string {
  return str.replace(/\\,/g, ',').replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
}

function splitLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let escaping = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (escaping) {
      current += '\\' + ch;
      escaping = false;
    } else if (ch === '\\') {
      escaping = true;
    } else if (ch === ',') {
      result.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current);
  return result;
}

// 剥离节点 ID 的 'n' 前缀（如 'n1' -> '1'）
function stripNodePrefix(id: string): string {
  return id.replace(/^n/, '');
}

// 还原节点 ID 的 'n' 前缀（如 '1' -> 'n1'）
function restoreNodePrefix(rawId: string): string {
  return rawId.startsWith('n') ? rawId : `n${rawId}`;
}

async function compressToBase64Url(text: string): Promise<string> {
  const bytes = new TextEncoder().encode(text);
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new CompressionStream('deflate-raw'));
  const compressedBuffer = await new Response(stream).arrayBuffer();
  const compressedBytes = new Uint8Array(compressedBuffer);

  let binary = '';
  for (let i = 0; i < compressedBytes.length; i++) {
    binary += String.fromCharCode(compressedBytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function decompressFromBase64Url(base64Url: string): Promise<string> {
  let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }

  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream('deflate-raw'));
  return await new Response(stream).text();
}

// 1. 异步编码为极简 URL 参数（剥离 'n' 前缀 + 尾部默认字段省略）
export async function encodeFlowToParam(nodes: Node[], edges: Edge[]): Promise<string> {
  // 节点格式：1,300,120,节点1
  const nodeLines = nodes.map((node) => {
    const shortId = stripNodePrefix(node.id);
    const x = Math.round(node.position.x);
    const y = Math.round(node.position.y);
    const text = escapeText(String(node.data?.label || ''));
    return `${shortId},${x},${y},${text}`;
  });

// 1. 更新 encodeFlowToParam 中的 edgeLines 编码部分
  const edgeLines = edges.map((edge) => {
    const shortSource = stripNodePrefix(edge.source);
    const sHandle = HANDLE_TO_CODE[edge.sourceHandle || 'bottom'] || 'b';
    const shortTarget = stripNodePrefix(edge.target);
    const tHandle = HANDLE_TO_CODE[edge.targetHandle || 'top'] || 't';

    const pathType = (edge.data?.pathType as string) || 'default';
    const typeIdx = Math.max(0, PATH_TYPES.indexOf(pathType));

    const arrowType =
      (edge.data?.arrowType as string) ||
      (edge.markerStart && edge.markerEnd
        ? 'both'
        : edge.markerEnd
        ? 'arrowclosed'
        : 'none');
    const arrowIdx = Math.max(0, ARROW_TYPES.indexOf(arrowType));
    const anim = edge.animated ? 1 : 0;
    const label = escapeText(String(edge.data?.label || ''));

    // 按非默认值所在的最远位置截断尾部
    const fields = [shortSource, sHandle, shortTarget, tHandle];
    if (label !== '') {
      fields.push(String(typeIdx), String(arrowIdx), String(anim), label);
    } else if (anim !== 0) {
      fields.push(String(typeIdx), String(arrowIdx), '1');
    } else if (arrowIdx !== 1) {
      fields.push(String(typeIdx), String(arrowIdx));
    } else if (typeIdx !== 0) {
      fields.push(String(typeIdx));
    }
    return fields.join(',');
  });

  const rawPayload = `${nodeLines.join('\n')}\n\n${edgeLines.join('\n')}`;
  console.log(rawPayload);
  return await compressToBase64Url(rawPayload);
}

export async function decodeFlowFromParam(
  compressed: string
): Promise<{ nodes: Node[]; edges: Edge[] } | null> {
  try {
    // 1. 拦截异常超长参数
    if (!compressed || compressed.length > MAX_PARAM_LENGTH) {
      console.warn('分享参数超出安全长度限制，已拦截');
      return null;
    }

    const rawPayload = await decompressFromBase64Url(compressed);
    if (!rawPayload) return null;

    const [nodeBlock = '', edgeBlock = ''] = rawPayload.split('\n\n');
    const nodeLines = nodeBlock.split('\n').filter(Boolean);
    const edgeLines = edgeBlock.split('\n').filter(Boolean);

    // 2. 拦截异常数量的节点或连线
    if (
      nodeLines.length === 0 ||
      nodeLines.length > MAX_NODES_LIMIT ||
      edgeLines.length > MAX_EDGES_LIMIT
    ) {
      console.warn('节点或连线数量超出安全上限，已拦截');
      return null;
    }

    const validNodeIds = new Set<string>();

    const nodes: Node[] = nodeLines.map((line, idx) => {
      const [rawId, xStr, yStr, rawText = ''] = splitLine(line);
      // 3. 严格清洗节点 ID，仅允许字母、数字、下划线、短横线
      const safeRawId = rawId.replace(/[^a-zA-Z0-9_-]/g, '') || String(idx + 1);
      const id = restoreNodePrefix(safeRawId);
      validNodeIds.add(id);

      // 4. 校验坐标合法性（拦截 NaN / Infinity）
      const x = Number.isFinite(Number(xStr)) ? Number(xStr) : 0;
      const y = Number.isFinite(Number(yStr)) ? Number(yStr) : 0;

      // 5. 限制单节点文本长度
      const label = unescapeText(rawText).slice(0, MAX_TEXT_LENGTH);

      return {
        id,
        type: 'editable',
        position: { x, y },
        data: { label },
        zIndex: idx + 1,
      };
    });

    const edges: Edge[] = edgeLines
      .map((line, idx): Edge | null => {
        const [
          rawSource,
          sCode = 'b',
          rawTarget,
          tCode = 't',
          typeIdxStr = '0',
          arrowIdxStr = '1',
          animStr = '0',
          rawLabel = '',
        ] = splitLine(line);

        const source = restoreNodePrefix(rawSource.replace(/[^a-zA-Z0-9_-]/g, ''));
        const target = restoreNodePrefix(rawTarget.replace(/[^a-zA-Z0-9_-]/g, ''));

        // 丢弃指向不存在节点的孤立脏连线
        if (!validNodeIds.has(source) || !validNodeIds.has(target)) {
          return null;
        }

        const sourceHandle = CODE_TO_HANDLE[sCode] || 'bottom';
        const targetHandle = CODE_TO_HANDLE[tCode] || 'top';
        const pathType = PATH_TYPES[Number(typeIdxStr)] || 'default';
        const arrowType = ARROW_TYPES[Number(arrowIdxStr)] || 'arrowclosed';
        const label = unescapeText(rawLabel).slice(0, MAX_TEXT_LENGTH);

        let markers: { markerStart?: any; markerEnd?: any } = {};
        if (arrowType === 'arrowclosed') {
          markers = { markerEnd: { type: MarkerType.ArrowClosed } };
        } else if (arrowType === 'both') {
          markers = {
            markerStart: { type: MarkerType.ArrowClosed },
            markerEnd: { type: MarkerType.ArrowClosed },
          };
        }

        return {
          id: `e-${source}-${target}-${idx}`,
          source,
          sourceHandle,
          target,
          targetHandle,
          type: 'editable',
          animated: animStr === '1',
          data: { pathType, ...(label ? { label } : {}) },
          ...markers,
        };
      })
      .filter((e): e is Edge => e !== null);


    return { nodes, edges };
  } catch (err) {
    console.error('解析分享参数失败:', err);
    return null;
  }
}

