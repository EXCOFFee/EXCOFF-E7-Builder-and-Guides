<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\Artifact;
use App\Models\Hero;
use Illuminate\Support\Str;

/**
 * Fills what new heroes and artifacts are missing after the Fribbels sync.
 * It only writes empty fields, so reviewed texts are never replaced. Anything that
 * fails or is not published yet stays empty and is retried on the next run.
 */
class CeciliaBotEnricher
{
    private const SKILLS = ['S1', 'S2', 'S3'];

    public function __construct(private readonly CeciliaBot $cecilia)
    {
    }

    /** @return int heroes that received skill texts */
    public function heroes(): int
    {
        $pending = Hero::all()->filter(fn (Hero $hero) => self::lacksSkillText($hero));
        if ($pending->isEmpty()) {
            return 0;
        }

        // Matched by game code: CeciliaBot slugs differ from ours ("aekarina", "jacko")
        $ids = array_column($this->cecilia->list('hero'), '_id', 'id');
        $filled = 0;

        foreach ($pending as $hero) {
            $id = $ids[$hero->hero_code] ?? null;
            if (!$id) {
                continue;
            }

            try {
                $skills = $this->fillSkills($hero->skills ?? [], $this->cecilia->item('hero', $id)['skills'] ?? []);
            } catch (\Throwable $e) {
                report($e);
                continue;
            }

            if ($skills !== ($hero->skills ?? [])) {
                $hero->update(['skills' => $skills]);
                $filled++;
            }
        }

        return $filled;
    }

    /** @return int artifacts that received a description (and an image if theirs was broken) */
    public function artifacts(): int
    {
        $pending = Artifact::whereNull('description')->orWhere('description', '')->get();
        if ($pending->isEmpty()) {
            return 0;
        }

        $ids = [];
        foreach ($this->cecilia->list('artifact') as $item) {
            $ids[Str::slug($item['name'])] = $item;
        }
        $filled = 0;

        foreach ($pending as $artifact) {
            $item = $ids[$artifact->slug] ?? null;
            if (!$item) {
                continue;
            }

            try {
                $filled += (int) $this->fillArtifact($artifact, $item);
            } catch (\Throwable $e) {
                report($e);
            }
        }

        return $filled;
    }

    public static function lacksSkillText(Hero $hero): bool
    {
        foreach (self::SKILLS as $key) {
            if (empty($hero->skills[$key]['description'])) {
                return true;
            }
        }

        return false;
    }

    /** @param array<string, mixed> $item entry of the CeciliaBot artifact list */
    private function fillArtifact(Artifact $artifact, array $item): bool
    {
        $changes = [];

        if (!$this->cecilia->exists((string) $artifact->icon)) {
            $image = $this->cecilia->artifactImage($item['id']);
            // Without a working image keep it pending, so it is retried tomorrow
            if (!$this->cecilia->exists($image)) {
                return false;
            }
            $changes['image_url'] = $image;
        }

        $detail = $this->cecilia->item('artifact', $item['_id']);
        // Value at +30
        $description = CeciliaBot::text($detail['description'] ?? '', $detail['values'] ?? [], fn (array $levels) => end($levels));
        if ($description) {
            $changes['description'] = $description;
        }

        if (!$changes) {
            return false;
        }

        $artifact->update($changes);

        return true;
    }

    /**
     * @param array<string, mixed> $skills
     * @param array<int, array<string, mixed>> $source
     * @return array<string, mixed>
     */
    private function fillSkills(array $skills, array $source): array
    {
        // Value of a fully enhanced skill
        $enhanced = fn (array $levels) => array_sum($levels);

        foreach ($source as $data) {
            $key = 'S' . ($data['skill'] ?? '');
            if (!in_array($key, self::SKILLS, true) || !empty($skills[$key]['description'])) {
                continue;
            }

            // The awakened version is what a 6★ hero uses
            $current = array_merge($data, array_filter($data['awakened'] ?? []));
            $description = CeciliaBot::text($current['description'] ?? '', $current['values'] ?? [], $enhanced);
            if (!$description) {
                continue;
            }

            $text = ['name' => $current['name'] ?? '', 'description' => $description];
            if (($current['cooldown'] ?? 0) > 0) {
                $text['cooldown'] = (int) $current['cooldown'];
            }
            if (!empty($current['passive'])) {
                $text['passive'] = true;
            }
            if (!empty($current['soulburn'])) {
                $text['soulburn'] = true;
                $text['soulburn_souls'] = (int) ($current['soul_requirement'] ?? 0);
                $text['soulburn_effect'] = CeciliaBot::text($current['soul_description'] ?? '', [], $enhanced);
            }

            // Keeps the damage multipliers Fribbels already put there
            $skills[$key] = array_merge($skills[$key] ?? [], $text);
        }

        return $skills;
    }
}
