<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Aether is the sixth element (first hero: Psyche). The column was an enum of five values;
     * a string lets a future element in without another migration. The allowed values live in
     * SyncFribbelsData::ELEMENT_MAP.
     */
    public function up(): void
    {
        Schema::table('heroes', function (Blueprint $table) {
            $table->string('element', 20)->change();
        });

        // Psyche was saved as "fire" because the sync did not know the element yet
        DB::table('heroes')->where('hero_code', 'c2188')->update(['element' => 'aether']);
    }

    public function down(): void
    {
        // Not reverted: aether heroes would not fit the old five-value enum
    }
};
