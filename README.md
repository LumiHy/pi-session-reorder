# 对话拖拽排序

给 PI-Desktop 的侧栏加一个能力：**按住某个对话往上/下拖到任意位置，松手就改变上下顺序**。

- 插件市场页面：<https://plugins.aiuo.net/plugins/io.github.lumihy.session-reorder>
- 源码仓库：<https://github.com/LumiHy/pi-session-reorder>
- 插件 ID：`io.github.lumihy.session-reorder`

## 它做什么

- 在同一个分组（项目分组 / 固定分组 / 独立分组）里拖动对话，会出现上/下插入指示线，松手即落到该位置；拖到分组空白处 = 放到该分组末尾。
- 每个分组各记各的顺序，重启 PI-Desktop 后保持。
- 新建或刚从别的分组移进来的对话，显示在它前一个已排序邻居的后面；拖一次之后就固定下来。
- 侧栏原有的排序菜单（最近 / 最早 / 名称 / 创建时间）仍然生效，决定「还没记录过顺序的对话」的初始相对位置。

## 它不做什么

- 不接管「把对话拖到另一个项目分组」——那仍然是 PI-Desktop 原生的「移动会话到该项目」。
- 不改动拖动项目分组、拖动排序菜单等原有交互。
- 不联网、不读取对话内容、不移动也不删除会话。

## 安装（任选一种，推荐方式 1）

> 下面用中文界面文案书写；英文界面对应 **Marketplace**（插件市场）、**Extensions**（扩展）。

### 方式 1：从插件市场安装（推荐）

不需要自己下载任何文件：

1. 打开 PI-Desktop，点左侧栏的 **「插件市场」**（英文界面 Marketplace）。
2. 搜索 **「对话拖拽排序」** 或插件 ID `io.github.lumihy.session-reorder`，打开插件详情。
3. 点 **安装**。
4. 到「扩展」页（英文界面 Extensions）的 **「已安装」** 列表确认它处于 **已启用**；首次启用若提示权限，请同意 `renderer.extension`（中文界面显示为「在聊天插槽绘制界面」，能力标签是「对话界面扩展」）。
5. 不用重启 PI-Desktop，回到侧栏即可开始拖动。

### 方式 2：用离线安装包 `.piplug` 安装

1. 取得安装包（不是源码 zip）：直接下载 **[io.github.lumihy.session-reorder-1.0.0.piplug](https://github.com/LumiHy/pi-session-reorder/releases/download/v1.0.0/io.github.lumihy.session-reorder-1.0.0.piplug)**（也可以在 [Releases 页](https://github.com/LumiHy/pi-session-reorder/releases/latest) 里点附件），或在市场详情页点 **「下载 .piplug」**。
2. 打开 PI-Desktop 的 **「扩展」** 页 → 点 **「安装插件包」** → 选中刚下载的 `.piplug` 文件。
3. 授权步骤同方式 1 的第 4 步。

### 方式 3：从源码加载本地插件（改代码 / 调试用）

1. `git clone https://github.com/LumiHy/pi-session-reorder.git` 得到插件文件夹（没装 Git 的话，也可以在仓库首页点 **Code → Download ZIP** 后解压）。
2. 打开 **「扩展」** 页 → 点 **「加载本地插件」** → 选择克隆/解压出来的文件夹（内含 `manifest.json` 的那一层）。
3. 之后改了代码，在「扩展」页点 **「重载插件」** 即可生效，无需重装。

> 源码压缩包（Download ZIP 得到的 zip）**不能**直接当作安装包；要离线安装请用 `.piplug`。

## 装好后怎么确认生效

1. 「扩展」页 → 「已安装」里「对话拖拽排序」显示 **已启用**，没有错误标记。
2. 回到侧栏，按住某个对话拖动：行与行之间会出现一条插入指示线。
3. 松手后顺序立刻改变；关掉并重开 PI-Desktop，顺序仍然是你排好的样子。

## 权限与数据

- 只申请 **一个权限：`renderer.extension`**（把渲染端脚本注入界面，用来设置行顺序和处理拖放）。这是中风险权限，属正常需要。
- 顺序保存在
  `%USERPROFILE%\.pi-desktop\plugins\data\io.github.lumihy.session-reorder\order.json`
  （设置了 `PI_DESKTOP_DATA_DIR` 时在该目录下）。文件内容只有「分组 + 会话 id 的排列」，不含对话内容。
- 想恢复默认顺序：删掉上面的 `order.json` 再重启 PI-Desktop。
- 停用或卸载插件时，注入的样式、事件监听器以及行上的 `order` 都会还原。

## 常见问题

- **市场里搜不到？** 刚发布/刚更新时目录可能有缓存：在「插件市场」里点 **「刷新插件市场」** 或重启 PI-Desktop；也可以先用方式 2 装 `.piplug`。
- **装好并启用后拖动没反应？** 检查：① 插件是否已启用且已同意 `renderer.extension`；② 侧栏是不是折叠成图标状态（折叠态不参与排序，展开后自动套用）；③ 该行是不是正在运行的会话（`draggable=false`，PI-Desktop 不允许拖动，属正常限制）。
- **拖到另一个项目的分组里，会话跑走了？** 那是 PI-Desktop 原生的「移动会话到该项目」，本插件只处理同一分组内的排序，不拦截跨分组拖动。
- **顺序跳回原来的样子？** 确认拖动是在同一分组内松手的；不同分组的顺序是分开记的。
- **想卸载？** 「扩展」页 → 已安装 → 「对话拖拽排序」→ 「卸载」。

## 开发与验证

```bash
node --check main.js              # 宿主端语法
node --check renderer/reorder.js  # 渲染端语法（ESM）
```

## 文件

| 文件 | 作用 |
| --- | --- |
| `manifest.json` | 插件清单：id、权限、`renderer` 入口与 `rendererActions` / `rendererCallMethods` 白名单 |
| `main.js` | 宿主端：`onRendererCall` 提供 `order:get` / `order:set` / `order:reset`，原子读写 `order.json` |
| `renderer/reorder.js` | 渲染端（`onLoad(pi)`）：拖放交互 + 用 CSS `order` 应用排序，`onUnload` 完整还原 |

## License

MIT（见 `LICENSE`）
