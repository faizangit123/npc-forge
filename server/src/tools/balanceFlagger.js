const parsers = require('../utils/parsers');

async function execute(message, { ollamaClient, attachments = [] }) {
  const file = attachments.find(a => /\.(json|csv)$/i.test(a.name));
  const parsed = parsers.parseBalanceData(file?.content ?? message);
  if (!parsed.isValid || !parsed.numericFields.length) {
    throw new Error('Supply a JSON array or CSV table with numeric item stats.');
  }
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

  const instruction = file ? message.split('--- Attached:')[0].replace(file.content, '').trim() : '';
  const prompt = instruction || 'Explain the computed outliers in the supplied data.';
  const stream = await ollamaClient.generate({ prompt, system, stream: true });

  const stats = { totalItems: parsed.items.length, fields: parsed.numericFields };
  
  return { content: '', outliers, stats, stream };
}

module.exports = { execute };
