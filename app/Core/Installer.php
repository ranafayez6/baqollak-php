<?php

declare(strict_types=1);

namespace App\Core;

use PDO;
use PDOException;
use Throwable;

final class Installer
{
    private const LOCK = 'baqollak_install';

    private const COLUMNS = [
        ['users', 'role', "ENUM ('user', 'moderator', 'admin') NOT NULL DEFAULT 'user' AFTER verified"],
        ['users', 'suspended', 'TINYINT(1) NOT NULL DEFAULT 0 AFTER role'],
        ['posts', 'edited_at', 'DATETIME NULL AFTER created_at'],
    ];

    public function __construct(private readonly PDO $db)
    {
    }

    public function ensureInstalled(): void
    {
        if ($this->isReady()) {
            return;
        }
        $locked = $this->lock();
        try {
            if (!$this->tableExists('media')) {
                $this->runSchema();
            }
            $this->migrate();
            if ($this->needsSeed()) {
                (new DemoSeeder($this->db))->run();
            }
        } finally {
            if ($locked) {
                $this->unlock();
            }
        }
    }

    private function isReady(): bool
    {
        return $this->tableExists('media') && $this->missingColumns() === [] && !$this->needsSeed();
    }

    private function missingColumns(): array
    {
        $found = [];
        $rows = $this->db->query(
            "SELECT CONCAT(TABLE_NAME, '.', COLUMN_NAME) FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME IN ('users', 'posts')"
        )->fetchAll(PDO::FETCH_COLUMN);
        foreach ($rows as $name) {
            $found[strtolower($name)] = true;
        }
        return array_values(array_filter(self::COLUMNS, static fn (array $c): bool => !isset($found[$c[0] . '.' . $c[1]])));
    }

    private function migrate(): void
    {
        foreach ($this->missingColumns() as [$table, $column, $definition]) {
            try {
                $this->db->exec("ALTER TABLE {$table} ADD COLUMN {$column} {$definition}");
            } catch (PDOException $e) {
                if ((int) ($e->errorInfo[1] ?? 0) !== 1060) {
                    throw $e;
                }
                continue;
            }
            if ($column === 'role') {
                $this->db->exec("UPDATE users SET role = 'admin' WHERE username = 'baqollak'");
                $this->db->exec("UPDATE users SET role = 'moderator' WHERE username = 'kareem_dev'");
            }
        }
    }

    private function needsSeed(): bool
    {
        return App::config('seed_demo_data') && (int) $this->db->query('SELECT COUNT(*) FROM users')->fetchColumn() === 0;
    }

    private function tableExists(string $table): bool
    {
        return (bool) $this->db->query("SHOW TABLES LIKE " . $this->db->quote($table))->fetchColumn();
    }

    private function runSchema(): void
    {
        $sql = file_get_contents(dirname(__DIR__, 2) . '/database/schema.sql');
        foreach (preg_split('/;\s*(\r?\n|$)/', $sql) as $statement) {
            if (trim($statement) === '') {
                continue;
            }
            try {
                $this->db->exec($statement);
            } catch (PDOException $e) {
                if (!in_array((int) ($e->errorInfo[1] ?? 0), [1050, 1061, 1826], true)) {
                    throw $e;
                }
            }
        }
    }

    private function lock(): bool
    {
        try {
            return (int) $this->db->query("SELECT GET_LOCK('" . self::LOCK . "', 20)")->fetchColumn() === 1;
        } catch (Throwable) {
            return false;
        }
    }

    private function unlock(): void
    {
        try {
            $this->db->query("SELECT RELEASE_LOCK('" . self::LOCK . "')");
        } catch (Throwable) {
        }
    }
}
