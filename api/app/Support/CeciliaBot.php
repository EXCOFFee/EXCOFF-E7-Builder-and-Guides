<?php

declare(strict_types=1);

namespace App\Support;

use Illuminate\Support\Facades\Http;

/**
 * Client for the CeciliaBot API and assets: English texts and images that Fribbels does not ship.
 */
class CeciliaBot
{
    private const API = 'https://cecilia-bot-api.vercel.app/api/v1';

    private const ASSETS = 'https://raw.githubusercontent.com/CeciliaBot/E7Assets-Temp/main/assets';

    /**
     * Every hero or artifact, with its CeciliaBot slug (_id), game code (id) and name.
     *
     * @return array<int, array<string, mixed>>
     */
    public function list(string $type): array
    {
        return Http::timeout(30)->get(self::API . '/getList', ['list' => $type])->throw()->json() ?? [];
    }

    /** @return array<string, mixed> */
    public function item(string $type, string $id): array
    {
        return Http::timeout(15)->get(self::API . '/getItem', ['list' => $type, 'id' => $id])->throw()->json() ?? [];
    }

    /** Icon URL for a CeciliaBot artifact id such as "art0252". */
    public function artifactImage(string $id): string
    {
        return self::ASSETS . "/item_arti/{$id}_fu.png";
    }

    public function exists(string $url): bool
    {
        try {
            return Http::timeout(15)->head($url)->successful();
        } catch (\Throwable) {
            return false;
        }
    }

    /**
     * Strip CeciliaBot markup and replace each {{variable}} with its value.
     * Values below 1 are fractions of a thousand (0.012 = 12%); the rest are absolute numbers.
     *
     * Returns null when a placeholder has no value: better no text than a wrong one.
     *
     * @param array<int, array<int, float|int>> $values
     * @param \Closure(array<int, float|int>): (float|int) $pick which number of a level list to show
     */
    public static function text(string $text, array $values, \Closure $pick): ?string
    {
        $index = 0;
        $missing = false;

        $text = preg_replace_callback('/\{\{variable\}\}/', function () use (&$index, &$missing, $values, $pick) {
            // CeciliaBot has gaps (null) in some level lists
            $levels = array_filter($values[$index++] ?? [], 'is_numeric');
            if (!$levels) {
                $missing = true;
                return '';
            }
            $value = $pick($levels);

            return $value < 1 ? round($value * 1000, 1) . '%' : (string) $value;
        }, $text);

        $text = preg_replace(['/\*\*|\+\+/', '/--(.+?)--/s'], ['', '$1'], $text);

        return $missing ? null : trim($text);
    }
}
