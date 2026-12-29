const fs = require("node:fs");
const path = require("node:path");
const { Dex, TeamValidator } = require("pokemon-showdown");

const FORMAT = "gen1ou";
const dex = Dex.forFormat(FORMAT);
const validator = new TeamValidator(FORMAT);

const species = dex.species.all()
  .filter(p => p.num >= 1 && p.num <= 151 && !p.isNonstandard)
  .sort((a, b) => a.num - b.num);

const moves = dex.moves.all()
  .filter(m => m.gen === 1 && m.num >= 1 && m.num <= 165 && m.id !== "struggle" && !m.isNonstandard)
  .sort((a, b) => a.id.localeCompare(b.id));

function canLearn(species, move) {
  const set = {
    name: species.name,
    species: species.name,
    item: "",
    ability: "No Ability",
    nature: "",
    moves: [move.name],
    level: 100,
  };
  const errors = validator.validateSet(set, {});
  return !errors || errors.length === 0;
}

const pokemon = [];
for (const p of species) {
  const learnset = moves
    .filter(m => canLearn(p, m))
    .map(m => m.id);
  if (!learnset.length) continue;
  const { hp, atk, def, spa, spe } = p.baseStats;
  pokemon.push({
    id: p.id,
    types: p.types.map(t => t.toLowerCase()),
    base_stats: {
      hp,
      attack: atk,
      defense: def,
      special: spa,
      speed: spe,
    },
    learnset,
  });
}
const file = process.argv[2] || "../data/gen1ou/structured_data/pokemon_gen1ou.json";
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, JSON.stringify(pokemon, null, 2) + "\n");
console.log(`${pokemon.length} Pokémon saved in ${file}`);
