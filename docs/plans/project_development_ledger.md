# 捕鱼达人项目开发台账清单

## 1. 文档目的

本台账基于当前项目代码结构、既有功能面、此前讨论过的产品设计方向、地图/鱼群/成长/活动/多人等实现框架整理，目标是：

- 给出一份可持续执行的完整开发清单；
- 统一功能模块、开发顺序、依赖关系与验收口径；
- 让项目最终朝“可完整运行、可持续扩展、可稳定验收”的目标推进；
- 为后续排期、分工、回归测试、版本验收提供统一底稿。

本清单默认以当前 Cocos 客户端工程 `buyudaren` 为核心，覆盖：

- 客户端玩法与 UI；
- 配置与资源体系；
- 账号/存档/成长；
- 活动/挑战/鱼书/展示；
- 多人/房间/结算；
- 服务端/接口/分析；
- QA、预览验收、发布前检查。

---

## 2. 当前项目主干结构概览

### 2.1 客户端核心

- 游戏总控：`buyudaren/assets/scripts/game/GameController.ts`
- 主菜单/大厅总控：`buyudaren/assets/scripts/ui/MainMenuController.ts`
- 配置加载：`buyudaren/assets/scripts/data/ConfigService.ts`
- 全局类型：`buyudaren/assets/scripts/data/types.ts`
- HUD：`buyudaren/assets/scripts/ui/HUDController.ts`
- 结算面板：`buyudaren/assets/scripts/ui/ResultPanelController.ts`
- 鱼：`buyudaren/assets/scripts/game/FishController.ts`
- 炮：`buyudaren/assets/scripts/game/CannonController.ts`
- 子弹：`buyudaren/assets/scripts/game/BulletController.ts`
- 渔网：`buyudaren/assets/scripts/game/NetController.ts`
- 刷鱼：`buyudaren/assets/scripts/game/SpawnSystem.ts`
- 得分/收益：`buyudaren/assets/scripts/game/ScoreSystem.ts`
- 音频：`buyudaren/assets/scripts/core/AudioManager.ts`

### 2.2 服务端/网络核心

- 服务端入口：`buyudaren/server/src/server.js`
- 房间逻辑：`buyudaren/server/src/Room.js`
- 房间规则：`buyudaren/server/src/GameRules.js`
- 固定配置：`buyudaren/server/src/config.js`
- 账号存储：`buyudaren/server/src/AccountStore.js`
- 账号接口：`buyudaren/server/src/AccountRoutes.js`
- 分析接口：`buyudaren/server/src/AnalyticsRoutes.js`
- 存档规范：`buyudaren/server/src/SaveSchema.js`
- 客户端协议：`buyudaren/assets/scripts/net/Protocol.ts`
- WebSocket 封装：`buyudaren/assets/scripts/net/WebSocketClient.ts`

### 2.3 配置主干

主要配置位于：`buyudaren/assets/resources/config/`

关键文件：

- `fish.json`
- `cannon.json`
- `difficulty.json`
- `spawn_waves.json`
- `fish_tides.json`
- `scene_themes.json`
- `map_ecosystems.json`
- `challenges.json`
- `event_activities.json`
- `economy.json`
- `feature_flags.json`
- `cannon_stars.json`
- `cannon_skins.json`
- `cannon_skills.json`
- `cannon_archetypes.json`
- `fish_sets.json`
- `boss_phases.json`
- `special_combos.json`
- `achievements.json`
- `ui.json`
- `effects.json`

### 2.4 当前主要页面 / 玩法入口

主页面主要由 `MainMenuController.ts` 组织：

- 出海大厅 / 地图选择
- 高手挑战
- 地图收藏 / 地图精通
- 鱼类图鉴 / 鱼书
- 稀有尺寸排行榜
- 商店 / 炮台成长
- 流派配置 / Loadout
- 展示柜 / 成就
- 成长路线图
- 奖励中心
- 任务页
- 活动中心
- 赛季社交页
- 设置页
- 内容预览 / 运营面板 / 经济面板

战斗内页面 / 浮层主要由 `GameController.ts` 和 `HUDController.ts` 组织：

- 战斗 HUD
- 地图鱼类百科浮层
- 结果结算页
- 启动错误页
- 横竖屏提示 / 阻断层

---

## 3. 总体开发顺序原则

建议按照以下顺序推进，避免高层功能压在基础能力未稳定之上：

1. **基础架构与配置装载稳定**
2. **战斗核心玩法闭环稳定**
3. **地图/鱼群/主题内容体系完善**
4. **成长、经济、图鉴、任务等长期留存系统完善**
5. **挑战、活动、Boss、特殊机制完善**
6. **多人房间、结算、排行、赛季协作完善**
7. **后台接口、分析、远程配置完善**
8. **UI/美术/音频/可用性打磨**
9. **自动检查、真实预览验收、长稳测试、发布清单收口**

---

## 4. 项目开发台账清单

> 说明：
>
> - **顺序**：建议开发先后序号；
> - **依赖**：必须先完成或基本稳定的上游任务；
> - **涉及页面**：用户能看到或操作到的页面/浮层；
> - **涉及接口**：前后端交互或内部入口；
> - **涉及数据对象**：主要配置类型、存档对象或协议对象；
> - **验收标准**：完成功能的业务判断标准；
> - **测试/验证方式**：必须执行的验证手段。

---

### T01. 配置装载与校验总线

