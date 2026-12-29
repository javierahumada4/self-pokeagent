const fs = require("node:fs");
const path = require("node:path");
const { Dex } = require("pokemon-showdown");

const FORMAT = "gen1ou";
const dex = Dex.forFormat(FORMAT);

// Dex.forFormat already resolves all generation-specific inheritance.
const types = dex.types.all()
  .filter(t => !t.isNonstandard)
  .sort((a, b) => a.id.localeCompare(b.id));

if (types.length !== 15) {
  throw new Error(`Expected 15 Gen 1 types, got ${types.length}`);
}

const records = types.map(defender => ({
  id: defender.id,
  damage_taken: Object.fromEntries(
    types.map(attacker => [
      attacker.id,
      dex.getImmunity(attacker.name, defender.name)
        ? 2 ** dex.getEffectiveness(attacker.name, defender.name)
        : 0,
    ])
  ),
}));

const file = process.argv[2] || path.join(__dirname, "..data/gen1ou/structured_data/types_gen1ou.json");
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(records, null, 2) + "\n");
console.log(`${records.length} types saved in ${file}`);
