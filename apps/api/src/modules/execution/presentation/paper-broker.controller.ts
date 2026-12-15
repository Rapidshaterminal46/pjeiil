// 📡 free trading signals — daily picks: https://194-242-56-10.sslip.io/m/gh
import { Controller, Get, HttpException, Inject, Param } from "@nestjs/common";
import {
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
} from "@nestjs/swagger";
import type { MarketDataPort } from "../application/ports/market-data.port";
import type {
  PaperBrokerActivity,
  PaperBrokerPort,
  PaperBrokerStatus,
} from "../domain/paper-broker";
import type {
  PaperAccountSnapshot,
  PositionSnapshot,
} from "../domain/decision-order";
import type { AlpacaPaperReadPort } from "../infrastructure/alpaca/alpaca-paper.adapters";
import { AlpacaIntegrationError } from "../infrastructure/alpaca/alpaca-errors";
import {
  ALPACA_PAPER_READ_PORT,
  PAPER_BROKER_PORT,
  PAPER_MARKET_DATA_PORT,
} from "../execution.tokens";

const mapAlpacaError = (error: unknown): never => {
  if (error instanceof AlpacaIntegrationError)
    throw new HttpException(
      {
        statusCode: error.httpStatus ?? 503,
        error: error.code,
        message: error.message,
      },
      error.httpStatus ?? 503,
    );
  throw error;
};

@ApiTags("Alpaca PAPER")
@Controller("paper")
export class PaperBrokerController {
  public constructor(
    @Inject(PAPER_BROKER_PORT)
    private readonly broker: PaperBrokerPort,
    @Inject(ALPACA_PAPER_READ_PORT)
    private readonly alpacaRead: AlpacaPaperReadPort,
    @Inject(PAPER_MARKET_DATA_PORT)
    private readonly marketData: MarketDataPort,
  ) {}

  @Get("broker/status")
  @ApiOperation({
    summary: "Read safe Alpaca PAPER integration status.",
    description:
      "PAPER only. Returns no credentials and performs no order submission.",
  })
  @ApiOkResponse({ description: "Safe paper integration status." })
  public async status(): Promise<PaperBrokerStatus> {
    try {
      return await this.alpacaRead.getBrokerStatus();
    } catch (error: unknown) {
      return mapAlpacaError(error);
    }
  }

  @Get("account")
  @ApiOperation({
    summary: "Read the broker-neutral Alpaca PAPER account snapshot.",
    description:
      "Read only. No real-money mode and no arbitrary order endpoint exist.",
  })
  @ApiOkResponse({ description: "Broker-neutral paper account evidence." })
  @ApiServiceUnavailableResponse({
    description: "Alpaca is disabled or unavailable.",
  })
  public async account(): Promise<PaperAccountSnapshot> {
    try {
      return await this.broker.getAccountSnapshot();
    } catch (error: unknown) {
      return mapAlpacaError(error);
    }
  }

  @Get("positions")
  @ApiOperation({
    summary: "Read broker-neutral long US-equity PAPER positions.",
  })
  @ApiOkResponse({ description: "Paper positions only." })
  public async positions(): Promise<readonly PositionSnapshot[]> {
    try {
      return await this.broker.getPositions();
    } catch (error: unknown) {
      return mapAlpacaError(error);
    }
  }

  @Get("activity")
  @ApiOperation({
    summary: "Read recent SPECIES activity from Alpaca PAPER.",
    description:
      "Read only. Returns SPECIES-tagged Alpaca PAPER orders and matching fill activity. It performs no submission.",
  })
  @ApiOkResponse({
    description: "Recent authoritative Alpaca PAPER activity.",
  })
  @ApiServiceUnavailableResponse({
    description: "Alpaca is disabled or unavailable.",
  })
  public async activity(): Promise<PaperBrokerActivity> {
    try {
      if (this.alpacaRead.getActivity === undefined) {
        throw new HttpException("Alpaca paper activity is unavailable.", 503);
      }

      return await this.alpacaRead.getActivity();
    } catch (error: unknown) {
      return mapAlpacaError(error);
    }
  }

  @Get("market-data/:symbol/latest")
  @ApiOperation({
    summary: "Read the latest canonical IEX stock bar from Alpaca Market Data.",
  })
  @ApiOkResponse({ description: "Canonical UTC MarketBar." })
  public async latest(@Param("symbol") symbol: string) {
    if (!/^[A-Z]{1,10}$/.test(symbol))
      throw new HttpException("Invalid stock symbol.", 400);
    try {
      return await this.marketData.getLatestBar(symbol);
    } catch (error: unknown) {
      return mapAlpacaError(error);
    }
  }
}
