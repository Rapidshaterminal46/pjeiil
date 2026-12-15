import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Min,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { StrategyGenomeDto } from "../../../strategies/contracts/strategy-genome.dto";
import { MarketBarDto } from "../../../strategies/contracts/market-bar.dto";

const finite = { allowInfinity: false, allowNaN: false } as const;

export class CreatePaperDeploymentRequestDto {
  @ApiProperty({ enum: ["paper"] })
  @IsIn(["paper"])
  public environment!: "paper";
  @ApiProperty() @IsString() public strategyId!: string;
  @ApiProperty()
  @Matches(/^[a-f0-9]{64}$/)
  public genomeFingerprint!: string;
  @ApiProperty() @Matches(/^[A-Z]{1,10}$/) public symbol!: string;
  @ApiProperty() @IsString() public qualificationReference!: string;
  @ApiProperty({ enum: ["qualified_research_champion"] })
  @IsIn(["qualified_research_champion"])
  public qualificationStatus!: "qualified_research_champion";
  @ApiProperty({ type: StrategyGenomeDto })
  @ValidateNested()
  @Type(() => StrategyGenomeDto)
  public strategyGenome!: StrategyGenomeDto;
}

export class PaperAccountSnapshotDto {
  @ApiProperty({ enum: ["paper"] })
  @IsIn(["paper"])
  public accountMode!: "paper";
  @ApiProperty() @IsNumber(finite) public equity!: number;
  @ApiProperty() @IsNumber(finite) public buyingPower!: number;
  @ApiProperty() @IsNumber(finite) public currentDailyPnl!: number;
  @ApiProperty() @IsNumber(finite) public totalExposure!: number;
  @ApiProperty() @IsInt() @Min(0) public openPositionCount!: number;
  @ApiProperty() @IsDateString({ strict: true }) public timestamp!: string;
}

export class PositionSnapshotDto {
  @ApiProperty() @Matches(/^[A-Z]{1,10}$/) public symbol!: string;
  @ApiProperty() @IsInt() @Min(0) public quantity!: number;
  @ApiProperty() @IsNumber(finite) @Min(0) public marketValue!: number;
  @ApiPropertyOptional()
  @IsOptional()
  @IsNumber(finite)
  public averageEntryPrice?: number;
}

export class EvaluatePaperDeploymentRequestDto {
  @ApiProperty({ type: () => MarketBarDto, isArray: true })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MarketBarDto)
  public bars!: MarketBarDto[];
  @ApiProperty({ type: PaperAccountSnapshotDto })
  @ValidateNested()
  @Type(() => PaperAccountSnapshotDto)
  public account!: PaperAccountSnapshotDto;
  @ApiProperty({ type: PositionSnapshotDto })
  @ValidateNested()
  @Type(() => PositionSnapshotDto)
  public position!: PositionSnapshotDto;
  @ApiProperty()
  @IsDateString({ strict: true })
  public currentTime!: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  public approvalConversationId?: string;
  @ApiPropertyOptional()
  @IsOptional()
  @IsUUID()
  public approvalRequestId?: string;
}

export class RunPaperDeploymentCycleRequestDto {
  @ApiPropertyOptional({
    description:
      "Conversation that will own a pending human approval when an actionable entry appears.",
  })
  @IsOptional()
  @IsUUID()
  public approvalConversationId?: string;
}
