# 小说伴读 Android

Android 日语阅读助手，支持原文译文对照、圈词查询、可编辑生词本、彩色标记、复习、离线汉字注音、日语朗读及 TXT、EPUB、PDF 导入，与 Windows 2.0 共享核心界面。朗读使用手机系统的日语语音引擎，需安装日语离线语音包；暂停后从语音引擎报告的位置继续。

## 2.0 阅读方式

打开即显示原创短篇《海辺の切符》。选择「打开电子书」导入 TXT、EPUB 或 PDF，重选同一份文件可恢复页码。粘贴文本单独保存为本机草稿。原文模式不发起新的正文翻译请求，双语模式把当前页的文字逐句送到所选服务。自动模式依次尝试 Google、Bing、MyMemory 和 Lingva，免费服务可能限流，单句失败可以重试。

圈选日文查词，已有词优先显示个人释义和笔记。点击生词本中的词可编辑，累计记得 10 次后退出复习队列。字号、纸张、注音、朗读速度随本机保存。扫描版 PDF 可显示页面图片，未提供 OCR。

EPUB、PDF 解析和注音均可在本地使用。新词在线查询使用 Jisho，翻译及在线词典需要联网。随包附带 JSZip 3.10.1（MIT），PDF.js 4.10.38（Apache-2.0，legacy 版由 esbuild 0.25.12 转为经典脚本），以及 Adobe 字符映射表。许可见 `shared/vendor/jszip-LICENSE.txt`、`shared/vendor/pdf-LICENSE.txt` 和 `shared/vendor/cmaps/LICENSE`。

## 构建

需要 JDK 21、Android SDK 35 和 Gradle 8.11.1。在 `android/local.properties` 中设置 `sdk.dir`，然后在 `android` 目录运行 `gradle assembleRelease`。构建出的未签名 APK 需要自行签名才能安装；发布签名密钥不包含在仓库中。

本项目代码以 MIT 许可发布。Noto Sans JP 字体采用 SIL Open Font License（`shared/OFL.txt`）；kuromoji.js 和词典许可见 `shared/kuromoji-LICENSE.txt` 与 `shared/kuromoji-NOTICE.md`。
