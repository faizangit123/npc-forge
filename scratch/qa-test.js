async function runQaCheck() {
  console.log('=== STARTING END-TO-END QA INTEGRATION AUDIT ===');
  const baseUrl = 'http://localhost:3000/api';

  // 1. Health check
  try {
    const healthRes = await fetch(`${baseUrl}/health`);
    const health = await healthRes.json();
    console.log('✅ 1. Health Check:', health.status === 'ok' ? 'PASSED' : 'FAILED', health);
  } catch (e) {
    console.error('❌ 1. Health Check FAILED:', e.message);
  }

  // 2. Upload Lore Document
  try {
    const pasteRes = await fetch(`${baseUrl}/lore/documents`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        filename: 'Aetherium_Chronicles.txt',
        content: `Archmage Seraphel was the high arcanist of the Sunken Citadel in the Third Age. Seraphel perished during the Great Sundering in the year 847 AE while sealing the Void Rift at Mount Aethelgard. Kael Ironfist is a dwarf blacksmith born in 912 AE in Ironforge.`
      })
    });
    const loreDoc = await pasteRes.json();
    console.log('✅ 2. Lore Document Upload:', loreDoc.document?.filename ? 'PASSED' : 'FAILED', loreDoc);
  } catch (e) {
    console.error('❌ 2. Lore Upload FAILED:', e.message);
  }

  // 3. Test General Greeting Chat
  try {
    const chatRes = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'hii' })
    });
    console.log('✅ 3. General Greeting Endpoint:', chatRes.ok ? 'PASSED' : 'FAILED', 'Status:', chatRes.status);
  } catch (e) {
    console.error('❌ 3. General Greeting FAILED:', e.message);
  }

  // 4. Test Lore Consistency Checker Tool
  try {
    const checkRes = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: 'Verify dialogue: Archmage Seraphel survived the Sundering and lives in Greenveil.' })
    });
    console.log('✅ 4. Lore Consistency Checker Route:', checkRes.ok ? 'PASSED' : 'FAILED', 'Status:', checkRes.status);
  } catch (e) {
    console.error('❌ 4. Lore Consistency Checker FAILED:', e.message);
  }

  // 5. Test Crash Log Analyzer Tool
  try {
    const crashRes = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Analyze crash: NullReferenceException at GameEngine.EntityManager.UpdateActiveEntities() in C:\\Projects\\EntityManager.cs:147'
      })
    });
    console.log('✅ 5. Crash Log Analyzer Route:', crashRes.ok ? 'PASSED' : 'FAILED', 'Status:', crashRes.status);
  } catch (e) {
    console.error('❌ 5. Crash Log Analyzer FAILED:', e.message);
  }

  // 6. Test Balance Review Tool
  try {
    const balanceRes = await fetch(`${baseUrl}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Check item stats: [{ "name": "Aetherium Blade", "damage": 9999, "cost": 50 }]'
      })
    });
    console.log('✅ 6. Balance Review Route:', balanceRes.ok ? 'PASSED' : 'FAILED', 'Status:', balanceRes.status);
  } catch (e) {
    console.error('❌ 6. Balance Review FAILED:', e.message);
  }

  console.log('=== QA INTEGRATION AUDIT COMPLETE ===');
}

runQaCheck();
