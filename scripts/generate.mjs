import { presetById, presets } from '../src/domain/catalog.js';
import { generatePassword } from '../src/domain/generate.js';

const id = process.argv[2];

if (!id) {
  for (const preset of presets) {
    console.log(
      [preset.id, preset.categoryName, preset.label, String(Math.round(preset.bits))].join('\t'),
    );
  }
  process.exit(0);
}

const preset = presetById(id);
if (!preset) {
  console.error(`unknown preset: ${id}`);
  process.exit(1);
}

console.log(generatePassword(preset));
