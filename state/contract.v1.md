# Battle state v1 — design draft

The contract is the **player-perspective state before a decision**, not a copy of the
simulator. `example.v1.json` extends the existing fictional `example.json`.
`schema.v1.json` describes its shape using JSON Schema 2020-12. This is a draft
for review; no serializer, battle engine, inference engine or action executor is
implemented here.

## 1. Top-level structure

| Field | Contents |
| --- | --- |
| `schema_version`, `battle_id`, `format`, `generation`, `turn`, `decision_id` | Stable identity and decision context. A forced switch may require another decision in the same turn. |
| `request` | Public request phase, request id, trapped/force-move/disabled flags where available. |
| `own_team` | All publicly available player-owned Pokémon, exact HP, original/current stats, PP, boosts, conditions, last observed/used move and team counters. |
| `opponent_team` | Revealed individuals only; display HP, possible/assumed HP intervals, stat hypothesis, stat ranges, revealed moves, observed use/PP bounds, legal unrevealed move candidates and evidence. |
| `battle_conditions` | Format rules and their observable current state, field effects, sleep-clause state. |
| `move_data` | Deduplicated normalized move records for known moves and runtime legal moves. No full learnsets duplicated. |
| `recent_events`, `history` | Bounded recent public event window, stable IDs, and availability of complete history through the history tool. |
| `available_actions` | Authoritative legal action IDs from the current environment request. |
| `calculations` | Conditional deterministic analyses and uncertainty for all live known matchup pairs, residuals and legal action previews. |

## 2. Truth, assumptions and uncertainty

- Use `own_1`, `own_2`, … and `opp_1`, `opp_2`, … for **individuals**, not species.
  Team arrays, active IDs, history, damage, speed and action tools must refer to the
  same stable IDs across turns. Use normalized species and move IDs from the
  existing static data. Never invent individual IDs for unrevealed members.
- `null` means unknown, unavailable or not meaningful in context; it is not
  zero, false or absent. Empty lists mean no entries in the stated collection;
  for effects, `null` is used if the collection itself is not known.
- Own stats and moves are exact when provided by our own request. `stats` means
  unboosted current stat basis; `effective_stats` reflects current battle
  modifiers. Keep the original basis when transformed. `base_stats` refers
  to the original species' static data (e.g. critical-rate base Speed); do not
  substitute current effective Speed.
- The rival's `hp_percent` and `hp_display` are observations; neither is exact HP.
  Compute `possible_hp_range` from the display semantics and all feasible
  max-HP values, and `hp_range_under_assumed_stats` conditional on the selected
  max-HP hypothesis. Verify exact Showdown reporting/rounding behavior first.
- `assumed_stats` is a representative hypothesis, not a posterior mean or
  observed truth. `stat_ranges` are feasible *marginal* bounds for unboosted
  stats; `effective_stat_ranges` concern the current context. Ranges do not
  imply a uniform distribution or independent stat values. Valid IV/DV and
  stat-experience relationships must be respected jointly during inference;
  use observed damage, order, level, HP and mechanics, not simulator-private stats.
- `revealed_moves` distinguishes confirmed moveset moves from moves merely
  executed (e.g. Metronome). Only confirmed members consume a known moveset slot.
  `uses_observed` counts public executions; `pp_spends_observed` counts known
  spends (not necessarily identical). PP bounds must account for legal PP Ups,
  missed observations, forced continuations, copied moves, PP changes and
  simulator rules. If a valid interval cannot be derived, return null.
- `legal_unrevealed_move_ids` is an unweighted, possibly conservative list of
  individual legal move candidates, not a claim that the rival has those moves
  or a set of jointly compatible four-move combinations. Do not rank
  candidates without an explicit prior/methodology.
- No hidden rival team slots, private stats/PP, unrevealed movesets, hidden
  counters, random rolls/seed or future events. In self-play, each agent must
  receive an independently constructed perspective.

## 3. Gen 1 temporary state