- **模块**：配置系统 / 初始化基础设施
- **开发目标**：确保所有核心配置均可装载、校验、交叉引用，支持本地配置与远程覆盖并存。
- **顺序**：01
- **依赖**：无
- **涉及页面**：启动流程、主菜单、战斗场景
- **涉及接口**：`GET /api/config`
- **涉及数据对象**：
  - `FeatureFlagsConfig`
  - `SceneThemeConfig`
  - `FishConfig`
  - `ChallengeConfig`
  - `MapEcosystemConfig`
  - `EconomyConfig`
  - `ActivityConfig`
- **核心文件**：
  - `assets/scripts/data/ConfigService.ts`
  - `assets/scripts/data/types.ts`
  - `assets/resources/config/*.json`
- **验收标准**：
  - 启动时所有必要配置均可成功加载；
  - 配置引用错误会被明确拦截；
  - 启用远程配置时仅覆盖允许的配置域；
  - 客户端不会因缺少单个非关键配置而静默进入错误状态。
- **测试/验证方式**：
  - `npm --prefix buyudaren run check`
  - 核对 `scripts/core-check.js`、`scripts/client-smoke.js` 全部通过；
  - 手动修改测试配置引用，确认能触发明确错误提示；
  - 启用/关闭 `remoteConfig` 验证本地与远程覆盖行为。

---

### T02. 存档模型与游客/账号统一规范

- **模块**：存档 / 账号基础
- **开发目标**：统一游客存档、账号存档、合并逻辑、默认值、版本兼容与写回机制，避免功能越堆越多后存档结构失控。
- **顺序**：02
- **依赖**：T01
- **涉及页面**：启动入口、登录/注册、主菜单、设置页
- **涉及接口**：
  - `POST /api/auth/register`
  - `POST /api/auth/login`
  - `GET /api/account/save`
  - `PUT /api/account/save`
  - `POST /api/auth/logout`
- **涉及数据对象**：
  - `GuestSaveData`
  - `AccountSaveData`
  - `AccountSession`
  - `MapMasterySaveData`
  - `ChallengeProgressSaveData`
  - `AchievementSaveData`
  - `LoadoutSaveData`
  - `ShowcaseCabinetSaveData`
- **核心文件**：
  - `assets/scripts/data/GuestSaveService.ts`
  - `assets/scripts/data/AccountSaveService.ts`
  - `server/src/SaveSchema.js`
  - `server/src/AccountStore.js`
  - `server/src/AccountRoutes.js`
- **验收标准**：
  - 游客模式可独立完整游玩；
  - 注册/登录后能稳定读取和写回账号存档；
  - 游客进度可合并到账号；
  - 新增字段有默认值，不会导致旧存档崩溃。
- **测试/验证方式**：
  - 逻辑冒烟：`npm --prefix buyudaren run check`
  - 手动注册、登录、退出、重进；
  - 构造旧版本存档并验证 `normalizeSave`；
  - 验证多次写回后数据不丢失、不回滚。

---

### T03. 主菜单 / 产品大厅骨架

- **模块**：大厅壳层 / 页面导航
- **开发目标**：建立统一的产品化大厅，让地图、挑战、成长、任务、活动、图鉴、设置等功能都可从一个稳定入口访问。
- **顺序**：03
- **依赖**：T01, T02
- **涉及页面**：
  - 出海大厅
  - 登录/注册页
  - 地图卡片
  - 导航标签页
  - 设置页
- **涉及接口**：
  - 账号接口
  - 配置加载接口
- **涉及数据对象**：
  - `MainMenuOptions`
  - `SceneThemeConfig`
  - `TrackedGoalView`
  - `ChallengeView`
  - `ActivityView`
- **核心文件**：
  - `assets/scripts/ui/MainMenuController.ts`
  - `assets/resources/config/ui.json`
- **验收标准**：
  - 主菜单可稳定打开并切换各主分区；
  - 页面切换不丢状态、不闪退；
  - 地图卡片、任务入口、活动入口均有清晰可读内容；
  - 登录与游客开始都能进入正常流程。
- **测试/验证方式**：
  - 真实预览打开主页，手动切换主要 tab；
  - 使用 `preview-acceptance.js` 截取大厅首屏；
  - 检查移动端 390/360 宽度下无核心按钮遮挡。

---

### T04. 战斗主循环与场景启动流程

- **模块**：战斗总控
- **开发目标**：确保从主菜单进入战斗、场景搭建、对象池预热、HUD 构建、结算返回的完整闭环稳定运行。
- **顺序**：04
- **依赖**：T01, T02, T03
- **涉及页面**：
  - 战斗场景
  - HUD
  - 结算页
- **涉及接口**：本地配置装载；多人模式下依赖 WS
- **涉及数据对象**：
  - `SceneThemeConfig`
  - `CannonLevelConfig`
  - `ResultPanelStats`
  - `TrackedGoalView`
- **核心文件**：
  - `assets/scripts/game/GameController.ts`
  - `assets/scripts/ui/HUDController.ts`
  - `assets/scripts/ui/ResultPanelController.ts`
  - `assets/scripts/core/PoolManager.ts`
- **验收标准**：
  - 从菜单进入战斗无启动异常；
  - HUD、背景、鱼层、子弹层、网层、效果层正确挂载；
  - 战斗结束后结算可展示并正常回到菜单；
  - 不出现对象池空对象、丢引用、重复创建爆量问题。
