// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Min,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type {
  OptionStructure,
  StrategyDirection,
  StrategyFamily,
  StrategyGenome,
  TrendRegime,
  VolatilityRegime,
} from "../domain/strategy-genome";

const finiteNumberOptions = { allowInfinity: false, allowNaN: false } as const;
const strategyFamilies: readonly StrategyFamily[] = [
  "momentum",
  "mean_reversion",
  "breakout",
  "volatility_expansion",
  "volatility_contraction",
];
const strategyDirections: readonly StrategyDirection[] = [
  "bullish",
  "bearish",
  "neutral",
];
const trendRegimes: readonly TrendRegime[] = [
  "any",
  "bullish",
  "bearish",
  "sideways",
];
const volatilityRegimes: readonly VolatilityRegime[] = [
  "any",
  "low",
  "normal",
  "high",
];
const optionStructures: readonly OptionStructure[] = [
  "long_call",
  "long_put",
  "bull_call_spread",
  "bear_put_spread",
];

export class StrategyThesisDto {
  @ApiProperty({ enum: strategyFamilies })
  @IsIn(strategyFamilies)
  public family!: StrategyFamily;

  @ApiProperty({ enum: strategyDirections })
  @IsIn(strategyDirections)
  public direction!: StrategyDirection;
}

export class RegimeFilterDto {
  @ApiProperty({ enum: trendRegimes })
  @IsIn(trendRegimes)
  public trend!: TrendRegime;

  @ApiProperty({ enum: volatilityRegimes })
  @IsIn(volatilityRegimes)
  public volatility!: VolatilityRegime;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber(finiteNumberOptions)
  public ivRank?: number;
}

export class RsiGeneDto {
  @ApiProperty()
  @IsBoolean()
  public enabled!: boolean;

  @ApiProperty()
  @IsInt()
  public period!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public min!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public max!: number;
}

export class MovingAverageGeneDto {
  @ApiProperty()
  @IsBoolean()
  public enabled!: boolean;

  @ApiProperty({ enum: ["ema"] })
  @IsIn(["ema"])
  public type!: "ema";

  @ApiProperty()
  @IsInt()
  public fastPeriod!: number;

  @ApiProperty()
  @IsInt()
  public slowPeriod!: number;
}

export class MomentumGeneDto {
  @ApiProperty()
  @IsBoolean()
  public enabled!: boolean;

  @ApiProperty()
  @IsInt()
  public lookback!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public minimumReturnPct!: number;
}

export class BreakoutGeneDto {
  @ApiProperty()
  @IsBoolean()
  public enabled!: boolean;

  @ApiProperty()
  @IsInt()
  public lookback!: number;
}

export class VolumeGeneDto {
  @ApiProperty()
  @IsBoolean()
  public enabled!: boolean;

  @ApiProperty()
  @IsInt()
  public lookback!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public minimumMultiplier!: number;
}

export class VolatilityGeneDto {
  @ApiProperty()
  @IsInt()
  public atrPeriod!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber(finiteNumberOptions)
  public minimumAtrPct?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber(finiteNumberOptions)
  public maximumAtrPct?: number;
}

export class EntryGenomeDto {
  @ApiProperty({ type: RsiGeneDto })
  @ValidateNested()
  @Type(() => RsiGeneDto)
  public rsi!: RsiGeneDto;

  @ApiProperty({ type: MovingAverageGeneDto })
  @ValidateNested()
  @Type(() => MovingAverageGeneDto)
  public movingAverage!: MovingAverageGeneDto;

  @ApiProperty({ type: MomentumGeneDto })
  @ValidateNested()
  @Type(() => MomentumGeneDto)
  public momentum!: MomentumGeneDto;

  @ApiProperty({ type: BreakoutGeneDto })
  @ValidateNested()
  @Type(() => BreakoutGeneDto)
  public breakout!: BreakoutGeneDto;

  @ApiProperty({ type: VolumeGeneDto })
  @ValidateNested()
  @Type(() => VolumeGeneDto)
  public volume!: VolumeGeneDto;

