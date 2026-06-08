# Self Menu

静态菜单推荐应用。数据全部来自项目文件字典，不使用数据库。

## 功能

- 今日推荐：根据当前时间、菜系、省份、口味、人数、做饭时间和大卡目标随机推荐。
- 午餐：按 2 荤 1 素 1 汤生成。
- 早餐：偏简单、营养、低准备成本。
- 晚餐：偏清淡、易消化、低油低辣。
- 菜品库：按菜名、食材、菜系、省份、口味、季节、耗时和热量筛选。
- 新增菜品：生成 JSON 后放入 `src/data/custom-dishes.json` 或合并到 `src/data/dishes.curated.json`。

## 开发

```bash
npm install
npm run dev
```

## 验证

```bash
npm test
npm run build
npm run test:e2e
```

## HowToCook 导入

```bash
npm run import:howtocook -- --source /path/to/HowToCook --output src/data/dishes.generated.json
```

导入脚本只生成基础字段。推荐用的菜系、省份、口味、季节、消化负担、油脂等级和结构化热量字段应在 `src/data/dishes.curated.json` 中逐步补齐。
