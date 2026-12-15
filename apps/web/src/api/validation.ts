export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonObject | readonly JsonValue[];
export interface JsonObject {
  readonly [key: string]: JsonValue;
}

export const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const readString = (record: Record<string, unknown>, key: string): string => {
  const value = record[key];
  if (typeof value !== 'string') throw new Error(`Expected ${key} to be a string.`);
  return value;
};

export const readNullableString = (record: Record<string, unknown>, key: string): string | null => {
  const value = record[key];
  if (value === null) return null;
  if (typeof value !== 'string') throw new Error(`Expected ${key} to be nullable text.`);
  return value;
};

export const readNumber = (record: Record<string, unknown>, key: string): number => {
  const value = record[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Expected ${key} to be a finite number.`);
  }
  return value;
};

export const readNullableNumber = (record: Record<string, unknown>, key: string): number | null => {
  const value = record[key];
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`Expected ${key} to be a nullable finite number.`);
  }
  return value;
};

export const readBoolean = (record: Record<string, unknown>, key: string): boolean => {
  const value = record[key];
  if (typeof value !== 'boolean') throw new Error(`Expected ${key} to be a boolean.`);
  return value;
};

export const readRecord = (
  record: Record<string, unknown>,
  key: string,
): Record<string, unknown> => {
  const value = record[key];
  if (!isRecord(value)) throw new Error(`Expected ${key} to be an object.`);
  return value;
};

export const readArray = (record: Record<string, unknown>, key: string): readonly unknown[] => {
  const value = record[key];
  if (!Array.isArray(value)) throw new Error(`Expected ${key} to be an array.`);
  return value;
};

export const readStringArray = (
  record: Record<string, unknown>,
  key: string,
): readonly string[] => {
  const values = readArray(record, key);
  if (!values.every((value) => typeof value === 'string')) {
    throw new Error(`Expected ${key} to contain strings.`);
  }
  return values;
};

export const readJsonValue = (record: Record<string, unknown>, key: string): JsonValue => {
  const value = record[key];
  if (!isJsonValue(value)) throw new Error(`Expected ${key} to contain JSON.`);
  return value;
};

export const isJsonValue = (value: unknown): value is JsonValue => {
  if (value === null || ['string', 'number', 'boolean'].includes(typeof value)) {
    return typeof value !== 'number' || Number.isFinite(value);
  }
  if (Array.isArray(value)) return value.every(isJsonValue);
  return isRecord(value) && Object.values(value).every(isJsonValue);
};
