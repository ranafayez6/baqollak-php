<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\Audience;

final class Post extends BaseModel
{
    public const MAX_LENGTH = 280;

    private int $authorId = 0;
    private string $text = '';
    private ?string $imagePath = null;
    private Audience $audience = Audience::Public;
    private ?int $replyToId = null;
    private ?int $quoteOfId = null;
    private bool $isReply = false;
    private bool $isQuote = false;
    private array $likes = [];
    private array $reposts = [];
    private ?Poll $poll = null;
    private int $editedAt = 0;

    public static function fromRow(array $row): static
    {
        $post = new self();
        $post->id = (int) $row['id'];
        $post->authorId = (int) $row['author_id'];
        $post->text = $row['text'];
        $post->imagePath = $row['image_path'];
        $post->audience = Audience::from($row['audience']);
        $post->replyToId = $row['reply_to_id'] === null ? null : (int) $row['reply_to_id'];
        $post->quoteOfId = $row['quote_of_id'] === null ? null : (int) $row['quote_of_id'];
        $post->isReply = (bool) $row['is_reply'];
        $post->isQuote = (bool) $row['is_quote'];
        $post->createdAt = self::toMillis($row['created_at']);
        $post->editedAt = self::toMillis($row['edited_at'] ?? null);
        return $post;
    }

    public function withInteractions(array $likes, array $reposts, ?Poll $poll): self
    {
        $this->likes = $likes;
        $this->reposts = $reposts;
        $this->poll = $poll;
        return $this;
    }

    public function isWrittenBy(?User $user): bool
    {
        return $user !== null && $user->getId() === $this->authorId;
    }

    public function isFollowersOnly(): bool
    {
        return $this->audience === Audience::Followers;
    }

    public function toArray(): array
    {
        return [
            'id' => (string) $this->id,
            'author' => (string) $this->authorId,
            'text' => $this->text,
            'image' => $this->imagePath,
            'audience' => $this->audience->value,
            'replyTo' => self::idOrNull($this->replyToId),
            'quoteOf' => self::idOrNull($this->quoteOfId),
            'replyDeleted' => $this->isReply && $this->replyToId === null,
            'quoteDeleted' => $this->isQuote && $this->quoteOfId === null,
            'createdAt' => $this->createdAt,
            'editedAt' => $this->editedAt ?: null,
            'likes' => array_map('strval', $this->likes),
            'reposts' => (object) $this->reposts,
            'poll' => $this->poll?->toArray(),
        ];
    }

    public function getAuthorId(): int
    {
        return $this->authorId;
    }

    public function getText(): string
    {
        return $this->text;
    }

    public function getImagePath(): ?string
    {
        return $this->imagePath;
    }

    public function getAudience(): Audience
    {
        return $this->audience;
    }

    public function isQuote(): bool
    {
        return $this->isQuote;
    }

    public function isReply(): bool
    {
        return $this->isReply;
    }
}
