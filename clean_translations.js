const fs = require('fs');
const lines = fs.readFileSync('src/translations.ts', 'utf8').split(/\r?\n/);
const output = [];
let currentLang = '';
let seenKeys = new Set();

for (let i = 0; i < lines.length; i++) {
  const line = lines[i];
  
  const langMatch = line.match(/^\s*([a-z]{2}):\s*\{/);
  if (langMatch) {
    currentLang = langMatch[1];
    seenKeys = new Set();
  }
  
  if (line.trim() === '},' || line.trim() === '}') {
    currentLang = '';
    seenKeys = new Set();
  }
  
  if (currentLang) {
    const keyMatch = line.match(/^\s*["']?([^"':]+)["']?\s*:/);
    if (keyMatch) {
      const key = keyMatch[1].trim();
      if (seenKeys.has(key)) {
        console.log(`Removing duplicate key "${key}" in language "${currentLang}"`);
        continue;
      }
      seenKeys.add(key);
    }
  }
  
  output.push(line);
}

fs.writeFileSync('src/translations.ts', output.join('\n'), 'utf8');
console.log('Cleaned translations.ts successfully.');
