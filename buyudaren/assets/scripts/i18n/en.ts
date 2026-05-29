/**
 * English (en) locale data for the fishing game.
 * Flat key-value map with dot-notation keys.
 */

export const en: Record<string, string> = {
    // Tutorial
    'tutorial.step1': 'Tutorial 1/4: Drag or move the mouse to aim at a small fish.',
    'tutorial.step2': 'Tutorial 2/4: Hold to fire. Coins are deducted per cannon cost.',
    'tutorial.step3': 'Tutorial 3/4: Click arrows or scroll wheel to switch to the 2x cannon.',
    'tutorial.step4': 'Tutorial 4/4: Keep hitting fish. Captures earn coins and charge Fever.',
    'tutorial.complete': 'Tutorial complete! Rewards granted. Start free fishing!',
    'tutorial.reward': 'Tutorial Bonus +{coins}',

    // Boss
    'boss.escaped': '{name} has escaped into the deep sea.',
    'boss.escapeText': 'Boss Escaped',
    'boss.countdown': '{name} escaping in {seconds}s. Focus fire to break defense!',

    // Fever
    'fever.started': 'Fever activated: Switch to high multiplier for double rewards and reduced cost.',
    'fever.ended': 'Fever ended. Keep hitting to recharge.',
    'fever.reward': 'Fever results: Caught {caught} fish, coins +{earned}.',
    'fever.rewardFloat': 'Fever Earnings +{earned}',

    // Fish tide
    'tide.warning': '{label} incoming in 2 seconds. Switch to high multiplier.',
    'tide.warningNotice': 'Tide Warning - 2s',
    'tide.started': '{label} erupted! A large school appeared. Seize the opportunity!',
    'tide.startedNotice': 'Tide Erupted',
    'tide.reward': '{label} results: Caught {caught} fish, coins +{earned}.',
    'tide.rewardFloat': 'Tide Earnings +{earned}',

    // Cannon
    'cannon.switched': 'Switched to {level}x cannon: cost {cost}.',
    'cannon.maxOwned': 'Permanent cannon is max level.',
    'cannon.upgradeSuccess': 'Upgrade successful: Permanent cannon raised to {level}x. Higher multipliers unlocked.',
    'cannon.insufficientCoins': 'Insufficient coins: Upgrade to {level}x requires {cost} coins.',
    'cannon.insufficientScore': 'Insufficient score: Upgrade to {level}x requires {score} points.',
    'cannon.noviceHint': 'Complete the tutorial session to unlock owned high-multiplier cannons.',
    'cannon.progressHint': 'Upgrade your permanent cannon in Cannon Growth to unlock higher multipliers.',

    // Daily tasks
    'task.catch30': 'Catch 30 fish',
    'task.fever1': 'Trigger Fever 1 time',
    'task.treasure1': 'Catch 1 treasure fish',
    'task.highLevel20': 'Hit 20 times with 3x or above',
    'task.tide1': 'Participate in 1 fish tide',
    'task.weeklyCatch180': 'Catch 180 fish this week',
    'task.weeklyRare12': 'Catch 12 rare fish this week',
    'task.weeklyTide5': 'Participate in 5 tides this week',
    'task.weeklyActiveChest': 'Weekly Activity Chest',

    // Collection milestones
    'collection.milestone5': 'Collect 5 fish species',
    'collection.milestone10': 'Collect 10 fish species',
    'collection.milestone20': 'Collect 20 fish species',
    'collection.milestone30': 'Collect 30 fish species',

    // Season rewards
    'season.bronze': 'Bronze Cooperation Award',
    'season.silver': 'Silver Gunner Award',
    'season.gold': 'Gold Hunter Award',

    // Multiplayer
    'multi.connecting': 'Connecting {roomId}',
    'multi.connected': 'Connected {roomId}',
    'multi.connectFailed': 'Network connection failed',
    'multi.connectHint': 'Cannot connect to ws://localhost:8080. Please start buyudaren/server first.',
    'multi.joined': 'Joined online room. Firing will be verified by the server for coins and cooldown.',
    'multi.singleMode': 'Offline Mode',

    // UI labels
    'ui.orientation.title': 'Please play in landscape mode',
    'ui.orientation.detail': 'This version is designed for landscape arcade fishing.\nRotate your device to restore full display and buttons.',
    'ui.orientation.hint': 'Desktop users can continue with a wide browser window.',
    'ui.feedback.submit': 'Submit Feedback',
    'ui.feedback.cancel': 'Cancel',
    'ui.feedback.minLength': 'Please enter at least 5 characters before submitting.',
    'ui.feedback.submitting': 'Submitting feedback...',
    'ui.feedback.success': 'Feedback submitted. Thank you for your suggestion.',
    'ui.feedback.buttonLabel': 'Feedback',
    'ui.startupError': 'Game startup failed: {error}',

    // Settlement tags
    'settlement.bossKill': 'Boss Suppression',
    'settlement.tideProfit': 'Tide Profit',
    'settlement.challengePush': 'Challenge Progress',
    'settlement.precisionUp': 'Precision Up',
    'settlement.coinsStable': 'Coins Stabilized',
    'settlement.mapEcology': 'Map Ecology',
    'settlement.keepGoing': 'Keep Going',

    // Result recommendations
    'result.claimRewards': 'Visit the reward center to claim target rewards before the next session.',
    'result.practiceMore': 'Play another shallow sea session to hit the 3-catch target.',
    'result.upgradeCannon': 'Upgrade your cannon and challenge higher-value fish schools.',
    'result.checkFishbook': 'Check the fish book for new records and track your next growth goal.',
    'result.default': 'Return to shallow sea and practice. Prioritize small fish and treasure fish.',

    // Special fish names
    'special.treasure': 'Treasure',
    'special.bomb': 'Bomb',
    'special.freeze': 'Freeze',
    'special.lightning': 'Lightning',
    'special.multiplier': 'Multiplier',
    'special.shield': 'Shield',

    // Challenge strings
    'challenge.timerHint': 'Challenge countdown {seconds}s. Push for a higher star rating!',
    'challenge.timeUp': 'Challenge time is up. Calculating star rating.',
    'challenge.newRecord': 'New record: {title} {stars} stars',
    'challenge.rewardCoins': 'Challenge reward coins +{coins}',
    'challenge.metricCaught': 'Fish Caught',
    'challenge.metricCoins': 'Coins Earned',
    'challenge.metricBoss': 'Boss Captured',
    'challenge.metricPrecision': 'Technique Score',
    'challenge.metricStreak': 'No-Bankrupt Streak',
};
