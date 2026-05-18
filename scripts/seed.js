// CLI entry point for seeding. Idempotent: skips if any printers already exist.
import { maybeSeedDemoData } from '../src/seed.js';

const result = maybeSeedDemoData();
if (result.seeded) {
  console.log('Demo data seeded successfully.');
  process.exit(0);
}
console.log(`Skipped seeding: ${result.reason}.`);
process.exit(0);
