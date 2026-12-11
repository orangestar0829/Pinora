<p align="center">
  <img src="public/icons/icon-128.png" width="96" height="96" alt="Pinora icon">
</p>

<h1 align="center">Pinora</h1>

<p align="center">
  Turn your browser bookmarks into an everyday new tab page.<br>
  Pinora reads and organizes your browser's native bookmarks in Chrome, Edge and desktop Firefox. No account, no ads, no telemetry.
</p>

<p align="center">
  <a href="https://addons.mozilla.org/firefox/addon/pinora/"><img src="https://img.shields.io/amo/v/pinora?label=Firefox%20Add-ons&logo=firefoxbrowser&logoColor=white" alt="Firefox Add-ons"></a>
  <a href="https://github.com/orangestar0829/Pinora/releases/latest"><img src="https://img.shields.io/github/package-json/v/orangestar0829/Pinora?label=version" alt="Version"></a>
  <img src="https://img.shields.io/badge/Chrome%20%7C%20Edge%20%7C%20Firefox%20140%2B-supported-4c8bf5" alt="Supports Chrome, Edge and Firefox 140+">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT license"></a>
</p>

<p align="center"><a href="README.md">简体中文</a> · <b>English</b></p>

> **Note:** The Pinora interface is in Simplified Chinese. Menu names below are given in Chinese with an English translation.

![Pinora in the frosted glass style](artifacts/pinora-glass.png)

More styles and dark mode (click to enlarge):

| Warm paper | Colorful collage | Dark mode |
| :---: | :---: | :---: |
| <a href="artifacts/pinora-light.png"><img src="artifacts/pinora-light.png" alt="Warm paper style"></a> | <a href="artifacts/pinora-bento.png"><img src="artifacts/pinora-bento.png" alt="Colorful collage style"></a> | <a href="artifacts/pinora-dark.png"><img src="artifacts/pinora-dark.png" alt="Warm paper style in dark mode"></a> |

See also the [appearance settings](artifacts/pinora-settings.png). The bookmarks in these screenshots are synthetic samples from an isolated test profile, with icons uploaded through the custom icon feature.

## Features

- **Organize native bookmarks**: pick a bookmark folder as your home page, browse subfolders, search, edit, move and delete bookmarks, drag to reorder or drop into folders, and set custom icons.
- **Show the pages you use**: optionally turn on recent visits and top sites, choose how many rows each shows, and reorder the sections on the home page.
- **Make it yours**: warm paper, frosted glass and colorful collage styles; light, dark or system theme; adjustable card layout; solid color, gradient or local wallpaper backgrounds.
- **Your data stays on your device**: settings, icons and wallpapers are stored locally. Bookmarks and browsing data are never uploaded, and no third-party icon service is used.

## Install

### Firefox

Requires desktop Firefox 140 or later.

