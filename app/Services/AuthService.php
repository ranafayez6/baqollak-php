<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\HttpException;
use App\Core\Session;
use App\Models\User;
use App\Repositories\RelationRepository;
use App\Repositories\UserRepository;
use App\Models\Follow;

final class AuthService
{
    private ?User $cached = null;

    public function __construct(
        private readonly UserRepository $users = new UserRepository(),
    ) {
    }

    public function signup(string $name, string $username, string $email, string $password): User
    {
        $username = ltrim($username, '@');
        $email = strtolower($email);
        if ($name === '' || mb_strlen($name) > 40) {
            throw HttpException::badRequest("What's your name? (up to 40 characters)");
        }
        if (!preg_match('/^[A-Za-z0-9_]{3,15}$/', $username)) {
            throw HttpException::badRequest('Username: 3–15 letters, numbers or _');
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 120) {
            throw HttpException::badRequest("That email doesn't look right.");
        }
        if (strlen($password) < 6 || strlen($password) > 72) {
            throw HttpException::badRequest('Password needs 6 to 72 characters.');
        }
        if ($this->users->usernameTaken($username)) {
            throw HttpException::badRequest('That username is taken — try another.');
        }
        if ($this->users->emailTaken($email)) {
            throw HttpException::badRequest('That email already has an account — try logging in.');
        }
        $color = User::COLORS[random_int(0, count(User::COLORS) - 1)];
        $id = $this->users->create($name, $username, $email, password_hash($password, PASSWORD_DEFAULT), $color);
        $official = $this->users->findByLogin('baqollak');
        if ($official !== null) {
            (new RelationRepository(Follow::class))->add($id, $official->getId());
        }
        Session::login($id);
        return $this->users->find($id);
    }

    public function login(string $login, string $password): User
    {
        $throttle = new LoginThrottle($login);
        $throttle->ensureAllowed();
        $user = $login === '' ? null : $this->users->findByLogin(ltrim($login, '@'));
        if ($user === null || !$user->verifyPassword($password)) {
            $throttle->fail();
            throw HttpException::badRequest('Wrong username/email or password.');
        }
        $throttle->succeed();
        if ($user->isSuspended()) {
            throw HttpException::forbidden('This account has been suspended by the moderators.');
        }
        Session::login($user->getId());
        return $user;
    }

    public function changePassword(User $user, string $current, string $new): void
    {
        if (!$user->verifyPassword($current)) {
            throw HttpException::badRequest('Your current password is wrong.');
        }
        if (strlen($new) < 6 || strlen($new) > 72) {
            throw HttpException::badRequest('New password needs 6 to 72 characters.');
        }
        $this->users->updatePassword($user->getId(), password_hash($new, PASSWORD_DEFAULT));
        Session::login($user->getId());
    }

    public function deleteAccount(User $user, string $password, UploadService $uploads = new UploadService()): void
    {
        if (!$user->verifyPassword($password)) {
            throw HttpException::badRequest('Wrong password.');
        }
        $files = $this->users->uploadedFiles($user->getId());
        $this->users->delete($user->getId());
        foreach ($files as $file) {
            $uploads->delete($file);
        }
        $this->logout();
    }

    public function logout(): void
    {
        Session::logout();
        $this->cached = null;
    }

    public function currentUser(): ?User
    {
        $id = Session::userId();
        if ($id === null) {
            return null;
        }
        if ($this->cached === null || $this->cached->getId() !== $id) {
            $this->cached = $this->users->find($id);
            if ($this->cached === null || $this->cached->isSuspended()) {
                $this->cached = null;
                Session::logout();
            }
        }
        return $this->cached;
    }

    public function requireUser(): User
    {
        return $this->currentUser() ?? throw HttpException::unauthorized();
    }
}