- **测试/验证方式**：
  - 真实预览进入战斗并完成一局；
  - 观察控制台无初始化异常；
  - 用 `preview:acceptance` 采集战斗和结算截图；
  - 运行 `long-run-check.js` 验证长时间对象池稳定性。

---

### T05. 炮台、子弹、渔网、命中判定闭环

- **模块**：核心捕获玩法
- **开发目标**：稳定实现瞄准、开火、扣费、飞行、碰撞、命中、出网、收益结算等最核心捕获链路。
- **顺序**：05
- **依赖**：T04
- **涉及页面**：战斗 HUD
- **涉及接口**：多人模式下 `set_aim`、`set_level`、`fire`
- **涉及数据对象**：
  - `CannonLevelConfig`
  - `CannonVisualConfig`
  - `FishConfig`
  - `BulletFiredMessage`
  - `EconomyUpdateMessage`
- **核心文件**：
  - `assets/scripts/game/CannonController.ts`
  - `assets/scripts/game/BulletController.ts`
  - `assets/scripts/game/NetController.ts`
  - `assets/scripts/game/CollisionSystem.ts`
  - `assets/scripts/game/ScoreSystem.ts`
- **验收标准**：
  - 开火扣费准确；
  - 子弹轨迹、碰撞、出网表现正确；
  - 命中收益与漏网损耗符合预期；
  - 连续高频开火不丢帧、不乱序。
- **测试/验证方式**：
  - 手动验证不同炮倍、不同鱼体型、连续射击；
  - 校验收益、金币、连击、fever 反馈；
  - 必要时做真实预览录屏或截图序列；
  - 长稳跑战斗并观察是否出现卡网、残留子弹、重复结算。

---

### T06. 鱼对象、游动路径与动画体系

- **模块**：鱼运行时表现
- **开发目标**：建立鱼的统一运行模型，包括出场、路径、转向、动画、被击、死亡、Boss 标识、稀有标识等。
- **顺序**：06
- **依赖**：T04, T05
- **涉及页面**：战斗场景、鱼类图鉴、地图鱼类百科
- **涉及接口**：无直接外部接口
- **涉及数据对象**：
  - `FishConfig`
  - `FishVisualConfig`
  - `FishSkeletonConfig`
  - `BossPhaseConfig`
- **核心文件**：
  - `assets/scripts/game/FishController.ts`
  - `assets/resources/config/fish.json`
  - `assets/resources/config/boss_phases.json`
- **验收标准**：
  - 普通鱼、稀有鱼、Boss 都能正确生成与游动；
  - 命中反馈与死亡反馈存在；
  - 图鉴展示与战斗表现引用同一套基础配置；
  - Skeleton 鱼不会脱节、错层、镜像异常。
- **测试/验证方式**：
  - 逐类抽样验证鱼表现；
  - 检查战斗中目标标识、稀有标记、Boss 标识；
  - 对关键骨骼鱼做实际预览截图比对；
  - 用图鉴/百科页核对图标、文案、战斗实体一致性。

---

### T07. 刷鱼波次、鱼潮与阶段难度

- **模块**：内容投放系统
- **开发目标**：构建基于分数阶段、波次规则、鱼潮事件的刷鱼系统，使战斗有节奏、有变化、有收益起伏。
- **顺序**：07
- **依赖**：T05, T06
- **涉及页面**：战斗场景、活动页（鱼潮相关活动）、运营经济面板
- **涉及接口**：远程配置时依赖 `GET /api/config`
- **涉及数据对象**：
  - `DifficultyPhaseConfig`
  - `SpawnWaveConfig`
  - `FishTideConfig`
  - `FishSetConfig`
- **核心文件**：
  - `assets/scripts/game/SpawnSystem.ts`
  - `assets/resources/config/difficulty.json`
  - `assets/resources/config/spawn_waves.json`
  - `assets/resources/config/fish_tides.json`
- **验收标准**：
  - 刷鱼波次切换符合分数阶段；
  - 鱼潮可被正确触发、冷却、结束；
  - 稀有鱼权重与潮内收益提升逻辑生效；
  - 不同地图能通过主题过滤得到不同鱼池。
- **测试/验证方式**：
  - `scripts/balance-sim.js`
  - 战斗中观察阶段切换与鱼潮提示；
  - 切换不同地图观察鱼群差异；
  - 校验鱼潮收益是否能体现在金币/分数/提示上。

---

### T08. 地图主题、分层背景与地图差异化

- **模块**：地图系统 / 视觉场景层
- **开发目标**：让每张地图具备独立主题、分层背景、专属鱼池、推荐炮倍与说明，而不是单纯换背景图。
- **顺序**：08
- **依赖**：T03, T06, T07
- **涉及页面**：
  - 出海大厅地图卡片
  - 战斗场景
  - 地图鱼类百科
  - 地图收藏
- **涉及接口**：无直接外部接口
- **涉及数据对象**：
  - `SceneThemeConfig`
  - `MapEcosystemConfig`
  - `FishConfig`
- **核心文件**：
  - `assets/resources/config/scene_themes.json`
  - `assets/resources/config/map_ecosystems.json`
  - `assets/scripts/game/GameController.ts`
  - `assets/scripts/ui/MainMenuController.ts`
- **验收标准**：
  - 每张地图有清晰可辨识的视觉与鱼群差异；
  - 菜单缩略图可读；
  - 战斗中背景层级不遮挡玩法；
  - 地图内鱼类百科与地图鱼池一致。
