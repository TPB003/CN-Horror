<div align="center">

# 《归灯》· 连云老街异闻

**夜里有人叫你名字，不要应。**

一款中式民俗恐怖场景游戏 —— 画面与声音讲故事，没有文字页。

[![CI](https://github.com/TPB003/CN-Horror/actions/workflows/ci.yml/badge.svg)](https://github.com/TPB003/CN-Horror/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-7e1f1a.svg)](LICENSE)
[![React](https://img.shields.io/badge/React-19-2c445e.svg)](https://react.dev)
[![Three.js](https://img.shields.io/badge/Three.js-0.180-131a1c.svg)](https://threejs.org)
[![Cloudflare Pages](https://img.shields.io/badge/Cloudflare-Pages-c97b2d.svg)](https://pages.cloudflare.com)

[**▶ 在线体验**](https://cn-horror.pages.dev/) · [番外副本「考棚教室」](https://cn-horror.pages.dev/kaopeng.html) · [整体规划](docs/整体规划-场景游戏版.md) · [参与贡献](CONTRIBUTING.md)

建议戴耳机 · 手机与桌面均可 · 一夜走完

<img src="public/assets/scenes/01-hutong-entry.webp" alt="雨夜老街：灯笼光池与远处低头的人影" width="880">

</div>

---

## 这是什么

沈归收到母亲沈映禾留下的信，回到连云港老街，追查 2006 年暴雨夜一桩「错名与归魂」的旧案：红衣新娘顾秋禾与港口捞起的无名尸体陆守成随两支队伍在石巷相遇，雨水冲淡客簿上的姓名；八岁的沈归落水，沈映禾救他上岸后被潮水带走。她以自己的姓名登记，写下「带沈归归家」的去向，梁叔却把水痕里残存的「沈｜归家」误抄成「沈归」。

从此，这条街上的人叫他，叫的都不是他。

玩家在一夜之间走完十二个副本：每站先立一条规矩，再看它被破掉。结尾在石桥上亲手做选择——点灯送母亲回家，或接过黄灯，守这条巷子。

> 真实街区资料只作地理与文化背景；人物、客簿与灵异因果均为虚构。

## 怎么玩

十二站连通在同一条老街上：你控制主角提灯沿街前进后退，走进各站环境触发场景与任务，查完线索继续往前走。纸扎铺掌柜的眼珠会卡顿地跟随你——靠近时眼白泛红。犯忌失败累积忌值，下一次追猎更快。

每一站是一个完整副本，固定五拍：

**入场镜头 → 立规矩 → 自由探索 → 犯忌事件 → 补救与过场**

- 入场是全屏视频镜头（AI 生成、带恐怖音效），短剧式字幕叠在画面上，一句不超过 20 字；
- 规矩像墙上告示一样常驻画面——「不在座位上的人，不要替他答到」；
- 探索在 2.5D 场景里点热点、捡道具、开背包，查够线索才能继续前行；
- 犯忌的瞬间先全静半秒，再出事；
- 没有文字页，没有选项菜单。结局是亲手做的动作，不是点的按钮。

## 十二站 · 一夜

| 站 | 副本 | 规矩 |
| --- | --- | --- |
| 01 | 雨夜街口 | 夜里有人叫你名字，不要应 |
| 02 | 旧书摊 | 扉页上的名字，不要念出声 |
| 03 | 旧课桌 | 别人写了一半的字，不要替他写完 |
| 04 | 祖宅 | 嫁衣不能碰，供品不能动 |
| 05 | 石街红白 | 红白队相遇，让路，莫回头 |
| 06 | 纸扎铺 | 纸人没点眼睛，不能给它起名字 |
| 07 | 客栈后廊 | 门槛不能踩，夜里过廊不要数门 |
| 08 | 旧戏台 | 台上喊错名字，台下不要答应 |
| 09 | 老影院 | 胶片里的人看你时，不要暂停 |
| 10 | 游戏铺 | 第三次存档，不要读 |
| 11 | 旅社账房 | 核对名字时，一个字都不能念错 |
| 12 | 黎明石桥 | 灯只能点一盏。点错的人，回不了家 |

另有番外副本 **「考棚教室」**（`/kaopeng.html`）：第一人称坐在破败教室里，全班低头站立等点名。点到错名时，不要答到。素材根源是海州石室书院的考棚与科举唱名入场，见 [民俗与地方志素材](docs/research/考棚教室副本-民俗与地方志素材.md)。

<div align="center">
<img src="public/assets/scenes/05-red-white-procession-v2.webp" alt="石街红白：红衣送亲与白衣送葬静止对峙" width="430">
<img src="public/assets/scenes/09-old-cinema.webp" alt="老影院：银幕合影中间的人太高" width="430">
</div>

## 中式恐怖的五条铁律

1. **先立规矩，再破规矩** —— 恐怖来自秩序被轻轻弄错一处，不是怪物扑脸。
2. **日常异化，不造怪物** —— 馄饨摊、课桌、账簿、街机，都是你见过的东西，只是人不对了。
3. **红白撞色** —— 青灰夜色七成、惨白纸色两成、大红只占一处焦点。
4. **声音先行，留白收尾** —— 最吓人的是声音停住的那半秒；从不把鬼讲明白。
5. **因果闭环** —— 每个错名都有来历，每条规矩都有代价，悲剧在最后收口。

民俗素材严格分层：**典籍记载 / 地方实践 / 作品分析 / 创作转译**。查无出处的说法进否决清单，不进剧情——例如天启《淮安府志》「吴承恩云台山采风」经核对是误引，本作不用。真实风水、玄学规则只进谜题、只作用于虚构人物，永不作用于玩家。

## 技术构成

| 层 | 实现 |
| --- | --- |
| 应用 | React 19 + TypeScript + Vite，多页入口（主线 + 番外） |
| 场景 | Three.js 程序化建模十二站 + 绘画远景 2.5D，电影镜头漂移、光池与暗部、胶片颗粒 |
| 入场视频 | AI 生成 8 秒镜头带恐怖音效，以 base64 分片存仓库，构建时解码（`scripts/decode-videos.mjs`） |
| 剧情源 | Ink（`story/main.ink`），网站与小说共用同一事实来源 |
| 声音 | 原创 Web Audio 程序声景：雨、风、唢呐、拉魂腔、算盘、木鱼，全部实时合成，无采样 |
| 存档 | 本地保存进度、线索与探索记录 |
| 部署 | Cloudflare Pages，PR 自动出预览 |

无障碍：键盘可达、焦点可见、`prefers-reduced-motion` 降级、声音由玩家操作后才启动且有持续可见的静音/音量控制、关键听声线索有文字替代。

## 本地开发

需要 Node.js 22 与 npm：

```bash
npm ci
npm run dev
```

质量检查与生产构建：

```bash
npm run lint
npm run typecheck
npm test
npm run story:validate   # 剧情与来源校验
npm run story:export     # 导出小说版（与故事源同步）
npm run test:e2e
npm run build            # 产物写入 dist/，勿手改
npm run preview
```

## 目录结构

| 目录 / 文件 | 内容 |
| --- | --- |
| `src/` | React 应用、副本流程（`data/stationFlow.ts`）、探索数据、音频、Three.js 场景 |
| `src/classroom/` | 番外副本「考棚教室」第一人称场景与点名玩法 |
| `src/three/` | 十二站程序化建模与材质纹理 |
| `story/` | Ink 故事源、来源登记、校验与小说导出脚本 |
| `novel/` | 从 Ink 导出的小说版 |
| `public/assets/` | 场景绘画、线索物件、入场视频分片 |
| `docs/整体规划-场景游戏版.md` | 场景游戏整体规划与分期 |
| `docs/research/` | 民俗、地方志与历史素材考据（含否决清单） |
| `docs/player-experience-audit.md` | 玩家体验与无障碍发版验收表 |
| `docs/architecture.md` / `docs/deployment.md` | 模块边界与 Cloudflare Pages 部署 |
| `AGENTS.md` / `CONTRIBUTING.md` | 协作规则与贡献流程 |

## 参与贡献

改动走分支与 Pull Request，不直接推主分支。开始之前先看：

- [贡献指南](CONTRIBUTING.md) —— 环境、分支命名、Conventional Commits、合并门槛
- [行为准则](CODE_OF_CONDUCT.md)
- [安全政策](SECURITY.md) —— 漏洞请私下报告

**每次更新请同步优化本 README**：功能、站点、截图与链接有变化时，在同一个 PR 里更新对应段落，让仓库首页永远等于游戏现状。

## 史实与创作边界

连云老街的石屋、石街、坡地与民国中西合璧街屋来自官方地点资料；场景模型是叙事模型，不是实测地图。故事以《聊斋志异·尸变》《西游记》第三回、当代请仙游戏研究及黑白无常的地域性研究说明创作来源，但不会把现代笔仙、红白双煞或影视僵尸规则伪装成古代统一民俗。所有图像与视频均为生成式概念素材，不作为现实街景、人物、器物或仪式的证据。

<div align="center">

**点灯，或者留灯。**

[在线体验](https://cn-horror.pages.dev/) · MIT License

</div>
