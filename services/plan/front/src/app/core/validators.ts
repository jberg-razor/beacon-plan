// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.
import type { ValidatorFn } from '@angular/forms';
import { Validators } from '@angular/forms';

/** `Validators.required` as a bound function, as the unbound-method lint rule asks. */
export const required: ValidatorFn = (control) => Validators.required(control);
