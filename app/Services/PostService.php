<?php

declare(strict_types=1);

namespace App\Services;

use App\Core\HttpException;
use App\Enums\Audience;
use App\Enums\NotificationType;
use App\Models\Poll;
use App\Models\Post;
use App\Models\User;
use App\Repositories\PollRepository;
use App\Repositories\PostRepository;
use App\Repositories\UserRepository;

final class PostService
{
    public function __construct(
        private readonly PostRepository $posts = new PostRepository(),
        private readonly PollRepository $polls = new PollRepository(),
        private readonly UserRepository $users = new UserRepository(),
        private readonly PrivacyService $privacy = new PrivacyService(),
        private readonly NotificationService $notifications = new NotificationService(),
        private readonly UploadService $uploads = new UploadService(),
        private readonly AuthorizationService $gate = new AuthorizationService(),
    ) {
    }

    public function create(User $author, array $input): int
    {
        $text = trim((string) ($input['text'] ?? ''));
        if (mb_strlen($text) > Post::MAX_LENGTH) {
            throw HttpException::badRequest('Posts can be up to ' . Post::MAX_LENGTH . ' characters.');
        }
        $image = is_string($input['image'] ?? null) && $input['image'] !== '' ? $input['image'] : null;
        $choices = $this->pollChoices($input['poll'] ?? null);

        $parent = isset($input['replyTo']) && $input['replyTo'] !== null
            ? $this->privacy->visiblePost((int) $input['replyTo'], $author) : null;
        $quoted = isset($input['quoteOf']) && $input['quoteOf'] !== null
            ? $this->privacy->visiblePost((int) $input['quoteOf'], $author) : null;
        if ($quoted !== null && $quoted->isFollowersOnly()) {
            throw HttpException::badRequest('Followers-only posts can’t be quoted.');
        }
        if ($text === '' && $image === null && !$choices && $quoted === null) {
            throw HttpException::badRequest('Your post is empty!');
        }
        $audience = $parent === null ? (Audience::tryFrom((string) ($input['audience'] ?? '')) ?? Audience::Public) : Audience::Public;
        $imagePath = $image !== null ? $this->uploads->storeDataUrl($image) : null;

        $id = $this->posts->create($author->getId(), $text, $imagePath, $audience, $parent?->getId(), $quoted?->getId());
        if ($choices && $imagePath === null) {
            $this->polls->create($id, $choices, Poll::DURATION_HOURS);
        }

        $notified = [$author->getId() => true];
        if ($parent !== null) {
            $this->notifications->notify($parent->getAuthorId(), $author->getId(), NotificationType::Reply, $id);
            $notified[$parent->getAuthorId()] = true;
        }
        if ($quoted !== null) {
            $this->notifications->notify($quoted->getAuthorId(), $author->getId(), NotificationType::Quote, $id);
            $notified[$quoted->getAuthorId()] = true;
        }
        preg_match_all('/@([A-Za-z0-9_]{2,20})/', $text, $mentions);
        foreach ($this->users->findByUsernames(array_unique($mentions[1])) as $mentioned) {
            if (!isset($notified[$mentioned->getId()])) {
                $this->notifications->notify($mentioned->getId(), $author->getId(), NotificationType::Mention, $id);
                $notified[$mentioned->getId()] = true;
            }
        }
        return $id;
    }

    public function update(User $user, int $postId, string $text): void
    {
        $post = $this->posts->find($postId) ?? throw HttpException::notFound('This post doesn’t exist.');
        if (!$this->gate->canEditPost($user, $post)) {
            throw HttpException::forbidden('You can only edit your own posts.');
        }
        $text = trim($text);
        if (mb_strlen($text) > Post::MAX_LENGTH) {
            throw HttpException::badRequest('Posts can be up to ' . Post::MAX_LENGTH . ' characters.');
        }
        $hasPoll = $this->polls->forPosts([$postId]) !== [];
        if ($text === '' && $post->getImagePath() === null && !$post->isQuote() && !$hasPoll) {
            throw HttpException::badRequest('Your post is empty!');
        }
        if ($text !== $post->getText()) {
            $this->posts->updateText($postId, $text);
        }
    }

    public function delete(User $user, int $postId): void
    {
        $post = $this->posts->find($postId) ?? throw HttpException::notFound('This post doesn’t exist.');
        if (!$this->gate->canDeletePost($user, $post)) {
            throw HttpException::forbidden('You can only delete your own posts.');
        }
        $this->posts->delete($postId);
        $this->uploads->delete($post->getImagePath());
    }

    public function togglePin(User $user, int $postId): bool
    {
        $post = $this->posts->find($postId) ?? throw HttpException::notFound('This post doesn’t exist.');
        if (!$post->isWrittenBy($user) || $post->isReply()) {
            throw HttpException::forbidden('You can only pin your own posts.');
        }
        $pinned = $user->getPinnedPostId() !== $postId;
        $this->users->setPinnedPost($user->getId(), $pinned ? $postId : null);
        return $pinned;
    }

    private function pollChoices(mixed $poll): array
    {
        if (!is_array($poll)) {
            return [];
        }
        $choices = [];
        foreach ($poll as $choice) {
            $choice = trim((string) $choice);
            if ($choice !== '') {
                $choices[] = mb_substr($choice, 0, Poll::MAX_OPTION_LENGTH);
            }
        }
        if (count($choices) < Poll::MIN_OPTIONS) {
            throw HttpException::badRequest('A poll needs at least ' . Poll::MIN_OPTIONS . ' choices.');
        }
        return array_slice($choices, 0, Poll::MAX_OPTIONS);
    }
}
