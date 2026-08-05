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

    for (const filename of mdFiles) {
      const filePath = path.join(LORE_DIR, filename);
      process.stdout.write(`Uploading ${filename}... `);

      try {
        const content = await fs.readFile(filePath, 'utf-8');

        const response = await fetch(API_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ filename, content }),
        });

        if (!response.ok) {
          const errorText = await response.text();
          console.log(`failed (${response.status} ${response.statusText}: ${errorText})`);
          continue;
        }

        const data = await response.json();
        const chunkCount = data.chunkCount ?? data.chunks ?? (data.document && data.document.chunkCount) ?? 0;
        console.log(`done (${chunkCount} chunks)`);
      } catch (err) {
        console.log(`failed (${err.message})`);
      }
    }
  } catch (err) {
    console.error(`Error reading lore directory: ${err.message}`);
  }
}

seedLore();
