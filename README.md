# 岗位入职应对助手 MVP

这是一个基础全栈 MVP，用于验证“岗位 + 层级 + 入职阶段”的职场入职应对工具。

当前版本使用本地 SQLite 数据库保存结构化知识库和管理内容，同时内置 Coze 工作流调用接入层：配置了对应 workflow 就走 Coze，未配置或调用失败则自动回退本地规则，服务始终可用。

> COZE 工作流生成工具已经拆分为独立程序：`D:\VSworkspace\coze-workflow-tool`，默认地址为 `http://localhost:3200/workflow.html`。本项目只保留入职助手。

## 功能

- 网页前端：浏览器内选择岗位、层级、阶段，按功能查看结构化结果，话术一键复制
- PWA：可安装到安卓/桌面，独立窗口运行，界面壳离线可用
- 场景应对：先分析场景/背景/动机，再给出行动应对 + 话术应对（已合并原「话术生成」）
- 意图识别：入职计划、场景应对、话术生成、试用期风险
- 岗位层级画像：销售、运营、产品经理、程序员、人事、项目经理
- 层级：职员、经理
- 本地知识库：场景、话术、风险规则
- SQLite 数据库：启动时自动建表，并用内置知识库完成首次初始化
- 后台管理：可在浏览器里新增、编辑、删除场景库和风险规则
- Coze 接入：按功能可配置 workflow，带本地兜底
- API 输出 JSON，方便前端渲染

## 运行

要求 Node.js 22.5 或以上（使用 Node 内置 SQLite）。当前开发环境 Node 24 可直接运行。

```bash
npm run dev
```

或：

```bash
npm start
```

打开网页前端：

```text
http://localhost:3300
```

API 默认地址同样是 `http://localhost:3300`。

后台管理地址：

```text
http://localhost:3300/admin.html
```

首次启动会自动创建本地数据库：

```text
data/jobworkhard.sqlite
```

该文件已加入 `.gitignore`，不会提交到 GitHub。

## API

### 健康检查

```bash
curl http://localhost:3300/health
```

### 获取岗位、层级、阶段选项

```bash
curl http://localhost:3300/api/knowledge/options
```

### 主聊天入口

```bash
curl -X POST http://localhost:3300/api/chat \
  -H "Content-Type: application/json" \
  -d '{
    "message": "我刚入职销售职员第1周，领导让我自己找客户但我不知道怎么开始"
  }'
```

### 生成 30/60/90 天计划

```bash
curl -X POST http://localhost:3300/api/onboarding-plan \
  -H "Content-Type: application/json" \
  -d '{
    "job": "销售",
    "level": "职员",
    "stage": "第1周"
  }'
```

### 场景应对

```bash
curl -X POST http://localhost:3300/api/scenario-advice \
  -H "Content-Type: application/json" \
  -d '{
    "job": "项目经理",
    "level": "职员",
    "stage": "第1月",
    "message": "同事不配合怎么办"
  }'
```

### 话术生成

```bash
curl -X POST http://localhost:3300/api/script-generate \
  -H "Content-Type: application/json" \
  -d '{
    "job": "运营",
    "level": "职员",
    "stage": "第1月",
    "communicationTarget": "直属领导",
    "tone": "委婉",
    "message": "我想确认试用期反馈"
  }'
```

### 试用期风险测评

```bash
curl -X POST http://localhost:3300/api/risk-assessment \
  -H "Content-Type: application/json" \
  -d '{
    "job": "销售",
    "level": "职员",
    "stage": "试用期中",
    "signals": ["不清楚转正标准", "经常返工"]
  }'
```

### 后台管理 API

```bash
curl http://localhost:3300/api/admin/summary
curl http://localhost:3300/api/admin/scenarios
curl http://localhost:3300/api/admin/risk-rules
```

新增或编辑场景：

