-- Схема бази даних журналу «Обрій» (SQLite).
-- Гроші зберігаються в копійках, дати у форматі ISO 8601 (UTC).

-- ───────────── Користувачі ─────────────
CREATE TABLE IF NOT EXISTS users (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  email            TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash    TEXT NOT NULL,
  name             TEXT NOT NULL,
  bio              TEXT NOT NULL DEFAULT '',
  role             TEXT NOT NULL DEFAULT 'reader' CHECK (role IN ('reader', 'editor', 'admin')),
  notify_issues     INTEGER NOT NULL DEFAULT 1,
  notify_exclusives INTEGER NOT NULL DEFAULT 1,
  notify_offers     INTEGER NOT NULL DEFAULT 1,
  notify_email      INTEGER NOT NULL DEFAULT 0,
  created_at       TEXT NOT NULL
);

-- ───────────── Контент ─────────────
CREATE TABLE IF NOT EXISTS categories (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sky_color   TEXT NOT NULL,
  land_color  TEXT NOT NULL,
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_interests (
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  category_id INTEGER NOT NULL REFERENCES categories (id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, category_id)
);

CREATE TABLE IF NOT EXISTS articles (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  slug            TEXT NOT NULL UNIQUE,
  title           TEXT NOT NULL,
  lead            TEXT NOT NULL,
  cover_url       TEXT NOT NULL,
  category_id     INTEGER NOT NULL REFERENCES categories (id),
  author_id       INTEGER NOT NULL REFERENCES users (id),
  content         TEXT NOT NULL,            -- дерево блоків (Composite) у JSON
  status          TEXT NOT NULL DEFAULT 'draft'
                  CHECK (status IN ('draft', 'review', 'published', 'archived')),
  is_premium      INTEGER NOT NULL DEFAULT 0,
  reading_minutes INTEGER NOT NULL DEFAULT 1,
  published_at    TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_articles_feed ON articles (status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_category ON articles (category_id);

CREATE TABLE IF NOT EXISTS article_views (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  user_id    INTEGER REFERENCES users (id) ON DELETE SET NULL,
  viewed_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_views_article ON article_views (article_id);
CREATE INDEX IF NOT EXISTS idx_views_user ON article_views (user_id, viewed_at DESC);

CREATE TABLE IF NOT EXISTS article_likes (
  article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (article_id, user_id)
);

CREATE TABLE IF NOT EXISTS article_shares (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  network    TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS comments (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  parent_id  INTEGER REFERENCES comments (id) ON DELETE CASCADE,
  body       TEXT NOT NULL,
  status     TEXT NOT NULL CHECK (status IN ('approved', 'pending', 'rejected')),
  note       TEXT NOT NULL DEFAULT '',      -- чому коментар потрапив на модерацію
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_article ON comments (article_id, status);

-- ───────────── Спеціальні випуски ─────────────
CREATE TABLE IF NOT EXISTS issues (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  number      INTEGER NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  period      TEXT NOT NULL,                -- наприклад «Грудень 2026»
  cover_url   TEXT NOT NULL,
  editor_note TEXT NOT NULL DEFAULT '',
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'released')),
  released_at TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS issue_sections (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  issue_id INTEGER NOT NULL REFERENCES issues (id) ON DELETE CASCADE,
  title    TEXT NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS issue_items (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  section_id INTEGER NOT NULL REFERENCES issue_sections (id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('article', 'poll', 'quiz')),
  ref_id     INTEGER NOT NULL,
  position   INTEGER NOT NULL
);

-- ───────────── Опитування ─────────────
CREATE TABLE IF NOT EXISTS polls (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  question    TEXT NOT NULL,
  is_multiple INTEGER NOT NULL DEFAULT 0,
  closes_at   TEXT,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS poll_options (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  poll_id  INTEGER NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
  text     TEXT NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS poll_votes (
  poll_id    INTEGER NOT NULL REFERENCES polls (id) ON DELETE CASCADE,
  option_id  INTEGER NOT NULL REFERENCES poll_options (id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (option_id, user_id)
);

-- ───────────── Тести ─────────────
CREATE TABLE IF NOT EXISTS quizzes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  cover_url   TEXT NOT NULL,
  kind        TEXT NOT NULL CHECK (kind IN ('personality', 'knowledge')),
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_outcomes (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id     INTEGER NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
  code        TEXT NOT NULL,                -- ключ типажу (personality)
  min_score   INTEGER NOT NULL DEFAULT 0,   -- поріг балів (knowledge)
  title       TEXT NOT NULL,
  description TEXT NOT NULL,
  category_id INTEGER REFERENCES categories (id) ON DELETE SET NULL,
  UNIQUE (quiz_id, code)
);

CREATE TABLE IF NOT EXISTS quiz_questions (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id  INTEGER NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
  text     TEXT NOT NULL,
  position INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_answers (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  question_id  INTEGER NOT NULL REFERENCES quiz_questions (id) ON DELETE CASCADE,
  text         TEXT NOT NULL,
  outcome_code TEXT NOT NULL DEFAULT '',
  points       INTEGER NOT NULL DEFAULT 0,
  position     INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS quiz_results (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  quiz_id    INTEGER NOT NULL REFERENCES quizzes (id) ON DELETE CASCADE,
  outcome_id INTEGER NOT NULL REFERENCES quiz_outcomes (id) ON DELETE CASCADE,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  score      INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

-- ───────────── Особистий кабінет ─────────────
CREATE TABLE IF NOT EXISTS saved_articles (
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  article_id INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (user_id, article_id)
);

CREATE TABLE IF NOT EXISTS collections (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id     INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_public   INTEGER NOT NULL DEFAULT 0,
  share_code  TEXT NOT NULL UNIQUE,
  created_at  TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS collection_items (
  collection_id INTEGER NOT NULL REFERENCES collections (id) ON DELETE CASCADE,
  article_id    INTEGER NOT NULL REFERENCES articles (id) ON DELETE CASCADE,
  added_at      TEXT NOT NULL,
  PRIMARY KEY (collection_id, article_id)
);

-- ───────────── Підписки та оплата ─────────────
CREATE TABLE IF NOT EXISTS plans (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT NOT NULL UNIQUE,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price       INTEGER NOT NULL CHECK (price >= 0),
  period_days INTEGER NOT NULL CHECK (period_days > 0),
  is_active   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS subscriptions (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  plan_id    INTEGER NOT NULL REFERENCES plans (id),
  status     TEXT NOT NULL CHECK (status IN ('active', 'cancelled', 'expired')),
  started_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  is_reminded INTEGER NOT NULL DEFAULT 0    -- чи надіслано нагадування про завершення
);
CREATE INDEX IF NOT EXISTS idx_subscriptions_user ON subscriptions (user_id, expires_at DESC);

CREATE TABLE IF NOT EXISTS payments (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id         INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  subscription_id INTEGER REFERENCES subscriptions (id) ON DELETE SET NULL,
  plan_id         INTEGER NOT NULL REFERENCES plans (id),
  amount          INTEGER NOT NULL,
  status          TEXT NOT NULL CHECK (status IN ('succeeded', 'declined')),
  reference       TEXT NOT NULL,
  created_at      TEXT NOT NULL
);

-- ───────────── Партнерська програма ─────────────
CREATE TABLE IF NOT EXISTS partners (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  website     TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS campaigns (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  partner_id  INTEGER NOT NULL REFERENCES partners (id) ON DELETE CASCADE,
  category_id INTEGER REFERENCES categories (id) ON DELETE SET NULL, -- NULL = усі рубрики
  title       TEXT NOT NULL,
  text        TEXT NOT NULL,
  image_url   TEXT NOT NULL,
  link_url    TEXT NOT NULL,
  is_active   INTEGER NOT NULL DEFAULT 1,
  starts_at   TEXT NOT NULL,
  ends_at     TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS ad_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
  kind        TEXT NOT NULL CHECK (kind IN ('impression', 'click')),
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ad_events ON ad_events (campaign_id, kind);

CREATE TABLE IF NOT EXISTS offers (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  partner_id   INTEGER NOT NULL REFERENCES partners (id) ON DELETE CASCADE,
  title        TEXT NOT NULL,
  description  TEXT NOT NULL,
  promo_code   TEXT NOT NULL,
  valid_until  TEXT NOT NULL,
  published_at TEXT                           -- NULL = ще чернетка
);

-- ───────────── Сповіщення ─────────────
CREATE TABLE IF NOT EXISTS notifications (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id    INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  topic      TEXT NOT NULL CHECK (topic IN ('issue', 'exclusive', 'offer', 'subscription')),
  title      TEXT NOT NULL,
  body       TEXT NOT NULL,
  link       TEXT NOT NULL,
  is_read    INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id, created_at DESC);

-- Листи не надсилаються назовні: вони складаються сюди, і їх видно в адмін-панелі.
CREATE TABLE IF NOT EXISTS email_outbox (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient  TEXT NOT NULL,
  subject    TEXT NOT NULL,
  body       TEXT NOT NULL,
  created_at TEXT NOT NULL
);
