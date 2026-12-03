// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

import dotenv from 'dotenv';
import z from 'zod';

export const zodTrueFalseBoolean = z
  .preprocess(
    (val) => (val == null ? undefined : String(val as string | boolean).toLowerCase()),
    z.enum(['true', 'false', 'yes', 'no', '1', '0']),
  )
  .transform((val) => val === 'true' || val === 'yes' || val === '1');

let dotEnvLoaded = false;

export function ensureDotEnvLoaded(): void {
  if (!dotEnvLoaded) {
    // dotenv 17 otherwise prints a banner to stdout, in front of JSON logs.
    const { parsed } = dotenv.config({ quiet: true });
    // An empty variable counts as unset: the devcontainer passes unset host variables as ''.
    for (const [key, value] of Object.entries(parsed ?? {})) {
      if (process.env[key] === '') {
        process.env[key] = value;
      }
    }
    dotEnvLoaded = true;
  }
}

/** Joins an indented template literal into one line of prose for `.describe()`. */
export function prose(strings: TemplateStringsArray, ...values: unknown[]): string {
  return strings
    .map((chunk, index) => (index === 0 ? chunk : `${String(values[index - 1])}${chunk}`))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}
