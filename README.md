Proyecto de investigación sobre **Reasoning Language Models (RLMs), autoentrenamiento, RAG y uso de herramientas**, aplicado al track de combate del [PokéAgent Challenge](https://pokeagentchallenge.com/), inicialmente en el formato **Gen 1 OU** de Pokémon Showdown.

## Objetivo

Estudiar si un modelo de lenguaje puede mejorar su capacidad de razonamiento y toma de decisiones mediante el entrenamiento sobre sus propias experiencias, sin destilar respuestas ni cadenas de razonamiento de modelos frontera. La hipótesis es que la interacción con un entorno verificable permite superar el rendimiento inicial del mismo modelo.

## Metodología

1. **Modelo base:** evaluar el modelo inicial como agente de combate.
2. **Self-SFT:** generar trayectorias de combate con el propio modelo, seleccionar experiencias de acuerdo con resultados verificables y realizar supervised fine-tuning sobre ellas.
3. **RLVR (GRPO):** continuar el entrenamiento mediante reinforcement learning con recompensas verificables obtenidas del simulador.
4. **Self-play:** generar experiencias de entrenamiento enfrentando al modelo contra otras instancias de sí mismo y versiones anteriores, permitiendo una mejora progresiva de sus estrategias sin depender de demostraciones externas.

## Arquitectura del agente

- **Entorno:** Pokémon Showdown y `poke-env` para observar el combate y ejecutar acciones legales.
- **Conocimiento estructurado:** JSON obtenidos de Showdown con Pokémon legales, estadísticas base, learnsets, movimientos y efectividades de tipos.
- **RAG híbrido:** embeddings y BM25 sobre cinco guías de Smogon, recuperando información de mecánicas y estrategia cuando sea necesaria.
- **Tools:** consultas de conocimiento, cálculo de daño y velocidad, historial y elección de acciones. Se contempla también una herramienta de cálculo de efectos de movimientos.
- **Estado del combate:** representación JSON de la información observable, con inferencia dinámica de las estadísticas desconocidas del rival a partir del daño y el orden de actuación.

Las herramientas proporcionan información y cálculos; el modelo decide la estrategia.
