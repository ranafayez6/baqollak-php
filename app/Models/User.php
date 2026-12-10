<?php

declare(strict_types=1);

namespace App\Models;

use App\Enums\Permission;
use App\Enums\Role;

final class User extends BaseModel
{
    public const COLORS = ['#FF5B3A', '#7B5CFF', '#D4F53C', '#5CE1E6', '#FF8FC7', '#FFB938'];

    private string $name = '';
    private string $username = '';
    private string $email = '';
    private string $passwordHash = '';
    private string $bio = '';
    private string $location = '';
    private string $website = '';
    private string $color = self::COLORS[1];
    private ?string $avatarPath = null;
    private bool $verified = false;
    private ?int $pinnedPostId = null;
    private Role $role = Role::User;
    private bool $suspended = false;

    public static function fromRow(array $row): static
    {
        $user = new self();
        $user->id = (int) $row['id'];
        $user->name = $row['name'];
        $user->username = $row['username'];
        $user->email = $row['email'];
        $user->passwordHash = $row['password_hash'];
        $user->bio = $row['bio'];
        $user->location = $row['location'];
        $user->website = $row['website'];
        $user->color = $row['color'];
        $user->avatarPath = $row['avatar_path'];
        $user->verified = (bool) $row['verified'];
        $user->pinnedPostId = $row['pinned_post_id'] === null ? null : (int) $row['pinned_post_id'];
        $user->role = Role::tryFrom((string) ($row['role'] ?? '')) ?? Role::User;
        $user->suspended = (bool) ($row['suspended'] ?? false);
        $user->createdAt = self::toMillis($row['created_at']);
        return $user;
    }

    public function verifyPassword(string $password): bool
    {
        return password_verify($password, $this->passwordHash);
    }

    public function can(Permission $permission): bool
    {
        return !$this->suspended && $this->role->can($permission);
    }

    public function isSameAs(?User $other): bool
    {
        return $other !== null && $other->id === $this->id;
    }

    public function toArray(): array
    {
        return [
            'id' => (string) $this->id,
            'name' => $this->name,
            'handle' => $this->username,
            'handleLower' => strtolower($this->username),
            'bio' => $this->bio,
            'location' => $this->location,
            'website' => $this->website,
            'color' => $this->color,
            'avatar' => $this->avatarPath,
            'verified' => $this->verified,
            'pinned' => self::idOrNull($this->pinnedPostId),
            'role' => $this->role->value,
            'suspended' => $this->suspended,
            'joined' => $this->createdAt,
        ];
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getUsername(): string
    {
        return $this->username;
    }

    public function getEmail(): string
    {
        return $this->email;
    }

    public function getAvatarPath(): ?string
    {
        return $this->avatarPath;
    }

    public function getRole(): Role
    {
        return $this->role;
    }

    public function isSuspended(): bool
    {
        return $this->suspended;
    }

    public function getPinnedPostId(): ?int
    {
        return $this->pinnedPostId;
    }
}