Keep persistent major status (`brn`, `par`, `slp`, `frz`, `psn`, `tox`) distinct
from `volatile_conditions`. Unknown sleep/toxic counters use null or inclusive
ranges; never read the rival's exact hidden counter. Store status source and
whether sleep was self-induced if known (needed for the sleep clause).

Track boosts for Attack, Defense, Special, Speed, Accuracy and Evasion. Special
is shared; screens, paralysis/burn reapplication, retained status penalties,
stat caps, Transform and other Gen 1 mechanics are not generally derivable from
stages alone. Use observed event history to track the modifier state; return
unknown when evidence is insufficient. A switch-in calculation must apply the
simulator's reset/reapplication rules before computing effective stats.

The generic effect record uses a stable normalized `id`, source and target
individuals, start turn, remaining-turn range (if observable or inferred),
and typed-by-effect `parameters`. Suggested contract payloads (names are
normalized internal names, not protocol event names):

| Effect | Example parameters |
| --- | --- |
| `substitute` | `{"hp_range":{"min":30,"max":50}}` (null if no bound) |
| `reflect`, `light_screen` | `{}`; active while the effect remains |
| `confusion` | `{"remaining_turns":{"min":1,"max":3}}` |
| `partial_trapping` | `{"move":"wrap","locked_move":"wrap","damage_per_tick":null}` |
| `recharge` | `{"move":"hyperbeam","requires_recharge":true}` |
| `locked_move` | `{"move":"thrash","remaining_turns":null}` |
| `disable` | `{"move":"psychic","remaining_turns":null}` |
| `bide` | `{"stored_damage_range":null}` |
| `leech_seed` | `{}`; use source and target IDs |
| `semi_invulnerable` | `{"move":"dig","phase":"charging"}` |
| `focus_energy`, `rage`, `mist` | `{}` or additional observed counters |

These illustrative parameter conventions are extensible. The accumulator
must distinguish absent, unknown and observed effects and normalize protocol
events. No weather, abilities, held items, hazards or modern split Special
Attack/Special Defense fields are needed for Gen 1 OU.

## 4. Calculation contract

**Default coverage:** every live own individual × every live *revealed* rival.
For the example, 5 × 2 = 10 matchup records. Contexts are `current`,
`own_switch_in`, `opponent_switch_in` and `both_switch_in`. Hypothetical
entry does not predict the opponent's choice; it applies the reset/entry rules
and evaluates the resulting one-action snapshot.

Each matchup provides:

1. All known own moves (and runtime legal moves, e.g. Struggle when requested)
   and observed rival moves; both attack directions.
2. Type-chart multiplier, applicable STAB, move-specific immunity, priority,
   selectability now (only from our current legal request), probability of
   executing *if the actor reaches its action*, accuracy conditional on
   execution, critical chance conditional on a hit.
3. For damaging moves, normal/critical/mixed on-hit raw HP distributions
   summarized by min, max and mean; optional exact probability masses; expected
   raw damage and capped HP loss per attempt (including failure/miss/crit);
   fractional KO probabilities per hit and per attempt, and bounds over
   feasible rival stats when the calculation supports them. Percent values use
   defender max HP under the stated assumptions. Substitute damage and break
   probabilities are distinguished from direct Pokémon damage.
4. Conditional repeated-hit KO probabilities (e.g. 2HKO/3HKO) only for a stated
   static state and repeated move model. Do not present them as probability
   of winning multiple real turns; no assumed rival moves, healing, switching
   or stat changes unless explicitly modeled. Use [] if not computed.
5. Status/boost chances, healing, recoil, drain, self-KO, substitute cost,
   move-failure conditions and other modeled effects in `effects`.
   Use `effects_state` to distinguish no applicable effect from incomplete
   implementation; effects can be conditional or impossible. Effects that
   target a substitute must reflect the relevant mechanics.