  @ApiProperty({ type: VolatilityGeneDto })
  @ValidateNested()
  @Type(() => VolatilityGeneDto)
  public volatility!: VolatilityGeneDto;
}

export class OptionGenomeDto {
  @ApiProperty({ enum: optionStructures })
  @IsIn(optionStructures)
  public structure!: OptionStructure;

  @ApiProperty()
  @IsInt()
  public minDte!: number;

  @ApiProperty()
  @IsInt()
  public maxDte!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public targetDelta!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public maxBidAskSpreadPct!: number;
}

export class RiskGenomeDto {
  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public maxCapitalPct!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public maxLossPct!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public stopLossPct!: number;

  @ApiProperty()
  @IsNumber(finiteNumberOptions)
  public takeProfitPct!: number;

  @ApiProperty()
  @IsInt()
  public maxOpenPositions!: number;
}

export class ExitGenomeDto {
  @ApiProperty()
  @IsInt()
  public maxHoldingDays!: number;

  @ApiProperty()
  @IsInt()
  public exitDte!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber(finiteNumberOptions)
  public atrTrailingStopMultiplier?: number;
}

export class StrategyGenomeDto {
  @ApiProperty({ minimum: 1 })
  @IsInt()
  @Min(1)
  public schemaVersion!: number;

  @ApiProperty({ example: "SPY" })
  @IsString()
  @Matches(/^[A-Z]{1,10}$/)
  public underlying!: string;

  @ApiProperty({ type: StrategyThesisDto })
  @ValidateNested()
  @Type(() => StrategyThesisDto)
  public thesis!: StrategyThesisDto;

  @ApiProperty({ type: RegimeFilterDto })
  @ValidateNested()
  @Type(() => RegimeFilterDto)
  public regime!: RegimeFilterDto;

  @ApiProperty({ type: EntryGenomeDto })
  @ValidateNested()
  @Type(() => EntryGenomeDto)
  public entry!: EntryGenomeDto;

  @ApiProperty({ type: OptionGenomeDto })
  @ValidateNested()
  @Type(() => OptionGenomeDto)
  public option!: OptionGenomeDto;

  @ApiProperty({ type: RiskGenomeDto })
  @ValidateNested()
  @Type(() => RiskGenomeDto)
  public risk!: RiskGenomeDto;

  @ApiProperty({ type: ExitGenomeDto })
  @ValidateNested()
  @Type(() => ExitGenomeDto)
  public exit!: ExitGenomeDto;
}

export const toStrategyGenome = (dto: StrategyGenomeDto): StrategyGenome => ({
  schemaVersion: dto.schemaVersion,
  underlying: dto.underlying,
  thesis: { ...dto.thesis },
  regime: {
    trend: dto.regime.trend,
    volatility: dto.regime.volatility,
    ...(dto.regime.ivRank === undefined ? {} : { ivRank: dto.regime.ivRank }),
  },
  entry: {
    rsi: { ...dto.entry.rsi },
    movingAverage: { ...dto.entry.movingAverage },
    momentum: { ...dto.entry.momentum },
    breakout: { ...dto.entry.breakout },
    volume: { ...dto.entry.volume },
    volatility: {
      atrPeriod: dto.entry.volatility.atrPeriod,
      ...(dto.entry.volatility.minimumAtrPct === undefined
        ? {}
        : { minimumAtrPct: dto.entry.volatility.minimumAtrPct }),
      ...(dto.entry.volatility.maximumAtrPct === undefined
        ? {}
        : { maximumAtrPct: dto.entry.volatility.maximumAtrPct }),
    },
  },
  option: { ...dto.option },
  risk: { ...dto.risk },
  exit: {
    maxHoldingDays: dto.exit.maxHoldingDays,
    exitDte: dto.exit.exitDte,
    ...(dto.exit.atrTrailingStopMultiplier === undefined
      ? {}
      : { atrTrailingStopMultiplier: dto.exit.atrTrailingStopMultiplier }),
  },
});