```bash
curl -X POST http://localhost:3300/api/admin/scenarios \
  -H "Content-Type: application/json" \
  -d '{
    "name": "领导故意为难",
    "levels": ["职员", "经理"],
    "jobs": ["通用"],
    "keywords": ["故意为难", "刁难"],
    "problemAnalysis": "先判断是标准高、沟通错位，还是确实存在不合理要求。",
    "background": "新入职阶段可能被高压任务测试可靠性。",
    "motivation": "领导想降低用人风险，确认你是否能接住任务。",
    "actionSteps": ["确认标准", "同步资源缺口", "保留关键记录"],
    "scripts": ["我理解要求是【目标】，目前约束是【资源/时间】，我会先按【方案】推进。"],
    "wrongActions": ["情绪化对抗", "没有记录就抱怨"],
    "riskLevel": "高",
    "followUps": ["文字确认", "每周同步风险"],
    "enabled": true
  }'
```

## 接入 Coze

接入层已经写好，不用改业务代码，只需配置环境变量。

1. 复制 `.env.example` 为 `.env`
2. 填写 `COZE_API_TOKEN` 和需要启用的功能 workflow id
3. 用支持 `--env-file` 的方式启动：

```bash
node --env-file=.env src/server.js
```

各功能与环境变量对应关系：

| 功能 | 环境变量 |
| --- | --- |
| 入职计划 | `COZE_WORKFLOW_ONBOARDING` |
| 场景应对 | `COZE_WORKFLOW_SCENARIO` |
| 话术生成 | `COZE_WORKFLOW_SCRIPT` |
| 风险测评 | `COZE_WORKFLOW_RISK` |

调用 Coze 时传入的参数（`parameters`）包含：

```text
message, job, level, stage, goal, scenario,
communication_target, tone, template_type, signals
```

Coze 工作流建议直接输出对应功能的结构化 JSON，前端即可原样渲染。

## 安卓 / 移动端

### 方式一：PWA（已内置，最快）

项目已经是一个 PWA，包含 `manifest.webmanifest`、`sw.js`（Service Worker）和图标。

在安卓手机上使用：

1. 确保手机和电脑同一局域网，电脑用本机 IP 启动服务，例如访问 `http://192.168.x.x:3300`
2. 用安卓 Chrome 打开该地址
3. 浏览器菜单选择「添加到主屏幕 / 安装应用」
4. 桌面会出现独立图标，点开全屏运行，界面壳可离线加载

桌面 Chrome / Edge 访问时，地址栏右侧或页面右上角的「安装应用」按钮也可直接安装。

注意：正式分发的 PWA 需要 HTTPS（`localhost` 除外）。局域网内可临时用 HTTP 测试，公网部署请配 HTTPS。

### 方式二：打包成真 APK（Capacitor）

PWA 不够时，可用 Capacitor 把现有网页壳进原生容器，产出可安装的 `.apk`，业务代码几乎不改。

前置条件（本机当前缺这些）：

- JDK 17+
- Android SDK（建议装 Android Studio）
- 配置 `ANDROID_HOME`

大致步骤：

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "岗位入职应对助手" com.jobworkhard.app --web-dir=public
npx cap add android
npx cap sync android
npx cap open android   # 在 Android Studio 里构建/运行/出包
```

由于后端是 Node 服务，APK 内不内置后端，应在 `capacitor.config` 里把 `server.url` 指向已部署的后端地址（或局域网地址）。没有本机 SDK 时，也可用云构建（如 GitHub Actions）出包。

### 方式三：原生重写

如果要完全原生体验，可用 Flutter 或 React Native 重写前端，复用当前后端 API（接口契约不变）。工作量最大。

## 代码结构

```text
public/            网页前端（静态资源，由后端直接托管）
  index.html       页面结构 + PWA 注册
  styles.css       样式
  app.js           前端交互与渲染
  manifest.webmanifest  PWA 应用清单
  sw.js            Service Worker（应用壳离线缓存）
  icon.svg         应用图标
src/server.js      HTTP 服务、路由、静态文件
src/services/
  intent.js        意图识别与槽位抽取
  knowledge.js     知识库匹配
  generators.js    本地规则生成（兜底）
  cozeClient.js    Coze 工作流调用封装
  orchestrator.js  优先 Coze、失败回退本地
src/data/
  knowledge.js     岗位画像、场景、话术、风险规则
```

返回结果中的 `source` 字段说明数据来源：`local`（本地规则）、`coze`（Coze 工作流）、`local_fallback`（Coze 失败回退本地）。
