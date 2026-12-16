<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Official in-game Spanish name (provided by the site owner). */
    private const SLUG = 'ritual-of-sealing-flames';

    public function up(): void
    {
        DB::table('artifacts')->where('slug', self::SLUG)->update(['name_es' => 'Rito de Contención Ígnea']);
    }

    public function down(): void
    {
        DB::table('artifacts')->where('slug', self::SLUG)->update(['name_es' => 'Ritual de Llamas Selladoras']);
    }
};
