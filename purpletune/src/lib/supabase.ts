"use client";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Null when Supabase is not configured; the app then keeps everything in this browser. */
export const supabase: SupabaseClient | null = url && key ? createClient(url, key) : null;
