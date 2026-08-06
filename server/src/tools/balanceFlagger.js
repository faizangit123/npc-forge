const parsers = require('../utils/parsers');

async function execute(message, { ollamaClient }) {
  const parsed = parsers.parseBalanceData(message);
  const outliers = parsers.computeOutliers(parsed.items, parsed.numericFields);
  
  const system = `You are a game balance analyst. Be concise — keep your entire response under 120 words.

Data: ${parsed.items.length} items, fields: ${parsed.numericFields.join(', ')}

Outliers (|z-score| > 2.0):
${JSON.stringify(outliers, null, 2)}

Dataset:
${JSON.stringify(parsed.items).substring(0, 2000)}

Respond in EXACTLY this format for each outlier:

**⚠️ OUTLIER: [item name]**
- **Problem:** One sentence on why it breaks balance.
- **Fix:** Specific number adjustment (e.g., "Reduce damage from 9999 → ~850").
- **Impact if ignored:** One sentence.

End with a one-line summary. Be direct, no filler.`;

  const stream = await ollamaClient.generate({ prompt: message, system, stream: true });

  const stats = { totalItems: parsed.items.length, fields: parsed.numericFields };
  
  return { content: '', outliers, stats, inputData: parsed.items, stream };
}

module.exports = { execute };
