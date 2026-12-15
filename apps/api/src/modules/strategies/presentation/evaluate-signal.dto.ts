// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Type } from "class-transformer";
import { IsArray, ValidateNested } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { StrategyGenomeDto } from "../contracts/strategy-genome.dto";
import { MarketBarDto } from "../contracts/market-bar.dto";
export class EvaluateSignalRequestDto {
  @ApiProperty({ type: StrategyGenomeDto })
  @ValidateNested()
  @Type(() => StrategyGenomeDto)
  public genome!: StrategyGenomeDto;
  @ApiProperty({ type: () => MarketBarDto, isArray: true })
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MarketBarDto)
  public bars!: MarketBarDto[];
}
