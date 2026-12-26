const parsers = require('../utils/parsers');

async function execute(message, { ollamaClient, attachments = [] }) {
  const file = attachments.find(a => /\.(log|txt)$/i.test(a.name));
  const parsed = parsers.parseCrashLog(file?.content ?? message);
  
  const system = `You are a concise game crash debugging assistant. Keep your entire response under 150 words.

Parsed Error: ${JSON.stringify(parsed.patterns, null, 2)}
Stack Trace: ${JSON.stringify(parsed.stackFrames, null, 2)}
Raw: ${parsed.rawText.substring(0, 1000)}

Respond in EXACTLY this format:

**ROOT CAUSE:** One sentence explaining the crash.

**AFFECTED SYSTEMS:** 2-3 bullet points max.

**TOP 3 FIXES:**
1. [Most likely fix — be specific with code/method names]
2. [Second fix]
3. [Third fix]

**QUICK FIX:** One line of pseudocode or a single actionable step.

Be direct. No filler. No introductions.`;

  const stream = await ollamaClient.generate({ prompt: message, system, stream: true });

  return { content: '', parsedPatterns: parsed.patterns, stackFrames: parsed.stackFrames, stream };
}

module.exports = { execute };
