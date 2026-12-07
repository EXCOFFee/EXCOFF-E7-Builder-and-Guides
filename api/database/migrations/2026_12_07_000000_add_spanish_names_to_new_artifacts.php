<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /** Official in-game Spanish names (provided by the site owner). */
    private const NAMES = [
        'a-bosss-dignity' => 'Majestad de la Jefa',
        'covert-service' => 'Servicio Encubierto',
    ];

    public function up(): void
    {
        foreach (self::NAMES as $slug => $name) {
            DB::table('artifacts')->where('slug', $slug)->update(['name_es' => $name]);
        }
    }

    public function down(): void
    {
        DB::table('artifacts')->whereIn('slug', array_keys(self::NAMES))->update(['name_es' => null]);
    }
};
