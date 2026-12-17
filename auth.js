// Chess Is A Vibe: shared Supabase setup and header login link.
// The publishable key is meant to be public; the database is protected by row-level security rules.
const SUPABASE_URL = 'https://rbjpjizzgrranpmftskc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Br2H3h5Qyg8TGltJhrT7ZQ_xxAKi9Aj';

window.sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});

async function getMyProfile() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return { session: null, profile: null };
  const { data: profile } = await sb.from('profiles')
    .select('id, username, display_name, chesscom_username, created_at')
    .eq('id', session.user.id).maybeSingle();
  return { session, profile };
}

async function updateAuthLink() {
  const links = document.querySelectorAll('[data-auth-link]');
  if (!links.length) return;
  const { session, profile } = await getMyProfile();
  links.forEach(el => {
    if (session) {
      el.textContent = profile ? (profile.display_name || profile.username) : 'My profile';
      el.href = 'profile.html';
    } else {
      el.textContent = 'Log in';
      el.href = 'account.html';
    }
  });
}

// Run Supabase calls outside the auth callback to avoid blocking it
sb.auth.onAuthStateChange(() => setTimeout(updateAuthLink, 0));
updateAuthLink();
