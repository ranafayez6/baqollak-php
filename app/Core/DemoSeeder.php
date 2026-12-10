<?php

declare(strict_types=1);

namespace App\Core;

use PDO;

final class DemoSeeder
{
    private const PASSWORD = '123456';

    public function __construct(private readonly PDO $db)
    {
    }

    public function run(): void
    {
        $this->db->beginTransaction();
        try {
            $official = $this->user('Baqollak Eh', 'baqollak', '#7B5CFF', "The official account 💬 Say what's on your mind in 280 characters.", true);
            $nour = $this->user('Nour', 'nour_draws', '#FF5B3A', 'I draw strangers on the metro ✏️');
            $kareem = $this->user('Kareem', 'kareem_dev', '#5CE1E6', 'Developer. Mint tea > JavaScript ☕');
            $salma = $this->user('Salma Eats', 'salma_eats', '#FFB938', 'Trying every falafel cart in Alexandria 🥙');
            $hamada = $this->user('Hamada FC', 'hamada_fc', '#D4F53C', 'Football analyst at the local café ⚽');
            $mariam = $this->user('Mariam', 'mariam_reads', '#FF8FC7', 'Books, coffee and Nile sunsets 📚');

            $this->follow($nour, [$official, $kareem, $salma, $mariam]);
            $this->follow($kareem, [$official, $nour, $hamada]);
            $this->follow($salma, [$official, $nour]);
            $this->follow($hamada, [$official, $nour, $kareem, $salma, $mariam]);
            $this->follow($mariam, [$official, $nour, $salma]);

            $welcome = $this->post($official, 2880, "Welcome to بقولك ايه 👋 Say what's on your mind in 280 characters. Introduce yourself with #first_post");
            $this->db->prepare('UPDATE users SET pinned_post_id = ? WHERE id = ?')->execute([$welcome, $official]);
            $this->db->prepare("UPDATE users SET role = 'admin' WHERE id = ?")->execute([$official]);
            $this->db->prepare("UPDATE users SET role = 'moderator' WHERE id = ?")->execute([$kareem]);
            $drawing = $this->post($nour, 35, 'Drew a guy sleeping on the metro holding his newspaper upside down 😂 #art #cairo_metro');
            $bug = $this->post($kareem, 70, 'Why does the code only work on my machine? 🤡 #coding');
            $football = $this->post($hamada, 300, "Tonight's match is going to be fire 🔥 #football");
            $book = $this->post($mariam, 480, 'خلصت رواية امبارح الساعة ٣ الفجر ومش عارفة أنام 📚 #books');
            $this->post($nour, 720, "Followers only 🤫 I'm preparing a small exhibition downtown next month!", 'followers');
            $this->post($kareem, 1500, "Tip of the day: drink water. The bug isn't going anywhere. #tips");

            $poll = $this->post($salma, 190, 'Most important question in Alexandria 🥙 #food');
            $this->poll($poll, ['Cart foul', 'Homemade foul', 'Falafel only', 'I skip breakfast'], [$hamada => 0, $mariam => 0, $nour => 1, $kareem => 2]);

            $reply = $this->post($nour, 50, "@kareem_dev delete node_modules and cry a little, it'll work 😂", 'public', $bug);
            $this->post($hamada, 60, 'This is me at work every single day', 'public', null, $bug);
            $this->post($mariam, 2700, 'Finally a place to talk in our own words 💜 #first_post', 'public', null, $welcome);

            $this->interact('post_likes', $welcome, [$nour, $kareem, $salma, $hamada, $mariam]);
            $this->interact('post_likes', $drawing, [$salma, $mariam, $kareem, $hamada]);
            $this->interact('post_likes', $bug, [$nour, $hamada]);
            $this->interact('post_likes', $football, [$kareem]);
            $this->interact('post_likes', $book, [$nour, $salma]);
            $this->interact('post_likes', $reply, [$kareem, $hamada]);
            $this->interact('reposts', $drawing, [$mariam, $official]);
            $this->interact('reposts', $bug, [$hamada]);

            $this->db->commit();
        } catch (\Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }
    }

    private function user(string $name, string $username, string $color, string $bio, bool $verified = false): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO users (name, username, email, password_hash, bio, location, color, verified, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP() - INTERVAL 200 DAY)'
        );
        $stmt->execute([$name, $username, $username . '@demo.baqollak', password_hash(self::PASSWORD, PASSWORD_DEFAULT), $bio, 'Egypt', $color, (int) $verified]);
        return (int) $this->db->lastInsertId();
    }

    private function follow(int $user, array $targets): void
    {
        $stmt = $this->db->prepare('INSERT INTO follows (user_id, target_id, created_at) VALUES (?, ?, UTC_TIMESTAMP())');
        foreach ($targets as $target) {
            $stmt->execute([$user, $target]);
        }
    }

    private function post(int $author, int $minutesAgo, string $text, string $audience = 'public', ?int $replyTo = null, ?int $quoteOf = null): int
    {
        $stmt = $this->db->prepare(
            'INSERT INTO posts (author_id, text, audience, reply_to_id, quote_of_id, is_reply, is_quote, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP() - INTERVAL ? MINUTE)'
        );
        $stmt->execute([$author, $text, $audience, $replyTo, $quoteOf, (int) ($replyTo !== null), (int) ($quoteOf !== null), $minutesAgo]);
        return (int) $this->db->lastInsertId();
    }

    private function poll(int $postId, array $options, array $votes): void
    {
        $this->db->prepare('INSERT INTO polls (post_id, ends_at) VALUES (?, UTC_TIMESTAMP() + INTERVAL 20 HOUR)')->execute([$postId]);
        $pollId = (int) $this->db->lastInsertId();
        $ids = [];
        $stmt = $this->db->prepare('INSERT INTO poll_options (poll_id, text, position) VALUES (?, ?, ?)');
        foreach ($options as $i => $text) {
            $stmt->execute([$pollId, $text, $i]);
            $ids[$i] = (int) $this->db->lastInsertId();
        }
        $vote = $this->db->prepare('INSERT INTO poll_votes (user_id, poll_id, option_id, created_at) VALUES (?, ?, ?, UTC_TIMESTAMP())');
        foreach ($votes as $userId => $index) {
            $vote->execute([$userId, $pollId, $ids[$index]]);
        }
    }

    private function interact(string $table, int $postId, array $users): void
    {
        $stmt = $this->db->prepare("INSERT INTO {$table} (user_id, post_id, created_at) VALUES (?, ?, UTC_TIMESTAMP() - INTERVAL ? MINUTE)");
        foreach ($users as $i => $user) {
            $stmt->execute([$user, $postId, 10 + $i * 5]);
        }
    }
}
