# ！？极其AI吃？！

一个完全运行在浏览器里的 2D 休闲街机小游戏。选择四位 Q 版萌宠之一，在四种
动态场景中收集食物、触发角色专属翻倍、堆叠奖杯加成，并躲开炸弹与电磁脉冲。

[在线试玩](https://ailoveeating.netlify.app/) ·
[GitHub Pages](https://neojin0123.github.io/hajimi-eat-game/)

![游戏开始界面](./netlify-desktop.png)

## 特性

- 四位可选角色，每位都有专属食物和双倍得分
- 水族馆、太空、熔岩洞窟、暖光书阁四种动态场景，每 60 秒轮换
- 分数越高，食物越小、移动越快，金色与炫彩食物逐步出现
- 奖杯连击加成、炸弹、电磁脉冲与最高分记录
- 键盘、方向键和触屏拖动操作，支持桌面与手机
- 无后端、无账号、无外部素材接口，打开网页即可游玩

## 操作

| 操作 | 按键 |
| --- | --- |
| 移动 | `WASD` / 方向键 / 触屏拖动 |
| 暂停 | `Esc` / `P` |
| 静音 | `M` |

## 本地运行

需要 Node.js 22.12 或更高版本。

```bash
npm install
npm run dev
```

开发服务器默认运行在 <http://localhost:3000>。

```bash
npm test
npm run lint
npm run build
```

构建结果位于 `dist/index.html`。项目使用 Vite 的单文件构建，脚本、样式和游戏
素材会打包进一个 HTML 文件，因此构建后也可以直接双击离线运行。

## 项目结构

```text
src/
  components/        React 界面、弹窗和 HUD
  game/
    audio.ts         Web Audio API 音乐与音效合成
    characters.ts    角色立绘加载与动画
    constants.ts     游戏、场景和素材致谢配置
    engine.ts        Canvas 游戏主循环
    rules.ts         分数、尺寸、场景与刷新规则
    rules.test.ts    规则单元测试
    scenes.ts        场景背景与道具绘制
  assets/web/        游戏实际使用的优化素材
  App.tsx            页面入口与界面状态
```

推送到 `main` 后，GitHub Actions 会自动运行测试、类型检查和构建，并部署到
GitHub Pages。在线试玩的主地址仍由 Netlify 提供。

## 素材与致谢

- 角色 Q 版形象基于 **ZipZipPipe** 的原立绘重绘。
- 「溟月」原案作者：**上善无形**。
- 全部音乐与音效由 Web Audio API 实时合成，没有外部音频文件。

## 许可证

本项目采用分项授权：

- **源代码**：[MIT](./LICENSE)
- **角色与场景美术**：[CC BY-NC-SA 4.0](./ASSETS-LICENSE.md)
- **程序合成音频**：CC0 1.0

美术素材仅限非商业使用，并须保留署名、以相同方式共享。若你是权利人并对
本作中的素材使用有异议，请通过仓库 Issue 联系，我会尽快处理。
