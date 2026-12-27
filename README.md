<div align="center">
<image src="./images/logo.png" height="100"></image>
<h1>bilibili 页面净化大师</h1>
<a href="https://greasyfork.org/zh-CN/scripts/479861"><img alt="Greasyfork Version" src="https://img.shields.io/greasyfork/v/479861?style=flat-square"></a>
<a href="https://greasyfork.org/zh-CN/scripts/479861"><img alt="Downloads Total" src="https://img.shields.io/greasyfork/dt/479861?style=flat-square"></a>
<a href="https://greasyfork.org/zh-CN/scripts/479861"><img alt="Downloads Per Day" src="https://img.shields.io/greasyfork/dd/479861?style=flat-square"></a>
<a href="https://greasyfork.org/zh-CN/scripts/479861"><img alt="Rating" src="https://img.shields.io/greasyfork/rating-count/479861?style=flat-square"></a>
<br>
<br>

[安装使用](#安装) / [功能介绍](#功能介绍) / [浏览器适配](#浏览器适配) / [净化效果](#净化效果对比) / [插件兼容](#与其他-bilibili-插件的兼容性) / [数据备份](#数据导入与导出)
<br>
<br>

</div>

## 页面净化优化与视频、评论、动态、专栏过滤

- **页面净化优化**：净化顶栏、视频列表、播放器、评论区等，去除无用元素，优化部分功能

- **视频过滤**支持时长、UP 主 UID、标题关键词、BV 号等规则

- **评论过滤**支持作者 UID、关键词、评论类型、用户等级等规则

- **动态过滤**支持发布人 UID、视频标题、动态内容等规则

- **专栏过滤**支持作者 UID、昵称关键词和标题关键词等规则

![](images/preview.png)

## 安装

### 前提：允许运行用户脚本

Firefox 无需操作，Edge / Chrome 操作如下：

1. 右键单击脚本管理器（暴力猴/篡改猴/脚本猫）
2. 点击 "管理扩展程序"
3. 若出现 "允许运行用户脚本" 选项，启用它
4. 启用 "开发者模式"
5. 重启浏览器

![Edge](images/how-to-install-on-edge.png)

![Chrome](images/how-to-install-on-chrome.png)

### 版本选择

浏览器和脚本管理器需满足 [**浏览器适配**](#浏览器适配) 要求

| **更新源**   | **链接**                                                                                                         | **介绍**               |
| ------------ | ---------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Greasyfork   | [前往 Greasyfork 安装](https://greasyfork.org/zh-CN/scripts/479861)                                              | 稳定版                 |
| Github       | [点击安装](https://raw.githubusercontent.com/festoney8/bilibili-cleaner/release/bilibili-cleaner.github.user.js) | 测试版                 |
| JSDelivr CDN | [点击安装](https://cdn.jsdelivr.net/gh/festoney8/bilibili-cleaner@release/bilibili-cleaner.jsdelivr.user.js)     | 测试版，解决连接性问题 |

## 使用

> [!CAUTION]
>
> - **如果启用了大量功能、或屏蔽了大量内容，请定期备份**
> - **更换电脑或浏览器务必备份，[备份方法](#数据导入与导出)**

> [!IMPORTANT]
>
> - **重要：下列页面均有独立菜单，不同页面菜单不同，请在相应页面打开菜单进行设置**
> - **页面净化优化：**「首页、播放页、番剧播放页、直播间、搜索页、动态页、热门页、分区页」
> - **视频过滤：**「首页、播放页、搜索页、热门页、分区页、空间页」
> - **评论过滤：**「播放页、番剧播放页、动态页、空间页」
> - **动态过滤：**「动态页」
> - **专栏过滤**在搜索页设置
> - **快捷按钮：** 显示在页面角落的快捷组件，需手动启用
> - **夜间模式开关：** 快速切换日间、夜间模式

![](images/usage.png)

### UID 黑名单与旧昵称迁移

视频、评论、动态、专栏各有一份 UID 黑名单，原来的开关设置保留。启用对应的 UID 过滤后，右键单击作者昵称，核对菜单里的 UID 再选择屏蔽。也可在设置中打开「编辑 … UID 黑名单」，每行输入一个正整数，保存时自动去重。删除一行再保存即可解除屏蔽。若仍能看到该作者，也可以右键解除屏蔽。

视频和专栏的同一作品能确认多位作者时，右键可单独操作点中的作者，也可选「屏蔽该作品已识别作者」。批量操作只添加菜单列出的 UID，自动去重，不解除已有屏蔽。任一已识别作者命中即可触发该作品的用户过滤。相邻的搜索用户、转发原文作者和被回复者不会因此被批量加入。

**升级后需要手动迁移旧昵称。** 旧名单原样保留，但不再参与用户黑名单匹配。打开相应编辑器，点击「查看旧昵称名单（只读）」，在确认是原账号后，从个人空间地址 `space.bilibili.com/<UID>` 复制数字到新名单。不要把纯数字昵称直接当成 UID。改名、昵称被他人使用、账号注销等情况下，单凭旧昵称无法确认账号，可以留待以后核对。

备份中带 `BILICLEANER_` 前缀和不带前缀的旧昵称名单同时存在时，两份都保留，只读区合并去重显示。若 UID 存储格式异常，仍使用可确认的条目，编辑器会提示并暂停写入，右键也不会覆盖原数据。请先备份并核对脚本存储，尤其不要使用已丢失精度的数字。

其他标签页修改 UID 名单时，已启用该规则的页面会通过脚本管理器的存储变更通知重新检查。未收到通知时，可重新聚焦页面或重新启用规则。编辑期间名单被其他页面修改时，请先复制要保留的改动，放弃本次编辑，重新打开核对后再保存。

| 页面 | UID 来源与范围 |
| --- | --- |
| 首页、新版分区、播放页和播放列表推荐、视频搜索 | UP 主的空间链接。搜索用户卡及卡内视频可使用该用户的空间链接。各页共用视频名单，开关独立。 |
| 热门、每周必看、排行榜 | UP 主空间链接或该视频数据中的 `owner.mid`。 |
| 视频、播放列表、番剧、动态、空间、活动页的评论 | 一级评论和二级回复各取自己的 `member.mid` 或 `mid`，不取被回复或被提及的人。 |
| 动态页的全部动态、非直播页的顶栏动态 | 两处共用动态名单。优先使用发布人信息，必要时将页面已加载的数据按动态 ID 或作品链接与卡片关联。转发按发布人处理。 |
| 专栏搜索 | 专栏作者的空间链接。 |

个人空间的视频和动态列表原本就没有作者黑名单。动态页切到单个发布人时仍不按发布人屏蔽。缺少可靠 UID 时，该条内容跳过用户黑名单，其他规则照常执行。独立的昵称关键词、白名单和 BV 号等规则保留原有含义和优先级。

按 UID 查到的当前昵称不能证明只有昵称的卡片属于该账号，也无法还原旧昵称的归属。这里不向外部接口发送名单查询昵称。顶栏和动态页只在本页内存中关联已加载的内容。若启用过晚、页面没有通过可观察的 fetch 加载数据或同一作品对应多个发布人，且卡片本身缺少 UID，可能漏筛。启用后可刷新页面重新加载。

## 功能介绍

### 1. 页面净化

- 净化新版 bilibili 网页，默认用户已登录，大会员体验最佳
- 混搭各种功能，调节浏览器缩放比例，可得到满意的页面效果
- 不做老版本页面适配，不做未登录状态适配
- 已知问题：
    - 给 UP 主充电时，若出现 **充电窗口载入失败 (报错NaN)**，请关闭通用项「URL参数净化」，刷新页面再充电
    - 特殊活动直播，调节脚本设置后需刷新页面才生效，弹幕净化不生效

### 2. 视频过滤

- **每个页面有独立的功能开关，但标题关键词黑、白名单全站共用一份**
- 白名单可以豁免 UP 主 UID 等普通过滤规则，单独屏蔽的 BV 号仍会被隐藏
- 启用 UP 主 UID 过滤后，右键单击 UP 主即可屏蔽
- 启用 BV 号过滤后，右键单击视频标题即可屏蔽
- 「标题关键词过滤」和「标题关键词白名单」大小写不敏感，均支持正则
- 正则用 `/ ... /` 括起来，如：`/abc|\d+/`，无需flag（默认`ius`模式，大小写不敏感，支持跨行）
- 视频过滤在带 `index.html` 后缀的首页不生效，请使用无后缀首页 https://www.bilibili.com/

> [!NOTE]
>
> - **时长过滤不宜过长，推荐 60~90 秒**，否则会错过优质视频
> - **关键词不宜过于简单**，可能造成误伤，屏蔽过多视频影响浏览体验
> - **编写正则要慎重**，可能造成大量视频屏蔽和频繁载入
> - **编写白名单注意影响范围**，白名单权限高，可能会让不喜欢的视频出现
> - **屏蔽后，如果视频没有消失，很可能命中了白名单**
> - 你不喜欢的低创 UP 主可能在「热门视频、每周必看、排行榜」出没，记得去热门页屏蔽一波
> - 遇到喜欢的高质量 UP 主，可以顺手加入白名单
> - 这里有一些常见标题关键词整理：[查看](./NOTE.md)

### 3. 评论过滤

- 启用评论用户 UID 过滤后，在评论区右键单击用户名即可屏蔽
- 关键词黑名单大小写不敏感。正则语法：`/abc|\d+/`，无需flag（默认`ius`模式，大小写不敏感，支持跨行）
- 评论白名单可以豁免用户 UID 过滤。广告等强制过滤规则仍按原优先级处理
- **关键词不宜过于简单**，会误伤很多评论
- **编写正则要慎重**，可能造成大量评论屏蔽和频繁载入
- **屏蔽后，如果评论没有消失，很可能命中了白名单**

## 浏览器适配

### Chrome / Edge 等 Chromium 内核浏览器

- **要求 Chromium 内核版本 >= 105**，内核版本过低会导致大量功能失效，如：无法净化顶栏

### Firefox

- **Firefox 103~120，开启高级设定**
    - 打开网址 [about:config](about:config)，若出现风险提示，点击「接受风险并继续」
    - 搜索 `layout.css.has-selector.enabled` ，将这一项的开关改为 `true`，并刷新网页
- **Firefox >= 121，无需修改设定**

### Safari

- 要求 Safari 版本 >= 15.4
- 未测试功能可用性

### 移动端

- 本插件专注 PC 端网页，不做移动端网页适配
- 若强行使用，建议 Firefox/Edge 手机版 + 篡改猴扩展

### 脚本管理器

| 脚本管理器                                                 | 是否支持 | MV3 标准 | 备注           |
| ---------------------------------------------------------- | -------- | -------- | -------------- |
| [Tampermonkey (篡改猴)](https://www.tampermonkey.net/)     | ✔️       | ✔️       | 完全测试，推荐 |
| [Violentmonkey (暴力猴)](https://violentmonkey.github.io/) | ✔️       | ✔️       | 部分测试       |
| [ScriptCat (脚本猫)](https://docs.scriptcat.org/)          | ✔️       | ✔️       | 部分测试       |
| Greasemonkey                                               | ❌️       | ❌️       | 未测试         |
| Stay                                                       | ❌️       | ❌️       | 无法运行       |

## 净化效果对比

<details>
<summary><b>展开查看</b></summary>

![](images/screenshot-filter.webp)

![](images/screenshot-video.webp)

![](images/screenshot-homepage.webp)

![](images/screenshot-dynamic.webp)

![](images/screenshot-popular.webp)

</details>

## 与其他 bilibili 插件的兼容性

<details>
<summary><b>展开查看</b></summary>

### 1. 与 [Bilibili-Evolved](https://github.com/the1812/Bilibili-Evolved) 的兼容性

- 绝大多数功能兼容，小部分功能重复，均不会产生崩坏

- **隐藏首页banner**
    - 使用「Evolved 夜间模式」时，开启 Evolved 的「隐藏顶部横幅」，关闭本脚本的「隐藏 banner」
    - 使用「Evolved 顶栏」时，开启 Evolved 的「隐藏顶部横幅」，关闭本脚本的「隐藏 banner」
    - 不使用「Evolved 顶栏」时，关闭 Evolved 的「隐藏顶部横幅」，开启本脚本的「隐藏 banner」

- **清爽首页、极简首页** 会接管首页布局，本脚本对其无效

### 2. 与 [Bilibili-Gate](https://github.com/magicdawn/bilibili-gate) 的兼容性

- **兼容**，Bilibili-Gate 自带 UP 主黑名单、标题关键词过滤，在首页无需使用本插件的过滤功能

### 3. 与 [Bilibili 旧播放页](https://github.com/MotooriKashin/Bilibili-Old) 的兼容性

- **不兼容**，旧播放页脚本完全接管页面，使用该脚本时请在脚本管理器中关闭本净化脚本，以免造成干扰

### 4. 与 [Pakku.js](https://github.com/xmcp/pakku.js) 的兼容性

- **兼容**，推荐搭配使用

### 5. 与 [BewlyBewly](https://github.com/hakadao/BewlyBewly) 的兼容性

- 不兼容 BewlyBewly 新版首页
- 兼容 BewlyBewly 使用原版 B 站首页

</details>

## 数据导入与导出

- 更换电脑或浏览器时，需全选油猴插件内所有脚本，一并导出数据，在另一设备恢复
- TamperMonkey 和 ViolentMonkey 插件的同步脚本功能只能同步代码，但不同步数据，同步数据请使用导入导出或云端备份功能

<details>
<summary><b>导出数据</b></summary>

![](images/how-to-export.png)

</details>
<details>
<summary><b>导入数据</b></summary>

![](images/how-to-import.png)

</details>
<details>
<summary><b>备份数据到云端</b></summary>
<br>

- 这一操作将备份 TamperMonkey 内所有脚本代码及其本地数据到云端
- 点击 **显示备份** 按钮查看历史备份
- ViolentMonkey 插件无这一功能，只支持备份到本地

![](images/how-to-backup-to-cloud-drive.png)

</details>
<details>
<summary><b>复制 JSON 数据</b></summary>
<br>

- 可通过开启插件管理器的高级模式，复制脚本 JSON 数据，可用于保存或快速在另一设备导入
- 请勿在未知后果的情况下编辑 JSON 数据

![](images/how-to-edit-1.png)
![](images/how-to-edit-2.png)
![](images/how-to-edit-3.png)

</details>

## 鸣谢

- [vite-plugin-monkey](https://github.com/lisonge/vite-plugin-monkey)
- [vue.js](https://vuejs.org/)
- [vueuse](https://github.com/vueuse/vueuse)
- [pinia](https://github.com/vuejs/pinia)
- [tailwindcss](https://github.com/tailwindlabs/tailwindcss)
- [headlessui](https://github.com/tailwindlabs/headlessui)

## 开发

使用 Node.js 24 运行 `node --test "tests/*.test.mjs"` 可离线执行 UID 过滤和回归测试，无需安装项目依赖。测试使用模拟页面、内存存储和组件脚本替身，不访问 B 站或浏览器数据。未覆盖真实 DOM、Vue 模板渲染和脚本管理器通知时序。

<details>
<summary><b>展开查看</b></summary>
<br>

- 分支介绍
    - main 分支只用于发布测试版和稳定版
    - dev 分支用于开发，可 PR 到本分支
    - release 分支由 CI 管理，用于存储 Github/JSDelivr 源

- 环境要求
    - node.js >= 24
    - pnpm >= 12
    - 使用新版 Chrome / Edge / Firefox，安装 tampermonkey 或 violentmonkey

- 编译运行
    1. clone 项目，`pnpm i` 安装依赖
    2. 使用 `pnpm dev` 进入 dev 模式，会自动打开浏览器安装开发用脚本（由 vite-plugin-monkey 控制）
        - dev 模式下，修改 vue/scss 代码并保存时可实时生效，修改 typescript 会触发页面自动刷新
    3. 使用 `pnpm build` 构建，产物在 `dist` 文件夹内

</details>
