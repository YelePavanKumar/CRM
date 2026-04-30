// Bulk fix script for PostgreSQL migration
// This script will automatically fix common MySQL to PostgreSQL patterns
const fs = require('fs');
const path = require('path');
const { glob } = require('glob');

async function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;

  // 1. Remove RowDataPacket imports
  if (content.includes("import { RowDataPacket } from 'mysql2'") || 
      content.includes('import { RowDataPacket } from "mysql2"')) {
    content = content.replace(/import\s*{\s*RowDataPacket[^}]*}\s*from\s*['"]mysql2['"];?\n?/g, '');
    content = content.replace(/import\s*type\s*{\s*RowDataPacket[^}]*}\s*from\s*['"]mysql2['"];?\n?/g, '');
    changed = true;
  }

  // 2. Remove ResultSetHeader imports
  if (content.includes("ResultSetHeader") && content.includes("mysql2")) {
    content = content.replace(/,\s*ResultSetHeader/g, '');
    content = content.replace(/ResultSetHeader\s*,/g, '');
    content = content.replace(/import\s*{\s*ResultSetHeader[^}]*}\s*from\s*['"]mysql2['"];?\n?/g, '');
    changed = true;
  }

  // 3. Remove extends RowDataPacket
  content = content.replace(/\s+extends\s+RowDataPacket/g, '');
  if (content.includes('RowDataPacket')) {
    changed = true;
  }

  // 4. Fix pool.getConnection() pattern
  if (content.includes('pool.getConnection()')) {
    // Replace: const connection = await pool.getConnection(); ... connection.execute/query ... connection.release();
    // With: direct pool.query() calls
    
    // Simple pattern: remove getConnection and release, change connection.execute/query to pool.query
    content = content.replace(/const\s+connection\s*=\s*await\s+pool\.getConnection\(\);/g, '');
    content = content.replace(/connection\.release\(\);/g, '');
    content = content.replace(/connection\.execute\(/g, 'pool.query(');
    content = content.replace(/connection\.query\(/g, 'pool.query(');
    content = content.replace(/try\s*{\s*}\s*finally\s*{\s*connection\.release\(\);\s*}/g, '');
    changed = true;
  }

  // 5. Fix pool.execute() to pool.query()
  if (content.includes('pool.execute(')) {
    content = content.replace(/pool\.execute</g, 'pool.query<');
    content = content.replace(/pool\.execute\(/g, 'pool.query(');
    changed = true;
  }

  // 6. Fix [rows] destructuring to result.rows
  // Pattern: const [rows] = await pool.query(...)
  content = content.replace(/const\s+\[\s*rows\s*\]\s*=\s*await\s+pool\.query\(/g, 'const result = await pool.query(');
  content = content.replace(/const\s+\[\s*rows\s*\]\s*=\s*await\s+connection\.query\(/g, 'const result = await pool.query(');
  content = content.replace(/const\s+\[\s*rows\s*\]\s*=\s*await\s+db\.query\(/g, 'const result = await pool.query(');
  
  // Replace rows with result.rows
  content = content.replace(/\brows\b/g, (match, offset, string) => {
    // Check if it's in a context where it should be result.rows
    const before = string.substring(Math.max(0, offset - 50), offset);
    const after = string.substring(offset, Math.min(string.length, offset + 50));
    
    // If it's after "const result" or in a context suggesting it's the rows variable
    if (before.includes('const result') || before.includes('result =') || 
        after.includes('.length') || after.includes('[0]') || after.includes('.map') ||
        after.includes('.forEach') || after.includes('.filter')) {
      return 'result.rows';
    }
    return match;
  });
  
  // Fix specific patterns
  content = content.replace(/rows\.length/g, 'result.rows.length');
  content = content.replace(/rows\[0\]/g, 'result.rows[0]');
  content = content.replace(/rows\.map/g, 'result.rows.map');
  content = content.replace(/rows\.forEach/g, 'result.rows.forEach');
  content = content.replace(/rows\.filter/g, 'result.rows.filter');
  content = content.replace(/if\s*\(\s*rows\.length/g, 'if (result.rows.length');
  content = content.replace(/if\s*\(!rows\.length/g, 'if (!result.rows.length');
  content = content.replace(/if\s*\(rows\.length\s*===\s*0\)/g, 'if (result.rows.length === 0)');
  content = content.replace(/if\s*\(rows\.length\s*>\s*0\)/g, 'if (result.rows.length > 0)');
  
  if (content.includes('const [rows]') || content.includes('rows.length') || content.includes('rows[0]')) {
    changed = true;
  }

  // 7. Fix ? placeholders to $1, $2, etc. (basic cases)
  // This is complex, so we'll do simple replacements
  // Note: This requires manual review for complex queries
  
  // 8. Fix DATE_FORMAT to TO_CHAR
  content = content.replace(/DATE_FORMAT\(([^,]+),\s*['"]([^'"]+)['"]\)/g, (match, dateCol, format) => {
    // Convert MySQL format to PostgreSQL
    const pgFormat = format
      .replace(/%Y/g, 'YYYY')
      .replace(/%m/g, 'MM')
      .replace(/%d/g, 'DD')
      .replace(/%H/g, 'HH24')
      .replace(/%i/g, 'MI')
      .replace(/%s/g, 'SS');
    return `TO_CHAR(${dateCol}, '${pgFormat}')`;
  });
  if (content.includes('DATE_FORMAT')) {
    changed = true;
  }

  // 9. Fix CONCAT to ||
  // Simple case: CONCAT('str1', 'str2') -> 'str1' || 'str2'
  // This is complex, so we'll do basic replacements
  content = content.replace(/CONCAT\(([^)]+)\)/g, (match, args) => {
    const parts = args.split(',').map(p => p.trim());
    return parts.join(' || ');
  });
  if (content.includes('CONCAT(')) {
    changed = true;
  }

  // 10. Fix NOW() to CURRENT_TIMESTAMP in some contexts
  // NOW() works in PostgreSQL too, but CURRENT_TIMESTAMP is more standard
  
  // 11. Fix insertId to RETURNING
  // Pattern: result.insertId -> result.rows[0].id (after adding RETURNING clause)
  // This requires manual fixes as it's query-specific

  // 12. Fix affectedRows to rowCount
  content = content.replace(/\.affectedRows/g, '.rowCount');
  if (content.includes('.affectedRows')) {
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(filePath, content, 'utf8');
    return true;
  }
  return false;
}

async function main() {
  console.log('Finding TypeScript files in app/api...');
  const files = await glob('app/api/**/*.ts');
  
  console.log(`Found ${files.length} files to check...\n`);
  
  let fixed = 0;
  for (const file of files) {
    try {
      if (await fixFile(file)) {
        console.log(`✅ Fixed: ${file}`);
        fixed++;
      }
    } catch (error) {
      console.error(`❌ Error fixing ${file}:`, error.message);
    }
  }
  
  console.log(`\n✅ Fixed ${fixed} files automatically.`);
  console.log('\n⚠️  Note: Some complex patterns may need manual review:');
  console.log('   - Complex ? placeholder conversions');
  console.log('   - INSERT statements needing RETURNING clauses');
  console.log('   - Complex CONCAT expressions');
  console.log('   - Stored procedure calls');
}

main().catch(console.error);



