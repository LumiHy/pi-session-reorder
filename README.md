# 对话拖拽排序（io.github.lumihy.session-reorder）

给 PI-client 加的一个小插件：**在侧栏按住对话拖到任意位置，就能改变对话的上下顺序**。
顺序按分组分别记住：每个项目分组、固定分组、独立（最近）分组各记各的，重启后保持。

- 插件市场：<https://plugins.aiuo.net/plugins/io.github.lumihy.session-reorder>
- 源码仓库：<https://github.com/LumiHy/pi-session-reorder>

## 功能

- 同一个分组里拖动对话：出现上/下插入指示线，松手即落到该位置；拖到分组空白处 = 放到末尾。
- 拖到**别的项目分组**：仍是 PI 原生的「移动会话到该项目」逻辑，不受插件影响。
- 排序即时生效并写盘，下次打开 PI 还是你排好的顺序。
- 新建或刚从别的项目移进来的对话：显示在它前一个已排序邻居的后面（没有任何已排序邻居时在最上面），
  拖一次之后就进入固定顺序。
- 侧栏的排序菜单（最近 / 最早 / 名称 / 创建时间）依然可用：它决定「未记录过的会话」的初始相对位置。

## 安装

任选其一：

1. **从插件市场安装**（推荐）：PI-client → 插件页 → 搜索「对话拖拽排序」或「Drag to reorder conversations」
   安装即可。若市场里暂时搜不到，说明该版本还在审核中。
2. **从文件夹安装**：PI-client → 设置/插件页 → 「从文件夹安装插件」，选中本目录。
   它会复制到 `%USERPROFILE%\.pi-desktop\plugins\installed\io.github.lumihy.session-reorder` 并自动登记。
3. **从包安装**：使用同目录下的 `.zip` 包（插件页「从插件包安装」）。
4. **开发插件**：用「加载开发插件」指向本目录，重启后在插件页确认「对话拖拽排序」为启用状态。

启用时会要求授权 `renderer.extension`（渲染端扩展，用来往界面注入拖拽脚本），同意后侧栏即生效，无需重启界面。

## 数据与权限

- 只申请一个权限：`renderer.extension`。不联网，不读对话内容，不删除/不移动会话。
- 渲染端脚本只做两件事：给侧栏会话行设置 CSS `order`（不改 DOM 结构），以及监听侧栏内的拖放。
- 顺序保存在 `%USERPROFILE%\.pi-desktop\plugins\data\io.github.lumihy.session-reorder\order.json`
  （若设置了 `PI_DESKTOP_DATA_DIR`，则位于该目录下）。删掉这个文件即可恢复默认排序。
- 卸载/停用插件时，注入的样式、监听器和行上的 `order` 都会还原。

## 文件

| 文件 | 作用 |
| --- | --- |
| `manifest.json` | 插件清单：`renderer` 入口、`rendererActions`/`rendererCallMethods` 白名单、权限 |
| `main.js` | 宿主端入口，`onRendererCall` 提供 `order:get` / `order:set` / `order:reset` 读写顺序文件 |
| `renderer/reorder.js` | 渲染端入口（`onLoad(pi)`）：拖拽交互 + 顺序应用 |

## 已知边界

- 正在运行的会话（行本身是 `draggable=false`）无法拖动，这是 PI 的限制（防止拖跑正在跑的会话）。
- 侧栏折叠态（只看图标）下不参与排序，展开后自动套用。
- 侧栏有「加载更多」折叠时，被折叠的会话不在 DOM 里，排好序后点开更多会话会按你记录的相对顺序插入。

## 开发与验证

```bash
node --check main.js          # 宿主端语法
node --check renderer/reorder.js   # 渲染端语法（.js ESM；必要时复制为 .mjs 再检查）
```

## License

MIT
