<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Enums\Role;
use App\Models\User;

final class UserRepository extends BaseRepository
{
    public function find(int $id): ?User
    {
        $row = $this->row('SELECT * FROM users WHERE id = ?', [$id]);
        return $row ? User::fromRow($row) : null;
    }

    public function findByLogin(string $login): ?User
    {
        $column = str_contains($login, '@') ? 'email' : 'username';
        $row = $this->row("SELECT * FROM users WHERE {$column} = ?", [$login]);
        return $row ? User::fromRow($row) : null;
    }

    public function usernameTaken(string $username): bool
    {
        return (bool) $this->value('SELECT 1 FROM users WHERE username = ?', [$username]);
    }

    public function emailTaken(string $email): bool
    {
        return (bool) $this->value('SELECT 1 FROM users WHERE email = ?', [$email]);
    }

    public function findByUsernames(array $usernames): array
    {
        if (!$usernames) return [];
        $rows = $this->rows('SELECT * FROM users WHERE username IN (' . self::placeholders($usernames) . ')', array_values($usernames));
        return array_map(fn (array $r) => User::fromRow($r), $rows);
    }

    public function all(): array
    {
        return array_map(fn (array $r) => User::fromRow($r), $this->rows('SELECT * FROM users ORDER BY created_at'));
    }

    public function create(string $name, string $username, string $email, string $passwordHash, string $color): int
    {
        $this->run(
            'INSERT INTO users (name, username, email, password_hash, color, created_at) VALUES (?, ?, ?, ?, ?, UTC_TIMESTAMP())',
            [$name, $username, $email, $passwordHash, $color]
        );
        return $this->lastId();
    }

    public function updateProfile(int $id, string $name, string $bio, string $location, string $website, string $color): void
    {
        $this->run(
            'UPDATE users SET name = ?, bio = ?, location = ?, website = ?, color = ? WHERE id = ?',
            [$name, $bio, $location, $website, $color, $id]
        );
    }

    public function setAvatar(int $id, ?string $path): void
    {
        $this->run('UPDATE users SET avatar_path = ? WHERE id = ?', [$path, $id]);
    }

    public function setPinnedPost(int $id, ?int $postId): void
    {
        $this->run('UPDATE users SET pinned_post_id = ? WHERE id = ?', [$postId, $id]);
    }

    public function setRole(int $id, Role $role): void
    {
        $this->run('UPDATE users SET role = ? WHERE id = ?', [$role->value, $id]);
    }

    public function setSuspended(int $id, bool $suspended): void
    {
        $this->run('UPDATE users SET suspended = ? WHERE id = ?', [(int) $suspended, $id]);
    }

    public function withActivity(): array
    {
        $rows = $this->rows(
            'SELECT u.*,
                    (SELECT COUNT(*) FROM posts p WHERE p.author_id = u.id) AS post_count,
                    (SELECT COUNT(*) FROM follows f WHERE f.target_id = u.id) AS follower_count
             FROM users u
             ORDER BY FIELD(u.role, \'admin\', \'moderator\', \'user\'), u.created_at DESC'
        );
        return array_map(fn (array $r) => User::fromRow($r)->toArray() + [
            'email' => $r['email'],
            'postCount' => (int) $r['post_count'],
            'followerCount' => (int) $r['follower_count'],
        ], $rows);
    }

    public function stats(): array
    {
        $row = $this->row(
            "SELECT (SELECT COUNT(*) FROM users) AS users,
                    (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
                    (SELECT COUNT(*) FROM users WHERE role = 'moderator') AS moderators,
                    (SELECT COUNT(*) FROM users WHERE suspended = 1) AS suspended,
                    (SELECT COUNT(*) FROM posts) AS posts,
                    (SELECT COUNT(*) FROM posts WHERE created_at >= UTC_TIMESTAMP() - INTERVAL 1 DAY) AS posts_today,
                    (SELECT COUNT(*) FROM post_likes) AS likes,
                    (SELECT COUNT(*) FROM media) AS uploads"
        );
        return [
            'users' => (int) $row['users'],
            'admins' => (int) $row['admins'],
            'moderators' => (int) $row['moderators'],
            'suspended' => (int) $row['suspended'],
            'posts' => (int) $row['posts'],
            'postsToday' => (int) $row['posts_today'],
            'likes' => (int) $row['likes'],
            'uploads' => (int) $row['uploads'],
        ];
    }

    public function updatePassword(int $id, string $passwordHash): void
    {
        $this->run('UPDATE users SET password_hash = ? WHERE id = ?', [$passwordHash, $id]);
    }

    public function uploadedFiles(int $id): array
    {
        $files = $this->run('SELECT image_path FROM posts WHERE author_id = ? AND image_path IS NOT NULL', [$id])->fetchAll(\PDO::FETCH_COLUMN);
        $avatar = $this->value('SELECT avatar_path FROM users WHERE id = ?', [$id]);
        if ($avatar) {
            $files[] = $avatar;
        }
        return $files;
    }

    public function delete(int $id): void
    {
        $this->run('UPDATE users SET pinned_post_id = NULL WHERE id = ?', [$id]);
        $this->run('DELETE FROM users WHERE id = ?', [$id]);
    }
}
