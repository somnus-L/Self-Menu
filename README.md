# Self Menu 项目描述

Self Menu 是一个面向日常做饭场景的静态菜单推荐应用。它把本地菜谱数据、菜品图片、口味标签、地区信息和推荐规则整合到一个前端应用里，用来快速回答一个很具体的问题：今天吃什么，怎么买菜，按几个人做。

项目不依赖数据库，核心数据都保存在 `src/data` 目录，前端运行时直接读取项目内的 JSON 字典。这样部署成本低，也方便持续导入、修正和扩展菜谱。

## 核心能力

- **今日午餐推荐**：按菜系、地区、口味、人数和做饭时间生成一桌午餐。
- **午餐结构控制**：午餐推荐按荤菜、水产、素菜、汤羹各一道组合，避免全是同一类型菜品。
- **每日候选轮换**：午餐候选按当天日期稳定洗牌，同一天刷新不乱跳，第二天会换一组候选。
- **菜品库检索**：支持按菜名、食材、食材类型、菜系、省份和口味筛选。
- **分菜用量与采购清单**：生成推荐后，根据就餐人数缩放食材，并合并成采购清单。
- **新增菜品**：在页面里录入菜谱信息，导出可合并到项目数据文件的 JSON。
- **本地图片资源**：菜品卡片优先使用 `public/dish-images` 下的本地图片，避免运行时依赖外部图片服务。

## 当前数据规模

| 指标 | 数量 |
| --- | ---: |
| 合并后菜品总数 | 366 道 |
| 可用于午餐推荐的菜品 | 298 道 |
| HowToCook 导入菜品 | 364 道 |
| 自定义菜品 | 2 道 |
| 已配置 `.image2` 图片引用 | 360 道 |
| `public/dish-images` 下 `.image2` 图片文件 | 362 个 |

菜品覆盖荤菜、水产、素菜、汤羹、主食、早餐、甜品和饮品等类型：

| 类型 | 数量 |
| --- | ---: |
| 荤菜 | 108 |
| 主食 | 77 |
| 素菜 | 61 |
| 水产 | 28 |
| 早餐 | 26 |
| 汤羹 | 24 |
| 饮品 | 23 |
| 甜品 | 19 |

## 效果展示

### 今日推荐首页

![今日推荐首页](./docs/assets/self-menu-today-current.png)

首页聚焦午餐决策：上方是推荐条件，下面是每日轮换的午餐探索候选。用户可以直接搜索想吃的菜名、口味或食材，也可以点击“随机生成”进入完整推荐结果。

### 午餐推荐结果

![午餐推荐结果](./docs/assets/self-menu-recommendation-current.png)

推荐结果会展示本次午餐菜品、人数、总热量、人均热量、分菜用量和合并采购清单。它不是单纯随机抽菜，而是按午餐结构和当前条件组合一桌可执行的家常饭。

### 菜品图片示例

| 麻婆豆腐 | 蒜蓉虾 | 白灼菜心 |
| --- | --- | --- |
| ![麻婆豆腐](./public/dish-images/howtocook-dishes-meat_dish-麻婆豆腐-麻婆豆腐.image2.png) | ![蒜蓉虾](./public/dish-images/howtocook-dishes-aquatic-蒜蓉虾-蒜蓉虾.image2.png) | ![白灼菜心](./public/dish-images/howtocook-dishes-vegetable_dish-白灼菜心-白灼菜心.image2.png) |

## 页面模块

### 今日推荐

今日推荐页是主入口，负责把“想吃什么”和“能不能实际做”放在一起处理：

- 默认按湘菜、湖南地区和午餐口味偏好初始化。
- 支持调整菜系、地区、人数和口味。
- 午餐候选按日期稳定轮换，适合每天打开先扫一眼灵感。
- 随机生成后展示完整午餐组合和采购清单。

### 菜品库

菜品库用于查找和复核菜谱数据：

- 支持关键词、食材、分类、菜系、省份、口味筛选。
- 左侧列表展示筛选结果，右侧详情展示用料和步骤。
- 适合在推荐前后快速确认某道菜是否符合当天需求。

### 新增菜品

新增菜品页用于补充项目没有覆盖到的家常菜：

- 录入菜名、类型、菜系、省份、口味、人数、用料和步骤。
- 页面生成结构化 JSON。
- 生成结果可合并到 `src/data/custom-dishes.json` 或后续整理到 curated 数据中。

### 数据管理

数据管理页用于说明当前数据来源和维护边界：

- 项目数据来自本地 JSON，不依赖远程数据库。
- HowToCook 导入数据、手工菜品和推荐规则分文件维护。
- 推荐和列表读取内存中的合并数据，不在浏览器里持久化记录。

## 推荐逻辑概览

午餐推荐的核心逻辑在 `src/core/recommendation.ts`：

1. 先按餐别、排除食材等硬条件过滤候选。
2. 再按菜系、省份、季节、耗时和口味筛选。
3. 午餐按荤菜、水产、素菜、汤羹四个槽位选菜。
4. 选择时用带权重的随机算法，偏好更符合当前条件的菜，但保留变化空间。
5. 如果严格条件无法凑齐一桌，会按配置顺序逐步放宽条件，并在结果中提示已放宽的约束。

这种方式比纯随机更可控，也比固定菜单更灵活。

## 本地运行

```bash
npm install
npm run dev
```

常用验证命令：

```bash
npm test
npm run build
npm run test:e2e
```

## 数据导入

项目提供 HowToCook 导入脚本：

```bash
npm run import:howtocook -- --source /path/to/HowToCook --output src/data/dishes.generated.json
```

导入脚本负责把 HowToCook 菜谱整理成项目可读取的基础菜品 JSON。推荐需要的菜系、省份、口味、季节、消化负担、油脂等级和热量等字段，可以在后续数据维护中继续补齐。

## 引用与版权

本项目引用并整理了 [Anduin2017/HowToCook](https://github.com/Anduin2017/HowToCook) 仓库中的菜谱内容与目录结构，用于构建本地菜品数据。使用、分发或二次整理涉及 HowToCook 原始内容时，请同时遵循其原仓库的许可证与版权要求。

除特别标明的第三方内容外，本项目新增代码、界面实现、整理脚本、项目文档和本地生成资产说明按 MIT License 声明：

```text
MIT License

Copyright (c) 2026 Self Menu Contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
