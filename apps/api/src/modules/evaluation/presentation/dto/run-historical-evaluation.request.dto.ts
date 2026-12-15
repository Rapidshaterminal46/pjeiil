// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsNumber,
  Min,
  ValidateNested,
} from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import type { HistoricalEvaluationInput } from "../../domain/historical-evaluation";
import type { MarketBar } from "../../../strategies/domain/indicators";
import { MarketBarDto } from "../../../strategies/contracts/market-bar.dto";
import {
  StrategyGenomeDto,
  toStrategyGenome,
} from "../../../strategies/contracts/strategy-genome.dto";

const finiteNumberOptions = { allowInfinity: false, allowNaN: false } as const;
const maximumHistoricalBars = 10_000;

export class RunHistoricalEvaluationRequestDto {
  @ApiProperty({ type: StrategyGenomeDto })
  @ValidateNested()
  @Type(() => StrategyGenomeDto)
  public genome!: StrategyGenomeDto;

  @ApiProperty({
    type: () => MarketBarDto,
    isArray: true,
    maxItems: maximumHistoricalBars,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(maximumHistoricalBars)
  @ValidateNested({ each: true })
  @Type(() => MarketBarDto)
  public bars!: MarketBarDto[];

  @ApiProperty({ example: 100_000, exclusiveMinimum: true, minimum: 0 })
  @IsNumber(finiteNumberOptions)
  @Min(Number.MIN_VALUE)
  public initialCapital!: number;

  @ApiProperty({
    example: 5,
    minimum: 0,
    description:
      "Round-trip model applies this many basis points on each execution leg.",
  })
  @IsNumber(finiteNumberOptions)
  @Min(0)
  public transactionCostBps!: number;

  @ApiProperty({
    example: 3,
    minimum: 0,
    description:
      "Adverse execution slippage in basis points per execution leg.",
  })
  @IsNumber(finiteNumberOptions)
  @Min(0)
  public slippageBps!: number;
}

const toMarketBar = (dto: MarketBarDto): MarketBar => ({
  timestamp: new Date(dto.timestamp),
  open: dto.open,
  high: dto.high,
  low: dto.low,
  close: dto.close,
  volume: dto.volume,
});

export const toHistoricalEvaluationInput = (
  dto: RunHistoricalEvaluationRequestDto,
): HistoricalEvaluationInput => ({
  genome: toStrategyGenome(dto.genome),
  bars: dto.bars.map(toMarketBar),
  initialCapital: dto.initialCapital,
  transactionCostBps: dto.transactionCostBps,
  slippageBps: dto.slippageBps,
});
