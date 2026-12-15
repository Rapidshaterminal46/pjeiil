// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { Type } from "class-transformer";
import {
  IsBooleanString,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { ConversationMessageRole } from "../../domain/chat-model";
import type { ChatAgentContext } from "../../domain/chat-agent";
import { ChatValidationError } from "../../domain/chat-errors";

export class CreateConversationRequestDto {
  @ApiPropertyOptional({ example: "SPY momentum research", maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  public title?: string;

  @ApiPropertyOptional({ example: "experiment:exp_001", maxLength: 200 })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  public activeExperimentReference?: string;
}

const messageRoles: readonly ConversationMessageRole[] = [
  "user",
  "assistant",
  "system",
];

export class AppendConversationMessageRequestDto {
  @ApiProperty({ enum: messageRoles, example: "user" })
  @IsEnum(messageRoles)
  public role!: ConversationMessageRole;

  @ApiProperty({
    example: "Compare the discussion about S-061 with the SPY hypothesis.",
    maxLength: 20_000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20_000)
  public content!: string;
}

export class AgentTurnContextRequestDto {
  @ApiProperty({
    enum: [
      "experiment",
      "run",
      "generation",
      "strategy",
      "lineage",
      "paperDeployment",
    ],
  })
  @IsEnum(["experiment", "run", "generation", "strategy", "lineage"])
  public kind!:
    | "experiment"
    | "run"
    | "generation"
    | "strategy"
    | "lineage"
    | "paperDeployment";

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  public experimentId?: string;

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  public runId?: string;

  @ApiPropertyOptional({ minimum: 0 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  public generationNumber?: number;

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  public strategyId?: string;

  @ApiPropertyOptional({ format: "uuid" })
  @IsOptional()
  @IsUUID()
  public deploymentId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  public symbol?: string;
}

export const toChatAgentContext = (
  request: AgentTurnContextRequestDto,
): ChatAgentContext => {
  if (request.kind === "experiment" && request.experimentId !== undefined)
    return { kind: "experiment", experimentId: request.experimentId };
  if (
    request.kind === "run" &&
    request.experimentId !== undefined &&
    request.runId !== undefined
  )
    return {
      kind: "run",
      experimentId: request.experimentId,
      runId: request.runId,
    };
  if (
    request.kind === "generation" &&
    request.experimentId !== undefined &&
    request.runId !== undefined &&
    request.generationNumber !== undefined
  )
    return {
      kind: "generation",
      experimentId: request.experimentId,
      runId: request.runId,
      generationNumber: request.generationNumber,
    };
  if (request.kind === "strategy" && request.strategyId !== undefined)
    return { kind: "strategy", strategyId: request.strategyId };
  if (request.kind === "lineage" && request.strategyId !== undefined)
    return { kind: "lineage", strategyId: request.strategyId };
  if (
    request.kind === "paperDeployment" &&
    request.deploymentId !== undefined &&
    request.strategyId !== undefined &&
    request.symbol !== undefined
  )
    return {
      kind: "paperDeployment",
      deploymentId: request.deploymentId,
      strategyId: request.strategyId,
      symbol: request.symbol,
    };
  throw new ChatValidationError(
    "Context fields do not match the selected context kind.",
  );
};

export class RunChatAgentTurnRequestDto {
  @ApiPropertyOptional({
    format: "uuid",
    description: "Stable identity for live activity polling.",
  })
  @IsOptional()
  @IsUUID()
  public turnId?: string;

  @ApiProperty({
    example: "What did we decide about S-061?",
    minLength: 1,
    maxLength: 20_000,
    description:
      "User research message for the bounded SPECIES AI agent. It may append a versioned report artifact, but cannot self-approve actions or invoke broker tools.",
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(20_000)
  public message!: string;

  @ApiPropertyOptional({
    type: AgentTurnContextRequestDto,
    description: "Typed user-selected research context for this turn.",
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => AgentTurnContextRequestDto)
  public context?: AgentTurnContextRequestDto;
}

export class ListConversationMessagesQueryDto {
  @ApiPropertyOptional({
    description: "Return messages with a sequence lower than this cursor.",
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  public beforeSequence?: number;

  @ApiPropertyOptional({ default: 50, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  public limit?: number;
}

export class ListConversationsQueryDto {
  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBooleanString()
  public includeArchived?: string;
}

export class RequestResearchConfigurationApprovalDto {
  @ApiProperty({
    format: "uuid",
    description: "Existing source message that motivated this exact request.",
  })
  @IsUUID()
  public sourceMessageId!: string;

  @ApiProperty({ example: "S-061", maxLength: 100 })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  public strategyId!: string;

  @ApiProperty({ example: 0.02, minimum: 0.000001, maximum: 1 })
  @Type(() => Number)
  @IsNumber({ allowInfinity: false, allowNaN: false })
  @Min(0.000001)
  @Max(1)
  public maxCapitalPct!: number;
}

export class RejectApprovalRequestDto {
  @ApiPropertyOptional({ maxLength: 500, example: "The exposure is too high." })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  public reason?: string;
}
