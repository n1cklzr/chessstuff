// Calls to the server. The key is a publishable one: it identifies the project
// and grants nothing by itself. Every function checks the player's own token.
(function (root) {
  const URL = 'https://xuiflthxxekebuoyyodn.supabase.co/rest/v1/rpc/';
  const KEY = 'sb_publishable_6J_E_m9BBMRjawDuRHu2ZA_QR2DTFvp';
  let token = null;
  try { token = localStorage.getItem('chess.token'); } catch { /* stays signed out */ }

  function setToken(t) {
    token = t;
    try {
      if (t) localStorage.setItem('chess.token', t);
      else localStorage.removeItem('chess.token');
    } catch { /* signed in until the page closes */ }
  }

  async function call(fn, args = {}) {
    const open = fn === 'signup' || fn === 'login';
    let res;
    let body = null;
    try {
      res = await fetch(URL + fn, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: KEY },
        body: JSON.stringify(open ? args : { p_token: token, ...args }),
        signal: AbortSignal.timeout(12000),
      });
      const text = await res.text();
      body = text ? JSON.parse(text) : null;
    } catch {
      throw new Error('Could not reach the server. Check your connection.');
    }
    if (res.ok) return body;
    const err = new Error(body && body.code === 'P0001' ? body.message : 'Something went wrong. Try again.');
    if (err.message === 'signed_out') {
      err.signedOut = true;
      err.message = 'You have been signed out.';
      setToken(null);
    }
    throw err;
  }

  root.Net = { call, setToken, signedIn: () => !!token };
})(self);
