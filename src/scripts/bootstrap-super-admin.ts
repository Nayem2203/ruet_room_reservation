import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config({ path: '.env.local' })

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !serviceRoleKey) {
  console.error('Error: NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing from .env.local')
  process.exit(1)
}

const targetEmail = process.argv[2]?.trim().toLowerCase()

if (!targetEmail) {
  console.log('Usage: npm run admin:bootstrap <user-email>')
  console.log('Example: npm run admin:bootstrap admin@ruet.ac.bd')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
})

async function bootstrapSuperAdmin() {
  console.log(`Looking up user by email: ${targetEmail}...`)

  // 1. Find profile by email
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('id, full_name, email_normalized, institutional_status')
    .eq('email_normalized', targetEmail)
    .single()

  if (profileError || !profile) {
    console.error(`User not found in profiles table with email: ${targetEmail}`)
    console.error('Ensure the user has signed up first before bootstrapping as Super Admin.')
    process.exit(1)
  }

  console.log(`Found user: ${profile.full_name} (${profile.id})`)

  // 2. Check if super_admin role already exists
  const { data: existingRole } = await supabase
    .from('role_assignments')
    .select('id')
    .eq('user_id', profile.id)
    .eq('role_key', 'super_admin')
    .is('revoked_at', null)
    .single()

  if (existingRole) {
    console.log(`User ${targetEmail} is ALREADY an active Super Admin!`)
    process.exit(0)
  }

  // 3. Grant super_admin role
  const { error: grantError } = await supabase.from('role_assignments').insert({
    user_id: profile.id,
    role_key: 'super_admin',
    scope_type: 'global',
    valid_from: new Date().toISOString(),
  })

  if (grantError) {
    console.error('Failed to assign super_admin role:', grantError.message)
    process.exit(1)
  }

  // 4. Update institutional status to verified
  await supabase
    .from('profiles')
    .update({ institutional_status: 'verified', updated_at: new Date().toISOString() })
    .eq('id', profile.id)

  console.log(`\n======================================================`)
  console.log(`SUCCESS: User ${targetEmail} is now a verified Super Admin!`)
  console.log(`Role: super_admin | Scope: global`)
  console.log(`======================================================\n`)
}

bootstrapSuperAdmin()
