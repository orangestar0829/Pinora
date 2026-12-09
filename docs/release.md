# 打包与发布

本文面向维护者，说明如何生成安装包、发布到 GitHub Release，以及准备商店提交材料。日常开发见 [README](../README.md#本地开发)。

## 环境

- Node.js 22+
- Windows PowerShell：打包脚本 `scripts/package.ps1` 和 `scripts/prepare-submission.ps1` 依赖它。
- 生成商店截图时，还需要本机安装的 Microsoft Edge。

如果 PowerShell 的执行策略阻止加载 `npm.ps1`，把下文命令中的 `npm` 换成 `npm.cmd`。

## 生成安装包

以下命令都会先执行生产构建：

```powershell
npm run package:extension
npm run package:firefox
```

- `package:extension` 生成供 Chrome／Edge 使用的 `artifacts/Pinora-<版本>.zip`。
- `package:firefox` 生成供 Firefox 使用的未签名包 `artifacts/Pinora-<版本>-firefox.xpi`。Firefox 专用配置仅写入该包，不修改 `dist` 中的 Chrome／Edge 配置。

版本号取自 `package.json`，与构建后的 `manifest.json` 不一致时脚本会报错，需重新构建。

## 发布到 GitHub Release

安装包不纳入版本控制。发布时只将 Chrome／Edge 的 `.zip` 上传到 [GitHub Release](https://github.com/orangestar0829/Pinora/releases)，供用户下载安装。

Firefox 版通过 [AMO 商店](https://addons.mozilla.org/firefox/addon/pinora/)发布，GitHub Release 不附带 `.xpi`，避免用户装到未签名或过期的包。

`artifacts/` 只跟踪 README 引用的展示截图。测试生成的验收 JSON、浏览器截图和发布记录留在本地；需要归档的发布证据可随对应 GitHub Release 上传。

## 发布 Firefox 新版本

Pinora 已在 [AMO](https://addons.mozilla.org/firefox/addon/pinora/) 公开上架。每次更新都在原条目下上传新版本，Mozilla 审核签名后会自动推送给已安装的用户。

1. 同时调高 `package.json` 和 `public/manifest.json` 中的版本号。AMO 不接受重复的版本号，新版本必须大于已上传的版本。
2. 运行 `npm run check`，再运行 `npm run package:submission`，生成 XPI 和对应的源码包。
3. 在 [AMO 开发者中心](https://addons.mozilla.org/developers/addons)打开 Pinora，选择“上传新版本”（Upload New Version），上传 `firefox/Pinora-<版本>-firefox.xpi`。
4. 询问是否需要提交源码时选 Yes，上传同一批生成的 `firefox/Pinora-<版本>-source.zip`。
5. 填写版本说明，粘贴审核备注后提交，等待审核通过。

不要新建条目，也不要改用 On your own（自行分发），否则会和已上架的条目分开，用户收不到更新。扩展 ID `pinora@pinora.local` 保持不变。本地生成的未签名 XPI 只用于临时调试。

## 商店提交材料

```powershell
npm run package:submission
node scripts/capture-store-assets.mjs
```

材料输出到 `artifacts/submission/Pinora-<版本>/`，包含 Edge ZIP、Firefox XPI、审核源码 ZIP、构建说明、商店文案、权限用途、审核备注、图标和 1280×800 截图。素材脚本使用本机安装的 Edge 和独立测试配置文件，同时更新 README 引用的五张 1280×800 截图（`artifacts/pinora-*.png`）。E2E 测试的截图另存为 `artifacts/e2e-*.png`，不会覆盖 README 截图。

上传文件、公开隐私链接和表单填写说明见[商店提交指南](store/README.md)。源码包与对应 XPI 必须来自同一次生成，一同提交审核。
