const { Store } = require('express-session');

const JEDAN_DAN = 24 * 60 * 60 * 1000;

/** express-session store that keeps sessions in the app's SQLite database. */
class SqliteSessionStore extends Store {
  constructor(db, { ciscenjeMs = 15 * 60 * 1000 } = {}) {
    super();
    this.db = db;
    db.exec(`CREATE TABLE IF NOT EXISTS sesije (
      sid TEXT PRIMARY KEY, sess TEXT NOT NULL, istjece INTEGER NOT NULL)`);
    this.q = {
      get: db.prepare('SELECT sess FROM sesije WHERE sid = ? AND istjece > ?'),
      set: db.prepare('INSERT OR REPLACE INTO sesije (sid, sess, istjece) VALUES (?, ?, ?)'),
      touch: db.prepare('UPDATE sesije SET istjece = ? WHERE sid = ?'),
      destroy: db.prepare('DELETE FROM sesije WHERE sid = ?'),
      clean: db.prepare('DELETE FROM sesije WHERE istjece <= ?'),
    };
    this.timer = setInterval(() => this.q.clean.run(Date.now()), ciscenjeMs);
    this.timer.unref();
  }

  istjece(sess) {
    const maxAge = sess && sess.cookie && sess.cookie.maxAge;
    return Date.now() + (typeof maxAge === 'number' ? maxAge : JEDAN_DAN);
  }

  get(sid, cb) {
    try {
      const row = this.q.get.get(sid, Date.now());
      cb(null, row ? JSON.parse(row.sess) : null);
    } catch (e) { cb(e); }
  }

  set(sid, sess, cb = () => {}) {
    try { this.q.set.run(sid, JSON.stringify(sess), this.istjece(sess)); cb(null); } catch (e) { cb(e); }
  }

  touch(sid, sess, cb = () => {}) {
    try { this.q.touch.run(this.istjece(sess), sid); cb(null); } catch (e) { cb(e); }
  }

  destroy(sid, cb = () => {}) {
    try { this.q.destroy.run(sid); cb(null); } catch (e) { cb(e); }
  }
}

module.exports = { SqliteSessionStore };