1. Open [Pinora on Firefox Add-ons](https://addons.mozilla.org/firefox/addon/pinora/) and click "Add to Firefox".
2. Open a new tab. When Firefox asks whether to keep the new tab change, choose to keep it.
3. In settings, choose the bookmark folder to show.

Firefox updates the add-on automatically.

Firefox has no Chromium-style local favicon API, so sites show placeholder icons by default. Custom icons still work.

### Chrome / Edge

1. Download the latest `Pinora-<version>.zip` from the [Releases page](https://github.com/orangestar0829/Pinora/releases/latest) and unzip it to a permanent folder.
2. Open `chrome://extensions` or `edge://extensions` and turn on Developer mode.
3. Click "Load unpacked" and select the unzipped folder.
4. Open a new tab and choose the bookmark folder to show in settings.

To upgrade, replace the folder contents with the new version, click "Reload" on the extensions page, then refresh any open new tabs. Keep the folder: the browser reads the extension from it every time it runs.

## Using Pinora

### Bookmarks and search

Choose your home folder in 外观与设置 → 外观 → 书签文件夹 (Appearance & Settings → Appearance → Bookmark folder). The home page and search only show this folder and its subfolders.

- Right-click a bookmark to edit, delete, move it or set its icon. Right-click a folder to rename or delete it.
- Drag a bookmark to reorder it within a folder or drop it into another folder.
- Add new bookmarks with the browser's own bookmark button or bookmark manager. Empty folders also offer an "add first bookmark" button.

**Changes apply directly to your browser's bookmarks.** Deleting a non-empty folder asks for confirmation. Bookmark sync is still handled by your browser.

### Recent visits and top sites

In 外观与设置 → 布局 → 主页内容 (Appearance & Settings → Layout → Home content), grant each permission, turn each section on or off, and show **1–4 rows**. Recent visits come from your browsing history; top sites come from the browser's most visited list.

Both lists are read once when a new tab opens and then stay as they are: browsing elsewhere or returning to the page does not reorder them or add entries. The next new tab shows the latest lists. History you delete in the browser leaves Recent visits right away.

Both sections appear below your bookmarks and hide while you search or browse a subfolder. Hover a section and drag the handle next to its title to reorder Bookmarks, Recent visits and Top sites, or focus the handle with Tab and press ↑ / ↓. The order is saved automatically.

### Appearance and layout

In Appearance & Settings, pick a style and theme, and adjust card size, icon size, spacing, corner radius, text and content width. Backgrounds can be a solid color, a gradient or a local wallpaper, with fit, blur, brightness and overlay controls. Changes apply to all open new tabs in the same browser profile.

### Keyboard and mouse shortcuts

| Key | Action |
| --- | --- |
| `Ctrl / Cmd + F` | Search |
| Arrow keys | Move focus between cards |
| `Enter` | Open the focused bookmark or folder |
| `F2` | Edit the focused bookmark or folder |
| `Delete` | Ask to delete the focused item |
| `Esc` | Close a dialog or go up one level |
| Middle-click, or `Ctrl / Cmd + click` | Open in a background tab |
| `Shift + click` | Open in a new tab |

## Permissions and privacy

Required permissions are `bookmarks` (your native bookmarks) and `storage` (local settings). Chrome and Edge also use `favicon` to read site icons cached by the browser. The optional `history` and `topSites` permissions are requested only when you click to grant them in settings. Without them, that data is never read, and revoking a permission clears its section.

Settings, custom icons and wallpapers stay on your device. History and top sites are read into page memory only, never saved separately or uploaded. See the full [privacy policy](public/privacy.md) (in Chinese).

## FAQ

**Why do some sites show a placeholder icon?**

Chrome and Edge show icons the browser has cached locally, so sites you haven't visited may not have one yet. Visiting the site once usually fixes it. Firefox has no such API and always shows placeholders. In either case, right-click a bookmark and choose 自定义图标 (Custom icon) to upload your own image.

**Can I recover a deleted bookmark?**

Pinora has no undo, and deleting removes the bookmark from your browser. Before a big cleanup, export a backup from your browser's bookmark manager.

**Do my settings follow me to another computer or browser?**

Your bookmarks sync through your browser as usual. Pinora's settings, custom icons and wallpapers are stored only on this device and are not synced.

**Are my bookmarks kept if I uninstall Pinora?**

Yes. Pinora works on your browser's own bookmarks. Uninstalling only removes Pinora's settings, icons and wallpapers.

**My new tab didn't change to Pinora.**

When the browser asks whether to keep the new tab change, choose to keep it. If another extension also replaces the new tab page, only one can win, so disable the other one.

**Can I delete the unzipped folder in Chrome / Edge?**

No. An unpacked extension is loaded from that folder every time the browser runs.

## Development

Requires **Node.js 22+**.

```powershell
npm ci
npm run build      # output in dist/
npm run dev        # UI preview with synthetic bookmarks: http://127.0.0.1:5173/?preview=1
npm run check      # type check, lint, unit tests and production build
npx playwright install chromium
npm run test:e2e   # end-to-end tests against the built dist/
```

Load `dist/` with "Load unpacked" in Chrome or Edge to test with real bookmarks. After changing the source, rebuild, reload the extension and refresh the new tab.

For Firefox, build the `.xpi` described in [Packaging and release](docs/release.md) and load it temporarily from `about:debugging#/runtime/this-firefox`. If the store version is installed, disable it first in `about:addons`.

Packaging scripts require Windows PowerShell. Project documentation is in Chinese; see the [Chinese README](README.md#项目文档) for the full list.

## License

Pinora is released under the [MIT License](LICENSE). Third-party licenses are listed in [THIRD_PARTY_NOTICES](public/THIRD_PARTY_NOTICES.md).
