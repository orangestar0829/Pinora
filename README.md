<p align="center">
  <img src="public/icons/icon-128.png" width="96" height="96" alt="Pinora 图标">
</p>

<h1 align="center">Pinora</h1>

<p align="center">
  把浏览器书签变成日常使用的新标签页。<br>
  直接读取和整理浏览器原生书签，适用于 Chrome、Edge 和桌面版 Firefox。无需账户，无广告、无遥测。
</p>

<p align="center">
  <a href="https://addons.mozilla.org/firefox/addon/pinora/"><img src="https://img.shields.io/amo/v/pinora?label=Firefox%20%E5%95%86%E5%BA%97&logo=firefoxbrowser&logoColor=white" alt="Firefox 商店"></a>
  <a href="https://github.com/orangestar0829/Pinora/releases/latest"><img src="https://img.shields.io/github/package-json/v/orangestar0829/Pinora?label=%E7%89%88%E6%9C%AC" alt="版本"></a>
  <img src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Firefox%20140%2B-supported-4c8bf5" alt="支持 Chrome、Edge、Firefox 140+">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT 许可证"></a>
</p>

<p align="center"><b>简体中文</b> · <a href="README.en.md">English</a></p>

![Pinora 雾面玻璃风格](artifacts/pinora-glass.png)

还有更多风格和深色模式，点击图片查看大图：

| 经典暖纸 | 撞色拼贴 | 深色模式 |
| :---: | :---: | :---: |
| <a href="artifacts/pinora-light.png"><img src="artifacts/pinora-light.png" alt="经典暖纸风格"></a> | <a href="artifacts/pinora-bento.png"><img src="artifacts/pinora-bento.png" alt="撞色拼贴风格"></a> | <a href="artifacts/pinora-dark.png"><img src="artifacts/pinora-dark.png" alt="经典风格的深色模式"></a> |

也可查看[外观设置](artifacts/pinora-settings.png)。截图中的书签为隔离测试配置文件里的合成样例，图标通过自定义图标功能上传。

## 能做什么

- **整理原生书签**：选择首页书签文件夹，浏览子文件夹、搜索、编辑、移动和删除书签，拖拽调整顺序或移入文件夹，也能自定义图标。
- **按需展示常用网页**：可选开启最近访问、热门网站，分别设置展示行数，并调整首页各区域的顺序。
- **调整外观**：经典、雾面玻璃、撞色拼贴三种风格，支持浅色、深色和跟随系统；可调整卡片布局，使用纯色、渐变或本地壁纸。
- **数据留在本机**：设置、图标和壁纸保存在本地；不上传书签或访问记录，不调用第三方图标服务。

## 安装

### Chrome / Edge

