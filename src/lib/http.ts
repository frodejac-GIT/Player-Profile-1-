import { NextResponse } from "next/server";
import { ZodError, type ZodType } from "zod";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status });
export const fail = (status: number, error: string, details?: unknown) => NextResponse.json({ error, details }, { status });

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let raw: unknown;
  try { raw = await req.json(); } catch { throw new HttpError(400, "invalid_json"); }
  return schema.parse(raw);
}

export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }

/** Wrap a route handler: maps validation and known errors to clean JSON responses. */
export function handler<A extends unknown[]>(fn: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try { return await fn(...args); }
    catch (e) {
      if (e instanceof ZodError) return fail(422, "validation_failed", e.issues);
      if (e instanceof HttpError) return fail(e.status, e.message);
      console.error(e);
      return fail(500, "internal_error");
    }
  };
}
