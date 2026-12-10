<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\HttpException;
use App\Enums\Permission;
use App\Enums\Role;
use App\Models\User;
use App\Repositories\PostRepository;
use App\Repositories\UserRepository;

final class AdminService
{
    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly PostRepository $posts = new PostRepository(),
        private readonly AuthorizationService $gate = new AuthorizationService(),
        private readonly UploadService $uploads = new UploadService(),
    ) {
    }

    public function overview(User $actor): array
    {
        $this->gate->authorize($actor, Permission::ViewDashboard);
        return [
            'stats' => $this->users->stats(),
            'users' => $this->users->withActivity(),
            'posts' => $this->posts->latest(60),
            'permissions' => array_map(fn (Permission $p) => $p->value, $actor->getRole()->permissions()),
            'roles' => array_map(fn (Role $r) => ['value' => $r->value, 'label' => $r->label()], Role::cases()),
        ];
    }

    public function changeRole(User $actor, int $targetId, string $role): void
    {
        $target = $this->target($targetId);
        $this->gate->authorizeManage($actor, $target, Permission::ManageRoles);
        $newRole = Role::tryFrom($role) ?? throw HttpException::badRequest('Unknown role.');
        $this->users->setRole($target->getId(), $newRole);
    }

    public function setSuspended(User $actor, int $targetId, bool $suspended): void
    {
        $target = $this->target($targetId);
        $this->gate->authorizeManage($actor, $target, Permission::SuspendUsers);
        $this->users->setSuspended($target->getId(), $suspended);
    }

    public function deleteUser(User $actor, int $targetId): void
    {
        $target = $this->target($targetId);
        $this->gate->authorizeManage($actor, $target, Permission::DeleteUsers);
        $files = $this->users->uploadedFiles($target->getId());
        $this->users->delete($target->getId());
        foreach ($files as $file) {
            $this->uploads->delete($file);
        }
    }

    private function target(int $id): User
    {
        return $this->users->find($id) ?? throw HttpException::notFound('This account doesn’t exist.');
    }
}