1. 从 [Releases 页面](https://github.com/orangestar0829/Pinora/releases/latest)下载最新的 `Pinora-<版本>.zip`，解压到一个固定目录。
2. 打开 `chrome://extensions` 或 `edge://extensions`，开启“开发者模式”。
3. 选择“加载已解压的扩展”，选中解压后的目录。
4. 新建标签页，在设置中选择要展示的书签文件夹。

升级时，用新版本覆盖原目录，在扩展管理页点击“重新加载”，再刷新已打开的新标签页。保留解压目录，浏览器运行时仍会读取其中的文件。

如果从源码运行，按下方[本地开发](#本地开发)步骤构建，再加载 `dist/` 目录，无需打包。

### Firefox

支持桌面版 Firefox 140 或更新版本。

1. 打开 [Firefox 附加组件商店里的 Pinora](https://addons.mozilla.org/firefox/addon/pinora/)，点击“添加到 Firefox”。
2. 打开新标签页。在 Firefox 询问是否保留新标签页更改时，选择保留。
3. 在设置中选择要展示的书签文件夹。

商店版由 Firefox 自动更新，无需手动下载新版本。

Firefox 没有 Chromium 的本地网站图标接口，因此默认显示占位图标，自定义图标仍可使用。

## 日常使用

### 书签与搜索

在「外观与设置 → 外观 → 书签文件夹」选择首页目录。首页和搜索仅展示该目录及其子文件夹的内容，可进入子文件夹并返回上级。

- 右键书签可编辑、删除、移动或设置图标；右键已有文件夹可重命名或删除。
- 拖拽书签可在同目录内排序，也可拖入文件夹。
- 新增书签使用浏览器原生收藏入口或书签管理器；空文件夹也提供“添加第一个书签”。

**书签修改直接作用于浏览器原生数据。** 删除非空文件夹需要确认；浏览器自身的书签同步仍由浏览器管理。

### 最近访问与热门网站

在「外观与设置 → 布局 → 主页内容」分别获取权限、控制显隐，并设置展示 **1–4 行**。最近访问读取浏览器历史记录，热门网站读取浏览器的常访网站列表。

两个列表在打开新标签页时读取一次，之后保持不变，不会因为在别处浏览或切回页面而变动顺序或新增条目；下次打开新标签页时才显示最新内容。在浏览器中删除的历史记录会立即从最近访问中移除。

两个区域默认位于首页书签下方，搜索或进入子文件夹时隐藏。鼠标移到区域上，拖动标题旁的手柄可调整「书签」「最近访问」「热门网站」的顺序；也可用 Tab 聚焦手柄后按 ↑ / ↓。顺序自动保存，隐藏的区域在重新显示时保留原位置。

### 外观与布局

在「外观与设置」中选择风格和主题，调整卡片尺寸、图标大小、间距、圆角、文字及内容宽度。首页采用紧凑布局，书签标题、搜索框和设置按钮同排，卡片紧接下方。

背景支持纯色、渐变和本地壁纸，可设置适配方式、模糊、亮度和遮罩。使用自定义背景时，背景上的标题和提示文字会加上与当前风格一致的衬底。设置变更会同步到同一浏览器配置文件中已打开的新标签页。

### 快捷操作

| 按键 | 作用 |
| --- | --- |
| `Ctrl / Cmd + F` | 搜索 |
| 方向键 | 在卡片之间移动焦点 |
| `Enter` | 打开选中的书签或文件夹 |
| `F2` | 编辑选中的书签或文件夹 |
| `Delete` | 打开删除确认 |
| `Esc` | 关闭弹窗或返回上层 |
| 中键，或 `Ctrl / Cmd + 点击` | 在后台标签页打开 |
| `Shift + 点击` | 在新标签页打开 |

## 数据与权限

基础权限为 `bookmarks` 和 `storage`，分别用于原生书签和本地设置。Chrome／Edge 另用 `favicon` 读取浏览器本地网站图标。可选权限 `history`、`topSites` 仅在设置中点击授权后获取，分别用于最近访问和热门网站；未授权不读取，撤销权限后清空对应显示。

设置、自定义图标和壁纸仅保存在本机；历史记录和热门网站只读取到页面内存，不另行持久化或上传。完整说明见[隐私说明](public/privacy.md)。

## 常见问题

**为什么有些网站显示占位图标？**

Chrome／Edge 读取的是浏览器本地缓存的网站图标，没访问过的网站可能还没有缓存，访问一次后通常就会出现。Firefox 没有这个接口，默认都显示占位图标。两种情况都可以右键书签选择“自定义图标”，上传自己的图片。

**删除的书签能找回吗？**

Pinora 没有撤销功能，删除会直接作用于浏览器书签。大量整理前，建议先在浏览器的书签管理器里导出一份备份。

**换电脑或换浏览器后，设置会跟着走吗？**

书签本身由浏览器同步，登录同一账号即可。Pinora 的设置、自定义图标和壁纸只保存在本机，不会同步，需要在新设备上重新设置。

**卸载 Pinora 后书签还在吗？**

在。Pinora 读写的是浏览器自己的书签，卸载只会清除 Pinora 自己的设置、图标和壁纸。

**装好后新标签页没有变成 Pinora？**

浏览器询问是否保留新标签页更改时，要选择保留。如果还装了其他接管新标签页的扩展，只有一个会生效，先停用其他的。

**Chrome／Edge 版能删除解压后的目录吗？**

不能。以“加载已解压的扩展”安装时，浏览器每次运行都从这个目录读取文件，删除后扩展就无法使用。

## 本地开发

需要 **Node.js 22+**。在项目目录安装依赖并构建：

```powershell
npm ci
npm run build
```

产物位于 `dist/`。在 Chrome / Edge 扩展管理页开启“开发者模式”，通过“加载已解压的扩展”选择该目录，即可使用真实浏览器书签。修改源码后重新执行 `npm run build`，再重新加载扩展并刷新新标签页。Firefox 的调试方式见下方[在 Firefox 中调试](#在-firefox-中调试)。

### 界面预览

```powershell
npm run dev
```

打开[开发预览](http://127.0.0.1:5173/?preview=1)。预览使用合成书签，刷新后重置；真实浏览器 API 需要通过加载扩展验证。

### 在 Firefox 中调试

Firefox 需要专用的 `.xpi` 包，生成方法见[打包与发布](docs/release.md)。本地生成的包未经签名，只能临时载入：

1. 打开 `about:debugging#/runtime/this-firefox`。
2. 点击“临时载入附加组件”，选择 `.xpi` 文件，无需解压。
3. 打开新标签页，确认保留新标签页更改。

临时载入的扩展在重启 Firefox 后失效。如果已安装商店版，先在 `about:addons` 中停用它，避免两个版本同时接管新标签页。

### 检查与测试

```powershell
npm run check
npx playwright install chromium
npm run test:e2e
```

`check` 依次执行类型检查、Lint、单元测试和生产构建。E2E 使用已构建的 `dist/` 和独立测试配置文件，修改源码后需先构建。验证结果和限制见[验证记录](docs/validation.md)。

## 打包与发布

生成 Chrome／Edge 的 `.zip`、Firefox 的 `.xpi`，以及准备商店提交材料，见[打包与发布](docs/release.md)。打包脚本需要 Windows PowerShell。

## 项目文档

- [功能规格](docs/specification-v1.md)
- [架构](docs/architecture.md)
- [界面与接口契约](docs/ui-contract.md)
- [验证记录](docs/validation.md)
- [打包与发布](docs/release.md)
- [商店提交指南](docs/store/README.md)
- [隐私说明](public/privacy.md)
- [第三方许可](public/THIRD_PARTY_NOTICES.md)

## 许可证

Pinora 采用 [MIT 许可证](LICENSE)。第三方组件的许可证见[第三方许可](public/THIRD_PARTY_NOTICES.md)。
