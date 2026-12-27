const { parseBalanceData } = require('../utils/parsers');

function countNumericValues(text) {
  const matches = text.match(/\b\d+(\.\d+)?\b/g);
  return matches ? matches.length : 0;
}

function classify(message, attachments = []) {
  const scores = {
    'general': 0,
    'lore-dialogue': 0,
    'lore-checker': 0,
    'crash-analyzer': 0,
    'balance-flagger': 0
  };

  const text = message.trim().toLowerCase();

  // Stage 1: Attachments
  attachments.forEach(att => {
    const ext = att.name.split('.').pop().toLowerCase();
    if (ext === 'json' || ext === 'csv') scores['balance-flagger'] += 150;
    if (ext === 'log') scores['crash-analyzer'] += 150;
    if (ext === 'txt' || ext === 'md') scores['lore-checker'] += 30;
  });

  // Stage 2: Structural Detection
  if (/(exception|\berror\b|stacktrace|at .* in .*:line|(?:res|user):\/\/.+\.gd:\d+|\(at .+\.cs:\d+\))/i.test(message)) {
    scores['crash-analyzer'] += 80;
  }
  if (!attachments.some(file => /\.(json|csv|log)$/i.test(file.name)) && (message.includes('[') || (message.includes(',') && message.includes('\n'))) &&
      parseBalanceData(message).numericFields.length) {
    scores['balance-flagger'] += 80;
  }
  if (countNumericValues(message) > 15 && (text.includes('damage') || text.includes('cost') || text.includes('speed') || text.includes('hp') || text.includes('stat'))) {
    scores['balance-flagger'] += 50;
  }

  // Stage 2.5: General Greetings & Help
  if (attachments.length === 0 && /^(?:h[iey]+|hello+|greetings|hola|sup|howdy|yo+|good (?:morning|afternoon|evening)|who are you|what is this|what are you|what can you do|help|features|commands)[\s!?.]*$/i.test(text)) {
    scores.general += 100;
  }

  // Stage 3: Direct Phrase Matches (Strong intent signals)
  if (/(verify|check|review|validate|audit|contradict|canon).*(dialogue|lore|draft|fact|story|history)/i.test(text) ||
      /(is this canon|check for contradictions|lore check|check consistency)/i.test(text)) {
    scores['lore-checker'] += 70;
  }

  // A bare "Check:" prefix is a request to verify a claim. Structural
  // evidence for a log or a dataset takes precedence.
  if (!scores['crash-analyzer'] && !scores['balance-flagger'] &&
      /^(?:check|verify|audit|validate)(?:\s+this)?\s*:\s*\S/.test(text)) {
    scores['lore-checker'] += 70;
  }

  if (/(write|generate|create|craft|compose).*(dialogue|lines|speech|npc|greeting|monologue)/i.test(text)) {
    scores['lore-dialogue'] += 60;
  }

  // Individual Keyword Matches
  const checkerKeywords = ['check', 'verify', 'contradict', 'consistent', 'canon', 'contradiction', 'lorecheck'];
  const dialogueKeywords = ['dialogue', 'speak', 'npc', 'monologue', 'greeting', 'conversation'];
  const crashKeywords = ['crash', 'bug', 'stacktrace', 'exception', 'unhandled', 'nullpointer'];
  const balanceKeywords = ['balance', 'overpowered', 'nerf', 'buff', 'outlier', 'dps', 'z-score'];

  checkerKeywords.forEach(k => { if (text.includes(k)) scores['lore-checker'] += 25; });
  dialogueKeywords.forEach(k => { if (text.includes(k)) scores['lore-dialogue'] += 20; });
  crashKeywords.forEach(k => { if (text.includes(k)) scores['crash-analyzer'] += 20; });
  balanceKeywords.forEach(k => { if (text.includes(k)) scores['balance-flagger'] += 20; });

  // Stage 4: Resolution & Fallback
  const sorted = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  let tool = sorted[0][0];
  const maxScore = sorted[0][1];

  let confidence = 'high';
  if (maxScore < 40) {
    tool = 'lore-dialogue'; // default fallback for conversational queries
    confidence = 'low';
  } else if (maxScore - sorted[1][1] < 20) {
    // Tie-breaker priority: crash > balance > checker > dialogue
    const priority = { 'general': 5, 'crash-analyzer': 4, 'balance-flagger': 3, 'lore-checker': 2, 'lore-dialogue': 1 };
    const tied = sorted.filter(s => maxScore - s[1] < 20);
    tied.sort((a, b) => priority[b[0]] - priority[a[0]]);
    tool = tied[0][0];
    confidence = 'medium';
  }

  const [runnerUpTool, runnerUpScore] = sorted.find(([name]) => name !== tool);
  return {
    tool,
    confidence,
    scores,
    runnerUp: { tool: runnerUpTool, score: runnerUpScore }
  };
}

module.exports = { classify };
