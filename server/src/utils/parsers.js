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
    const godot = line.match(/(?:at:\s*([^\s(]+)\s*\()?((?:res|user):\/\/.+?\.gd):(\d+)(?:\s*@\s*([^\s(]+))?/i);
    const unity = line.match(/^\s*(.+?)\s+\(at (.+?\.cs):(\d+)\)/i);
    if (godot || unity) {
      stackFrames.push({
        method: godot ? godot[1] || godot[4] || '<script>' : unity[1],
        file: (godot || unity)[2],
        lineNumber: Number((godot || unity)[3])
      });
      return;
    }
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

// Keep quoted commas, doubled quotes and embedded newlines in one cell.
function csvRows(text) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (ch === ',' || ch === '\n')) {
      row.push(field.trim());
      field = '';
      if (ch === '\n') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
      }
    } else {
      field += ch;
    }
  }
  return quoted ? [] : rows;
}

function parseBalanceData(text) {
  try {
    const start = text.indexOf('[');
    const end = text.lastIndexOf(']');
    const items = JSON.parse(start >= 0 && end > start ? text.slice(start, end + 1) : text);
    if (Array.isArray(items) && items.length && items.every(row => row && typeof row === 'object' && !Array.isArray(row))) {
      const fields = new Set(items.flatMap(row => Object.keys(row)));
      const numericFields = [...fields].filter(key => items.some(row => Number.isFinite(row[key])));
      return { items, numericFields, isValid: true, format: 'json' };
    }
  } catch (e) {
    // try CSV
  }

  const [headers, ...rows] = csvRows(text.trim() + '\n');
  if (headers?.length > 1 && headers.every(Boolean) && new Set(headers).size === headers.length &&
      rows.length && rows.every(row => row.length === headers.length)) {
    const items = [];
    const numericFields = new Set();

    for (const vals of rows) {
      const item = Object.create(null);
      headers.forEach((h, j) => {
        const val = Number(vals[j]);
        if (vals[j] && Number.isFinite(val)) {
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
            itemName: [item.name, item.id].find(v => typeof v === 'string' || Number.isFinite(v)) ?? ('Item ' + (index + 1)),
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
