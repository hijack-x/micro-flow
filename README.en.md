# Open Flow

English | [简体中文](./README.md)

**Open Flow** is a minimalist, zero-backend, pure client-side flowchart editor and sharing tool built with `@xyflow/react`. Designed with a clean, distraction-free canvas, it replaces bulky sidebars with **context-sensitive floating editors** and an **ultra-compact URL compression protocol**—allowing you to create diagrams instantly and share an entire flowchart via a single URL.

![Open Flow Preview](./public/flowchart.png)

---

## ✨ Key Features

- **Context-Sensitive In-Place Editing**
  - **Node Management**: **Right-click** anywhere on the blank canvas to add a new node right at your cursor. Click any node to reveal a floating editor above it with multi-line text support (auto-expanding node height), free drag-and-drop positioning, and one-key deletion (`Delete` / `Backspace`) that automatically cleans up connected edges.
  - **4-Way Flexible Handles**: Every node features Top, Right, Bottom, and Left connection handles, supporting arbitrary connections and drag-to-reconnect endpoints.
  - **Live Edge Customization**: Click any edge to open a floating popover above its midpoint, enabling real-time editing of **multi-line edge labels**, **path styles** (Bezier / Straight / Step / SmoothStep), **arrow markers** (Single / Both / None), and **flow animations**.
- **Zero-Backend URL Sharing**
  - Uses a custom ultra-compact plain-text serialization protocol (stripping redundant prefixes and omitting default values) combined with the browser-native `CompressionStream('deflate-raw')` API and Base64URL encoding to pack the entire diagram into a URL query parameter (`?d=...`).
  - No database or server storage required. Built-in input sanitization and strict size limits (max parameter length, node/edge caps, text length caps) protect against XSS and malicious payload DoS.
- **Automatic Local Persistence**
  - Every edit, drag, and connection change is automatically serialized and saved to `localStorage`, ensuring your work survives page reloads.
- **High-Resolution Image Export**
  - Automatically calculates diagram bounds and exports the full canvas as a **2x Retina PNG** or **lossless vector SVG**.

---

## 🛠️ Tech Stack

- **Framework**: React + TypeScript + Vite
- **Flow Engine**: [@xyflow/react](https://reactflow.dev) (MIT License)
- **Compression**: Browser-native `CompressionStream` / `DecompressionStream` (`deflate-raw`)
- **Image Export**: [html-to-image](https://github.com) (MIT License)

---

## 🚀 Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Start Development Server

```bash
npm run dev
```

### 3. Build for Production

```bash
npm run build
```

Deploy the generated `dist/` folder to any static hosting platform (Nginx, Vercel, Cloudflare Pages, GitHub Pages, etc.).

---

## 📖 Quick Controls

| Action | Gesture / Shortcut |
| :--- | :--- |
| **Add Node** | **Right-click** on blank canvas -> **"在此处添加节点" (Add Node Here)** |
| **Edit Node** | **Left-click** a node -> Type multi-line text in the floating popover |
| **Connect Nodes** | Drag from any of the 4 blue handles on a node to another node's handle |
| **Reconnect Edge** | Hover near an edge's endpoint and drag it to a different handle |
| **Edit Edge** | **Left-click** an edge -> Customize label, line style, arrows, or animation |
| **Delete Item** | Select a node or edge and press **`Delete`** or **`Backspace`** |
| **Share Diagram** | **Right-click** on blank canvas -> **"复制分享链接" (Copy Share Link)** |
| **Export Image** | **Right-click** on blank canvas -> **"导出高清 PNG"** or **"导出矢量 SVG"** |

---

## 🤝 Acknowledgments

This project was co-designed and developed by the author in collaboration with **Google Gemini**—iterating together from the minimalist context-sensitive UI and custom React Flow elements to the byte-level compressed URL sharing protocol and security hardening.

## 📄 License

This project is open-sourced under the [MIT License](./LICENSE). Feel free to use, modify, and deploy it publicly or commercially.
