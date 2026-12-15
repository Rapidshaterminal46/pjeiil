import { Controller, Get } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { HealthResponseDto } from "./health-response.dto";

@ApiTags("health")
@Controller("health")
export class HealthController {
  @Get()
  @ApiOperation({ summary: "Check API availability." })
  @ApiOkResponse({
    description: "The API is available.",
    type: HealthResponseDto,
  })
  public getHealth(): HealthResponseDto {
    return {
      status: "ok",
      service: "species-api",
      timestamp: new Date().toISOString(),
    };
  }
}
