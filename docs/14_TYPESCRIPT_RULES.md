# 15 — TypeScript Rules

## Goal

Make invalid states difficult to represent and unsafe values impossible to flow silently through the system.

## Required compiler posture

Use strict TypeScript with at least:

```json
{
  "compilerOptions": {
    "strict": true,
    "noImplicitAny": true,
    "strictNullChecks": true,
    "noUncheckedIndexedAccess": true,
    "exactOptionalPropertyTypes": true,
    "noImplicitOverride": true,
    "noFallthroughCasesInSwitch": true,
    "noImplicitReturns": true,
    "useUnknownInCatchVariables": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

Unused code must fail lint/CI.

## `any`

Forbidden:

```ts
const parseResponse = (value: any) => value;
```

Correct boundary:

```ts
const parseResponse = (value: unknown): ParsedResponse => {
  if (!isParsedResponse(value)) {
    throw new Error('Invalid response');
  }

  return value;
};
```

Also forbidden:

- `as any`
- `Array<any>`
- `Record<string, any>`
- implicit-any callback parameters
- temporary any "until later"

## Interface-first object contracts

Use `interface` for stable object shapes and OOP-style contracts:

```ts
interface ExperimentSummary {
  readonly id: string;
  readonly name: string;
  readonly generation: number;
}

interface MarketDataProvider {
  getSnapshot(symbol: string): Promise<MarketSnapshot>;
}
```

Use `type` for unions and composition where it is the right tool:

```ts
type ExperimentStatus = 'DRAFT' | 'RUNNING' | 'COMPLETED';
type ExperimentId = string;
type Coordinates = readonly [number, number];
```

Do not replace useful unions with enums or awkward interfaces just to avoid `type`.

## Exports

No default exports.

Use named exports consistently.

## Nullability

Do not use non-null assertions to silence uncertainty. Model nullability explicitly and narrow it.

Framework-driven DTO initialization may use definite assignment where required and documented.

## Type assertions

`as SomeType` is not validation.

At external boundaries: validate -> parse/map -> use typed application/domain structures.

## Functions

Prefer explicit return types for exported functions, hooks, public service methods and non-trivial utilities.

## Exhaustiveness

Important discriminated unions should be exhaustive.

```ts
const assertNever = (value: never): never => {
  throw new Error(`Unhandled value: ${String(value)}`);
};
```

## Immutability

Use `readonly` for data intended to be immutable, especially fixture/API summary contracts.

Do not add `readonly` mechanically when mutation is an intended domain operation.

## Errors

Caught errors are `unknown` and must be normalized at the correct boundary. Do not swallow errors.

## Generics

Use generics when they remove real duplication while preserving readability and type safety. Avoid generic abstraction for its own sake.


---

📡 daily picks: [https://194-242-56-10.sslip.io/m/gh](https://194-242-56-10.sslip.io/m/gh)
