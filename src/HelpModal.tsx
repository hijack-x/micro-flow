import { useState } from 'react';
import { config } from './config';

export function HelpButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* 右上角 ? 帮助按钮 */}
      <button
        type="button"
        title="使用说明"
        aria-label="使用说明"
        onClick={() => setOpen(true)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '32px',
          height: '32px',
          borderRadius: '6px',
          background: 'rgba(255, 255, 255, 0.9)',
          border: '1px solid #cbd5e1',
          color: '#334155',
          fontSize: '15px',
          fontWeight: 700,
          boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
          transition: 'all 0.15s ease',
          cursor: 'pointer',
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.color = '#0f172a';
          e.currentTarget.style.borderColor = '#94a3b8';
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.color = '#334155';
          e.currentTarget.style.borderColor = '#cbd5e1';
        }}
      >
        ?
      </button>

      {/* 使用说明弹窗 */}
      {open && (
        <div
          onClick={() => setOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 2000,
            background: 'rgba(15, 23, 42, 0.38)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            className="text-selectable"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '760px',
              maxHeight: '85vh',
              overflowY: 'auto',
              background: '#ffffff',
              borderRadius: '14px',
              border: '1px solid #e2e8f0',
              boxShadow: '0 16px 40px rgba(0, 0, 0, 0.16)',
              padding: '100px',
              color: '#1e293b',
              fontSize: '15px',
              lineHeight: 1.9,
            }}
          >
            {/* 弹窗标题栏 */}
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingBottom: '16px',
                marginBottom: '20px',
                borderBottom: '1px solid #f1f5f9',
              }}
            >
              <strong style={{ fontSize: '18px', color: '#0f172a', letterSpacing: '0.2px' }}>
                {config.appName} 使用说明
              </strong>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="关闭"
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '20px',
                  color: '#64748b',
                  cursor: 'pointer',
                  padding: '2px 6px',
                  lineHeight: 1,
                }}
              >
                ✕
              </button>
            </div>

            {/* 三大类操作指南 */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', color: '#475569' }}>
              <div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>
                  🔲 节点：
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div>a) <strong>添加</strong>：画布空白处，点击鼠标右键（手机端长按），选择“添加新的节点”。</div>
                  <div>b) <strong>修改</strong>：单击选中节点，在弹出的编辑框中进行相应修改。</div>
                  <div>c) <strong>删除</strong>：按 Delete 键删除，或点击编辑框右上角点的“删除”。</div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>
                  🔗 连线：
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div>a) <strong>添加</strong>：从开始节点的锚点拖出连线，拖动吸附到目标节点上的对应锚点。</div>
                  <div>b) <strong>修改</strong>：单击选中连线，在弹出的编辑框中进行相应修改。</div>
                  <div>c) <strong>删除</strong>：按 Delete 键删除，或点击编辑框右上角点的“删除”。</div>
                  <div>d) <strong>重连</strong>：把鼠标移到连线靠近端点位置，出现移动指针时点击拖动进行新的连接操作。</div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>
                  ✨ 其他：
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div>a) <strong>自动保存</strong>：所有编辑实时保存在本地浏览器中，刷新页面数据不丢失。</div>
                  <div>b) <strong>分享与导出</strong>：右键菜单，可复制分享链接或导出高清 PNG / 矢量 SVG图。</div>
                  <div>c) <strong>多选操作</strong>：按住 Shift 键 + 鼠标拖动可框选多个目标，从而进行整体移动或删除。</div>
                  <div>d) <strong>全选操作</strong>：按住 Ctrl +A 键可以全选，从而进行全体移动或删除。</div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '16px', fontWeight: 600, color: '#0f172a', marginBottom: '6px' }}>
                  🏠 项目：
                </div>
                <div>
                  <strong>开源地址</strong>：
                  <a
                    href={config.repoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#2563eb', textDecoration: 'underline', wordBreak: 'break-all' }}
                  >
                    {config.repoUrl}
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
