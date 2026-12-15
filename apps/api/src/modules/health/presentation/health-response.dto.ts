// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { ApiProperty } from "@nestjs/swagger";

export class HealthResponseDto {
  @ApiProperty({ example: "ok" })
  public status!: "ok";

  @ApiProperty({ example: "species-api" })
  public service!: "species-api";

  @ApiProperty({ example: "2026-08-19T09:00:00.000Z", format: "date-time" })
  public timestamp!: string;
}
