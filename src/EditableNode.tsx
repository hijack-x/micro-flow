import React from 'react';
import {
  Handle,
  Position,
  NodeToolbar,
  useReactFlow,
  useOnSelectionChange,
  type NodeProps,
} from '@xyflow/react';

function useIsSingleSelected(selected?: boolean) {
  const [totalSelected, setTotalSelected] = React.useState(0);

  useOnSelectionChange({
    onChange: React.useCallback(({ nodes, edges }) => {
      setTotalSelected(nodes.length + edges.length);
    }, []),
  });

  return Boolean(selected) && totalSelected <= 1;
}

export function EditableNode({ id, data, selected }: NodeProps) {
  const { setNodes, deleteElements } = useReactFlow();

  const isSingleSelected = useIsSingleSelected(selected);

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
      <NodeToolbar isVisible={isSingleSelected} position={Position.Top} offset={14}>
        <div className="rf-floating-popover nodrag nopan">
          <div className="rf-popover-header">
            <span>编辑节点</span>
            <span
              className="rf-hint rf-delete-btn"
              onClick={() => deleteElements({ nodes: [{ id }] })}
              title="点击删除此节点"
            >
              删除
            </span>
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