6. Effective speed comparison and per-known-move pair action order (priority,
   speed, ties, special cases). If feasible speed ranges overlap, keep
   probability unknown absent a specified distribution. This is conditional on
   the two moves being chosen, not a prediction of which action will be chosen.

`damage.state` is `computed` for fully determined results, `estimated` for
assumption-dependent calculations, `unknown` when needed evidence is absent,
`unsupported` when the engine does not model a case and `not_applicable` for
non-damaging actions. The last three variants carry a reason rather than
a fabricated stack of zeroes. A partially computed estimate may use null for
individual unavailable metrics.

`expected_raw_hp_per_attempt` is not `expected_hp_loss_per_attempt` (which is
capped by remaining target HP, and accounts for substitutes). A hit probability
is not a move-success probability. `ko_probability_per_attempt` and effect
probabilities are conditional on reaching the action and the target context,
not on the chance of being KOed or interrupted by an arbitrary future rival
action. Explicitly handle move-specific accuracy, fixed damage, critical
ignoring of stat effects, multi-hit, OHKO, Counter, partial trapping, recovery
glitches, action inability and residual timing in the eventual engine.

`residuals` lists public active status/volatile effects with signed HP change,
trigger timing, conditions of application, and uncertainty. Gen 1 does not
have one universal end-of-turn residual phase; avoid summing incompatible events.
`action_previews` links each legal action ID to its matching analysis and
switch-entry effects/constraints. Do not assign heuristic scores or preferred
actions; the model performs strategy.

`calculations.status` is partial when the engine/fixture is incomplete.
Use complete only when supported calculations for the declared scope have
been evaluated; genuinely unknowable quantities can still be null with reason.
Include engine version and assumption references in actual output.

### Scope and token budget

The state exposes facts and calculations about all known matchups upfront
instead of forcing repetitive tool calls. Do not compute a combinatorial
tree of all possible future action sequences or damage for every unrevealed
hypothesis by default. Keep these as optional explicit tool queries; the list
of legal unrevealed move candidates remains in the state. Full damage probability
mass functions may be omitted in the model-facing JSON while min/max/mean and
KO/effect probabilities remain; retain full precision in the calculator and
only round at serialization. Reuse shared move records and IDs. The pretty
fictional fixture illustrates the full contract, not a prescribed token budget.
Measure actual tokenizer cost before self-training and consider a compact
serialized representation without discarding semantically useful fields.

## 5. History

Event IDs are unique and monotonically ordered within the battle. Keep event
order within each turn, including forced switches, misses, criticals, failures,
status/boost changes and HP changes. Use `data` for structured type-specific
payload; HP changes include before/after and unit (`hp` or `reported_percent`).
Critical/type-effectiveness observations must be associated with the relevant
move instance; retain uncertainty if the protocol cannot disambiguate.
Never infer order/speed from moves that did not actually execute without
considering priority, trapping and inability to act. Full history remains
outside the prompt, available via `get_battle_history` when present.

## 6. Example and validation

The example uses the same fictional turn seven as the original example and
normalizes the individuals/actions. It contains six own members, two revealed
rivals and four unrevealed slots. No full simulator run exists for these events.
The example deliberately leaves normal damage, most effects, fitted stat
ranges and other unimplemented mechanics unknown. It shows a limited fixed
damage example, basic speed/PP/HP intervals under explicit synthetic assumptions
and selected elementary effects; these are illustrative, not validated
Showdown outputs.

Cross-field invariants beyond JSON Schema: min ≤ max; HP ≤ max HP and PP ≤ max PP;
probability mass sums to one when supplied; active/target IDs resolve to the
proper team; move IDs resolve to `move_data` (or to static data for candidate-only
moves); one matchup per live known pair; one preview per legal action; no
switch to a fainted Pokémon or current active; no legal moves on forced-switch
requests; prior decisions/history cannot expose future events. Test with
actual player-perspective requests, edge-case protocol replays and a
simulator/reference calculator before training.

Implementation remains intentionally out of scope until this contract is
approved.
