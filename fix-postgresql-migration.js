// Script to help identify files that need PostgreSQL migration fixes
const fs = require('fs');
const path = require('path');
const { glob } = require('glob');

async function findFilesNeedingFixes() {
  const apiFiles = await glob('app/api/**/*.ts');
  
  const issues = {
    poolExecute: [],
    connectionExecute: [],
    rowDataPacket: [],
    questionMarks: [],
    poolGetConnection: [],
    dateFormat: [],
  };

  for (const file of apiFiles) {
    const content = fs.readFileSync(file, 'utf8');
    
    if (content.includes('pool.execute(')) {
      issues.poolExecute.push(file);
    }
    if (content.includes('connection.execute(')) {
      issues.connectionExecute.push(file);
    }
    if (content.includes('RowDataPacket') && content.includes('mysql2')) {
      issues.rowDataPacket.push(file);
    }
    if (content.includes('pool.getConnection()')) {
      issues.poolGetConnection.push(file);
    }
    if (content.match(/WHERE.*\?|VALUES.*\?|SET.*\?/)) {
      issues.questionMarks.push(file);
    }
    if (content.includes('DATE_FORMAT(')) {
      issues.dateFormat.push(file);
    }
  }

  console.log('Files needing fixes:');
  console.log(`\npool.execute(): ${issues.poolExecute.length} files`);
  console.log(`connection.execute(): ${issues.connectionExecute.length} files`);
  console.log(`RowDataPacket imports: ${issues.rowDataPacket.length} files`);
  console.log(`pool.getConnection(): ${issues.poolGetConnection.length} files`);
  console.log(`? placeholders: ${issues.questionMarks.length} files`);
  console.log(`DATE_FORMAT: ${issues.dateFormat.length} files`);
  
  return issues;
}

findFilesNeedingFixes().then(issues => {
  console.log('\n✅ Analysis complete. Fix files manually or use the patterns in POSTGRESQL_MIGRATION_GUIDE.md');
}).catch(console.error);



