Project on **Reasoning Language Models (RLMs), self-training, RAG, and tool use**, applied to the battle track of the [PokéAgent Challenge](https://pokeagentchallenge.com/), initially focusing on the **Gen 1 OU** format in Pokémon Showdown.

## Objective

Investigate whether a language model can improve its reasoning and decision-making capabilities by training on its own experiences, without distilling responses or reasoning traces from frontier models. The hypothesis is that interaction with a verifiable environment enables the model to surpass its own initial performance.

## Methodology

1. **Base model:** evaluate the initial model as a battle agent.
2. **Self-SFT:** generate battle trajectories using the model itself, select experiences based on verifiable outcomes, and perform supervised fine-tuning on them.
3. **RLVR (GRPO):** continue training through reinforcement learning with verifiable rewards obtained from the simulator.
4. **Self-play:** generate training experiences by having the model compete against other instances of itself and previous versions, enabling progressive improvement of its strategies without relying on external demonstrations.

## Agent Architecture

- **Environment:** Pokémon Showdown and `poke-env` for observing battles and executing legal actions.
- **Structured knowledge:** JSON files obtained from Showdown containing legal Pokémon, base stats, learnsets, moves, and type matchups.
- **Hybrid RAG:** embeddings and BM25 over five Smogon guides, retrieving information about game mechanics and strategy when needed.
- **Tools:** knowledge retrieval, damage and speed calculations, battle history, and action selection.
- **Battle state:** JSON representation of observable information, with dynamic inference of the opponent's unknown stats based on damage dealt and turn order.

The tools provide information and calculations; the model determines the strategy.