- **测试/验证方式**：
  - 真实预览进入各地图比对场景层次；
  - 在菜单查看地图卡片缩略图与说明文案；
  - 切换地图观察刷鱼差异；
  - 使用 `preview-acceptance` 抓大厅与战斗图。

---

### T09. 经济系统与风险模型

- **模块**：收益平衡 / 成长经济
- **开发目标**：建立面向新手、成长、进阶玩家的稳定经济模型，控制投入、产出、亏损保护与高倍率风险。
- **顺序**：09
- **依赖**：T05, T07
- **涉及页面**：战斗 HUD、商店、成长路线、运营经济面板
- **涉及接口**：远程配置可覆盖 `economy`
- **涉及数据对象**：
  - `EconomyConfig`
  - `EconomyFishRowConfig`
  - `EconomyCannonRowConfig`
  - `EconomyRewardRowConfig`
  - `EconomyRiskProfileConfig`
- **核心文件**：
  - `assets/resources/config/economy.json`
  - `assets/scripts/game/ScoreSystem.ts`
  - `scripts/balance-sim.js`
- **验收标准**：
  - 不同炮倍风险可控；
  - 新手不会快速破产；
  - 稀有鱼/Boss/活动/鱼潮收益能明显高于常规捕获；
  - 调参后能用模拟和实战双线验证。
- **测试/验证方式**：
  - `npm --prefix buyudaren run balance`
  - 手动实战不同阶段炮倍收益；
  - 验证救济奖励、任务奖励、鱼潮奖励、Boss 奖励叠加逻辑。

---

### T10. 炮台成长：等级、星级、皮肤、技能、流派

- **模块**：成长系统 / 战斗构筑
- **开发目标**：建立中长期成长目标，使炮台不只升级炮倍，还可通过星级、皮肤、技能、流派形成可见差异。
- **顺序**：10
- **依赖**：T05, T09
- **涉及页面**：商店、流派页、成长路线、战斗 HUD
- **涉及接口**：存档读写、挑战奖励、活动奖励
- **涉及数据对象**：
  - `CannonLevelConfig`
  - `CannonStarConfig`
  - `CannonSkinConfig`
  - `CannonSkillConfig`
  - `CannonArchetypeConfig`
  - `LoadoutSaveData`
- **核心文件**：
  - `assets/resources/config/cannon*.json`
  - `assets/scripts/game/CannonController.ts`
  - `assets/scripts/ui/MainMenuController.ts`
  - `server/src/SaveSchema.js`
- **验收标准**：
  - 玩家能升级炮台、升星、切皮肤、配技能、换流派；
  - 战斗内属性变化真实生效；
  - 流派与地图推荐关系清晰；
  - 切换存档/账号后配置可正确恢复。
- **测试/验证方式**：
  - 手动在商店和流派页配置后进战斗验证；
  - 验证技能冷却、持续时间、效果类型；
  - 验证皮肤/星级数值叠加正确；
  - 检查存档恢复和默认 loadout 回退。

---

### T11. 日常任务、周任务与奖励中心

- **模块**：任务与即时奖励
- **开发目标**：提供基础留存和短周期反馈，让战斗结果能持续转化为任务推进与领奖动作。
- **顺序**：11
- **依赖**：T05, T09, T10
- **涉及页面**：任务页、奖励中心、HUD 提示、结算页
- **涉及接口**：存档读写
- **涉及数据对象**：
  - `DailyTaskSaveData`
  - `DailyTaskView`
  - `ResultPanelDailyTaskView`
- **核心文件**：
  - `assets/scripts/game/GameController.ts`
  - `assets/scripts/ui/MainMenuController.ts`
  - `server/src/SaveSchema.js`
- **验收标准**：
  - 任务能随战斗行为推进；
  - 奖励中心可显示可领项；
  - 领奖后状态正确变化；
  - 日/周任务重置与累计规则稳定。
- **测试/验证方式**：
  - 完成指定任务动作并检查页内进度；
  - 领奖后重进页面确认状态持久化；
  - 检查结算页中的任务推进提示。

---

### T12. 鱼书、鱼类百科、鱼类收藏与套装奖励

- **模块**：收集驱动内容
- **开发目标**：让捕鱼行为转化为长期收集乐趣，包括全局鱼书、地图鱼类百科、鱼类套装与首捕奖励。
- **顺序**：12
- **依赖**：T06, T08, T11
- **涉及页面**：
  - 鱼类图鉴
  - 地图鱼类百科
  - 地图收藏
  - 奖励中心
- **涉及接口**：存档读写
- **涉及数据对象**：
  - `FishCollectionView`
  - `FishCollectionMilestoneView`
  - `FishSetConfig`
  - `FishCollectionEntry`
  - `RareSizeRecord`
- **核心文件**：
  - `assets/resources/config/fish_sets.json`
  - `assets/scripts/ui/MainMenuController.ts`
  - `assets/scripts/game/GameController.ts`
  - `server/src/SaveSchema.js`
- **验收标准**：
  - 抓到鱼后鱼书状态会更新；
  - 地图鱼类百科按主题过滤；
  - 套装奖励可识别完成状态并发奖；
  - 首捕、累计、稀有尺寸等数据持续保存。
- **测试/验证方式**：
  - 实战抓取新鱼后检查图鉴状态；
  - 切不同地图看百科内容差异；
  - 模拟完成鱼套装检查奖励触发；
  - 校验 rare size 数据更新与排序。

---

### T13. 地图精通、地图收藏与成长路线图

