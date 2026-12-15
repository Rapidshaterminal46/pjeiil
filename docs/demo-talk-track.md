# SPECIES Demo Talk Track

“SPECIES is a quantitative research lab built around one idea: **strategies evolve; selection decides**.

We start with an experiment. The researcher chooses a symbol and explicit research assumptions: population size, generations, seed, capital, costs, validation policy, and historical window. The browser does not upload or invent market bars. The server requests the dataset, canonicalizes it, validates it, and records a fingerprint so the run is reproducible.

Now we move into the Evolution Lab. Each generation contains a real population of structured strategy genomes. SPECIES evaluates them on historical data, records fitness, and separates elites, survivors, and eliminated candidates. The timeline shows progression; it does not pretend that the first-ranked strategy is automatically deployable.

Here is the provisional champion in Strategy Detail. We can inspect its genome, underlying-signal historical research, fitness, lineage, validation, and regime evidence. Qualification is a deterministic gate. In the current real run, walk-forward validation failed. That is useful evidence: SPECIES tells us the candidate did not qualify instead of dressing up a failure as a win.

Lineage makes the evolution legible. We can see parent strategies, crossover or mutation evidence, and the descendant’s generation and selection state.

SPECIES AI is an explanation layer. I can ask it to explain the qualification result, and it uses bounded read-only research tools. The answer is presented next to deterministic evidence. The model does not own fitness, validation, qualification, or execution, and private chain-of-thought is never exposed.

If a champion naturally qualifies, it can enter the Paper workspace. The safety path is explicit: deterministic TradingDecision, OrderIntent, human approval, fresh RiskGuard, then ApprovedOrderIntent and Alpaca Paper. Deployment does not place an order, and approval is not a fill. A HOLD result is intentionally no action.

So the product story is simple: research is reproducible, selection is evidence-based, AI explains the result, and execution remains paper-only and human-gated.”
