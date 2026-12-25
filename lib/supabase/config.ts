/**
 * Database of the users (accounts, simulations, documents), in Frankfurt. The key is the public one:
 * the rules in scripts/006_user_database.sql decide what each account can reach.
 */
export const USER_DATABASE_URL = process.env.NEXT_PUBLIC_USER_DATABASE_URL ?? "https://PROJECT_REF.supabase.co"
export const USER_DATABASE_KEY = process.env.NEXT_PUBLIC_USER_DATABASE_KEY ?? "PUBLISHABLE_KEY"
