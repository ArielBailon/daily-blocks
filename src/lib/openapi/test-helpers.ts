import { readFileSync } from "node:fs";
import type { NextResponse } from "next/server";

// `true` only when both types accept each other: used to tie a response schema
// to the type the code returns.
export type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type Body<R> = R extends NextResponse<infer B> ? B : never;
// The non-error JSON body of a route handler.
export type RouteBody<T extends (...args: never[]) => Promise<unknown>> = Exclude<
  Body<Awaited<ReturnType<T>>>,
  { error: string }
>;

// First ```json block after the first match of `anchor` in a docs file.
export function docExample(file: string, anchor: RegExp): unknown {
  const doc = readFileSync(file, "utf8").replaceAll("\r\n", "\n");
  const start = doc.search(anchor);
  if (start < 0) throw new Error(`${anchor} is not in ${file}`);
  return JSON.parse(doc.slice(start).match(/```json\n([\s\S]*?)```/)![1]);
}
