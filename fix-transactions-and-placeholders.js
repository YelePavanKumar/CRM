// Fix transaction patterns and ? placeholders
const fs = require('fs');
const { glob } = require('glob');

function convertPlaceholders(sql, params) {
  if (!sql.includes('?')) return sql;
  
  let paramIndex = 1;
  return sql.replace(/\?/g, () => `$${paramIndex++}`);
}

function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  
  // Fix: db.getConnection() -> pool.connect()
  if (content.includes('db.getConnection()')) {
    content = content.replace(/const\s+connection\s*=\s*await\s+db\.getConnection\(\);/g, 
      'const client = await pool.connect();');
    content = content.replace(/const\s+connection\s*=\s*await\s+pool\.getConnection\(\);/g, 
      'const client = await pool.connect();');
    changed = true;
  }
  
  // Fix: connection -> client
  if (content.includes('await connection.beginTransaction()')) {
    content = content.replace(/await\s+connection\.beginTransaction\(\)/g, 
      "await client.query('BEGIN')");
    changed = true;
  }
  
  if (content.includes('await connection.commit()')) {
    content = content.replace(/await\s+connection\.commit\(\)/g, 
      "await client.query('COMMIT')");
    changed = true;
  }
  
  if (content.includes('await connection.rollback()')) {
    content = content.replace(/await\s+connection\.rollback\(\)/g, 
      "await client.query('ROLLBACK')");
    changed = true;
  }
  
  // Fix: connection.execute/query -> client.query
  content = content.replace(/connection\.execute\(/g, 'client.query(');
  content = content.replace(/connection\.query\(/g, 'client.query(');
  
  // Fix: connection.release() -> client.release()
  content = content.replace(/connection\.release\(\)/g, 'client.release()');
  
  // Fix: db -> pool
  if (content.includes('import db from') && !content.includes('import pool from')) {
    content = content.replace(/import\s+db\s+from\s+['"]\.\.\/.*\/db['"]/g, 
      content.match(/import\s+db\s+from\s+['"]([^'"]+)['"]/)?.[0].replace('db', 'pool') || 'import pool from');
    changed = true;
  }
  
  // Fix ? placeholders in template literals (simple cases)
  const templateRegex = /`([^`]*\?[^`]*)`/g;
  let match;
  while ((match = templateRegex.exec(content)) !== null) {
    const sql = match[1];
    if (sql.includes('?')) {
      let paramIndex = 1;
      const newSql = sql.replace(/\?/g, () => `$${paramIndex++}`);
      content = content.replace(match[0], '`' + newSql + '`');
      changed = true;
    }
  }
  
  // Fix insertId to RETURNING pattern
  // Pattern: result.insertId -> result.rows[0].id (but need to add RETURNING)
  // This is complex, so we'll mark files that need manual review
  
  // Fix NOW() in VALUES to CURRENT_TIMESTAMP
  content = content.replace(/VALUES\s*\([^)]*NOW\(\)[^)]*\)/g, (match) => {
    return match.replace(/NOW\(\)/g, 'CURRENT_TIMESTAMP');
  });
  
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
  console.log('\n⚠️  Manual review needed for:');
  console.log('   - INSERT statements with insertId (need RETURNING clause)');
  console.log('   - Complex transaction logic');
  console.log('   - Stored procedure calls');
}

main().catch(console.error);



