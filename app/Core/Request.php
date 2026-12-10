<?php

declare(strict_types=1);

namespace App\Core;

final class Request
{
    private function __construct(
        public readonly string $method,
        public readonly string $path,
        private readonly array $body,
        private readonly array $query,
        private readonly ?string $csrf,
        private readonly array $files = [],
    ) {
    }

    public static function capture(): self
    {
        $path = $_GET['r'] ?? ($_SERVER['PATH_INFO'] ?? '/');
        $path = '/' . trim((string) $path, '/');
        $raw = file_get_contents('php://input') ?: '';
        $body = [];
        if ($raw !== '' && str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')) {
            $decoded = json_decode($raw, true);
            if (!is_array($decoded)) {
                throw HttpException::badRequest('Invalid JSON body.');
            }
            $body = $decoded;
        } else {
            $body = $_POST;
        }
        $query = $_GET;
        unset($query['r']);
        return new self(
            strtoupper($_SERVER['REQUEST_METHOD'] ?? 'GET'),
            $path,
            $body,
            $query,
            $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null,
            $_FILES,
        );
    }

    public function input(string $key, mixed $default = null): mixed
    {
        return $this->body[$key] ?? $default;
    }

    public function has(string $key): bool
    {
        return array_key_exists($key, $this->body);
    }

    public function string(string $key, string $default = ''): string
    {
        $value = $this->input($key, $default);
        return is_scalar($value) ? trim((string) $value) : $default;
    }

    public function file(string $key): ?array
    {
        $file = $this->files[$key] ?? null;
        return is_array($file) && isset($file['tmp_name'], $file['error']) && !is_array($file['tmp_name']) ? $file : null;
    }

    public function query(string $key, mixed $default = null): mixed
    {
        return $this->query[$key] ?? $default;
    }

    public function csrfToken(): ?string
    {
        return $this->csrf;
    }

    public static function clientIp(): string
    {
        if (App::config('behind_proxy')) {
            $forwarded = trim(explode(',', (string) ($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''))[0]);
            if ($forwarded !== '') {
                return $forwarded;
            }
        }
        return (string) ($_SERVER['REMOTE_ADDR'] ?? 'cli');
    }

    public static function isSecure(): bool
    {
        if (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') {
            return true;
        }
        return App::config('behind_proxy') && strtolower((string) ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '')) === 'https';
    }
}
