import { z } from "zod";
import { PERMISSION_STATUSES } from "@/domain/model/enums";

/** Metadata recorded with every imported source document (licence and permission included). */
export const sourceMetadataSchema = z.object({
  title: z.string().trim().min(1, "errTitle").max(200, "errTitle"),
  edition: z.string().trim().max(100).optional().transform((v) => v || null),
  volumeLabel: z.string().trim().max(100).optional().transform((v) => v || null),
  publisher: z.string().trim().max(200).optional().transform((v) => v || null),
  permissionStatus: z.enum(PERMISSION_STATUSES),
  licenceNote: z.string().trim().max(2000).optional().transform((v) => v || null),
  attribution: z.string().trim().max(500).optional().transform((v) => v || null),
  originalFilename: z.string().trim().min(1).max(260),
});

export type SourceMetadata = z.output<typeof sourceMetadataSchema>;
export type SourceMetadataInput = z.input<typeof sourceMetadataSchema>;

/** Only the base name of a client-supplied file name is ever stored (never a path). */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "document.pdf";
  return base.replace(/[\u0000-\u001F]/g, "").slice(0, 260) || "document.pdf";
}
