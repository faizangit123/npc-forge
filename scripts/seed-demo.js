const fs = require('fs/promises');
const path = require('path');

const API_URL = process.env.API_URL || 'http://127.0.0.1:3000/api/lore/documents';
const LORE_DIR = path.join(__dirname, '..', 'sample-data', 'lore');

async function seedLore() {
  try {
    const files = await fs.readdir(LORE_DIR);
    const mdFiles = files.filter((file) => file.endsWith('.md'));

    if (mdFiles.length === 0) {
      console.log('No lore markdown files found in sample-data/lore/');
      return;
    }

    const response = await fetch(API_URL);
    if (!response.ok) throw new Error('Cannot read existing lore: HTTP ' + response.status);
    const existing = await response.json();
    for (const filename of mdFiles) {
      const filePath = path.join(LORE_DIR, filename);
      process.stdout.write(`Uploading ${filename}... `);

      try {
        const content = await fs.readFile(filePath, 'utf-8');

        if (existing.some(doc => doc.filename === filename && doc.originalText === content)) {
          console.log('already imported');
          continue;
        }
        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ filename, content }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          process.exitCode = 1;
          console.log(`failed (${response.status} ${response.statusText}: ${errorText})`);
          continue;
        }

        const data = await response.json();
        const chunkCount = data.chunkCount ?? data.chunks ?? (data.document && data.document.chunkCount) ?? 0;
        console.log(`done (${chunkCount} chunks)`);
      } catch (err) {
        process.exitCode = 1;
        console.log(`failed (${err.message})`);
      }
    }
  } catch (err) {
    process.exitCode = 1;
    console.error('Demo import failed. Check the running API at', API_URL, err.message);
  }
}

seedLore();
