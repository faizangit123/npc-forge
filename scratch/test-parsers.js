const { parseCrashLog, parseBalanceData, computeOutliers } = require('../server/src/utils/parsers');
const fs = require('fs');
const path = require('path');

console.log('--- Testing Crash Log Parser ---');
const crashText = fs.readFileSync(path.join(__dirname, '../sample-data/crash-logs/sample-unity-crash.txt'), 'utf8');
const crashResult = parseCrashLog(crashText);
console.log('Patterns detected:', crashResult.patterns.length);
console.log('Stack frames parsed:', crashResult.stackFrames.length);
console.log('First pattern:', crashResult.patterns[0]);

console.log('\n--- Testing Balance Outlier Engine ---');
const balanceText = fs.readFileSync(path.join(__dirname, '../sample-data/balance/sample-weapons.json'), 'utf8');
const balanceResult = parseBalanceData(balanceText);
console.log('Items parsed:', balanceResult.items.length);
console.log('Numeric fields:', balanceResult.numericFields);

const outliers = computeOutliers(balanceResult.items, balanceResult.numericFields);
console.log(`Outliers found (${outliers.length}):`);
outliers.forEach(o => {
  console.log(`  - ${o.itemName} (${o.field}): value=${o.value}, mean=${o.mean}, zScore=${o.zScore}`);
});

if (crashResult.patterns.length > 0 && outliers.length > 0) {
  console.log('\n✅ Parsers Test PASSED');
} else {
  console.log('\n❌ Parsers Test FAILED');
}
