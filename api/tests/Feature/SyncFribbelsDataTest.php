<?php

namespace Tests\Feature;

use App\Models\Artifact;
use App\Models\Hero;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

/**
 * data:sync must refresh what Fribbels owns (stats, imprint, multipliers) without
 * wiping curated data (skill texts, names, slugs, artifact descriptions and codes).
 */
class SyncFribbelsDataTest extends TestCase
{
    use RefreshDatabase;

    /** CeciliaBot responses for the next fakeFribbels(); anything else answers 404. */
    private array $cecilia = [];

    private function fribbelsHero(string $id, string $name, array $overrides = []): array
    {
        return array_replace_recursive([
            '_id' => $id, 'code' => 'c9999', 'name' => $name, 'rarity' => 5,
            'attribute' => 'wind', 'role' => 'assassin',
            'calculatedStatus' => ['lv60SixStarFullyAwakened' => [
                'atk' => 1200, 'def' => 600, 'hp' => 6000, 'spd' => 120, 'chc' => 0.15, 'chd' => 1.5, 'eff' => 0, 'efr' => 0,
            ]],
            'self_devotion' => ['type' => 'att_rate', 'grades' => ['B' => 0.07, 'SSS' => 0.21]],
            'skills' => ['S1' => ['rate' => 1.1, 'pow' => 1, 'targets' => 1, 'hitTypes' => ['crit'], 'options' => []]],
        ], $overrides);
    }

    private function fakeFribbels(array $heroes, array $artifacts = []): void
    {
        Http::preventStrayRequests();
        Http::fake(array_merge([
            '*herodata.json' => Http::response($heroes),
            '*artifactdata.json' => Http::response($artifacts),
        ], $this->cecilia, ['*' => Http::response([], 404)]));
    }

    private function existingHero(string $code, string $name, array $overrides = []): Hero
    {
        return Hero::create(array_merge([
            'code' => $code, 'hero_code' => 'c9999', 'name' => $name, 'slug' => 'my-curated-slug',
            'element' => 'earth', 'class' => 'thief', 'rarity' => 5,
            'base_stats' => ['atk' => 1, 'def' => 1, 'hp' => 1, 'spd' => 1],
            'skills' => ['S1' => ['name' => 'Curated Strike', 'description' => 'Curated text', 'cooldown' => 0, 'soulburn' => true, 'soulburn_effect' => 'Extra turn', 'rate' => 0.5]],
            'self_devotion' => ['type' => 'att_rate', 'grades' => ['SSS' => 0.168]],
            'image_url' => 'https://example.test/curated.png',
            'data_hash' => 'old',
        ], $overrides));
    }

