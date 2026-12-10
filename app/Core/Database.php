<?php

declare(strict_types=1);

namespace App\Core;

use LogicException;
use PDO;
use PDOException;

final class Database
{
    private static ?self $instance = null;

    private PDO $pdo;

    private function __construct()
    {
        $this->pdo = self::connect();
        if (App::config('auto_install')) {
            (new Installer($this->pdo))->ensureInstalled();
        }
    }

    public static function getInstance(): self
    {
        return self::$instance ??= new self();
    }

    public static function connection(): PDO
    {
        return self::getInstance()->getConnection();
    }

    public function getConnection(): PDO
    {
        return $this->pdo;
    }

    private function __clone()
    {
    }

    public function __wakeup(): void
    {
        throw new LogicException('The database connection is a singleton and cannot be unserialized.');
    }

    private static function connect(): PDO
    {
        $db = App::config('db');
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ] + self::sslOptions($db['ssl_ca'] ?? null, (bool) ($db['ssl'] ?? false));
        $server = sprintf('mysql:host=%s;port=%d;charset=%s', $db['host'], $db['port'], $db['charset']);
        try {
            $pdo = new PDO($server . ';dbname=' . $db['name'], $db['user'], $db['pass'], $options);
        } catch (PDOException $e) {
            if ((int) ($e->errorInfo[1] ?? 0) !== 1049 || !App::config('auto_install')) {
                throw new HttpException(500, 'Could not connect to the database. Check the DB settings.');
            }
            $pdo = new PDO($server, $db['user'], $db['pass'], $options);
            $pdo->exec(sprintf('CREATE DATABASE `%s` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci', $db['name']));
            $pdo->exec(sprintf('USE `%s`', $db['name']));
        }
        $pdo->exec("SET time_zone = '+00:00'");
        return $pdo;
    }

    private const SYSTEM_CA_FILES = [
        '/etc/pki/tls/certs/ca-bundle.crt',
        '/etc/ssl/certs/ca-certificates.crt',
        '/etc/ssl/cert.pem',
    ];

    private static function sslOptions(?string $ca, bool $ssl): array
    {
        if ($ca === null || trim($ca) === '') {
            $ca = $ssl ? self::systemCaFile() : null;
            if ($ca === null) {
                return [];
            }
        }
        $caOption = class_exists('Pdo\Mysql') ? \Pdo\Mysql::ATTR_SSL_CA : PDO::MYSQL_ATTR_SSL_CA;
        if (!str_contains($ca, 'BEGIN CERTIFICATE')) {
            return [$caOption => $ca];
        }
        $file = sys_get_temp_dir() . '/baqollak-db-ca-' . md5($ca) . '.pem';
        if (!is_file($file)) {
            file_put_contents($file, str_replace('\n', "\n", $ca));
        }
        return [$caOption => $file];
    }

    private static function systemCaFile(): ?string
    {
        foreach (self::SYSTEM_CA_FILES as $file) {
            if (is_file($file)) {
                return $file;
            }
        }
        $default = ini_get('openssl.cafile');
        return $default !== false && $default !== '' ? $default : null;
    }
}
