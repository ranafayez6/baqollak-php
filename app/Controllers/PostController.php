<?php

declare(strict_types=1);

namespace App\Controllers;

use App\Core\Request;
use App\Services\InteractionService;
use App\Services\PostService;

final class PostController extends BaseController
{
    public function create(Request $request): array
    {
        $id = (new PostService())->create($this->user(), [
            'text' => $request->input('text', ''),
            'image' => $request->input('image'),
            'audience' => $request->input('audience', 'public'),
            'replyTo' => $request->input('replyTo'),
            'quoteOf' => $request->input('quoteOf'),
            'poll' => $request->input('poll'),
        ]);
        return $this->state(['id' => (string) $id]);
    }

    public function update(Request $request, int $id): array
    {
        (new PostService())->update($this->user(), $id, (string) $request->input('text', ''));
        return $this->state();
    }

    public function delete(Request $request, int $id): array
    {
        (new PostService())->delete($this->user(), $id);
        return $this->state();
    }

    public function pin(Request $request, int $id): array
    {
        $pinned = (new PostService())->togglePin($this->user(), $id);
        return $this->state(['pinned' => $pinned]);
    }

    public function like(Request $request, int $id): array
    {
        return $this->state(['on' => (new InteractionService())->toggleLike($this->user(), $id)]);
    }

    public function repost(Request $request, int $id): array
    {
        return $this->state(['on' => (new InteractionService())->toggleRepost($this->user(), $id)]);
    }

    public function bookmark(Request $request, int $id): array
    {
        return $this->state(['on' => (new InteractionService())->toggleBookmark($this->user(), $id)]);
    }

    public function vote(Request $request, int $id): array
    {
        (new InteractionService())->vote($this->user(), $id, (int) $request->input('option', -1));
        return $this->state();
    }
}
