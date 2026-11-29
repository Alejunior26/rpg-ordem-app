import { createClient } from "@supabase/supabase-js";
import { readRecoveryLink } from "../auth/recovery";

const supabaseUrl =
  process.env.REACT_APP_SUPABASE_URL || "https://coydyfllhpmiobhnjgsg.supabase.co";
const supabaseKey =
  process.env.REACT_APP_SUPABASE_ANON_KEY || "sb_publishable_v0BGyR8opvlCDD2oGRbQfw_xCoM9JB5";

const isRecoveryRedirect = typeof window !== "undefined" && Boolean(readRecoveryLink(window.location.href));
export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: { detectSessionInUrl: !isRecoveryRedirect },
});
