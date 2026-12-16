'use client';

import Image from 'next/image';
import { useTranslations } from '@/hooks/useTranslations';
import { CLASS_IMAGES, ELEMENT_IMAGES } from '@/lib/heroAssets';

/** Filters for hero/artifact pickers. `cls === 'universal'` means an artifact with no class. */
export interface PickerFilterValues {
    element: string;
    cls: string;
    rarity: number | null;
}

export const EMPTY_PICKER_FILTERS: PickerFilterValues = { element: '', cls: '', rarity: null };

export interface FilterableItem {
    element?: string | null;
    class?: string | null;
    rarity?: number | null;
}

/** True when the item passes every active filter (the pickers already hold the full list). */
export function matchesPickerFilters(item: FilterableItem, filters: PickerFilterValues): boolean {
    if (filters.element && item.element !== filters.element) return false;
    if (filters.cls === 'universal' ? item.class != null : filters.cls && item.class !== filters.cls) return false;
    if (filters.rarity && item.rarity !== filters.rarity) return false;
    return true;
}

export function hasActivePickerFilters(filters: PickerFilterValues): boolean {
    return Boolean(filters.element || filters.cls || filters.rarity);
}

const RARITY_COLORS: Record<number, string> = { 5: 'text-e7-gold', 4: 'text-purple-400', 3: 'text-blue-400' };

const chip = (active: boolean) =>
    `rounded-md transition-colors ${active ? 'bg-e7-gold/20 ring-1 ring-e7-gold' : 'bg-white/4 opacity-70 hover:bg-white/6 hover:opacity-100'}`;

/**
 * Element / class / stars buttons for the hero and artifact pickers, same look as the /heroes filters.
 * Heroes: element + class + rarity. Artifacts: class (with "Universal") + rarity.
 */
export function PickerFilters({
    value,
    onChange,
    showElement = false,
    showUniversal = false,
    rarities = [5, 4, 3],
}: {
    value: PickerFilterValues;
    onChange: (value: PickerFilterValues) => void;
    showElement?: boolean;
    showUniversal?: boolean;
    rarities?: number[];
}) {
    const { t } = useTranslations();
    const set = (patch: Partial<PickerFilterValues>) => onChange({ ...value, ...patch });

    return (
        <div className="space-y-2 px-2 pb-2">
            {showElement && (
                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('heroes.filterElement', 'Element')}>
                    {Object.entries(ELEMENT_IMAGES).map(([el, img]) => (
                        <button
                            key={el}
                            type="button"
                            aria-pressed={value.element === el}
                            onClick={() => set({ element: value.element === el ? '' : el })}
                            title={t(`elements.${el}`, el)}
                            className={`h-8 w-8 p-0.5 ${chip(value.element === el)}`}
                        >
                            <Image src={img} alt={t(`elements.${el}`, el)} width={28} height={28} className="h-full w-full object-contain" />
                        </button>
                    ))}
                </div>
            )}
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('heroes.filterClass', 'Class')}>
                {Object.entries(CLASS_IMAGES).map(([cls, img]) => (
                    <button
                        key={cls}
                        type="button"
                        aria-pressed={value.cls === cls}
                        onClick={() => set({ cls: value.cls === cls ? '' : cls })}
                        title={t(`classes.${cls}`, cls)}
                        className={`h-8 w-8 p-0.5 ${chip(value.cls === cls)}`}
                    >
                        <Image src={img} alt={t(`classes.${cls}`, cls)} width={28} height={28} className="h-full w-full object-contain" />
                    </button>
                ))}
                {showUniversal && (
                    <button
                        type="button"
                        aria-pressed={value.cls === 'universal'}
                        onClick={() => set({ cls: value.cls === 'universal' ? '' : 'universal' })}
                        className={`h-8 px-2 text-xs text-slate-200 ${chip(value.cls === 'universal')}`}
                    >
                        {t('common.universal', 'Universal')}
                    </button>
                )}
            </div>
            <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label={t('heroes.filterRarity', 'Rarity')}>
                {rarities.map((rarity) => (
                    <button
                        key={rarity}
                        type="button"
                        aria-pressed={value.rarity === rarity}
                        onClick={() => set({ rarity: value.rarity === rarity ? null : rarity })}
                        title={`${rarity} ${t('common.stars', 'Stars')}`}
                        aria-label={`${rarity} ${t('common.stars', 'Stars')}`}
                        className={`h-8 px-2 text-xs ${RARITY_COLORS[rarity] ?? 'text-slate-300'} ${chip(value.rarity === rarity)}`}
                    >
                        {'★'.repeat(rarity)}
                    </button>
                ))}
                {hasActivePickerFilters(value) && (
                    <button
                        type="button"
                        onClick={() => onChange(EMPTY_PICKER_FILTERS)}
                        className="ml-auto text-xs text-e7-gold hover:underline"
                    >
                        {t('common.clearFilters', 'Clear filters')}
                    </button>
                )}
            </div>
        </div>
    );
}
