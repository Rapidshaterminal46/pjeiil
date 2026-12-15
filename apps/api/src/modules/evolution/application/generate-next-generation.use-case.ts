import {
  generateNextGeneration,
  type GenerateNextGenerationInput,
  type NextGenerationResult,
} from "../domain/next-generation";

export class GenerateNextGenerationUseCase {
  public execute(input: GenerateNextGenerationInput): NextGenerationResult {
    return generateNextGeneration(input);
  }
}