- **模块**：中长期成长总览
- **开发目标**：把地图体验、挑战、鱼书、成长、Boss 记录等收束成面向玩家的长期成长目标体系。
- **顺序**：13
- **依赖**：T08, T10, T11, T12
- **涉及页面**：
  - 地图收藏
  - 成长路线图
  - 奖励中心
- **涉及接口**：存档读写
- **涉及数据对象**：
  - `MapMasterySaveData`
  - `MapEcosystemConfig`
  - `TrackedGoalView`
  - `GrowthPlanSaveData`
- **核心文件**：
  - `assets/resources/config/map_ecosystems.json`
  - `assets/scripts/ui/MainMenuController.ts`
  - `assets/scripts/game/GameController.ts`
- **验收标准**：
  - 每张地图有精通任务、等级和奖励；
  - 成长路线可追踪当前短期目标；
  - 奖励领取状态明确；
  - 地图定位与成长路径一致。
- **测试/验证方式**：
  - 手动推进地图任务、等级、奖励领取；
  - 检查路线图中目标切换与完成提示；
  - 切换账号/游客存档验证持久化。

---

### T14. 活动中心与远程配置活动体系

- **模块**：LiveOps / 活动系统
- **开发目标**：支持周期性活动、链式活动、限时奖励、A/B 测试配置与远程下发。
- **顺序**：14
- **依赖**：T01, T09, T11, T13
- **涉及页面**：活动中心、奖励中心、结算提示
- **涉及接口**：`GET /api/config`
- **涉及数据对象**：
  - `ActivityConfig`
  - `ActivityView`
  - `ActivityBoostConfig`
  - `ActivityChainStepConfig`
  - `ActivityExclusiveRewardConfig`
  - `ActivityAbTestConfig`
- **核心文件**：
  - `assets/resources/config/event_activities.json`
  - `assets/resources/config/feature_flags.json`
  - `assets/scripts/ui/MainMenuController.ts`
  - `server/src/server.js`
- **验收标准**：
  - 活动按配置显示与隐藏；
  - 进度可累计，奖励可领取；
  - 远程配置能正确覆盖活动列表；
  - A/B 变体不会破坏活动基础流程。
- **测试/验证方式**：
  - 本地配置和远程配置两套验证；
  - 模拟活动目标推进与领奖；
  - 检查活动链步骤切换；
  - 结算页或奖励中心中观察活动奖励展示。

---

### T15. 挑战模式体系

- **模块**：高手挑战 / 试炼玩法
- **开发目标**：提供地图相关的限时挑战、精准试炼、连续生存等模式，形成高阶玩法与成长资源来源。
- **顺序**：15
- **依赖**：T08, T09, T10, T11
- **涉及页面**：挑战页、战斗、结算页、成长路线
- **涉及接口**：存档读写
- **涉及数据对象**：
  - `ChallengeConfig`
  - `ChallengeView`
  - `ChallengeStarRuleConfig`
  - `ChallengeRewardConfig`
  - `ChallengeProgressSaveData`
- **核心文件**：
  - `assets/resources/config/challenges.json`
  - `assets/scripts/ui/MainMenuController.ts`
  - `assets/scripts/game/GameController.ts`
- **验收标准**：
  - 挑战入口展示正确；
  - 战斗内 challenge 规则真实生效；
  - 星级结算与奖励发放正确；
  - 挑战目标鱼与目标地图一致。
- **测试/验证方式**：
  - 逐种 challenge mode 实战验证；
  - 检查不同 metric 的星级结算逻辑；
  - 检查挑战页文案、推荐炮倍、目标鱼展示；
  - 领奖后再次进入验证进度记录。

---

### T16. Boss 阶段、特殊鱼与特殊连携

- **模块**：高价值战斗事件
- **开发目标**：增强中后期战斗变化，加入 Boss 阶段脚本、宝箱鱼/炸弹鱼/冻结鱼等特殊鱼，以及组合连携奖励。
- **顺序**：16
- **依赖**：T06, T07, T09, T15
- **涉及页面**：战斗、鱼书、结算、展示柜
- **涉及接口**：多人时房间目标/结算相关消息
- **涉及数据对象**：
  - `BossPhaseConfig`
  - `SpecialComboConfig`
  - `SpecialComboSaveData`
  - `BossReportSaveData`
- **核心文件**：
  - `assets/resources/config/boss_phases.json`
  - `assets/resources/config/special_combos.json`
  - `assets/resources/config/fish.json`
  - `assets/scripts/game/GameController.ts`
- **验收标准**：
  - Boss 阶段触发、持续、结束正确；
  - 特殊鱼效果有明确收益或战斗变化；
  - 特殊组合在规定时间窗内可触发并记录；
  - 相关记录能进入展示柜/成就/成长统计。
- **测试/验证方式**：
  - 人工构造触发条件验证 Boss 阶段；
  - 验证冻结/炸弹/宝箱/特殊奖励效果；
  - 验证 combo 提示、收益、存档记录。

---

### T17. 展示柜、成就与稀有尺寸榜

- **模块**：展示与成就系统
- **开发目标**：让玩家的稀有记录、成就、Boss 成绩、地图进度、收藏成果可视化沉淀。
- **顺序**：17
- **依赖**：T12, T13, T15, T16
- **涉及页面**：展示柜、成就页、排行榜、奖励中心
- **涉及接口**：
  - `GET /api/account/friends/rare-size-leaderboard`
