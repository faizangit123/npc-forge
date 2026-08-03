function parseCrashLog(text) {
  const patterns = [];
  const stackFrames = [];
  
  const rules = [
    { type: 'NullReferenceException', regex: /(NullReferenceException|NullPointerException)/i },
    { type: 'OutOfBounds', regex: /(IndexOutOfRangeException|ArrayIndexOutOfBoundsException)/i },
    { type: 'FileNotFound', regex: /(FileNotFoundException|missing asset|failed to load)/i },
    { type: 'StackOverflow', regex: /(StackOverflowException|recursion depth exceeded)/i },
    { type: 'OutOfMemory', regex: /(OutOfMemoryException)/i },
    { type: 'UnityError', regex: /(UnityEngine\.|at .* \(\))/i, engine: 'Unity' },
    { type: 'GodotError', regex: /(res:\/\/|SCRIPT ERROR|GDScript error)/i, engine: 'Godot' }
  ];

  const lines = text.split('\n');
  lines.forEach((line, index) => {
    rules.forEach(rule => {
      if (rule.regex.test(line)) {
        patterns.push({ type: rule.type, line: index + 1, details: line.trim(), engine: rule.engine });
      }
    });

    // Unity / Godot / Standard stack trace formats:
    // "  at NPCDialogueSystem.StartConversation (System.String npcId) [0x00023] in /Assets/Scripts/NPC/NPCDialogueSystem.cs:47"
    // "  at ClassName.MethodName() in C:\Project\File.cs:line 128"
    const stackMatch = line.match(/at (.*?) in (.*?):(lines?\s*)?(\d+)/i);
    if (stackMatch) {
      stackFrames.push({
        method: stackMatch[1].trim(),
        file: stackMatch[2].trim(),
        lineNumber: parseInt(stackMatch[4], 10)
      });
    } else {
      const genericMatch = line.match(/at (.*?)\s*\((.*?):(\d+)\)/);
      if (genericMatch) {
        stackFrames.push({
          method: genericMatch[1].trim(),
          file: genericMatch[2].trim(),
          lineNumber: parseInt(genericMatch[3], 10)
        });
      }
    }
  });

  return { patterns, stackFrames, rawText: text };
}

function parseBalanceData(text) {
  try {
    const items = JSON.parse(text);
    if (Array.isArray(items) && items.length > 0) {
      const numericFields = Object.keys(items[0]).filter(k => typeof items[0][k] === 'number');
      return { items, numericFields, isValid: true, format: 'json' };
    }
  } catch (e) {
    // try CSV
  }

  const lines = text.trim().split('\n');
  if (lines.length > 1 && lines[0].includes(',')) {
    const headers = lines[0].split(',').map(h => h.trim());
    const items = [];
    const numericFields = new Set();
    
    for (let i = 1; i < lines.length; i++) {
      const vals = lines[i].split(',').map(v => v.trim());
      const item = {};
      headers.forEach((h, j) => {
        const val = parseFloat(vals[j]);
        if (!isNaN(val)) {
          item[h] = val;
          numericFields.add(h);
        } else {
          item[h] = vals[j];
        }
      });
      items.push(item);
    }
    return { items, numericFields: Array.from(numericFields), isValid: true, format: 'csv' };
  }

  return { items: [], numericFields: [], isValid: false, format: 'unknown' };
}

function computeOutliers(items, numericFields, threshold = 2.0) {
  const outliers = [];
  
  numericFields.forEach(field => {
    const values = items.map(item => item[field]).filter(v => typeof v === 'number');
    if (values.length === 0) return;
    
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const variance = values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length;
    const stddev = Math.sqrt(variance);
    
    if (stddev === 0) return;
    
    items.forEach((item, index) => {
      const val = item[field];
      if (typeof val === 'number') {
        const zScore = (val - mean) / stddev;
        if (Math.abs(zScore) > threshold) {
          outliers.push({
            itemIndex: index,
            itemName: item.name || item.id || `Item ${index}`,
            field,
            value: val,
            mean: Math.round(mean * 100) / 100,
            stddev: Math.round(stddev * 100) / 100,
            zScore: Math.round(zScore * 100) / 100
          });
        }
      }
    });
  });
  
  return outliers;
}

module.exports = { parseCrashLog, parseBalanceData, computeOutliers };
