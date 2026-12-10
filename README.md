<div align="center">

<img src="assets/images/logo.svg" width="110" alt="Baqollak Eh logo">

# بقولك ايه · Ba'ollak Eh

**A microblogging web application inspired by Twitter — say what's on your mind in 280 characters.**

*"Ba'ollak Eh" is Egyptian Arabic for "hey, listen…"*

![PHP](https://img.shields.io/badge/PHP-8.1+-777BB4?style=for-the-badge&logo=php&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?style=for-the-badge&logo=mysql&logoColor=white)
![JavaScript](https://img.shields.io/badge/JavaScript-ES2022-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black)
![HTML5](https://img.shields.io/badge/HTML5-E34F26?style=for-the-badge&logo=html5&logoColor=white)
![CSS3](https://img.shields.io/badge/CSS3-1572B6?style=for-the-badge&logo=css3&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-installable-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

<img src="docs/screenshots/02-home.png" width="900" alt="Home timeline">

</div>

---

## Table of contents

1. [Overview](#overview)
2. [Course requirements](#course-requirements)
3. [Screenshots](#screenshots)
4. [Features](#features)
5. [Tech stack](#tech-stack)
6. [Architecture](#architecture)
7. [Project structure](#project-structure)
8. [Object-oriented design](#object-oriented-design)
9. [Database](#database)
10. [REST API](#rest-api)
11. [Getting started](#getting-started)
12. [Deploy to Vercel](#deploy-to-vercel)
13. [Configuration](#configuration)
14. [Security](#security)
15. [Testing](#testing)
16. [Troubleshooting](#troubleshooting)

---

## Overview

**Ba'ollak Eh** is a full-stack microblogging platform. Registered users publish short posts (up to 280 characters), follow each other, and interact through likes, reposts, quote posts and replies. Every interaction has a counter, and each post has its own page that breaks those counters down.

Posts are public by default, but an author can restrict any post to **followers only**. Users can **mute** accounts they don't want to see, **block** accounts from viewing their posts, and **remove** people from their followers. Visitors without an account can browse public posts in read-only mode.

The front end is a responsive **Progressive Web App** written in vanilla JavaScript. It talks to a **REST API written in object-oriented PHP**, which stores everything in **MySQL**. The timeline refreshes automatically every few seconds, so new posts, likes and notifications from other people appear without reloading the page.

---

## Course requirements

How the project covers each item of the *Web Engineering & Development (SW302)* grading sheet. The full write-up is in the project documentation ([docs/Baqollak-Eh-Documentation.pdf](docs/Baqollak-Eh-Documentation.pdf)).

| Criterion | Marks | Where it is implemented |
|---|---|---|
| Authentication | 2 | Sign-up, login (username or email), logout, change password — `AuthService`, bcrypt hashes, DB-stored sessions, CSRF tokens, brute-force lock |
| Authorization & role management | 2 | Three roles (`user`, `moderator`, `admin`) in the `Role` enum, five `Permission`s, permission-guarded routes in `routes.php`, `AuthorizationService`, admin **Dashboard** to change roles, suspend, restore and delete accounts |
| MVC design pattern | 2 | **Model**: `app/Models` + `app/Repositories` · **View**: `assets/js/views` + `components` · **Controller**: `app/Controllers`, dispatched by the front controller `api/index.php` and `Router` |
| Singleton design pattern | 2 | `App\Core\Database` — private constructor, `getInstance()`, private `__clone()`, `__wakeup()` throws; one PDO connection per request |
| CRUD operations | 4 | Posts: create / read / **update (edit post)** / delete · Profiles: create (sign-up) / read / update / delete account · Admin: update roles and status, delete users |
| Upload files | 1 | Profile photos sent as `multipart/form-data` (`$_FILES`), post images as encoded files — validated with `getimagesizefromstring()` and size limits |
| Ajax requests | 4 | Every action uses `fetch()` without reloading the page; the timeline refreshes every 6 s with ETag / `304` |
| User interface (usability) | 3 | Responsive PWA (phone → desktop), light/dark themes, toasts, confirmation dialogs, bottom-sheet menus, keyboard shortcuts, accessible labels |

---

## Screenshots

### Sign in
<img src="docs/screenshots/01-login.png" width="900" alt="Login page">

### Post page — counters for reposts, quotes, likes and replies
<img src="docs/screenshots/03-post.png" width="900" alt="Post page">

### Profile — pinned post, followers-only posts and tabs
<img src="docs/screenshots/04-profile.png" width="900" alt="Profile page">

<table>
  <tr>
    <td width="50%"><b>Explore — trends and people</b><br><img src="docs/screenshots/05-explore.png" alt="Explore page"></td>
    <td width="50%"><b>Notifications</b><br><img src="docs/screenshots/06-notifications.png" alt="Notifications page"></td>
  </tr>
  <tr>
    <td width="50%"><b>Composer with a poll</b><br><img src="docs/screenshots/07-compose-poll.png" alt="Composer with poll"></td>
    <td width="50%"><b>Settings — profile, theme, muted and blocked accounts</b><br><img src="docs/screenshots/08-settings.png" alt="Settings page"></td>
  </tr>
</table>

### Admin dashboard — statistics, accounts and roles
<img src="docs/screenshots/17-admin-users.png" width="900" alt="Admin dashboard">

<table>
  <tr>
    <td width="50%"><b>Moderation — latest posts</b><br><img src="docs/screenshots/18-admin-posts.png" alt="Admin posts tab"></td>
    <td width="50%"><b>Roles and permissions matrix</b><br><img src="docs/screenshots/19-admin-roles.png" alt="Roles tab"></td>
  </tr>
  <tr>
    <td width="50%"><b>Editing a post</b><br><img src="docs/screenshots/15-edit-post.png" alt="Edit post dialog"></td>
    <td width="50%"><b>Moderator menu on someone else's post</b><br><img src="docs/screenshots/22-moderator-menu.png" alt="Moderator menu"></td>
  </tr>
</table>

### Dark mode
<img src="docs/screenshots/09-home-dark.png" width="900" alt="Dark mode">

### Mobile
<p>
  <img src="docs/screenshots/10-mobile-home.png" width="260" alt="Mobile home">
  &nbsp;
  <img src="docs/screenshots/11-mobile-profile.png" width="260" alt="Mobile profile">
  &nbsp;
  <img src="docs/screenshots/12-mobile-post.png" width="260" alt="Mobile post page">
</p>

### Tablet
<img src="docs/screenshots/13-tablet-home.png" width="420" alt="Tablet home">

---

## Features

### Core requirements

| Requirement | Implementation |
|---|---|
| Registered users can post | Posts of up to **280 characters** (Unicode-aware), validated on the server |
| Like | Toggle like; the author gets a notification |
| Repost (retweet) | Toggle repost; reposts appear in timelines with a "reposted" label |
| Quote post | A repost with a comment — the original post is embedded inside the new one |
| Reply | Replies with a full parent thread on the post page |
| Counters next to buttons | Replies, reposts (+ quotes) and likes on every post |
| Counters on the post page | Separate counts for **Reposts**, **Quotes**, **Likes** and **Replies**, each with its own list |
| Unregistered users read public posts only | Guests browse timelines, posts, profiles and search; every action asks them to sign in |
| Public by default, followers-only option | Audience selector in the composer; the **server** never sends followers-only posts to non-followers; they can't be reposted or quoted |
| Follow / followers | Follow and unfollow, followers and following lists on every profile |
| Mute | Hides a user's posts and reposts from your timelines — they are not notified |
| Block | Blocked users can't see your posts, follow you or interact with you; existing follows are removed both ways |
| Remove a follower | Remove someone from your followers without blocking them |

### Roles, moderation and editing

| Feature | Details |
|---|---|
| **Roles** | Every account is a **User**, **Moderator** or **Admin**. Staff get a badge next to their name. |
| **Admin dashboard** | `#/admin` — live statistics, every account with its email, role, posts, followers and status, the latest posts, and a roles/permissions matrix |
| **Moderators** | Open the dashboard, remove any post, suspend and restore regular users |
| **Admins** | Everything moderators can do, plus change roles and delete accounts |
| **Suspension** | A suspended account is signed out at once, can't log in, and its posts are hidden until it is restored |
| **Edit post** | Authors can edit the text of their posts; edited posts show an *edited* label and the edit time |

### Extra features

- **Live updates** — the app syncs with the server every few seconds and when the tab becomes active
- **Timelines** — *For you* (everyone) and *Following*
- **Hashtags, mentions and links** — clickable `#tags`, `@mentions` and URLs
- **Trends** — the most used hashtags of the last 7 days
- **Search** — posts and people
- **Notifications** — likes, reposts, replies, quotes, follows and mentions, with an unread badge
- **Polls** — 2 to 4 choices, open for 24 hours, one vote per user
- **Images** — attach an image to a post; images are resized in the browser before upload
- **Bookmarks** — private saved posts
- **Pinned post** — pin one of your posts to the top of your profile
- **Delete post** — replies and quotes of a deleted post stay, marked as "deleted"
- **Profile** — name, bio, location, website, photo and a personal "vibe colour"
- **Account** — change your password, or delete your account and everything in it
- **Light / dark / system theme**
- **Installable PWA** — works like an app on phones and desktops, with an offline app shell
- **Feels like an app on phones** — bottom tab bar, floating compose button, full-screen composer, bottom-sheet menus, safe areas for notches, no zoom-on-tap

---

## Tech stack

| Layer | Technology |
|---|---|
| Back end | PHP 8.1+ (object-oriented, no framework) |
| Database | MySQL 8 / MariaDB 10.4+ through PDO with prepared statements |
| API | JSON REST API with a small custom router |
| Front end | Vanilla JavaScript (ES modules), HTML5, CSS3 — no framework |
| App shell | Progressive Web App (manifest + service worker) |
| Auth | PHP sessions, `password_hash` (bcrypt), CSRF tokens, role-based access control |

---

## Architecture

```mermaid
flowchart LR
    Browser["Browser PWA<br/>(HTML · CSS · JS)"] -->|"JSON over HTTP<br/>+ CSRF token"| API["api/index.php<br/>(front controller)"]
    subgraph PHP back end
        API --> Router
        Router --> Controllers
        Controllers --> Services["Services<br/>(business rules)"]
        Services --> Repositories["Repositories<br/>(SQL via PDO)"]
        Repositories --> Models
    end
    Repositories --> DB[("MySQL")]
```

1. Every request goes to **`api/index.php`**, which loads the app and hands the request to the **Router**.
2. The **Router** matches the URL, checks the CSRF token for write requests, checks the route's required **permission** (for admin routes), and calls a **Controller**.
3. **Controllers** read the input and call **Services**.
4. **Services** hold the business rules — who can see a post, who can follow whom, poll rules, notifications.
5. **Repositories** are the only classes that write SQL, and they turn database rows into **Models**. They all share one PDO connection from the **`Database` singleton**.
6. Every write returns the fresh state, so the UI updates immediately.

---

## Project structure

```
baqollak-php/
├── index.html                    App shell (single-page app)
├── manifest.webmanifest          PWA manifest (name, icons, colours)
├── sw.js                         Service worker (offline app shell)
├── router.php                    Router for PHP's built-in dev server
├── .htaccess                     Apache rules: security headers, blocked folders
├── package.json                  Test scripts (no dependencies)
│
├── api/
│   └── index.php                 API entry point (front controller)
│
├── app/                          PHP back end — blocked from the web
│   ├── bootstrap.php             Autoloader and startup
│   ├── config.php                Settings (read from environment variables)
│   ├── routes.php                Every API route in one place
│   ├── Core/                     App, Database, Router, Request, Response, FileResponse,
│   │                             Session, DbSessionHandler, HttpException, Installer, DemoSeeder
│   ├── Contracts/                Arrayable, Notifiable (interfaces)
│   ├── Enums/                    Audience, NotificationType, Role, Permission
│   ├── Models/                   BaseModel, User, Post, Poll, PollOption, Notification,
│   │                             PostInteraction → PostLike, Repost, Bookmark
│   │                             UserRelation → Follow, Block, Mute
│   ├── Repositories/             BaseRepository, UserRepository, PostRepository,
│   │                             InteractionRepository, RelationRepository,
│   │                             PollRepository, NotificationRepository, LoginAttemptRepository,
│   │                             MediaRepository
│   ├── Services/                 AuthService, AuthorizationService, AdminService, PostService,
│   │                             InteractionService, RelationService, PrivacyService,
│   │                             ProfileService, NotificationService, UploadService,
│   │                             StateService, LoginThrottle
│   └── Controllers/              BaseController, StateController, AuthController, AccountController,
│                                 PostController, UserController, NotificationController,
│                                 MediaController, AdminController
│
├── assets/
│   ├── css/
│   │   ├── base.css              Design tokens (colours, fonts), reset, buttons
│   │   ├── layout.css            Three-column shell, navigation, headers, tabs
│   │   ├── components.css        Avatars, composer, post cards, polls, modals, toasts
│   │   ├── pages.css             Profile, explore, notifications, settings, auth
│   │   └── responsive.css        Tablet and mobile (app-like) layouts
│   ├── js/
│   │   ├── main.js               Entry point — starts everything
│   │   ├── theme-init.js         Applies light/dark before the first paint
│   │   ├── core/                 api.js (talks to the PHP API), router.js, theme.js, pwa.js
│   │   ├── lib/                  ui.js (helpers), icons.js (SVG icons + logo)
│   │   ├── components/           shell, post-card, composer, user-row, common
│   │   ├── views/                auth, home, explore, notifications, bookmarks,
│   │   │                         profile, post, settings, admin
│   │   └── actions/              actions.js (what each button does), events.js (listeners)
│   ├── images/                   Logo (SVG)
│   └── icons/                    App icons (PNG) for phones and desktops
│
├── database/
│   └── schema.sql                MySQL schema (13 tables)
├── uploads/                      Uploaded images — scripts can't run here
├── tests/
│   ├── api.test.mjs              57 back-end tests (real HTTP requests)
│   ├── e2e.test.mjs              20 browser tests (5 screen sizes, real clicks)
│   └── helpers/                  API client and headless-browser driver
└── docs/
    └── screenshots/              Images used in this README
```

---

## Object-oriented design

```mermaid
classDiagram
    class Arrayable {
        <<interface>>
        +toArray() array
    }
    class Notifiable {
        <<interface>>
        +notificationType() NotificationType
    }
    class BaseModel {
        <<abstract>>
        #int id
        #int createdAt
        +fromRow(row)* static
    }
    class PostInteraction {
        <<abstract>>
        #int userId
        #int postId
        +table()* string
    }
    class UserRelation {
        <<abstract>>
        #int userId
        #int targetId
        +table()* string
    }
    Arrayable <|.. BaseModel
    Notifiable <|.. PostInteraction
    Notifiable <|.. UserRelation
    BaseModel <|-- User
    BaseModel <|-- Post
    BaseModel <|-- Poll
    BaseModel <|-- PollOption
    BaseModel <|-- Notification
    BaseModel <|-- PostInteraction
    BaseModel <|-- UserRelation
    PostInteraction <|-- PostLike
    PostInteraction <|-- Repost
    PostInteraction <|-- Bookmark
    UserRelation <|-- Follow
    UserRelation <|-- Block
    UserRelation <|-- Mute
    Post o-- Poll
    Poll *-- PollOption
```

| Principle | Where it is applied |
|---|---|
| **Encapsulation** | All model properties are `private`/`protected` with getters. The password hash never leaves `User` — only `verifyPassword()` uses it. |
| **Inheritance** | `BaseModel` gives every model an `id` and `createdAt`. `PostInteraction` is the parent of `PostLike`, `Repost` and `Bookmark`; `UserRelation` is the parent of `Follow`, `Block` and `Mute`. `BaseRepository` and `BaseController` share common logic. |
| **Polymorphism** | One `InteractionRepository` works with any `PostInteraction` subclass, and one `RelationRepository` with any `UserRelation` subclass — each subclass supplies its own `table()`. `notificationType()` returns a different notification per class (likes notify, bookmarks don't). |
| **Abstraction** | Abstract classes (`BaseModel`, `PostInteraction`, `UserRelation`, `BaseRepository`, `BaseController`) and interfaces (`Arrayable`, `Notifiable`) define what each part must do. |
| **Enums** | `Audience`, `NotificationType`, `Role` and `Permission` are PHP 8.1 backed enums with behaviour (`label()`, `message()`, `permissions()`, `can()`). |
| **Singleton** | `Database` has a private constructor, a static `getInstance()`, a private `__clone()` and a `__wakeup()` that throws, so the whole request shares exactly one PDO connection. |

---

## Database

```mermaid
erDiagram
    USERS ||--o{ POSTS : writes
    USERS ||--o| POSTS : pins
    POSTS ||--o{ POSTS : "reply to"
    POSTS ||--o{ POSTS : "quote of"
    POSTS ||--o| POLLS : has
    POLLS ||--|{ POLL_OPTIONS : has
    POLL_OPTIONS ||--o{ POLL_VOTES : receives
    USERS ||--o{ POLL_VOTES : casts
    USERS ||--o{ POST_LIKES : gives
    POSTS ||--o{ POST_LIKES : receives
    USERS ||--o{ REPOSTS : makes
    POSTS ||--o{ REPOSTS : receives
    USERS ||--o{ BOOKMARKS : saves
    POSTS ||--o{ BOOKMARKS : "saved in"
    USERS ||--o{ FOLLOWS : "follows / followed"
    USERS ||--o{ BLOCKS : "blocks / blocked"
    USERS ||--o{ MUTES : "mutes / muted"
    USERS ||--o{ NOTIFICATIONS : receives
```

| Table | Purpose | Key constraints |
|---|---|---|
| `users` | Accounts, profiles, `role` (`user` / `moderator` / `admin`) and `suspended` flag | unique `username`, unique `email` |
| `posts` | Posts, replies and quotes, with `edited_at` | `reply_to_id` / `quote_of_id` → `ON DELETE SET NULL` |
| `polls`, `poll_options`, `poll_votes` | Polls | one vote per user per poll — `UNIQUE (user_id, poll_id)` |
| `post_likes`, `reposts`, `bookmarks` | Interactions | `UNIQUE (user_id, post_id)` |
| `follows`, `blocks`, `mutes` | Relations between users | `UNIQUE (user_id, target_id)` |
| `notifications` | Activity feed | indexed by recipient and date |

Databases created by an older version are upgraded automatically: the installer adds the `role`, `suspended` and `edited_at` columns when they are missing. Counters are never stored — they are calculated from the interaction tables, so they can't drift out of sync. All tables use `utf8mb4`, so Arabic text and emoji work everywhere. Three support tables complete the schema: `login_attempts` (brute-force protection), `sessions` (logins are stored in MySQL, so they work across servers) and `media` (uploaded images are stored in MySQL and served from `/media/{key}` with long-lived caching). The full schema is in [`database/schema.sql`](database/schema.sql).

---

## REST API

All endpoints live under `api/index.php?r=<route>` and return JSON. Write requests (`POST`) require the `X-CSRF-Token` header and return the updated state.

| Method | Route | Description | Access |
|---|---|---|---|
| GET | `/state` | Users, visible posts, notifications and private lists for the current viewer | Everyone |
| POST | `/auth/signup` | Create an account (`name`, `handle`, `email`, `password`) | Guests |
| POST | `/auth/login` | Log in with username or email | Guests |
| POST | `/auth/logout` | Log out | Signed in |
| POST | `/account/password` | Change password (`current`, `password`) | Signed in |
| POST | `/account/delete` | Delete the account (`password`) | Signed in |
| POST | `/posts` | Create a post, reply, quote, poll or image post | Signed in |
| POST | `/posts/{id}/like` · `/repost` · `/bookmark` | Toggle an interaction | Signed in |
| POST | `/posts/{id}/vote` | Vote in a poll (`option`) | Signed in |
| POST | `/posts/{id}/pin` | Pin / unpin on your profile | Author |
| POST | `/posts/{id}/update` | Edit the text of a post (`text`) | Author |
| POST | `/posts/{id}/delete` | Delete a post | Author, moderator, admin |
| POST | `/users/{id}/follow` · `/unfollow` | Follow or unfollow | Signed in |
| POST | `/users/{id}/remove-follower` | Remove a follower | Signed in |
| POST | `/users/{id}/block` · `/unblock` | Block or unblock | Signed in |
| POST | `/users/{id}/mute` · `/unmute` | Mute or unmute | Signed in |
| POST | `/profile` | Update name, bio, location, website, colour or photo | Signed in |
| POST | `/profile/avatar` | Upload a profile photo (`multipart/form-data`, field `avatar`) | Signed in |
| POST | `/notifications/read` | Mark all notifications as read | Signed in |
| GET | `/admin/overview` | Statistics, all accounts (with emails) and the latest posts | Moderator, admin |
| POST | `/admin/users/{id}/suspend` · `/unsuspend` | Suspend or restore an account | Moderator, admin |
| POST | `/admin/users/{id}/role` | Change a role (`role`: `user`, `moderator`, `admin`) | Admin |
| POST | `/admin/users/{id}/delete` | Delete an account | Admin |

Staff can only manage accounts with a **lower** role than their own, and never their own account.

---

## Getting started

### Requirements

| Tool | Version |
|---|---|
| PHP | 8.1 or newer, with `pdo_mysql` and `mbstring` |
| MySQL | 8.x (or MariaDB 10.4+) |
| Web server | Apache (XAMPP) or PHP's built-in server |

The easiest way on Windows is **[XAMPP](https://www.apachefriends.org/)**, which includes Apache, PHP, MySQL and phpMyAdmin.

### Run with XAMPP

1. Install XAMPP and open the **XAMPP Control Panel**.
2. Click **Start** next to **Apache** and **MySQL**.
3. Copy the project folder into `C:\xampp\htdocs\` and name it `baqollak`:
   ```
   C:\xampp\htdocs\baqollak\index.html
   ```
4. Open **http://localhost/baqollak**

That's it. On the first request the app **creates the `baqollak` database, all tables and demo data automatically** — no need to import anything. XAMPP's default MySQL user is `root` with an empty password, which is what the project uses by default.

To see the data, open **http://localhost/phpmyadmin** and select the `baqollak` database.

### Run with PHP's built-in server

```bash
cd baqollak-php
php -S localhost:8000 router.php
```

Then open **http://localhost:8000** (MySQL must be running).

### Demo accounts

All demo accounts use the password **`123456`**.

| Username | Role | Description |
|---|---|---|
| `baqollak` | **Admin** | Official verified account — full dashboard access |
| `kareem_dev` | **Moderator** | Developer — can remove posts and suspend users |
| `nour_draws` | User | Illustrator — has a followers-only post |
| `salma_eats` | User | Food lover — has a poll |
| `hamada_fc` | User | Football fan |
| `mariam_reads` | User | Book lover |

---

## Deploy to Vercel

The app runs on Vercel with the community [`vercel-php`](https://github.com/vercel-community/php) runtime and any hosted MySQL (for example the free plan on [Aiven](https://aiven.io)). Sessions and images are stored in MySQL, so nothing depends on the server's disk.

1. **Create the database** — on Aiven: *Create service → MySQL → Free plan*. When it is *Running*, copy the host, port, user and password from the *Overview* page and download the **CA certificate**.
2. **Import the repository** — on [vercel.com](https://vercel.com): *Add New → Project → Import* `baqollak-php`. Leave *Framework Preset* on **Other**; there is no build step.
3. **Add environment variables** (*Settings → Environment Variables*):

   | Variable | Example |
   |---|---|
   | `DB_HOST` | `mysql-xxxx.aivencloud.com` |
   | `DB_PORT` | `12345` |
   | `DB_NAME` | `defaultdb` |
   | `DB_USER` | `avnadmin` |
   | `DB_PASS` | *(from Aiven)* |
   | `DB_SSL_CA` | the full contents of `ca.pem` |

4. **Deploy.** The first request creates the tables and the demo accounts automatically.

**Easier option — TiDB Cloud (MySQL-compatible).** In the Vercel project open *Storage → Marketplace → TiDB Cloud* and create a free cluster. The integration adds `TIDB_HOST`, `TIDB_PORT`, `TIDB_USER`, `TIDB_PASSWORD` and `TIDB_DATABASE` to the project by itself; the app reads them and connects over TLS with no extra variables. Redeploy once after connecting. You can also set a single `DATABASE_URL` (for example `mysql://user:password@host:4000/test`) instead of the separate `DB_*` variables.

[`vercel.json`](vercel.json) routes everything except `api/index.php` to static files, adds the security headers and blocks `app/`, `database/` and dotfiles. [`.vercelignore`](.vercelignore) keeps tests and docs out of the deployment.

---

## Configuration

Settings live in [`app/config.php`](app/config.php). On a server they are read from environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASS`, `DB_SSL_CA`, `SEED_DEMO_DATA`, `TRUST_PROXY`); locally the XAMPP defaults below are used:

| Setting | Default | Description |
|---|---|---|
| `db.host` / `db.port` | `127.0.0.1` / `3306` | MySQL server |
| `db.name` | `baqollak` | Database name (created automatically) |
| `db.user` / `db.pass` | `root` / *(empty)* | MySQL credentials (XAMPP defaults) |
| `auto_install` | `true` | Create the database and tables on first run |
| `seed_demo_data` | `true` | Fill an empty database with demo users and posts |
| `db.ssl_ca` | *(none)* | CA certificate (PEM text or file path) — turns on TLS for hosted MySQL |
| `behind_proxy` | `true` on Vercel | Trust `X-Forwarded-For` / `X-Forwarded-Proto` for the client IP and secure cookies |
| `max_image_bytes` | `2 MB` | Maximum uploaded image size |

To use different credentials without editing the main file, create `app/config.local.php` (ignored by Git):

```php
<?php
return [
    'db' => ['user' => 'root', 'pass' => 'your-password'],
];
```

To create the tables manually instead, import [`database/schema.sql`](database/schema.sql) in phpMyAdmin and set `auto_install` to `false`.

---

## Security

- **Passwords** are hashed with `password_hash()` (bcrypt) — plain passwords are never stored.
- **SQL injection** — every query uses PDO prepared statements.
- **CSRF** — every write request must carry the session's CSRF token.
- **XSS** — all user text is escaped in the browser before hashtags, mentions and links are turned into links.
- **Sessions** — stored in MySQL; `HttpOnly` + `SameSite=Lax` cookies (`Secure` over HTTPS), and the session ID is regenerated on login.
- **Brute-force protection** — after 5 wrong passwords for the same account from the same device, login is paused for 15 minutes.
- **Security headers** — Content-Security-Policy, `X-Frame-Options`, `X-Content-Type-Options` and `Referrer-Policy` (in `.htaccess` and `router.php`).
- **Efficient live updates** — `/state` uses ETags, so when nothing changed the server answers `304` with an empty body.
- **Authorisation on the server** — followers-only posts, blocks, ownership (edit/delete/pin), one vote per poll and "no reposting followers-only posts" are all enforced in the PHP services, not only in the UI.
- **Role-based access control** — admin routes declare the permission they need in `routes.php`; the router refuses the request (`401`/`403`) before the controller runs, and `AuthorizationService` adds the "lower role only, never yourself" rule.
- **Uploads** — images are decoded and verified with `getimagesizefromstring()`, size-limited, and stored in MySQL under a random 128-bit key — nothing user-supplied is ever written to disk.
- **Private folders** — `app/`, `database/` and `tests/` are blocked from the web (`.htaccess` on Apache, `router.php` on the built-in server, `vercel.json` on Vercel).

---

## Testing

The project ships with two automated test suites that use only Node.js (20+) — nothing to install.

| Suite | What it checks | Count |
|---|---|---|
| `tests/api.test.mjs` | Every API endpoint with real accounts: sign-up/login rules, posting limits, likes, reposts, quotes, replies, counters, notifications, followers-only visibility, follow/mute/block/remove-follower, polls, uploads (JSON and multipart), profile, password change, account deletion, post editing, roles and permissions, suspension, moderation, CSRF, brute-force lock, SQL-injection attempts, ETag/304, private files | 57 |
| `tests/e2e.test.mjs` | A real headless Chrome/Edge: every page on 5 screen sizes (360 → 1920 px) as guest and signed in — no sideways scrolling, no JavaScript errors, no inputs that trigger iPhone zoom — plus login, posting, liking, bottom-sheet menus, full-screen composer, dark mode, editing a post, the admin dashboard on every screen size, sign-up and account deletion through the UI | 20 |

Start the app (MySQL + PHP) and run:

```bash
BASE_URL=http://localhost:8000/ npm test          # both suites
BASE_URL=http://localhost:8000/ npm run test:api  # back end only
BASE_URL=http://localhost:8000/ npm run test:e2e  # browser only
```

On Windows PowerShell use `$env:BASE_URL="http://localhost/baqollak/"; npm test`. Set `BROWSER_PATH` if Chrome/Edge is installed in an unusual place.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "Could not connect to the database" | Start **MySQL** in XAMPP, or check `db.user` / `db.pass` in `app/config.php` |
| Blank page or 404 | Make sure the URL matches the folder name in `htdocs` (e.g. `http://localhost/baqollak`) |
| Images don't upload | Make sure the `uploads/` folder is writable |
| `could not find driver` | Enable `extension=pdo_mysql` in `php.ini` (enabled by default in XAMPP) |
| Port 80 is busy (Apache won't start) | Close Skype/IIS, or change Apache's port in XAMPP → Config → `httpd.conf` |
| Start over with fresh demo data | Drop the `baqollak` database in phpMyAdmin and reload the page |