- **涉及数据对象**：
  - `AchievementConfig`
  - `AchievementSaveData`
  - `ShowcaseCabinetSaveData`
  - `RareSizeRecord`
  - `RoomRareSizeLeaderboardEntry`
- **核心文件**：
  - `assets/resources/config/achievements.json`
  - `assets/scripts/ui/MainMenuController.ts`
  - `server/src/SaveSchema.js`
  - `server/src/AccountRoutes.js`
- **验收标准**：
  - 成就可解锁、可展示、可持久化；
  - 展示柜能正确展示核心荣誉；
  - 稀有尺寸榜数据来源清晰且排序正确；
  - 首次/累计/特殊记录都能沉淀。
- **测试/验证方式**：
  - 手动解锁成就；
  - 检查展示柜刷新逻辑；
  - 调接口验证 rare-size leaderboard 返回；
  - 切换账号/游客模式验证本地与服务端差异。

---

### T18. 多人房间基础链路

- **模块**：多人玩法底座
- **开发目标**：打通房间加入、玩家同步、瞄准/开火同步、共享房间状态、基础结算流程。
- **顺序**：18
- **依赖**：T04, T05, T09
- **涉及页面**：主菜单多人入口、战斗 HUD、多人结算页
- **涉及接口**：
  - WS `join_room`
  - `set_aim`
  - `set_level`
  - `fire`
  - `request_settlement`
- **涉及数据对象**：
  - `WelcomeMessage`
  - `RoomStateMessage`
  - `PublicPlayerState`
  - `BulletFiredMessage`
  - `RoomSettlementState`
- **核心文件**：
  - `assets/scripts/net/Protocol.ts`
  - `assets/scripts/net/WebSocketClient.ts`
  - `assets/scripts/game/GameController.ts`
  - `server/src/server.js`
  - `server/src/Room.js`
- **验收标准**：
  - 多名玩家可加入同一房间；
  - 远端瞄准、炮倍、开火能被另一端观察到；
  - 房间状态广播稳定；
  - 断线、离房、满房有合理处理。
- **测试/验证方式**：
  - 启动本地 server，两个客户端联机；
  - 观察 join/leave/aim/fire 同步；
  - 检查 fire rejected、pong、error 等异常分支；
  - 进行一局多人结算验证。

---

### T19. 多人房间高级协作目标与奖励

- **模块**：多人协作深度玩法
- **开发目标**：在多人基础之上增加房间目标、房间任务、共同技能、MVP/共享奖励、房间分数与赛季点数。
- **顺序**：19
- **依赖**：T18, T16, T17
- **涉及页面**：多人战斗 HUD、赛季社交页、结算页
- **涉及接口**：
  - `focus_target`
  - `coop_skill`
  - `quick_phrase`
  - 服务端广播 `room_goal` / `room_tasks` / `room_settlement`
- **涉及数据对象**：
  - `RoomGoalState`
  - `RoomTaskState`
  - `RoomSettlementAward`
  - `RoomSettlementState`
- **核心文件**：
  - `server/src/Room.js`
  - `assets/scripts/game/GameController.ts`
  - `assets/scripts/ui/HUDController.ts`
- **验收标准**：
  - 房间共同目标与房间任务能实时同步；
  - 协作技能和快捷语可互相看到；
  - 结算能区分 MVP、共享奖励、协作分；
  - 房间任务与个人任务不会错乱。
- **测试/验证方式**：
  - 多人联机手动完成一次房间目标与任务；
  - 验证快捷语/集火目标/协作技能广播；
  - 检查多人结算奖励与个人分数同步。

---

### T20. 赛季社交与房间积分成长

- **模块**：社交/赛季中台
- **开发目标**：把房间积分、赛季奖励、称号、头像框、多人展示沉淀为中期社交留存系统。
- **顺序**：20
- **依赖**：T17, T18, T19
- **涉及页面**：赛季社交页、展示柜、结算页、奖励中心
- **涉及接口**：账号存档、好友稀有尺寸榜接口
- **涉及数据对象**：
  - `SeasonRewardView`
  - `roomPoints`
  - `seasonRewardClaims`
  - `avatarId`
  - `titleId`
  - `ownedAvatarFrameIds`
- **核心文件**：
  - `assets/scripts/ui/MainMenuController.ts`
  - `server/src/SaveSchema.js`
  - `server/src/AccountRoutes.js`
- **验收标准**：
  - 赛季页可正确展示房间积分与奖励；
  - 称号/头像框等社交展示有可见入口；
  - 赛季奖励可领取并持久化；
  - 房间积分与多人玩法产出关联清晰。
- **测试/验证方式**：
  - 模拟获得房间积分并检查赛季页变化；
  - 领奖后重新登录验证持久化；
  - 检查社交展示在主菜单/多人列表中的效果。

---

### T21. 音频系统与战斗/大厅听感打磨

- **模块**：音频体验
- **开发目标**：使大厅、战斗、Boss、奖励、结算、按钮交互具备统一音频体验，并支持音量设置与可静音控制。
- **顺序**：21
- **依赖**：T03, T04, T05, T16
- **涉及页面**：大厅、战斗、结算、设置
- **涉及接口**：无
- **涉及数据对象**：
  - `UIConfig`
  - `EffectConfig`
  - 存档中的音频设置字段
- **核心文件**：
  - `assets/scripts/core/AudioManager.ts`
  - `assets/resources/config/effects.json`
  - `assets/resources/config/ui.json`
