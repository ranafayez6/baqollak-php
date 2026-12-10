<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\HttpException;
use App\Models\User;
use App\Repositories\UserRepository;

final class ProfileService
{
    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
        private readonly UploadService $uploads = new UploadService(),
    ) {
    }

    public function update(User $user, array $input): void
    {
        if (array_key_exists('avatar', $input)) {
            $this->updateAvatar($user, $input['avatar']);
            if (count($input) === 1) {
                return;
            }
        }
        $name = trim((string) ($input['name'] ?? $user->getName()));
        $bio = trim((string) ($input['bio'] ?? ''));
        $location = trim((string) ($input['location'] ?? ''));
        $website = trim((string) ($input['website'] ?? ''));
        $color = (string) ($input['color'] ?? '');
        if ($name === '' || mb_strlen($name) > 40) {
            throw HttpException::badRequest('Name can’t be empty (up to 40 characters).');
        }
        if (mb_strlen($bio) > 160) {
            throw HttpException::badRequest('Bio can be up to 160 characters.');
        }
        if (mb_strlen($location) > 40 || mb_strlen($website) > 100) {
            throw HttpException::badRequest('Location or website is too long.');
        }
        if (!in_array($color, User::COLORS, true)) {
            $color = $user->toArray()['color'];
        }
        $this->users->updateProfile($user->getId(), $name, $bio, $location, $website, $color);
    }

    public function uploadAvatar(User $user, array $file): void
    {
        $old = $user->getAvatarPath();
        $this->users->setAvatar($user->getId(), $this->uploads->storeUploadedFile($file));
        $this->uploads->delete($old);
    }

    private function updateAvatar(User $user, mixed $avatar): void
    {
        $old = $user->getAvatarPath();
        $path = is_string($avatar) && $avatar !== '' ? $this->uploads->storeDataUrl($avatar) : null;
        $this->users->setAvatar($user->getId(), $path);
        $this->uploads->delete($old);
    }
}
