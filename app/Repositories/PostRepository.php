<?php

declare(strict_types=1);

namespace App\Repositories;

use App\Enums\Audience;
use App\Models\Post;

final class PostRepository extends BaseRepository
{
    public function find(int $id): ?Post
    {
        $row = $this->row('SELECT * FROM posts WHERE id = ?', [$id]);
        return $row ? Post::fromRow($row) : null;
    }

    public function visibleTo(int $viewerId, int $limit = 500): array
    {
        $sql = 'SELECT p.* FROM posts p
                WHERE (p.audience = \'public\'
                       OR p.author_id = :viewer1
                       OR EXISTS (SELECT 1 FROM follows f WHERE f.user_id = :viewer2 AND f.target_id = p.author_id))
                  AND NOT EXISTS (SELECT 1 FROM blocks b
                                  WHERE (b.user_id = p.author_id AND b.target_id = :viewer3)
                                     OR (b.user_id = :viewer4 AND b.target_id = p.author_id))
                  AND NOT EXISTS (SELECT 1 FROM users su WHERE su.id = p.author_id AND su.suspended = 1)
                ORDER BY p.created_at DESC, p.id DESC
                LIMIT ' . max(1, $limit);
        $rows = $this->rows($sql, ['viewer1' => $viewerId, 'viewer2' => $viewerId, 'viewer3' => $viewerId, 'viewer4' => $viewerId]);
        return array_map(fn (array $r) => Post::fromRow($r), $rows);
    }

    public function create(int $authorId, string $text, ?string $imagePath, Audience $audience, ?int $replyTo, ?int $quoteOf): int
    {
        $this->run(
            'INSERT INTO posts (author_id, text, image_path, audience, reply_to_id, quote_of_id, is_reply, is_quote, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP())',
            [$authorId, $text, $imagePath, $audience->value, $replyTo, $quoteOf, (int) ($replyTo !== null), (int) ($quoteOf !== null)]
        );
        return $this->lastId();
    }

    public function updateText(int $id, string $text): void
    {
        $this->run('UPDATE posts SET text = ?, edited_at = UTC_TIMESTAMP() WHERE id = ?', [$text, $id]);
    }

    public function latest(int $limit = 60): array
    {
        $rows = $this->rows(
            'SELECT p.*, u.name AS author_name, u.username AS author_username
             FROM posts p JOIN users u ON u.id = p.author_id
             ORDER BY p.created_at DESC, p.id DESC
             LIMIT ' . max(1, $limit)
        );
        return array_map(fn (array $r) => Post::fromRow($r)->toArray() + [
            'authorName' => $r['author_name'],
            'authorHandle' => $r['author_username'],
        ], $rows);
    }

    public function delete(int $id): void
    {
        $this->run('DELETE FROM posts WHERE id = ?', [$id]);
    }
}