- **验收标准**：
  - 大厅与战斗 BGM 切换正确；
  - 关键 SFX 存在且不重复叠炸；
  - 音量设置可即时生效并持久化；
  - 多人/活动/Boss 特殊提示有听感区分。
- **测试/验证方式**：
  - 手动切场景听 BGM；
  - 检查开火、命中、奖励、Boss、活动提示音；
  - 验证设置页保存与恢复。

---

### T22. UI 皮肤、移动端适配与可用性打磨

- **模块**：体验层打磨
- **开发目标**：确保核心页面和战斗 HUD 在桌面与移动端预览中均具备清晰可读性和稳定布局。
- **顺序**：22
- **依赖**：T03, T04, T21
- **涉及页面**：大厅首屏、战斗 HUD、结算、奖励中心、挑战页、活动页
- **涉及接口**：无
- **涉及数据对象**：
  - `UIConfig`
  - `ResultPanel*` 视图对象
- **核心文件**：
  - `assets/resources/config/ui.json`
  - `assets/scripts/ui/MainMenuController.ts`
  - `assets/scripts/ui/HUDController.ts`
  - `assets/scripts/ui/ResultPanelController.ts`
  - `version_04.md`
- **验收标准**：
  - 1280x720、390x844、360x720 均无核心 UI 遮挡；
  - 战斗 HUD 读数清晰；
  - 按钮、卡片、奖励列表不拥挤不溢出；
  - 调试痕迹不进入最终展示页面。
- **测试/验证方式**：
  - `npm --prefix buyudaren run preview:acceptance`
  - 审查输出截图；
  - 手动体验主菜单、战斗、结算关键路径。

---

### T23. 分析埋点、告警与运营可观测性

- **模块**：数据分析 / 线上观察
- **开发目标**：沉淀用户漏斗、战斗行为、活动转化、异常趋势，为调优和排障提供数据支持。
- **顺序**：23
- **依赖**：T03, T04, T09, T14, T18
- **涉及页面**：运营面板、经济面板、活动页（间接）
- **涉及接口**：
  - `POST /api/analytics/events`
  - `GET /api/analytics/summary`
  - `GET /api/analytics/alerts`
- **涉及数据对象**：
  - analytics event payload
  - summary / alerts 输出模型
- **核心文件**：
  - `assets/scripts/data/AnalyticsService.ts`
  - `server/src/AnalyticsRoutes.js`
  - `server/data/analytics_events.jsonl`
- **验收标准**：
  - 关键行为都能产出埋点；
  - summary 能汇总漏斗、战斗、活动、留存、异常；
  - alerts 能反映异常类别峰值；
  - 埋点不会显著拖慢游戏流程。
- **测试/验证方式**：
  - 手动触发首战、任务、活动、异常等行为；
  - 调 `summary` 与 `alerts` 接口核对数据；
  - 校验异常事件被记录。

---

### T24. 远程配置与版本开关治理

- **模块**：配置治理 / 发布开关
- **开发目标**：保证活动、鱼潮、经济、特性开关等线上可控，同时避免远程配置破坏本地基线。
- **顺序**：24
- **依赖**：T01, T14, T23
- **涉及页面**：活动页、运营面板、主菜单相关功能入口
- **涉及接口**：`GET /api/config`
- **涉及数据对象**：
  - `FeatureFlagsConfig`
  - `ActivityConfig[]`
  - `FishTideConfig[]`
  - `EconomyConfig`
- **核心文件**：
  - `assets/scripts/data/ConfigService.ts`
  - `assets/resources/config/feature_flags.json`
  - `server/src/server.js`
- **验收标准**：
  - 允许远程覆盖的域可正确生效；
  - 未允许的域不会被远程错误替换；
  - 关闭某一特性后 UI 入口和逻辑同时收敛；
  - 配置异常时能回退本地基线。
- **测试/验证方式**：
  - 切换 feature flag 验证入口可见性；
  - 模拟服务端返回不同 config 内容；
  - 验证客户端降级行为。

---

### T25. 真实预览验收、长稳测试与发布前清单

- **模块**：QA / 交付治理
- **开发目标**：建立“不是只靠 typecheck 和逻辑脚本”的真实运行验收流程，确保版本可交付。
- **顺序**：25
- **依赖**：T01-T24 全部至少达到可运行状态
- **涉及页面**：大厅、战斗、结算、移动端适配页面
- **涉及接口**：本地预览、账号接口、多人接口、分析接口
- **涉及数据对象**：全部关键运行模型
- **核心文件/脚本**：
  - `scripts/preview-cdp.js`
  - `scripts/preview-acceptance.js`
  - `scripts/long-run-check.js`
  - `scripts/release-check.js`
  - `scripts/client-smoke.js`
  - `scripts/core-check.js`
- **验收标准**：
  - 逻辑检查、核心检查、长稳检查、真实预览验收均可通过；
  - 主要页面有可回看截图证据；
  - 发布前无高优先级视觉遮挡、功能断链、奖励异常、多人同步错误；
  - 关键玩法在真实运行中被观察过，而不是只跑脚本。
- **测试/验证方式**：
  - `npm --prefix buyudaren run check`
  - `npm --prefix buyudaren run preview:acceptance`
  - `npm --prefix buyudaren run long-run`
  - `npm --prefix buyudaren run release:check`
  - 必要时双客户端多人实机验证。

---

## 5. 关键依赖关系图（简版）

### 5.1 基础依赖

