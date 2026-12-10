<?php

declare(strict_types=1);

namespace App\Enums;

enum Role: string
{
    case User = 'user';
    case Moderator = 'moderator';
    case Admin = 'admin';

    public function label(): string
    {
        return match ($this) {
            self::User => 'User',
            self::Moderator => 'Moderator',
            self::Admin => 'Admin',
        };
    }

    public function rank(): int
    {
        return match ($this) {
            self::User => 1,
            self::Moderator => 2,
            self::Admin => 3,
        };
    }

    public function permissions(): array
    {
        return match ($this) {
            self::User => [],
            self::Moderator => [Permission::ViewDashboard, Permission::ModeratePosts, Permission::SuspendUsers],
            self::Admin => Permission::cases(),
        };
    }

    public function can(Permission $permission): bool
    {
        return in_array($permission, $this->permissions(), true);
    }

    public function outranks(self $other): bool
    {
        return $this->rank() > $other->rank();
    }
}
