# 21 — API, DTO & Swagger Rules

**Future contract. Do not implement during FE-001.**

## API

Target global prefix: `/api/v1`.

Swagger/OpenAPI documentation is part of endpoint implementation, not cleanup work later.

## Request DTOs

Request DTOs validate and document transport input. They do not contain domain behavior and are not domain entities.

Example:

```ts
export class CreateExperimentRequestDto {
  @ApiProperty({
    description: 'Human-readable experiment name.',
    example: 'SPY Evolution 01',
    minLength: 2,
  })
  @IsString()
  @MinLength(2)
  public name!: string;
}
```

The definite-assignment assertion above is acceptable for decorator-driven DTO initialization. It must not become a general null-safety escape hatch.

## Response DTOs

Public responses use explicit response DTOs/presenters. Never expose TypeORM entities directly.

## Swagger contract

Each controller uses `@ApiTags`.

Each public endpoint should include:

- `@ApiOperation`;
- relevant success response decorator;
- meaningful error responses;
- auth docs later if auth is introduced.

DTO fields should use `@ApiProperty` / `@ApiPropertyOptional` and document examples, ranges, enum values, descriptions and optionality.

## Layer mapping

```text
HTTP Request DTO
      ↓
Application Command/Input
      ↓
Domain
      ↓
Application Result
      ↓
Presenter / Mapper
      ↓
HTTP Response DTO
```

Do not use one class for transport, persistence and domain simply to reduce file count.

## Errors

Use stable application error codes and map domain/application errors into transport responses at the appropriate boundary.
