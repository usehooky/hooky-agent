export type Store = { read(): Promise<Record<string, unknown> | null>; write(value: Record<string, unknown>): Promise<void>; clear(): Promise<void> };
export type Io = {
  env: Record<string, string | undefined>;
  fetch: typeof fetch;
  store: Store;
  open(url: string): Promise<void>;
  out(text: string): void;
  err(text: string): void;
  now?: () => number;
};
export const VERSION: string;
export const DEFAULT_URL: string;
export class CliError extends Error {
  next: string;
}
export function inCommands(text: string): string;
export function parse(argv: string[], valued?: string[]): { words: string[]; flags: Record<string, string | true> };
export function main(argv: string[], io: Io): Promise<number>;
