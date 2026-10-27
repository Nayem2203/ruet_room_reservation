import { createClient } from '@/lib/supabase/client'

interface RpcResult<T> {
  data: T | null
  error: { message: string } | null
}

type LooseRpcClient = {
  rpc: (fn: string, args?: Record<string, unknown>) => Promise<RpcResult<unknown>>
}

/**
 * Calls a Postgres function exposed through PostgREST.
 * Function signatures are not part of the generated table types, so results are typed by the caller.
 */
export async function callRpc<T = unknown>(
  fn: string,
  args: Record<string, unknown> = {}
): Promise<RpcResult<T>> {
  const supabase = createClient() as unknown as LooseRpcClient
  const result = await supabase.rpc(fn, args)
  return result as RpcResult<T>
}
