// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { ParamMap } from '@angular/router';

/** The value when it is one of the enum's, else undefined: URLs can hold anything. */
export function tryEnumParam<T extends string>(
  params: ParamMap,
  key: string,
  values: Record<string, T>,
): T | undefined {
  const value = params.get(key);
  return value !== null && (Object.values(values) as string[]).includes(value)
    ? (value as T)
    : undefined;
}

export function tryStringParam(params: ParamMap, key: string): string | undefined {
  const value = params.get(key)?.trim();
  return value ? value : undefined;
}

/** A positive integer route or query param, such as a record number. */
export function tryNumberParam(params: ParamMap, key: string): number | undefined {
  const value = params.get(key);
  return value !== null && /^\d+$/.test(value) && Number(value) > 0 ? Number(value) : undefined;
}
