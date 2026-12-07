import LZString from 'lz-string';
import { DollBuild, DollBuildSchema } from './schema';

export type DecodeBuildResult =
  | { ok: true; data: DollBuild }
  | { ok: false; error: string };

export function encodeBuildToParam(build: DollBuild): string {
  const parsed = DollBuildSchema.parse(build);
  const serialized = JSON.stringify(parsed);
  return LZString.compressToEncodedURIComponent(serialized);
}

export function decodeBuildFromParam(encoded: string): DecodeBuildResult {
  if (!encoded || typeof encoded !== 'string') {
    return { ok: false, error: 'Missing build parameter.' };
  }

  try {
    const decompressed = LZString.decompressFromEncodedURIComponent(encoded);
    if (!decompressed) {
      return { ok: false, error: 'Unable to decompress build link.' };
    }

    const rawJson: unknown = JSON.parse(decompressed);
    const validated = DollBuildSchema.safeParse(rawJson);
    if (!validated.success) {
      const firstIssue = validated.error.issues[0];
      const issuePath = firstIssue?.path.join('.') || 'build';
      return {
        ok: false,
        error: `Invalid build payload at ${issuePath}: ${firstIssue?.message ?? 'schema mismatch'}`,
      };
    }

    return { ok: true, data: validated.data };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to parse build payload.',
    };
  }
}

export function buildShareUrl(build: DollBuild, baseUrl: string): string {
  const encoded = encodeBuildToParam(build);
  const url = new URL(baseUrl);
  url.searchParams.set('b', encoded);
  return url.toString();
}
