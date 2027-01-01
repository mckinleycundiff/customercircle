/**
 * Production template — copy to config.production.js locally (gitignored), then use
 * before publishing PRODUCTION Grok app(s). Do not commit real prod keys to git.
 */
window.CC_CONFIG = {
  env: 'production',
  label: 'Production',
  projectRef: 'YOUR_PROD_PROJECT_REF',
  supabaseUrl: 'https://YOUR_PROD_PROJECT_REF.supabase.co',
  supabaseAnonKey: 'YOUR_PROD_ANON_KEY',
  assessmentShareBase: 'https://YOUR-PROD-ASSESS-HOST.apps.grok.bot',
};