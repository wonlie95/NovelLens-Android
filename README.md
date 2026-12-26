<h1 align="center"><img src="docs/images/novellens.svg" width="36" alt=""> 小说伴读 NovelLens</h1>

<p align="center">
  <strong>读日语小说，逐句对照中文。圈词查读音，收藏生词随时复习。</strong>
  <br>Android 8.0+ · TXT / EPUB / PDF · 平假名注音 · 日语朗读
</p>

<p align="center">
  <a href="https://github.com/wonlie95/NovelLens-Android/releases/download/v2.0.0/NovelLens-Android-2.0.apk"><img src="docs/images/download.svg" alt="直接下载 Android 版 APK" width="242"></a>
</p>

<p align="center">
  <a href="https://github.com/wonlie95/NovelLens-Android/releases/download/v2.0.0/NovelLens-Android-2.0.apk">v2.0.0 · 28 MB</a> &nbsp;·&nbsp; <a href="https://github.com/wonlie95/NovelLens-Android/releases/latest">更新日志</a> &nbsp;·&nbsp; <a href="https://github.com/wonlie95/NovelLens">Windows 版</a>
</p>

<p align="center">
  <a href="docs/images/reading.png"><img src="docs/images/reading.png" alt="双语对照和汉字注音，切符在两句中都已高亮" width="32%"></a>
  <a href="docs/images/lookup.png"><img src="docs/images/lookup.png" alt="圈选切符，查看平假名、中文释义和例句" width="32%"></a>
  <a href="docs/images/night.png"><img src="docs/images/night.png" alt="夜读模式下的试读正文和生词高亮" width="32%"></a>
</p>

<p align="center">
  <em>双语阅读 · 圈词查义 · 夜读模式。截图来自正式版 APK 的界面资源，按手机尺寸渲染。</em>
</p>

## 先读一段，再试着查一个词

[下载 APK](https://github.com/wonlie95/NovelLens-Android/releases/download/v2.0.0/NovelLens-Android-2.0.apk)，在 Android 8.0 或更高版本的手机上安装。首次启动就能读内置短篇《海辺の切符》，不用先找电子书。

1. 长按第一句中的「切符」，拖动选区手柄圈住这两个字。气泡会显示读音 **きっぷ**、释义「车票、入场券」和例句。
2. 点「加入生词本」。点右上角的书本图标打开生词本。点词条可以改释义、写笔记、选颜色或标为重点。
3. 点「复习生词」，先回想读音和含义，再显示答案。每轮结束可以只练忘记的词，累计选过 10 次「记得」的词会退出复习队列。

<p align="center">
  <a href="docs/images/notebook.png"><img src="docs/images/notebook.png" alt="搜索和编辑生词、查看记忆次数" width="40%"></a>
  <a href="docs/images/review.png"><img src="docs/images/review.png" alt="复习潮風，显示答案后选择记得或不记得" width="40%"></a>
</p>

## 换成自己的小说

- 点「打开」导入小说，或点「粘贴」输入日文。重新选择同一份文件可回到上次读的页，粘贴的草稿单独保存。
- 点「原文」隐藏译文，点「双语」再对照。点「Aa」调整字号和纸张颜色。
- 点句子旁的喇叭只听这一句，点「朗读」听整页日文。请先在手机的文字转语音设置中安装日语离线语音包。暂停后从系统语音引擎报告的位置继续。

### 哪些功能需要联网？

打开电子书、阅读原文、汉字注音和复习生词都能离线使用。EPUB 和 PDF 支持显示插图。扫描版 PDF 可以查看原页，但没有 OCR，不能直接圈选图片中的文字。

双语模式会把当前页的原文逐句发送给所选翻译服务。免费自动模式无需个人密钥，依次尝试 Google、Bing、MyMemory 和 Lingva。遇到限流，可以单句重试或切换服务。查询新词时会把选中的词发送给 Jisho；已保存的词优先显示你的释义和笔记。

<details>
<summary><strong>从源码构建 Android 版</strong></summary>

准备 JDK 21、Android SDK 35 和 Gradle 8.11.1。在 `android/local.properties` 中设置 `sdk.dir`，从仓库根目录运行：

```sh
cd android
gradle assembleRelease
```

构建出的 APK 需要自行签名才能安装。仓库中不包含正式版的签名密钥。

</details>

<details>
<summary><strong>开源许可与第三方组件</strong></summary>

项目代码采用 [MIT 许可](LICENSE)。各组件遵循各自的许可：

- [Noto Sans JP](shared/OFL.txt) 使用 SIL Open Font License。
- [kuromoji.js](shared/kuromoji-LICENSE.txt) 使用 Apache License 2.0，另见[词典许可](shared/kuromoji-NOTICE.md)。
- [JSZip 3.10.1](shared/vendor/jszip-LICENSE.txt) 使用 MIT 许可。
- [PDF.js 4.10.38](shared/vendor/pdf-LICENSE.txt) 使用 Apache License 2.0。legacy 版由 esbuild 0.25.12 转为经典脚本，另见 [Adobe 字符映射表许可](shared/vendor/cmaps/LICENSE)。

</details>
