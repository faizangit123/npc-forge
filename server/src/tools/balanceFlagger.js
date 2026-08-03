const parsers = require('../utils/parsers');

async function execute(message, { ollamaClient }) {
  const parsed = parsers.parseBalanceData(message);
  const outliers = parsers.computeOutliers(parsed.items, parsed.numericFields);
  
  const system = `You are a game balance analyst. Review these statistical outliers found in game data and provide specific balancing recommendations.

Data Summary:
- Total items: ${parsed.items.length}
- Fields analyzed: ${parsed.numericFields.join(', ')}

Outliers Detected (|z-score| > 2.0):
${JSON.stringify(outliers, null, 2)}

Full Dataset:
${JSON.stringify(parsed.items).substring(0, 3000)}

For each outlier, provide:
1. WHY it's problematic for game balance
2. SPECIFIC numeric adjustment (e.g., "Reduce damage from 9999 to ~850 to be within 1 standard deviation")
3. IMPACT on gameplay if left unchanged`;

  const stream = await ollamaClient.generate({ prompt: 'Analyze this data', system, stream: true });

  const stats = { totalItems: parsed.items.length, fields: parsed.numericFields };
  
  return { content: '', outliers, stats, inputData: parsed.items, stream };
}

module.exports = { execute };
