# 奶龙 · Merry Christmas

一个跑在浏览器里的圣诞 3D 场景：three.js 渲染的奶龙模型 + 粒子/光晕后期 + 可拖动旋转的相机 + 可自定义的照片墙与背景音乐。整站是**纯静态单文件**，双击 `index.html` 就能看，不需要服务器、不需要联网。

![预览](preview.png)

## 特性

- three.js + WebGL2，GLB 模型内联进 JS，无外部请求
- UnrealBloom 光晕、粒子雪花、雾效、ACES 色调映射
- 鼠标/触摸拖拽旋转视角，惯性阻尼
- 照片墙与背景音乐可替换（构建时 base64 内联）
- 全部资源（字体、模型、图片、音频）打进产物体内，单文件夹拷走即可运行

## 目录结构

```
src/main.js              场景主逻辑（three.js）
src/index.template.html  页面模板，__FONT_B64__ 由构建脚本替换
vendor/                  three.js 及 jsm 模块、字体
models/naidong.glb       模型源文件
resources/bg.png         背景图
build.ps1                构建脚本
```

## 本地构建

需要 Node.js 18+ 与 PowerShell 7+。

```powershell
npx esbuild src/main.js --bundle --format=iife --alias:three=./vendor/three.module.js --outfile=app.js
.\build.ps1
```

产物是 `index.html`、`app.js`、`model.js` 三个文件，直接双击 `index.html` 打开。

`build.ps1` 做三件事：

1. `esbuild` 把 `src/main.js` 打成 `app.js`
2. `models/naidong.glb` gzip + base64 → `model.js`，同时把 `resources/images/*` 与 `resources/bg.png` 内联
3. 把 `vendor/greatvibes.b64` 填进模板生成 `index.html`

替换素材：把照片放进 `resources/images/`，音乐放进 `resources/mic/`，重跑 `build.ps1`。

## 分支与发布

- `main` 是源码分支，只放可维护的源文件
- 构建产物不进 git，从 [Releases](https://github.com/XuTingHai/nailong-christmas/releases) 下载或本地构建
- 场景是纯静态页面，可直接丢到 GitHub Pages、Cloudflare Pages、Vercel
- 仓库自带 `.github/workflows/pages.yml`：推 `main` 后自动构建并发到 GitHub Pages，仓库 Settings → Pages → Source 选 **GitHub Actions** 即可
- 公开 demo 不含照片与音乐（`resources/images/`、`resources/mic/` 未入库），构建时按需替换

## 大文件

`models/naidong_source.glb`（156 MB）超过 GitHub 单文件 100 MB 上限，未入库。需要的话用 Git LFS：

```bash
git lfs install
git lfs track "models/*.glb"
git add .gitattributes models/naidong_source.glb
```

## 许可

MIT，见 [LICENSE](LICENSE)。模型、照片、音乐等素材的权利归各自作者，替换前请确认授权。
