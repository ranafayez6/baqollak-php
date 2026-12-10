<?php

declare(strict_types=1);

namespace App\Enums;

enum Permission: string
{
    case ViewDashboard = 'dashboard.view';
    case ModeratePosts = 'posts.moderate';
    case SuspendUsers = 'users.suspend';
    case ManageRoles = 'users.roles';
    case DeleteUsers = 'users.delete';
}
