<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\HttpException;
use App\Core\Request;
use App\Services\ProfileService;
use App\Services\RelationService;

final class UserController extends BaseController
{
    public function follow(Request $request, int $id): array
    {
        (new RelationService())->follow($this->user(), $id);
        return $this->state();
    }

    public function unfollow(Request $request, int $id): array
    {
        (new RelationService())->unfollow($this->user(), $id);
        return $this->state();
    }

    public function removeFollower(Request $request, int $id): array
    {
        (new RelationService())->removeFollower($this->user(), $id);
        return $this->state();
    }

    public function block(Request $request, int $id): array
    {
        (new RelationService())->block($this->user(), $id);
        return $this->state();
    }

    public function unblock(Request $request, int $id): array
    {
        (new RelationService())->unblock($this->user(), $id);
        return $this->state();
    }

    public function mute(Request $request, int $id): array
    {
        (new RelationService())->mute($this->user(), $id);
        return $this->state();
    }

    public function unmute(Request $request, int $id): array
    {
        (new RelationService())->unmute($this->user(), $id);
        return $this->state();
    }

    public function uploadAvatar(Request $request): array
    {
        $file = $request->file('avatar') ?? throw HttpException::badRequest('Choose a photo to upload.');
        (new ProfileService())->uploadAvatar($this->user(), $file);
        return $this->state();
    }

    public function updateProfile(Request $request): array
    {
        $input = [];
        foreach (['name', 'bio', 'location', 'website', 'color', 'avatar'] as $key) {
            if ($request->has($key)) {
                $input[$key] = $request->input($key);
            }
        }
        (new ProfileService())->update($this->user(), $input);
        return $this->state();
    }
}
