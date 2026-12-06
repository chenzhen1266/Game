# 平行人生：你的恋爱剧本

一款以亲密关系为主题的微信小游戏。通过六种人生设定与不同关系情境中的选择，探索自己在亲密关系中的倾向，并生成一份八章个人报告。

> 本项目为娱乐性自我探索体验，不提供心理诊断或专业建议。作答与个人补充仅保存在当前设备。

## 体验内容

- **六种人生主题**：不同的成长背景与关系情境
- **双视角叙事**：可选择男女叙事视角
- **灵活答题**：支持 36 题或 72 题，可返回修改、跳题后补答
- **个人报告**：完成有效答案后生成八章报告、九维雷达图及关系类型图鉴
- **本地续玩**：刷新后可继续体验，答案不上传服务器
- **离线素材**：场景图片随项目打包，运行时不依赖远程图片服务

## 浏览器试玩

需要安装 [Node.js](https://nodejs.org/)（无需额外安装项目依赖）。在项目目录运行：

```powershell
npm run build
npm test
npm start
```

然后访问 <http://127.0.0.1:4178>。Windows 用户也可以双击 `启动本地试玩.cmd`。

## 微信开发者工具运行

1. 使用微信开发者工具导入仓库中的 `builds/wechat/` 目录。
2. 项目类型选择“小游戏”。
3. 将配置里的 `touristappid` 占位值替换为你有权限使用的小游戏 AppID，再进行预览或真机调试。

项目目前尚未配置正式 AppID，微信真机体验需使用自己的 AppID 与开发者权限。

## 从 GitHub 获取

```bash
git clone https://github.com/chenzhen1266/Game.git
cd Game
npm run build
npm start
```

## 项目目录

- `src/`：游戏界面、平台适配、题库、评分与报告引擎
- `design/`：玩法、美术与报告设计约定
- `test/`：单元测试
- `scripts/`：构建、试玩服务和验证脚本
- `builds/wechat/`：微信原生小游戏工程
- `preview/`：浏览器试玩适配文件

运行 `npm test` 可执行单元测试。`npm run verify -- --output artifacts/verification.json` 可进行浏览器端流程验证（需额外准备 Playwright 与 Chrome）。

## 素材与说明

图片素材的来源与许可记录见 [`src/assets/CREDITS.md`](src/assets/CREDITS.md)。更多项目背景与交付信息见 [`PRODUCT_BRIEF.md`](PRODUCT_BRIEF.md) 和 [`交付说明.md`](交付说明.md)。

---

本项目由个人开发者维护，欢迎体验与反馈。
