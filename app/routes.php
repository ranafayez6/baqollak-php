<?php

declare(strict_types=1);

use App\Controllers\AccountController;
use App\Controllers\AdminController;
use App\Controllers\AuthController;
use App\Controllers\MediaController;
use App\Controllers\NotificationController;
use App\Controllers\PostController;
use App\Controllers\StateController;
use App\Controllers\UserController;
use App\Core\Router;
use App\Enums\Permission;

return (new Router())
    ->get('/state', [StateController::class, 'show'])
    ->get('/media/{key}', [MediaController::class, 'show'])

    ->post('/auth/signup', [AuthController::class, 'signup'])
    ->post('/auth/login', [AuthController::class, 'login'])
    ->post('/auth/logout', [AuthController::class, 'logout'])
    ->post('/account/password', [AccountController::class, 'changePassword'])
    ->post('/account/delete', [AccountController::class, 'delete'])

    ->post('/posts', [PostController::class, 'create'])
    ->post('/posts/{id}/update', [PostController::class, 'update'])
    ->post('/posts/{id}/delete', [PostController::class, 'delete'])
    ->post('/posts/{id}/pin', [PostController::class, 'pin'])
    ->post('/posts/{id}/like', [PostController::class, 'like'])
    ->post('/posts/{id}/repost', [PostController::class, 'repost'])
    ->post('/posts/{id}/bookmark', [PostController::class, 'bookmark'])
    ->post('/posts/{id}/vote', [PostController::class, 'vote'])

    ->post('/users/{id}/follow', [UserController::class, 'follow'])
    ->post('/users/{id}/unfollow', [UserController::class, 'unfollow'])
    ->post('/users/{id}/remove-follower', [UserController::class, 'removeFollower'])
    ->post('/users/{id}/block', [UserController::class, 'block'])
    ->post('/users/{id}/unblock', [UserController::class, 'unblock'])
    ->post('/users/{id}/mute', [UserController::class, 'mute'])
    ->post('/users/{id}/unmute', [UserController::class, 'unmute'])
    ->post('/profile', [UserController::class, 'updateProfile'])
    ->post('/profile/avatar', [UserController::class, 'uploadAvatar'])

    ->post('/notifications/read', [NotificationController::class, 'markRead'])

    ->get('/admin/overview', [AdminController::class, 'overview'], Permission::ViewDashboard)
    ->post('/admin/users/{id}/role', [AdminController::class, 'changeRole'], Permission::ManageRoles)
    ->post('/admin/users/{id}/suspend', [AdminController::class, 'suspend'], Permission::SuspendUsers)
    ->post('/admin/users/{id}/unsuspend', [AdminController::class, 'unsuspend'], Permission::SuspendUsers)
    ->post('/admin/users/{id}/delete', [AdminController::class, 'deleteUser'], Permission::DeleteUsers);
