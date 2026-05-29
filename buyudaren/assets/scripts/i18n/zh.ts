/**
 * Chinese (zh) locale data for the fishing game.
 * Flat key-value map with dot-notation keys.
 */

export const zh: Record<string, string> = {
    // Tutorial
    'tutorial.step1': '新手引导 1/4：拖动或移动鼠标瞄准小鱼。',
    'tutorial.step2': '新手引导 2/4：按住发射，金币会按炮台消耗扣除。',
    'tutorial.step3': '新手引导 3/4：点击箭头或滚轮切换到 2x 炮台。',
    'tutorial.step4': '新手引导 4/4：继续命中鱼，捕获后获得金币并蓄能狂热。',
    'tutorial.complete': '新手引导完成，奖励已发放，开始自由捕鱼吧！',
    'tutorial.reward': '新手奖励 +{coins}',

    // Boss
    'boss.escaped': '{name} 已逃离深海。',
    'boss.escapeText': 'Boss 逃离',
    'boss.countdown': '{name} 逃离倒计时 {seconds}s，集中火力破防！',

    // Fever
    'fever.started': '狂热启动：建议切高倍率，双倍奖励且炮费降低。',
    'fever.ended': '狂热结束，继续命中重新蓄能。',
    'fever.reward': '狂热收益：捕获 {caught} 条，金币 +{earned}。',
    'fever.rewardFloat': '狂热收益 +{earned}',

    // Fish tide
    'tide.warning': '{label} 2 秒后涌入，准备切高倍率。',
    'tide.warningNotice': '鱼潮预警 · 2秒',
    'tide.started': '{label} 爆发！大量鱼群出现，把握机会连捕。',
    'tide.startedNotice': '鱼潮爆发',
    'tide.reward': '{label} 收益：捕获 {caught} 条，金币 +{earned}。',
    'tide.rewardFloat': '鱼潮收益 +{earned}',

    // Cannon
    'cannon.switched': '已切换到 {level}x 炮台：扣费 {cost}。',
    'cannon.maxOwned': '永久炮台已满级。',
    'cannon.upgradeSuccess': '升级成功：永久炮台提升到 {level}x，可用倍率上限已提升。',
    'cannon.insufficientCoins': '金币不足：升级到 {level}x 需要 {cost} 金币。',
    'cannon.insufficientScore': '积分不足：升级到 {level}x 需要 {score} 积分。',
    'cannon.noviceHint': '完成新手局后解锁已拥有的高倍率炮台。',
    'cannon.progressHint': '在炮台成长里升级永久炮台后可用更高倍率。',

    // Daily tasks
    'task.catch30': '捕获 30 条鱼',
    'task.fever1': '触发 1 次狂热',
    'task.treasure1': '捕获 1 条宝藏鱼',
    'task.highLevel20': '3x 以上命中 20 次',
    'task.tide1': '参与 1 次鱼潮',
    'task.weeklyCatch180': '本周捕获 180 条鱼',
    'task.weeklyRare12': '本周捕获 12 条稀有鱼',
    'task.weeklyTide5': '本周参与 5 次鱼潮',
    'task.weeklyActiveChest': '周活跃宝箱',
    'task.weeklyIncomplete': '周目标尚未完成。',
    'task.weeklyClaimReward': '{title} 奖励 +{reward} 金币，炮台核心 +{material}。',
    'task.claimReady': '{title} 可领取',

    // Collection milestones
    'collection.milestone5': '收集 5 种鱼',
    'collection.milestone10': '收集 10 种鱼',
    'collection.milestone20': '收集 20 种鱼',
    'collection.milestone30': '收集 30 种鱼',

    // Season rewards
    'season.bronze': '青铜协作奖',
    'season.silver': '白银炮手奖',
    'season.gold': '黄金猎手奖',

    // Multiplayer
    'multi.connecting': '连接中 {roomId}',
    'multi.connected': '已连接 {roomId}',
    'multi.connectFailed': '联网连接失败',
    'multi.connectHint': '无法连接 ws://localhost:8080，请先启动 buyudaren/server。',
    'multi.joined': '已进入联网房间，开火将由服务器校验金币和冷却。',
    'multi.singleMode': '单机模式',

    // UI labels
    'ui.orientation.title': '请横屏游玩',
    'ui.orientation.detail': '当前版本按横屏街机捕鱼设计。\n旋转设备后画面和按钮会恢复完整。',
    'ui.orientation.hint': '桌面端可继续使用宽屏窗口体验。',
    'ui.feedback.submit': '提交反馈',
    'ui.feedback.cancel': '取消',
    'ui.feedback.minLength': '请至少输入 5 个字，再提交反馈。',
    'ui.feedback.submitting': '反馈提交中...',
    'ui.feedback.success': '反馈已提交，感谢你的建议。',
    'ui.feedback.buttonLabel': '意见反馈',
    'ui.startupError': '游戏启动失败：{error}',

    // Settlement tags
    'settlement.bossKill': 'Boss压制',
    'settlement.tideProfit': '鱼潮收益',
    'settlement.challengePush': '挑战推进',
    'settlement.precisionUp': '精准提升',
    'settlement.coinsStable': '金币回稳',
    'settlement.mapEcology': '地图生态',
    'settlement.keepGoing': '继续冲刺',

    // Result recommendations
    'result.claimRewards': '去奖励中心领取目标奖励，再开下一局。',
    'result.practiceMore': '再来一局浅海练手，完成 3 条捕获目标。',
    'result.upgradeCannon': '升级炮台后挑战更高价值鱼群。',
    'result.checkFishbook': '查看图鉴新鱼记录，追踪下一条成长目标。',
    'result.default': '回到浅海继续练习，优先锁定小鱼和宝藏鱼。',

    // Special fish names
    'special.treasure': '宝藏',
    'special.bomb': '炸弹',
    'special.freeze': '冰冻',
    'special.lightning': '闪电',
    'special.multiplier': '倍率',
    'special.shield': '护盾',

    // Challenge strings
    'challenge.timerHint': '挑战倒计时 {seconds}s，冲刺更高星级！',
    'challenge.timeUp': '挑战时间到，正在结算星级。',
    'challenge.newRecord': '新纪录：{title} {stars}星',
    'challenge.rewardCoins': '挑战奖励金币 +{coins}',
    'challenge.metricCaught': '捕获数',
    'challenge.metricCoins': '获得金币',
    'challenge.metricBoss': 'Boss 捕获',
    'challenge.metricPrecision': '技巧分',
    'challenge.metricStreak': '无破产连局',
};
