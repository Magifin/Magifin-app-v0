/**
 * Database of the users (accounts, simulations, documents), in Frankfurt. The key is the public one:
 * the rules in scripts/006_user_database.sql decide what each account can reach.
 */
export const USER_DATABASE_URL = process.env.NEXT_PUBLIC_USER_DATABASE_URL ?? "https://zmvdrktysfehovzmqfyb.supabase.co"
export const USER_DATABASE_KEY = process.env.NEXT_PUBLIC_USER_DATABASE_KEY ?? "sb_publishable_5Qy5ykUIrZUd6ibGkGVmnQ_EhpyX19X"
