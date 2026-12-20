// PawMart — reservation-sweep
// Expires stale inventory reservations so animals return to `available`.
// Invoke from Supabase scheduled jobs (pg_cron -> net.http_post) with the
// service-role key, e.g. every 15 minutes.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async () => {
  const auth = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    auth!,
  )
  const { data, error } = await supabase.rpc('expire_reservations')
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500 })
  return new Response(JSON.stringify({ released: data }), { headers: { 'content-type': 'application/json' } })
})
