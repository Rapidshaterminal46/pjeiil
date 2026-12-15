// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsIn,
  IsISO8601,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { StrategyGenomeDto } from "../../../strategies/contracts/strategy-genome.dto";

const finite = { allowInfinity: false, allowNaN: false } as const;

export class CreateExperimentRequestDto {
  @ApiProperty({ maxLength: 160 })
  @IsString()
  @MaxLength(160)
  public name!: string;
  @ApiPropertyOptional({ maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  public description?: string;
  @ApiProperty({ example: "SPY" })
  @Matches(/^[A-Z]{1,10}$/)
  public symbol!: string;
  @ApiProperty({ minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  public populationSize!: number;
  @ApiProperty({ minimum: 1, maximum: 100 })
  @IsInt()
  @Min(1)
  @Max(100)
  public generationCount!: number;
  @ApiProperty() @IsInt() public seed!: number;
  @ApiProperty({ minimum: 1 })
  @IsNumber(finite)
  @Min(1)
  public initialCapital!: number;
  @ApiProperty({ minimum: 0 })
  @IsNumber(finite)
  @Min(0)
  public transactionCostBps!: number;
  @ApiProperty({ minimum: 0 })
  @IsNumber(finite)
  @Min(0)
  public slippageBps!: number;
  @ApiPropertyOptional({ enum: ["1Min", "5Min", "15Min", "1Hour", "1Day"] })
  @IsOptional()
  @IsIn(["1Min", "5Min", "15Min", "1Hour", "1Day"])
  public timeframe?: "1Min" | "5Min" | "15Min" | "1Hour" | "1Day";
  @ApiPropertyOptional({ example: "2020-01-01T00:00:00.000Z" })
  @IsOptional()
  @IsISO8601()
  public historicalStart?: string;
  @ApiPropertyOptional({ example: "2025-01-01T00:00:00.000Z" })
  @IsOptional()
  @IsISO8601()
  public historicalEnd?: string;
  @ApiProperty({ type: StrategyGenomeDto, isArray: true, maxItems: 100 })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => StrategyGenomeDto)
  public initialPopulation!: StrategyGenomeDto[];
}

export class RunExperimentRequestDto {}

export class ExperimentListQueryDto {
  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  public offset = 0;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  public limit = 20;

  @ApiPropertyOptional({
    enum: ["draft", "ready", "running", "completed", "failed", "archived"],
  })
  @IsOptional()
  @IsIn(["draft", "ready", "running", "completed", "failed", "archived"])
  public status?:
    "draft" | "ready" | "running" | "completed" | "failed" | "archived";

  @ApiPropertyOptional()
  @IsOptional()
  @Matches(/^[A-Z]{1,10}$/)
  public symbol?: string;
}

export class ResearchPageQueryDto {
  @ApiPropertyOptional({ minimum: 0, default: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  public offset = 0;

  @ApiPropertyOptional({ minimum: 1, maximum: 100, default: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  public limit = 20;
}

export class LineageQueryDto {
  @ApiPropertyOptional({ minimum: 0, maximum: 5, default: 3 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  public ancestorDepth = 3;

  @ApiPropertyOptional({ minimum: 0, maximum: 5, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(5)
  public descendantDepth = 1;
}
