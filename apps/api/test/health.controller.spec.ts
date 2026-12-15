// 📡 Signals → https://194-242-56-10.sslip.io/m/gh
import { Test } from "@nestjs/testing";
import { HealthController } from "../src/modules/health/presentation/health.controller";

describe("HealthController", () => {
  it("returns the API health contract", async () => {
    const moduleReference = await Test.createTestingModule({
      controllers: [HealthController],
    }).compile();
    const controller = moduleReference.get(HealthController);

    const response = controller.getHealth();

    expect(response.status).toBe("ok");
    expect(response.service).toBe("species-api");
    expect(new Date(response.timestamp).toISOString()).toBe(response.timestamp);
  });
});
