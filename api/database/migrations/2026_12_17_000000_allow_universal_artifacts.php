<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Universal (non class-bound) artifacts get a null class instead of a fake "warrior".
     * The real values are backfilled by `data:sync --artifacts-only --force`.
     */
    public function up(): void
    {
        Schema::table('artifacts', function (Blueprint $table) {
            $table->string('class', 20)->nullable()->change();
        });
    }

    public function down(): void
    {
        // Not reverted: an enum NOT NULL column cannot hold universal artifacts
    }
};
