# Android 0.2.18 云端版（2026-12-02）

- 下载：[GitHub Release](https://github.com/Alhaitham-921/beileme/releases/tag/v0.2.18)。
- 应用 ID：`com.beileme.app`；versionCode：19；Android 7.0（API 24）及以上。
- 网站功能基线：`1f0cb51cd528ec208fef6ff9320c494d1b0a1a3d`，沿用当前网站的云端账号和学习记录。
- API：`https://black-hottest-controlling-retrieve.trycloudflare.com/api/v1`。本包内置当前网页代码，不依赖电脑 USB 转发；若云端域名更换，需要更新打包配置。

## 同步内容

包含最新情境流程和多角色交流、阅读分页与选句分析、中文对照导入、10 段长听力及英文理解题。复习时点击“查看短语搭配与例句”进入专用界面，例句、搭配和已有中文译文一起呈现，返回后保留原题。已移除不稳定的场景提示图，保留单词记忆图和九张图选择练习。

## 构建与验证

使用项目 Gradle Wrapper、已有 JDK 21 和 SDK 36，通过 `scripts/android.ps1 -Action Build` 构建。包内 `assets/public/index.html` 与本轮 Android 网页构建逐字节一致，未把本机接口地址打进安装包；APK 未包含服务端数据库、用户密码或模型 API Key。

签名验证通过，证书 SHA-256 与原 0.2.13 云端安装包一致：`350c837399fc1adc74d4aef88783d54d101e9f2f05ad7dafb12f419d9e196b09`。继续使用既有调试签名，以支持同签名旧版覆盖升级；不要为升级先卸载原应用。

已检查 APK 版本、包名、最低系统版本、内置最新界面、提示图移除以及真实云端健康状态和 Android 来源跨域。当前没有连接手机，未把安装与真机操作写成已验收。

安装包 SHA-256：`fc22139fd40b75ce1ff083bffe3a58426461d218b252aa40678dd5582bca668a`。Release 同时提供 `SHA256SUMS.txt`。
