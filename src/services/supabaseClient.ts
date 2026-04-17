import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://nsczyrmdzyottnwoktyr.supabase.co'
const SUPABASE_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zY3p5cm1kenlvdHRud29rdHlyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzU3MDM1NDksImV4cCI6MjA5MTI3OTU0OX0.Q_0psv-nmVngitIh7TRNm7TGGArtFN5PibUQQ5EXJfU'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    storage: localStorage,
  },
})
