<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Services\AdminService;

final class AdminController extends BaseController
{
    public function overview(Request $request): array
    {
        return ['ok' => true, 'overview' => (new AdminService())->overview($this->user())];
    }

    public function changeRole(Request $request, int $id): array
    {
        $admin = new AdminService();
        $admin->changeRole($this->user(), $id, $request->string('role'));
        return $this->withOverview($admin);
    }

    public function suspend(Request $request, int $id): array
    {
        $admin = new AdminService();
        $admin->setSuspended($this->user(), $id, true);
        return $this->withOverview($admin);
    }

    public function unsuspend(Request $request, int $id): array
    {
        $admin = new AdminService();
        $admin->setSuspended($this->user(), $id, false);
        return $this->withOverview($admin);
    }

    public function deleteUser(Request $request, int $id): array
    {
        $admin = new AdminService();
        $admin->deleteUser($this->user(), $id);
        return $this->withOverview($admin);
    }

    private function withOverview(AdminService $admin): array
    {
        return $this->state(['overview' => $admin->overview($this->user())]);
    }
}
