function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing env: ${name}`);
  return value;
}

export function getEnv() {
  return {
    supabaseUrl: required("SUPABASE_URL"),
    supabaseServiceRoleKey: required("SUPABASE_SERVICE_ROLE_KEY"),
    geminiApiKey: required("GEMINI_API_KEY"),
    geminiVisionModel: process.env.GEMINI_VISION_MODEL || "gemini-2.0-flash",
    adminUser: required("ADMIN_USER"),
    adminPass: required("ADMIN_PASS"),
    sessionSecret: required("SESSION_SECRET"),
  };
}
