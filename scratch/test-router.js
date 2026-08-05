const { classify } = require('../server/src/services/agentRouter');

const testCases = [
  { name: 'Lore Check 1', text: 'Verify dialogue: Archmage Seraphel survived the Sundering and now lives in Greenveil.', expected: 'lore-checker' },
  { name: 'Lore Check 2', text: 'Is this canon? Lyra Nightwhisper lost her left arm in battle.', expected: 'lore-checker' },
  { name: 'Lore Dialogue 1', text: 'Write dialogue for Kael Ironfist when the player asks about his prosthetic hand.', expected: 'lore-dialogue' },
  { name: 'Crash Analysis 1', text: 'NullReferenceException: Object reference not set to an instance of an object at NPCDialogueSystem.StartConversation line 47', expected: 'crash-analyzer' },
  { name: 'Crash Analysis 2', text: '[2024-03-15] ERROR: AssetBundle npc_dialogues failed to load', expected: 'crash-analyzer' },
  { name: 'Balance Flagger 1', text: 'Analyze these weapon stats for balance outliers: [{"name":"Excalibur","damage":9999,"cost":100}]', expected: 'balance-flagger' },
  { name: 'Balance Flagger 2 (Attachment)', text: 'Review game balance data', atts: [{ name: 'weapons.json' }], expected: 'balance-flagger' }
];

let passed = 0;
testCases.forEach(tc => {
  const result = classify(tc.text, tc.atts || []);
  const ok = result.tool === tc.expected;
  if (ok) passed++;
  console.log(`${ok ? '✅' : '❌'} [${tc.name}] -> Got '${result.tool}' (Expected '${tc.expected}', score=${result.scores[result.tool]})`);
});

console.log(`\nTest Summary: ${passed}/${testCases.length} Passed`);
