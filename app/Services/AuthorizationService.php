<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\HttpException;
use App\Enums\Permission;
use App\Models\Post;
use App\Models\User;

final class AuthorizationService
{
    public function authorize(User $user, Permission $permission): void
    {
        if (!$user->can($permission)) {
            throw HttpException::forbidden('You don’t have permission to do that.');
        }
    }

    public function canEditPost(User $user, Post $post): bool
    {
        return $post->isWrittenBy($user);
    }

    public function canDeletePost(User $user, Post $post): bool
    {
        return $post->isWrittenBy($user) || $user->can(Permission::ModeratePosts);
    }

    public function authorizeManage(User $actor, User $target, Permission $permission): void
    {
        $this->authorize($actor, $permission);
        if ($actor->isSameAs($target)) {
            throw HttpException::forbidden('You can’t change your own account from the dashboard.');
        }
        if (!$actor->getRole()->outranks($target->getRole())) {
            throw HttpException::forbidden('You can only manage accounts with a lower role than yours.');
        }
    }
}
