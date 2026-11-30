import { spawnSync } from 'node:child_process';
import { writeFileSync, renameSync, mkdirSync } from 'node:fs';

const projectRef = process.argv[2];
if (!projectRef) {
  console.error('Usage: npm run types:generate -- YOUR_PROJECT_REF');
  process.exit(1);
}
const result = spawnSync('npx', ['supabase', 'gen', 'types', 'typescript', `--remote=${projectRef}`, '--schema', 'public'], { encoding: 'utf8' });
if (result.status !== 0 || !result.stdout.includes('reservations:')) {
  console.error('Type generation failed; existing types were kept. Check Supabase CLI authentication and schema.');
  process.exit(1);
}
mkdirSync('src/types', { recursive: true });
const destination = 'src/types/database.types.ts';
writeFileSync(`${destination}.tmp`, result.stdout);
renameSync(`${destination}.tmp`, destination);
console.log('Generated database types from the actual Supabase project.');