- T01 配置总线 → 几乎所有功能任务
- T02 存档规范 → 所有成长/奖励/账号/多人持久化任务
- T03 主菜单壳层 → 所有大厅页面模块
- T04 战斗主循环 → 所有战斗衍生玩法

### 5.2 战斗内容依赖

- T05 捕获闭环 → T07/T09/T10/T11/T15/T16/T18
- T06 鱼系统 → T07/T08/T12/T16
- T07 刷鱼系统 → T08/T09/T14/T16
- T08 地图系统 → T13/T15

### 5.3 成长与留存依赖

- T09 经济 → T10/T11/T14/T15/T18
- T10 炮台成长 → T13/T15
- T11 任务系统 → T13/T14
- T12 鱼书收藏 → T17
- T13 地图精通 → T17

### 5.4 在线能力依赖

- T18 多人底座 → T19/T20
- T19 多人协作 → T20
- T23 分析埋点 → T24/T25
- T24 远程配置 → T25

---

## 6. 页面—模块—接口对照清单

| 页面/区域 | 主要模块 | 主要接口 | 主要数据对象 |
|---|---|---|---|
| 启动/登录入口 | 配置装载、账号、游客模式 | `/api/auth/*`, `/api/account/save` | `AccountSession`, `AccountSaveData`, `GuestSaveData` |
| 出海大厅 | 地图系统、成长入口、活动入口 | `/api/config` | `SceneThemeConfig`, `TrackedGoalView`, `ActivityView` |
| 战斗 HUD | 战斗主循环、炮台、得分、鱼潮、多人同步 | WS: `set_aim`, `fire`, `room_goal`, `economy_update` | `PublicPlayerState`, `RoomGoalState`, `CannonLevelConfig` |
| 地图鱼类百科 | 地图主题过滤、图鉴 | 无 | `FishConfig[]`, `SceneThemeConfig` |
| 鱼类图鉴 | 鱼书/收藏/套装 | 无 | `FishCollectionView`, `FishSetConfig` |
| 挑战页 | 挑战系统 | 无（本地配置） | `ChallengeView`, `ChallengeConfig` |
| 活动中心 | LiveOps 活动 | `/api/config` | `ActivityView`, `ActivityConfig` |
| 商店/流派 | 炮台成长系统 | 存档写回 | `CannonStarConfig`, `CannonSkinConfig`, `CannonSkillConfig`, `CannonArchetypeConfig` |
| 地图收藏/成长路线 | 地图精通、长期目标 | 存档写回 | `MapMasterySaveData`, `TrackedGoalView`, `GrowthPlanSaveData` |
| 展示柜/成就 | 收集展示 | `/api/account/friends/rare-size-leaderboard` | `AchievementSaveData`, `RareSizeRecord`, `ShowcaseCabinetSaveData` |
| 赛季社交 | 房间积分、赛季奖励 | 多人结算/账号存档 | `SeasonRewardView`, `roomPoints` |
| 结算页 | 战斗结算、挑战结算、多人结算 | 多人 `room_settlement` | `ResultPanelStats`, `RoomSettlementState` |

---

## 7. 里程碑建议

### M1：可完整游玩的单人版本
包含：

- T01-T09
- 目标：
  - 能进大厅
  - 能进地图
  - 能战斗、刷鱼、结算
  - 地图/鱼群/经济基本稳定

### M2：有成长驱动的内容版本
包含：

- T10-T17
- 目标：
  - 玩家有升级、图鉴、地图精通、活动、挑战、Boss、展示目标

### M3：可运行的多人协作版本
包含：

- T18-T20
- 目标：
  - 房间可联机
  - 多人结算完整
  - 房间任务/协作目标可玩

### M4：可运营、可验收、可发布版本
包含：

- T21-T25
- 目标：
  - 视听体验到位
  - 数据可观测
  - 远程配置可控
  - 有真实预览验收和发布前检查

---

## 8. 使用建议

后续执行本台账时，建议每个任务补充两类状态字段：

- **状态**：未开始 / 进行中 / 已完成 / 阻塞
- **版本归属**：计划版本、实际完成版本、回归验证版本

如果要继续细化，可以在本台账之上再拆出：

1. **按版本排期表**：例如 V0.5 / V0.6 / V1.0；
2. **按角色分工表**：前端、服务端、配置、美术、音频、QA；
3. **按地图内容台账**：每张地图独立一页；
4. **按系统验收清单**：把每个任务再拆成更细的验证条目。

---

## 9. 当前建议的优先落地顺序（执行版）

若以“尽快做成可稳定运行版本”为目标，建议近期实际执行顺序为：

1. T01 配置总线
2. T02 存档规范
3. T03 主菜单骨架
4. T04 战斗主循环
5. T05 捕获闭环
6. T06 鱼系统
7. T07 刷鱼与鱼潮
8. T08 地图主题差异化
9. T09 经济系统
10. T10 炮台成长
11. T11 任务与奖励中心
12. T12 鱼书与收集
13. T13 地图精通与成长路线
14. T15 挑战模式
15. T16 Boss/特殊鱼/特殊连携
16. T14 活动中心
17. T17 展示柜与成就
18. T18 多人房间基础
19. T19 多人协作目标
20. T20 赛季社交
21. T21 音频打磨
22. T22 UI/移动端打磨
23. T23 分析埋点
24. T24 远程配置治理
25. T25 发布前综合验收

---

## 10. 交付物路径

本台账文件保存位置：

- `docs/plans/project_development_ledger.md`
