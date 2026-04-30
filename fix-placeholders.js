// Script to convert ? placeholders to $1, $2, etc. in SQL queries
const fs = require('fs');
const { glob } = require('glob');

async function fixPlaceholders(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  
  // Find all pool.query() and pool.execute() calls with ? placeholders
  const queryPattern = /(pool\.(query|execute)|connection\.(query|execute)|db\.(query|execute))\([^)]*`([^`]*)`[^)]*\)/gs;
  
  const matches = [...content.matchAll(queryPattern)];
  
  for (const match of matches) {
    const fullCall = match[0];
    const sqlPart = match[4] || '';
    const paramsPart = match[0].substring(match[0].indexOf('`') + sqlPart.length + 2);
    
    if (sqlPart.includes('?')) {
      // Count ? placeholders
      const placeholders = sqlPart.match(/\?/g);
      if (!placeholders) continue;
      
      let paramIndex = 1;
      let newSql = sqlPart.replace(/\?/g, () => `$${paramIndex++}`);
      
      // Replace in content
      content = content.replace(sqlPart, newSql);
      changed = true;
    }
  }
  
  // Also handle template literals with ? directly
  const templatePattern = /`([^`]*\?[^`]*)`/g;
  const templateMatches = [...content.matchAll(templatePattern)];
  
  for (const match of templateMatches) {
    const sql = match[1];
    if (sql.includes('?')) {
      let paramIndex = 1;
      const newSql = sql.replace(/\?/g, () => `$${paramIndex++}`);
      content = content.replace(match[0], '`' + newSql + '`');
      changed = true;
    }
  }
  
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
      if (await fixPlaceholders(file)) {
        console.log(`✅ Fixed placeholders: ${file}`);
        fixed++;
      }
    } catch (error) {
      console.error(`❌ Error: ${file}`, error.message);
    }
  }
  
  console.log(`\n✅ Fixed placeholders in ${fixed} files.`);
}

main().catch(console.error);



