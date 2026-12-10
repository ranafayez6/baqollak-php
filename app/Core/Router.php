<?php

declare(strict_types=1);

namespace App\Core;

use App\Enums\Permission;
use App\Services\AuthService;
use App\Services\AuthorizationService;

final class Router
{
    private array $routes = [];

    public function get(string $pattern, array $handler, ?Permission $permission = null): self
    {
        return $this->add('GET', $pattern, $handler, $permission);
    }

    public function post(string $pattern, array $handler, ?Permission $permission = null): self
    {
        return $this->add('POST', $pattern, $handler, $permission);
    }

    private function add(string $method, string $pattern, array $handler, ?Permission $permission): self
    {
        $regex = '#^' . preg_replace_callback(
            '#\{(\w+)\}#',
            static fn (array $m): string => sprintf('(?P<%s>%s)', $m[1], $m[1] === 'key' ? '[a-f0-9]{32}' : '\d+'),
            $pattern
        ) . '$#';
        $this->routes[] = [$method, $regex, $handler, $permission];
        return $this;
    }

    public function dispatch(Request $request): void
    {
        $pathMatched = false;
        foreach ($this->routes as [$method, $regex, [$class, $action], $permission]) {
            if (!preg_match($regex, $request->path, $matches)) {
                continue;
            }
            $pathMatched = true;
            if ($method !== $request->method) {
                continue;
            }
            if ($method !== 'GET' && !Session::checkCsrf($request->csrfToken())) {
                throw HttpException::forbidden('Your session expired. Refresh the page and try again.');
            }
            if ($permission !== null) {
                (new AuthorizationService())->authorize((new AuthService())->requireUser(), $permission);
            }
            $params = [];
            foreach (array_filter($matches, 'is_string', ARRAY_FILTER_USE_KEY) as $name => $value) {
                $params[] = $name === 'key' ? $value : (int) $value;
            }
            $result = (new $class())->$action($request, ...$params);
            if ($result instanceof FileResponse) {
                $result->send();
                return;
            }
            Response::json($result ?? ['ok' => true], 200, $method === 'GET');
            return;
        }
        throw $pathMatched ? new HttpException(405, 'Method not allowed') : HttpException::notFound('Unknown endpoint');
    }
}
