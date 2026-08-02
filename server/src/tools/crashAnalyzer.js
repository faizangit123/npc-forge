const parsers = require('../utils/parsers');

async function execute(message, { ollamaClient }) {
  const parsed = parsers.parseCrashLog(message);
  
  const system = `You are a game development debugging assistant. Analyze this crash log and provide actionable debugging advice.

Parsed Error Patterns:
${JSON.stringify(parsed.patterns, null, 2)}

Stack Trace:
${JSON.stringify(parsed.stackFrames, null, 2)}

Raw Log:
${parsed.rawText.substring(0, 2000)}

Provide:
1. LIKELY ROOT CAUSE: What is most likely causing this crash?
2. AFFECTED SYSTEMS: Which game systems are involved?
3. DEBUGGING STEPS: Specific steps to investigate and fix (numbered list)
4. QUICK FIX: If there's a common fix for this pattern, suggest it`;

  const stream = await ollamaClient.generate({ prompt: message, system, stream: true });

  return { content: '', parsedPatterns: parsed.patterns, stackFrames: parsed.stackFrames, stream };
}

module.exports = { execute };
