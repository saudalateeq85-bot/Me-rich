// Levels, XP, badges and match history. Shared by the browser and the server.
(function (root) {
  const BADGES = [
    { id: 'first-game', icon: '🎮', name: 'First game', desc: 'Play your first game', test: (t) => t.games >= 1 },
    { id: 'first-win', icon: '🏆', name: 'First win', desc: 'Win a game', test: (t) => t.wins >= 1 },
    { id: 'five-wins', icon: '🥇', name: 'Winner', desc: 'Win 5 games', test: (t) => t.wins >= 5 },
    { id: 'champion', icon: '👑', name: 'Champion', desc: 'Win 25 games', test: (t) => t.wins >= 25 },
    { id: 'regular', icon: '🔥', name: 'Regular', desc: 'Play 25 games', test: (t) => t.games >= 25 },
    { id: 'thief', icon: '⚔️', name: 'Sneaky', desc: 'Steal land or a flag', test: (t) => t.steals >= 1 },
    { id: 'master-thief', icon: '🦹', name: 'Master thief', desc: 'Steal 50 times', test: (t) => t.steals >= 50 },
    { id: 'cutter', icon: '✂️', name: 'Snip snip', desc: 'Cut someone’s trail', test: (t) => t.cuts >= 1 },
    { id: 'big-loop', icon: '🌀', name: 'Big loop', desc: 'Capture 50+ squares in one loop', test: (t) => t.bestLoop >= 50 },
    { id: 'flag-hunter', icon: '🚩', name: 'Flag hunter', desc: 'Capture 20 QR flags', test: (t) => t.flags >= 20 },
    { id: 'power-player', icon: '⚡', name: 'Power player', desc: 'Grab 10 power-ups', test: (t) => t.powerups >= 10 },
    { id: 'team-player', icon: '🤝', name: 'Team player', desc: 'Win a team game', test: (t) => t.teamWins >= 1 },
    { id: 'runner', icon: '🏃', name: 'Runner', desc: 'Run 1 km in total', test: (t) => t.distance >= 1000 },
    { id: 'marathon', icon: '🏅', name: 'Marathon', desc: 'Run 42 km in total', test: (t) => t.distance >= 42195 },
    { id: 'crowned', icon: '👑', name: 'Crowned', desc: 'Win a crown zone', test: (t) => t.zones >= 1 },
    { id: 'combo', icon: '🔥', name: 'On fire', desc: 'Get a x3 combo', test: (t) => t.bestCombo >= 3 },
    { id: 'streak', icon: '📆', name: 'Every day', desc: 'Play 3 days in a row', test: (t) => t.bestStreak >= 3 },
  ];

  // Avatar items unlocked by level.
  const UNLOCKS = { hat: { wizard: 3, viking: 5, ninja: 7, halo: 10 }, pet: { cat: 2, dog: 4, dragon: 8 } };
  const unlockLevel = (key, value) => (UNLOCKS[key] && UNLOCKS[key][value]) || 0;
  const isUnlocked = (key, value, xp) => unlockLevel(key, value) <= levelFor(xp || 0);
  // Swap any locked item for the default (used by the server so saved avatars stay fair).
  function lockAvatar(avatar, xp, defaults) {
    const out = { ...avatar };
    for (const k of Object.keys(UNLOCKS)) if (!isUnlocked(k, out[k], xp)) out[k] = defaults[k];
    return out;
  }

  // ---------------------------------------------------------------- daily challenges
  // Each day everyone gets the same 3 challenges (picked from the date).
  const CHALLENGES = [
    { id: 'play2', icon: '🎮', text: 'Play 2 games', metric: 'games', goal: 2, xp: 20 },
    { id: 'win1', icon: '🏆', text: 'Win a game', metric: 'wins', goal: 1, xp: 30 },
    { id: 'steal3', icon: '⚔️', text: 'Steal 3 times', metric: 'steals', goal: 3, xp: 25 },
    { id: 'cut1', icon: '✂️', text: 'Cut someone’s trail', metric: 'cuts', goal: 1, xp: 25 },
    { id: 'power2', icon: '⚡', text: 'Grab 2 power-ups', metric: 'powerups', goal: 2, xp: 25 },
    { id: 'flags5', icon: '🚩', text: 'Capture 5 QR flags', metric: 'flags', goal: 5, xp: 25 },
    { id: 'cells50', icon: '🟩', text: 'Capture 50 land squares', metric: 'cells', goal: 50, xp: 25 },
    { id: 'team1', icon: '🤝', text: 'Play a team game', metric: 'teamGames', goal: 1, xp: 15 },
    { id: 'loop20', icon: '🌀', text: 'Capture 20+ squares in one loop', metric: 'bigLoops', goal: 1, xp: 30 },
    { id: 'run500', icon: '🏃', text: 'Run 500 m', metric: 'distance', goal: 500, xp: 25 },
    { id: 'zone1', icon: '👑', text: 'Win a crown zone', metric: 'zones', goal: 1, xp: 30 },
  ];
  const today = (at) => new Date(at || Date.now()).toISOString().slice(0, 10);
  function dailyFor(date) {
    let h = 0;
    for (const ch of date) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const pool = CHALLENGES.slice(), picked = [];
    while (picked.length < 3) {
      h = (h * 1103515245 + 12345) >>> 0;
      picked.push(pool.splice(h % pool.length, 1)[0]);
    }
    return picked;
  }
  function metricsOf(result) {
    const s = result.stats || {};
    return {
      games: 1, wins: result.won ? 1 : 0, steals: s.steals || 0, cuts: s.cuts || 0, powerups: s.powerups || 0,
      flags: result.mode === 'qr' ? s.captures || 0 : 0, cells: result.mode === 'qr' ? 0 : s.captures || 0,
      teamGames: result.team ? 1 : 0, bigLoops: (s.bestLoop || 0) >= 20 ? 1 : 0,
      distance: Math.round(s.distance || 0), zones: s.zones || 0,
    };
  }
  // Today's challenges with this profile's progress.
  function dailyStatus(profile, at) {
    const date = today(at), d = profile && profile.daily && profile.daily.date === date ? profile.daily : { progress: {}, done: [] };
    return dailyFor(date).map((c) => ({ ...c, have: Math.min(c.goal, d.progress[c.id] || 0), done: d.done.includes(c.id) }));
  }

  // XP for one finished game. result: { won, score, mode, team, stats: { captures, steals, cuts, powerups } }
  function xpFor(result) {
    const s = (result && result.stats) || {};
    let xp = 10;                                         // for playing
    if (result.won) xp += 25;
    xp += (s.steals || 0) * 2 + (s.cuts || 0) * 3 + (s.powerups || 0) * 2 + (s.zones || 0) * 10;
    xp += Math.min(40, Math.floor((s.distance || 0) / 100));   // +1 XP per 100 m run
    xp += result.mode === 'qr' ? (s.captures || 0) * 5 : Math.min(60, Math.round((s.captures || 0) / 3));
    return xp;
  }

  // Level n needs 50·(n−1)² XP: 0, 50, 200, 450, 800…
  const levelFor = (xp) => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  const xpForLevel = (level) => 50 * (level - 1) * (level - 1);
  function levelInfo(xp) {
    const level = levelFor(xp || 0), from = xpForLevel(level), to = xpForLevel(level + 1);
    return { level, xp: xp || 0, from, to, progress: (xp - from) / (to - from) };
  }

  // 🥉 → 💎 Ranks by level.
  const RANKS = [
    { id: 'bronze', icon: '🥉', name: 'Bronze', from: 1 },
    { id: 'silver', icon: '🥈', name: 'Silver', from: 5 },
    { id: 'gold', icon: '🥇', name: 'Gold', from: 10 },
    { id: 'diamond', icon: '💎', name: 'Diamond', from: 20 },
  ];
  const rankFor = (xp) => { const lv = levelFor(xp || 0); return RANKS.filter((r) => lv >= r.from).pop(); };

  // Weekly leaderboard key, e.g. "w2026_48" (ISO week).
  function weekKey(at) {
    const d = new Date(at || Date.now());
    const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
    const day = t.getUTCDay() || 7;
    t.setUTCDate(t.getUTCDate() + 4 - day);
    const y = t.getUTCFullYear(), w = Math.ceil(((t - Date.UTC(y, 0, 1)) / 86400000 + 1) / 7);
    return `w${y}_${w}`;
  }
  const dayBefore = (date) => new Date(Date.parse(date + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);

  const emptyTotals = () => ({ games: 0, wins: 0, steals: 0, cuts: 0, powerups: 0, flags: 0, cells: 0, bestLoop: 0, teamWins: 0, distance: 0, zones: 0 });

  // Add one finished game to a profile. Returns the updated fields plus what's new.
  // profile: { games, wins, xp, totals, badges, history }   result: see xpFor, plus place, players, gameId, at
  function applyResult(profile, result) {
    const p = profile || {};
    const totals = { ...emptyTotals(), ...(p.totals || {}) };
    totals.games = (p.games || totals.games || 0) + 1;
    totals.wins = (p.wins || totals.wins || 0) + (result.won ? 1 : 0);
    const s = result.stats || {};
    totals.steals += s.steals || 0;
    totals.cuts += s.cuts || 0;
    totals.powerups += s.powerups || 0;
    if (result.mode === 'qr') totals.flags += s.captures || 0; else totals.cells += s.captures || 0;
    totals.bestLoop = Math.max(totals.bestLoop, s.bestLoop || 0);
    totals.distance += Math.round(s.distance || 0);
    totals.zones += s.zones || 0;
    totals.bestCombo = Math.max(totals.bestCombo || 0, s.bestCombo || 0);
    if (result.won && result.team) totals.teamWins++;
    // Daily challenges
    const date = today(result.at);
    const daily = p.daily && p.daily.date === date ? { date, progress: { ...p.daily.progress }, done: [...p.daily.done] } : { date, progress: {}, done: [] };
    const m = metricsOf(result), completed = [];
    for (const c of dailyFor(date)) {
      daily.progress[c.id] = (daily.progress[c.id] || 0) + (m[c.metric] || 0);
      if (!daily.done.includes(c.id) && daily.progress[c.id] >= c.goal) { daily.done.push(c.id); completed.push(c); }
    }
    // 🔥 Daily streak: play on consecutive days for bonus XP.
    const prevStreak = p.streak || { last: null, days: 0 };
    let streak = prevStreak, streakBonus = 0, newDay = false;
    if (prevStreak.last !== date) {
      newDay = true;
      streak = { last: date, days: prevStreak.last === dayBefore(date) ? (prevStreak.days || 0) + 1 : 1 };
      streakBonus = streak.days > 1 ? Math.min(streak.days, 7) * 5 : 0;
    }
    totals.bestStreak = Math.max(totals.bestStreak || 0, streak.days);
    const gained = xpFor(result) + completed.reduce((n, c) => n + c.xp, 0) + streakBonus;
    const xp = (p.xp || 0) + gained;
    const unlockedNow = [];
    for (const [key, items] of Object.entries(UNLOCKS)) {
      for (const [value, lvl] of Object.entries(items)) if (lvl > levelFor(p.xp || 0) && lvl <= levelFor(xp)) unlockedNow.push({ key, value, level: lvl });
    }
    const had = new Set(p.badges || []);
    const badges = BADGES.filter((b) => had.has(b.id) || b.test(totals)).map((b) => b.id);
    const newBadges = badges.filter((id) => !had.has(id));
    const entry = { gameId: result.gameId, at: result.at || Date.now(), mode: result.mode, place: result.place,
                    players: result.players, score: result.score, won: !!result.won, team: result.team || null, xp: gained,
                    distance: Math.round(s.distance || 0) };
    const history = [entry, ...(p.history || [])].slice(0, 15);
    return {
      fields: { games: totals.games, wins: totals.wins, xp, totals, badges, history, daily, streak,
                weekly: { [weekKey(result.at)]: ((p.weekly || {})[weekKey(result.at)] || 0) + gained } },
      gained, newBadges, completed, unlockedNow, levelUp: levelFor(xp) > levelFor(p.xp || 0),
      streakDays: streak.days, streakBonus, newDay, rankUp: rankFor(xp).id !== rankFor(p.xp || 0).id ? rankFor(xp) : null,
    };
  }

  const badge = (id) => BADGES.find((b) => b.id === id);

  const Progress = { BADGES, UNLOCKS, CHALLENGES, xpFor, levelFor, levelInfo, applyResult, badge,
    unlockLevel, isUnlocked, lockAvatar, dailyFor, dailyStatus, today, RANKS, rankFor, weekKey };
  if (typeof module !== 'undefined' && module.exports) module.exports = Progress;
  else root.Progress = Progress;
})(this);