    public function test_sync_refreshes_fribbels_data_and_keeps_curated_fields(): void
    {
        $hero = $this->existingHero('test-hero', 'Test Hero');
        $this->fakeFribbels(['Test Hero' => $this->fribbelsHero('test-hero', 'Test Hero Renamed')]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $hero->refresh();
        $this->assertSame(1200, $hero->base_stats['atk']);
        $this->assertSame(0.21, $hero->self_devotion['grades']['SSS']);
        $this->assertSame(1.1, $hero->skills['S1']['rate']);
        $this->assertSame(1, $hero->skills['S1']['targets']);
        // Curated fields survive
        $this->assertSame('Curated Strike', $hero->skills['S1']['name']);
        $this->assertSame('Curated text', $hero->skills['S1']['description']);
        $this->assertTrue($hero->skills['S1']['soulburn']);
        $this->assertSame('Test Hero', $hero->name);
        $this->assertSame('my-curated-slug', $hero->slug);
        $this->assertSame('https://example.test/curated.png', $hero->image_url);
    }

    public function test_sync_skips_stats_known_to_be_wrong_in_fribbels(): void
    {
        $diene = $this->existingHero('diene', 'Diene', ['base_stats' => ['atk' => 649, 'def' => 694, 'hp' => 5254, 'spd' => 105]]);
        $this->fakeFribbels(['Diene' => $this->fribbelsHero('diene', 'Diene')]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $diene->refresh();
        $this->assertSame(649, $diene->base_stats['atk']);
        $this->assertSame(0.21, $diene->self_devotion['grades']['SSS']);
    }

    public function test_sync_creates_new_heroes(): void
    {
        $this->fakeFribbels(['Brand New' => $this->fribbelsHero('brand-new', 'Brand New')]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $hero = Hero::where('code', 'brand-new')->firstOrFail();
        $this->assertSame('earth', $hero->element);
        $this->assertSame('thief', $hero->class);
        $this->assertSame('brand-new', $hero->slug);
    }

    public function test_sync_keeps_artifact_description_code_and_image(): void
    {
        // Artefacto que NO está en custom_artifacts.json: solo lo toca la parte de Fribbels
        $artifact = Artifact::create([
            'code' => 'a9001', 'name' => 'Test Relic', 'slug' => 'test-relic', 'name_es' => 'Reliquia de prueba',
            'class' => 'warrior', 'rarity' => 4, 'description' => 'Increases Attack by 20%.',
            'image_url' => 'https://example.test/art9001.png',
        ]);
        $this->fakeFribbels([], ['Test Relic' => [
            'code' => 'efz99', 'name' => 'Test Relic', 'rarity' => 5, 'role' => 'assassin', 'stats' => ['attack' => 21],
        ]]);

        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();

        $artifact->refresh();
        $this->assertSame('thief', $artifact->class);
        $this->assertSame(5, $artifact->rarity);
        $this->assertSame('a9001', $artifact->code);
        $this->assertSame('Increases Attack by 20%.', $artifact->description);
        $this->assertSame('https://example.test/art9001.png', $artifact->image_url);
        $this->assertSame('Reliquia de prueba', $artifact->name_es);
    }

    public function test_generic_artifacts_are_universal_not_warrior(): void
    {
        // Existing record wrongly saved as warrior by the old sync
        Artifact::create([
            'code' => 'a9002', 'name' => 'Old Generic', 'slug' => 'old-generic', 'class' => 'warrior', 'rarity' => 5,
        ]);
        $this->fakeFribbels([], [
            'Old Generic' => ['code' => 'efz98', 'name' => 'Old Generic', 'rarity' => 5, 'role' => '', 'stats' => []],
            'New Generic' => ['code' => 'efz97', 'name' => 'New Generic', 'rarity' => 4, 'role' => '', 'stats' => []],
        ]);

        $this->artisan('data:sync', ['--artifacts-only' => true, '--force' => true])->assertSuccessful();

        $this->assertNull(Artifact::where('slug', 'old-generic')->value('class'));
        $this->assertNull(Artifact::where('slug', 'new-generic')->value('class'));
        $this->assertSame(4, Artifact::where('slug', 'new-generic')->value('rarity'));
    }

    public function test_unknown_artifact_role_is_not_saved_as_warrior(): void
    {
        Artifact::create([
            'code' => 'a9003', 'name' => 'Knight Relic', 'slug' => 'knight-relic', 'class' => 'knight', 'rarity' => 5,
        ]);
        $this->fakeFribbels([], [
            'Knight Relic' => ['code' => 'efz96', 'name' => 'Knight Relic', 'rarity' => 5, 'role' => 'pilot', 'stats' => []],
            'Odd Relic' => ['code' => 'efz95', 'name' => 'Odd Relic', 'rarity' => 5, 'role' => 'pilot', 'stats' => []],
        ]);

        $this->artisan('data:sync', ['--artifacts-only' => true, '--force' => true])->assertSuccessful();

        $this->assertSame('knight', Artifact::where('slug', 'knight-relic')->value('class'));
        $this->assertFalse(Artifact::where('slug', 'odd-relic')->exists());
    }

    public function test_custom_artifacts_keep_their_curated_text(): void
    {
        $this->fakeFribbels([], ["Flame Dragon's Jewel" => [
            'code' => 'efa34', 'name' => "Flame Dragon's Jewel", 'rarity' => 5, 'role' => 'assassin',
        ]]);

        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();

        $artifact = Artifact::where('slug', 'flame-dragons-jewel')->firstOrFail();
        $this->assertSame('a0247', $artifact->code);
        $this->assertStringStartsWith('Increases Attack by 20%.', $artifact->description);
        $this->assertStringEndsWith('art0247_fu.png', $artifact->image_url);
    }

    private function genericArtifact(string $name, string $code, string $role = '', int $rarity = 5): array
    {
        return ['code' => $code, 'name' => $name, 'rarity' => $rarity, 'role' => $role];
    }

    public function test_artifacts_sharing_a_code_are_all_created_and_do_not_overwrite_each_other(): void
    {
        $this->fakeFribbels([], [
            'First Relic' => $this->genericArtifact('First Relic', 'efz01', 'ranger'),
            'Second Relic' => $this->genericArtifact('Second Relic', 'efz01'),
        ]);

        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();
        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();

        $this->assertSame('ranger', Artifact::where('slug', 'first-relic')->firstOrFail()->class);
        $this->assertSame('efz01-second-relic', Artifact::where('slug', 'second-relic')->firstOrFail()->code);
    }

    public function test_renamed_artifact_with_a_unique_code_is_not_duplicated(): void
    {
        Artifact::create(['code' => 'efz02', 'name' => 'Old Name', 'slug' => 'old-name', 'class' => 'mage', 'rarity' => 5]);
        $this->fakeFribbels([], ['New Name' => $this->genericArtifact('New Name', 'efz02')]);

        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();

        $this->assertDatabaseMissing('artifacts', ['slug' => 'new-name']);
        // Empty role in Fribbels = universal artifact
        $this->assertNull(Artifact::where('slug', 'old-name')->firstOrFail()->class);
    }

    public function test_known_duplicate_spelling_is_ignored(): void
    {
        $this->fakeFribbels([], ['Elegiac Candles' => $this->genericArtifact('Elegiac Candles', 'efr25')]);

        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();

        $this->assertDatabaseMissing('artifacts', ['slug' => 'elegiac-candles']);
    }

    public function test_new_artifact_gets_image_and_description_from_cecilia_bot(): void
    {
        $this->cecilia = [
            '*getList?list=artifact' => Http::response([['_id' => 'new-relic', 'id' => 'art9999', 'name' => 'New Relic']]),
            '*getItem?list=artifact&id=new-relic' => Http::response([
                'description' => '**Increases Attack** by {{variable}}.', 'values' => [[0.006, 0.012]],
            ]),
            '*art9999_fu.png' => Http::response(''),
        ];
        $this->fakeFribbels([], ['New Relic' => $this->genericArtifact('New Relic', 'efz03', 'knight')]);

        $this->artisan('data:sync', ['--artifacts-only' => true])->assertSuccessful();

        $artifact = Artifact::where('slug', 'new-relic')->firstOrFail();
        $this->assertSame('Increases Attack by 12%.', $artifact->description);
        $this->assertStringEndsWith('art9999_fu.png', $artifact->image_url);
        $this->assertSame($artifact->image_url, $artifact->icon);
    }

    public function test_new_hero_gets_skill_texts_matched_by_game_code(): void
    {
        $this->cecilia = [
            '*getList?list=hero' => Http::response([['_id' => 'brandnew', 'id' => 'c9999', 'name' => 'Brand New']]),
            '*getItem?list=hero&id=brandnew' => Http::response(['skills' => [[
                'skill' => 1, 'name' => 'Slash', 'description' => 'Has a {{variable}} chance to **stun**.',
                'values' => [[0.035, 0.005, 0.01]], 'cooldown' => 3,
                'soulburn' => true, 'soul_requirement' => 10, 'soul_description' => 'Grants an extra turn.',
            ]]]),
        ];
        $this->fakeFribbels(['Brand New' => $this->fribbelsHero('brand-new', 'Brand New')]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $skill = Hero::where('code', 'brand-new')->firstOrFail()->skills['S1'];
        $this->assertSame('Has a 50% chance to stun.', $skill['description']);
        $this->assertSame('Grants an extra turn.', $skill['soulburn_effect']);
        $this->assertSame(1.1, $skill['rate']);
    }

    public function test_cecilia_bot_never_replaces_existing_skill_text(): void
    {
        $hero = $this->existingHero('test-hero', 'Test Hero');
        $this->cecilia = [
            '*getList?list=hero' => Http::response([['_id' => 'test-hero', 'id' => 'c9999', 'name' => 'Test Hero']]),
            '*getItem?list=hero&id=test-hero' => Http::response(['skills' => [
                ['skill' => 1, 'name' => 'Other', 'description' => 'Other text'],
            ]]),
        ];
        $this->fakeFribbels([]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $this->assertSame('Curated text', $hero->refresh()->skills['S1']['description']);
    }

    public function test_sync_succeeds_when_cecilia_bot_is_down(): void
    {
        $this->cecilia = ['*cecilia-bot-api*' => Http::response('', 500)];
        $this->fakeFribbels(['Brand New' => $this->fribbelsHero('brand-new', 'Brand New')]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $this->assertDatabaseHas('heroes', ['code' => 'brand-new']);
    }

    public function test_text_with_an_unknown_value_is_left_empty(): void
    {
        $this->assertNull(\App\Support\CeciliaBot::text('Deals {{variable}}.', [], fn (array $l) => end($l)));
    }

    public function test_aether_element_is_saved_and_filterable(): void
    {
        $this->fakeFribbels(['Psyche' => $this->fribbelsHero('psyche', 'Psyche', ['attribute' => 'aether', 'role' => 'knight'])]);

        $this->artisan('data:sync', ['--heroes-only' => true])->assertSuccessful();

        $this->assertSame('aether', Hero::where('code', 'psyche')->firstOrFail()->element);
        $this->getJson('/api/heroes?element=aether')->assertOk()->assertJsonPath('data.0.element', 'aether');
    }

    public function test_unknown_element_is_not_saved_as_fire(): void
    {
        $existing = $this->existingHero('known-hero', 'Known Hero', ['element' => 'ice']);
        $this->fakeFribbels([
            'Known Hero' => $this->fribbelsHero('known-hero', 'Known Hero', ['attribute' => 'void']),
            'New One' => $this->fribbelsHero('new-one', 'New One', ['attribute' => 'void']),
        ]);

        $this->artisan('data:sync', ['--heroes-only' => true])->expectsOutputToContain('2 failed')->assertSuccessful();

        $this->assertSame('ice', $existing->refresh()->element);
        $this->assertDatabaseMissing('heroes', ['code' => 'new-one']);
    }
}
