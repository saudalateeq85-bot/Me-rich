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
  ];

  // XP for one finished game. result: { won, score, mode, team, stats: { captures, steals, cuts, powerups } }
  function xpFor(result) {
    const s = (result && result.stats) || {};
    let xp = 10;                                         // for playing
    if (result.won) xp += 25;
    xp += (s.steals || 0) * 2 + (s.cuts || 0) * 3 + (s.powerups || 0) * 2;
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

  const emptyTotals = () => ({ games: 0, wins: 0, steals: 0, cuts: 0, powerups: 0, flags: 0, cells: 0, bestLoop: 0, teamWins: 0 });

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
    if (result.won && result.team) totals.teamWins++;
    const gained = xpFor(result);
    const xp = (p.xp || 0) + gained;
    const had = new Set(p.badges || []);
    const badges = BADGES.filter((b) => had.has(b.id) || b.test(totals)).map((b) => b.id);
    const newBadges = badges.filter((id) => !had.has(id));
    const entry = { gameId: result.gameId, at: result.at || Date.now(), mode: result.mode, place: result.place,
                    players: result.players, score: result.score, won: !!result.won, team: result.team || null, xp: gained };
    const history = [entry, ...(p.history || [])].slice(0, 15);
    return {
      fields: { games: totals.games, wins: totals.wins, xp, totals, badges, history },
      gained, newBadges, levelUp: levelFor(xp) > levelFor(p.xp || 0),
    };
  }

  const badge = (id) => BADGES.find((b) => b.id === id);

  const Progress = { BADGES, xpFor, levelFor, levelInfo, applyResult, badge };
  if (typeof module !== 'undefined' && module.exports) module.exports = Progress;
  else root.Progress = Progress;
})(this);
