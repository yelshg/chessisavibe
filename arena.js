// Chess Is A Vibe: shared helpers for the arena tournament pages
(function () {
  // The same choices Lichess offers for arenas
  const ARENA_CLOCKS = [15, 30, 45, 60, 90, 120, 180, 240, 300, 360, 420, 600, 900, 1200, 1500, 1800, 2400, 3000, 3600];
  const ARENA_INCS = [0, 1, 2, 3, 4, 5, 6, 7, 10, 15, 20, 25, 30, 40, 50, 60];
  const ARENA_LENGTHS = [20, 25, 30, 35, 40, 45, 50, 55, 60, 70, 80, 90, 100, 110, 120, 150, 180, 210, 240, 270, 300, 330, 360, 420, 480, 540, 600, 720];

  const clockLabel = s => ({ 15: '¼', 30: '½', 45: '¾', 90: '1.5' })[s] || String(s / 60);
  const timeClassOf = (b, i) => { const e = b + 40 * i; return e < 180 ? 'bullet' : e < 600 ? 'blitz' : 'rapid'; };
  const fmtClock = window.formatClock || (ms => {
    ms = Math.max(0, ms); const s = Math.floor(ms / 1000), m = Math.floor(s / 60);
    return m >= 60 ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
  });
  // "1:23:45" / "12:05" countdown
  const countdown = ms => {
    ms = Math.max(0, ms); const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
    return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`;
  };
  // Tie-break: performance rating (average opponent rating + 500 × (wins − losses) / games)
  const arenaPerf = p => p.games ? Math.round(p.opp_rating_sum / p.games + 500 * (p.wins - p.losses) / p.games) : 0;

  // Every arena column members may read (the entry code stays secret on the server)
  const ARENA_FIELDS = 'id, created_by, name, description, base_seconds, increment_seconds, time_class, rated, starts_at, ends_at, ' +
    'minutes, berserkable, streaks, chat, min_rated_games, min_rating, max_rating, min_account_days, allowed_usernames, created_at, event_id, club_id';

  // Knockout events
  const MATCH_LENGTHS = [5, 8, 10, 12, 15, 20, 25, 30, 40, 45, 60, 90, 120];
  const EVENT_FIELDS = 'id, created_by, name, description, format, third_place, bracket_reset, seeding, time_class, rated, max_players, ' +
    'base_seconds, increment_seconds, match_minutes, starts_at, status, champion, started_at, finished_at, created_at, club_id';

  // Clubs
  const CLUB_FIELDS = 'id, slug, name, description, icon, color, location, owner, join_policy, time_class, min_rating, max_rating, ' +
    'min_rated_games, min_account_days, chat, member_count, created_at';
  const clubBadge = (c, size) => `<span class="club-badge" style="--cc:${/^#[0-9a-f]{6}$/i.test(c.color) ? c.color : '#fb8b1e'};width:${size}px;height:${size}px;font-size:${Math.round(size * .55)}px">${escapeHTML(c.icon || '♞')}</span>`;
  const clubURL = c => 'club.html?c=' + encodeURIComponent(c.slug);

  Object.assign(window, { CLUB_FIELDS, clubBadge, clubURL, MATCH_LENGTHS, EVENT_FIELDS, ARENA_FIELDS, ARENA_CLOCKS, ARENA_INCS, ARENA_LENGTHS, clockLabel, timeClassOf, countdown, arenaPerf });
  if (!window.formatClock) window.formatClock = fmtClock;
})();
