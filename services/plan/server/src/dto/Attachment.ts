// RazorX2 Proprietary. ©2026 RazorX2. Use and disclosure are subject to the RazorX2 Master Software
// License Agreement, with all rights reserved except as expressly granted therein. See LICENSE.

export interface Attachment {
  name: string;
  size: number;
  contentType: string;
  kind: 'image' | 'file';
}
