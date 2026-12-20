// PawMart — medical-sign-url
// Issues a short-lived signed URL for a private medical document.
// Authorisation: staff/vet, or a customer who purchased the linked animal
// AND the document is verified + customer_visible.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'authorization, content-type' }

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!
  const service = createClient(supabaseUrl, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const jwt = req.headers.get('authorization')?.replace('Bearer ', '')
  if (!jwt) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: cors })

  const { data: { user }, error: authErr } = await service.auth.getUser(jwt)
  if (authErr || !user) return new Response(JSON.stringify({ error: 'unauthorized' }), { status: 401, headers: cors })

  const { document_id } = await req.json()
  if (!document_id) return new Response(JSON.stringify({ error: 'document_id required' }), { status: 400, headers: cors })

  const { data: doc } = await service
    .from('medical_documents')
    .select('id, storage_path, status, customer_visible, record_id, medical_records(animal_id)')
    .eq('id', document_id)
    .single()
  if (!doc) return new Response(JSON.stringify({ error: 'not_found' }), { status: 404, headers: cors })

  const { data: roles } = await service.from('user_roles').select('role_code').eq('user_id', user.id)
  const staff = (roles ?? []).some((r) => ['veterinarian', 'super_admin', 'store_manager'].includes(r.role_code))

  let allowed = staff
  if (!allowed && doc.status === 'verified' && doc.customer_visible) {
    const animalId = (doc as any).medical_records?.animal_id
    const { data: purchase } = await service
      .from('order_items')
      .select('id, orders!inner(user_id)')
      .eq('animal_id', animalId)
      .eq('orders.user_id', user.id)
      .limit(1)
    allowed = (purchase ?? []).length > 0
  }
  if (!allowed) return new Response(JSON.stringify({ error: 'forbidden' }), { status: 403, headers: cors })

  const { data: signed, error } = await service.storage
    .from('medical-docs')
    .createSignedUrl(doc.storage_path, 300) // 5-minute TTL
  if (error) return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: cors })

  return new Response(JSON.stringify({ url: signed.signedUrl, expires_in: 300 }), { headers: { ...cors, 'content-type': 'application/json' } })
})
