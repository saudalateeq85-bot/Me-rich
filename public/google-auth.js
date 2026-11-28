// Google sign-in (Firebase Auth) + saved player profiles (Firestore).
// profiles/{uid}: { username, avatar, wins, games, lastGame }
// usernames/{lowercase name}: { uid }  — reserves a name for one player
(function (root) {
  const SDK = 'https://www.gstatic.com/firebasejs/13.3.0/';
  let auth = null, db = null, ready = null;

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.onload = resolve; s.onerror = () => reject(new Error('Could not load Google sign-in'));
      document.head.appendChild(s);
    });
  }

  function init(cfg) {
    ready ||= (async () => {
      await loadScript(SDK + 'firebase-app-compat.js');
      await Promise.all([loadScript(SDK + 'firebase-auth-compat.js'), loadScript(SDK + 'firebase-firestore-compat.js')]);
      const app = root.firebase.initializeApp(cfg);
      auth = app.auth();
      db = app.firestore();
      await auth.setPersistence(root.firebase.auth.Auth.Persistence.LOCAL);
      // Finish a redirect sign-in if we came back from one.
      await auth.getRedirectResult().catch(() => null);
    })();
    return ready;
  }

  const onChange = (fn) => auth.onAuthStateChanged(fn);
  const user = () => (auth && auth.currentUser) || null;
  const idToken = (force) => auth.currentUser.getIdToken(!!force);

  async function signIn() {
    const provider = new root.firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    try {
      await auth.signInWithPopup(provider);
    } catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
        return auth.signInWithRedirect(provider);
      }
      throw e;
    }
  }

  const signOut = () => (auth ? auth.signOut() : Promise.resolve());

  // Reserve a player name and create the profile in one transaction.
  async function claimName(name, avatar) {
    const uid = auth.currentUser.uid;
    const nameRef = db.doc('usernames/' + name.toLowerCase());
    const profRef = db.doc('profiles/' + uid);
    await db.runTransaction(async (t) => {
      const [nameSnap, profSnap] = await Promise.all([t.get(nameRef), t.get(profRef)]);
      if (nameSnap.exists && nameSnap.data().uid !== uid) throw new Error('That name is taken — try another');
      const old = profSnap.exists ? profSnap.data() : {};
      if (!nameSnap.exists) t.set(nameRef, { uid });
      t.set(profRef, {
        username: name, avatar: old.avatar || avatar, wins: old.wins || 0, games: old.games || 0,
        createdAt: old.createdAt || root.firebase.firestore.FieldValue.serverTimestamp(),
      }, { merge: true });
    });
  }

  const saveAvatar = (avatar) => db.doc('profiles/' + auth.currentUser.uid).set({ avatar }, { merge: true });
  const saveAreas = (areas) => db.doc('profiles/' + auth.currentUser.uid).set({ areas }, { merge: true });

  // Add one finished game to my profile (XP, badges, history) — once per game.
  async function recordResult(result) {
    const ref = db.doc('profiles/' + auth.currentUser.uid);
    return db.runTransaction(async (t) => {
      const snap = await t.get(ref);
      const p = snap.exists ? snap.data() : {};
      if (p.lastGame === result.gameId || (p.history || []).some((h) => h.gameId === result.gameId)) return null;
      const out = root.Progress.applyResult(p, result);
      t.set(ref, { ...out.fields, lastGame: result.gameId }, { merge: true });
      return out;
    });
  }

  // Top players by XP.
  async function leaderboard(week) {
    const field = week ? `weekly.${week}` : 'xp';
    const snap = await db.collection('profiles').orderBy(field, 'desc').limit(20).get();
    return snap.docs.map((d) => d.data()).filter((p) => p.username)
      .map((p) => (week ? { ...p, weekXp: (p.weekly || {})[week] || 0 } : p));
  }

  // Delete the saved profile, free the player name, and delete the Google sign-in for this game.
  async function deleteAccount(username) {
    const u = auth.currentUser;
    if (username) await db.doc('usernames/' + username.toLowerCase()).delete().catch(() => {});
    await db.doc('profiles/' + u.uid).delete();
    try {
      await u.delete();
    } catch (e) {
      if (e.code !== 'auth/requires-recent-login') throw e;
      await u.reauthenticateWithPopup(new root.firebase.auth.GoogleAuthProvider());
      await u.delete();
    }
  }

  root.GoogleAuth = { init, onChange, user, idToken, signIn, signOut, claimName, saveAvatar, recordResult, deleteAccount, leaderboard, saveAreas };
})(this);
