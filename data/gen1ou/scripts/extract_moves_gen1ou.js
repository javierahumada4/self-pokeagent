const fs = require("node:fs");
const path = require("node:path");
const { Dex } = require("pokemon-showdown");

const FORMAT = "gen1ou";
const dex = Dex.forFormat(FORMAT);
const dataDir = path.join(__dirname, "..data/gen1ou/structured_data");

const file = process.argv[2] || path.join(dataDir, "moves_gen1ou.json");
const pokemonFile = process.argv[3] || path.join(dataDir, "pokemon_gen1ou.json");
const runtimeFile = process.argv[4] || path.join(dataDir, "moves_runtime_only_gen1ou.json");

// Keep only moves that are individually legal for at least one species.
const pokemon = JSON.parse(fs.readFileSync(pokemonFile, "utf8"));
const legalIds = new Set(pokemon.flatMap(p => p.learnset));
const moves = dex.moves.all()
  .filter(m => m.gen === 1 && m.num >= 1 && m.num <= 165 && !m.isNonstandard)
  .sort((a, b) => a.id.localeCompare(b.id));

function record(m) {
  return {
    id: m.id,
    type: m.type.toLowerCase(),
    category: m.category.toLowerCase(),
    base_power: m.basePower,
    accuracy: m.accuracy === true ? null : m.accuracy,
    pp: m.pp,
    priority: m.priority,
    high_crit_ratio: m.critRatio > 1,
    description: m.desc,
  };
}

const legal = moves.filter(m => legalIds.has(m.id)).map(record);
if (legal.length !== legalIds.size) {
  throw new Error("Some legal learnset moves are missing from the Gen 1 Dex");
}

const runtimeOnly = moves
  .filter(m => !legalIds.has(m.id) && (m.id === "struggle" || m.flags.metronome))
  .map(m => ({
    ...record(m),
    runtime_reason: m.id === "struggle"
      ? "automatically_used_when_no_move_can_be_selected"
      : "can_be_invoked_by_metronome",
  }));

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\n");
  console.log(`${data.length} moves saved in ${file}`);
}

writeJson(file, legal);
writeJson(runtimeFile, runtimeOnly);
