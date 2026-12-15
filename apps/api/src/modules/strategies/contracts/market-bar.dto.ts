// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { IsDateString, IsNumber, Min } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

const finiteNumberOptions = { allowInfinity: false, allowNaN: false } as const;

export class MarketBarDto {
  @ApiProperty({
    type: String,
    format: "date-time",
    example: "2026-08-18T14:30:00.000Z",
    description: "Market bar timestamp in UTC using ISO 8601 format.",
  })
  @IsDateString({ strict: true })
  public timestamp!: string;

  @ApiProperty({ example: 100 })
  @IsNumber(finiteNumberOptions)
  public open!: number;

  @ApiProperty({ example: 102 })
  @IsNumber(finiteNumberOptions)
  public high!: number;

  @ApiProperty({ example: 99 })
  @IsNumber(finiteNumberOptions)
  public low!: number;

  @ApiProperty({ example: 101 })
  @IsNumber(finiteNumberOptions)
  public close!: number;

  @ApiProperty({ example: 1_000_000, minimum: 0 })
  @IsNumber(finiteNumberOptions)
  @Min(0)
  public volume!: number;
}
