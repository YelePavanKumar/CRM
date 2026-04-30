// Fix broken ternary operators that were incorrectly replaced
const fs = require('fs');
const { glob } = require('glob');

function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  
  // Fix broken ternary operators: $1 should be ? in JavaScript code
  // Pattern: something $1 something : something
  // But NOT in SQL strings (those should stay as $1, $2, etc.)
  
  // Fix: $1 -> ? in ternary operators (but not in SQL template literals)
  // This is tricky - we need to avoid SQL strings
  
  // Fix common patterns:
  // value $1 something : something
  content = content.replace(/(\w+)\s+\$1\s+([^:]+)\s*:\s*([^;,\n]+)/g, (match, var1, expr1, expr2) => {
    // Check if it's inside a template literal (SQL)
    const before = content.substring(0, content.indexOf(match));
    const sqlBackticks = (before.match(/`/g) || []).length;
    if (sqlBackticks % 2 === 1) {
      // Inside SQL string, don't change
      return match;
    }
    changed = true;
    return `${var1} ? ${expr1} : ${expr2}`;
  });
  
  // Fix: $2 -> ? in ternary
  content = content.replace(/(\w+)\s+\$2\s+([^:]+)\s*:\s*([^;,\n]+)/g, (match, var1, expr1, expr2) => {
    const before = content.substring(0, content.indexOf(match));
    const sqlBackticks = (before.match(/`/g) || []).length;
    if (sqlBackticks % 2 === 1) return match;
    changed = true;
    return `${var1} ? ${expr1} : ${expr2}`;
  });
  
  // Fix: $3 -> ? in ternary
  content = content.replace(/(\w+)\s+\$3\s+([^:]+)\s*:\s*([^;,\n]+)/g, (match, var1, expr1, expr2) => {
    const before = content.substring(0, content.indexOf(match));
    const sqlBackticks = (before.match(/`/g) || []).length;
    if (sqlBackticks % 2 === 1) return match;
    changed = true;
    return `${var1} ? ${expr1} : ${expr2}`;
  });
  
  // Fix: $4 -> ? in ternary
  content = content.replace(/(\w+)\s+\$4\s+([^:]+)\s*:\s*([^;,\n]+)/g, (match, var1, expr1, expr2) => {
    const before = content.substring(0, content.indexOf(match));
    const sqlBackticks = (before.match(/`/g) || []).length;
    if (sqlBackticks % 2 === 1) return match;
    changed = true;
    return `${var1} ? ${expr1} : ${expr2}`;
  });
  
  // Fix: $5 -> ? in ternary
  content = content.replace(/(\w+)\s+\$5\s+([^:]+)\s*:\s*([^;,\n]+)/g, (match, var1, expr1, expr2) => {
    const before = content.substring(0, content.indexOf(match));
    const sqlBackticks = (before.match(/`/g) || []).length;
    if (sqlBackticks % 2 === 1) return match;
    changed = true;
    return `${var1} ? ${expr1} : ${expr2}`;
  });
  
  // Fix: $1$2 -> || (nullish coalescing)
  content = content.replace(/\$1\$2/g, '??');
  
  // Fix: value $1$2 -> value ??
  content = content.replace(/(\w+)\s+\$1\$2/g, '$1 ??');
  
  // Fix: connection -> client (in transaction contexts)
  if (content.includes('await client.query(\'BEGIN\')') && content.includes('connection.')) {
    content = content.replace(/connection\.execute/g, 'client.query');
    content = content.replace(/connection\.query/g, 'client.query');
    changed = true;
  }
  
  // Fix: [result] destructuring for client.query
  content = content.replace(/const\s+\[\s*(\w+Result)\s*\]\s*=\s*await\s+client\.query\(/g, 
    'const $1 = await client.query(');
  
  // Fix: insertId -> rows[0].id (but need RETURNING clause added manually)
  // This is a marker for manual review
  
  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    return true;
  }
  return false;
}

async function main() {
  const files = await glob('app/api/**/*.ts');
  let fixed = 0;
  
  for (const file of files) {
    try {
      if (fixFile(file)) {
        console.log(`✅ Fixed: ${file}`);
        fixed++;
      }
    } catch (error) {
      console.error(`❌ Error: ${file}`, error.message);
    }
  }
  
  console.log(`\n✅ Fixed ${fixed} files.`);
  console.log('\n⚠️  Manual review still needed for:');
  console.log('   - Complex ternary operators');
  console.log('   - INSERT statements with insertId (need RETURNING clause)');
}

main().catch(console.error);



