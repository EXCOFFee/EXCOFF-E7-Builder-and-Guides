'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useQuery } from '@tanstack/react-query';
import { heroApi } from '@/lib/api';
import { useTranslations } from '@/hooks/useTranslations';
import { useFileDrop } from '@/hooks/useFileDrop';
import { TeamCompositionSelector, Team } from '@/components/guides/TeamCompositionSelector';
import { teamsProblem } from '@/components/guides/teamTypes';
import { useRequireAuth } from '@/hooks/useAuth';
import { useNavigateFresh } from '@/hooks/useNavigateFresh';
import { previewUrl } from '@/lib/objectUrl';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

const CATEGORIES = [
    { id: 'general', label: 'General', emoji: '📖', key: 'general' },
    { id: 'pve', label: 'PVE', emoji: '🐉', key: 'pve' },
    { id: 'rta', label: 'RTA', emoji: '⚔️', key: 'rta' },
    { id: 'guild_war', label: 'Guild War', emoji: '🏰', key: 'guild_war' },
    { id: 'arena', label: 'Arena', emoji: '🏆', key: 'arena' },
    { id: 'heroes', label: 'Heroes', emoji: '🦸', key: 'heroes' },
    { id: 'tier_list', label: 'Tier List', emoji: '📊', key: 'tier_list' },
    { id: 'character_guide', label: 'Character Guide', emoji: '📋', key: 'character_guide' },
];

interface Hero {
    id: number;
    name: string;
    slug: string;
    image_url?: string;
}


export default function CreateGuidePage() {
    const router = useRouter();
    const navigateFresh = useNavigateFresh();
    const { t } = useTranslations();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const isAuthenticated = useRequireAuth();

    // Form state
    const [title, setTitle] = useState('');
    const [category, setCategory] = useState('general');
    const [description, setDescription] = useState('');
    const [content, setContent] = useState('');
    const [videoUrl, setVideoUrl] = useState('');
    const [images, setImages] = useState<File[]>([]);
    const imageDrop = useFileDrop({ onFiles: (files) => setImages((prev) => [...prev, ...files].slice(0, 5)) });

    // Team compositions state (replaces old recommended heroes/artifacts)
    const [teams, setTeams] = useState<Team[]>([]);

    // Anonymous option
    const [isAnonymous, setIsAnonymous] = useState(false);
    // Language selector
    const [language, setLanguage] = useState('en');

    const LANGUAGES = ['en', 'es', 'ko', 'ja', 'zh', 'pt'];
    const LANGUAGE_LABELS: Record<string, string> = {
        en: 'English',
        es: 'Español',
        ko: '한국어',
        ja: '日本語',
        zh: '中文',
        pt: 'Português',
    };

    // Get search params for pre-selection (removed - no longer needed)

    // Removed preselected hero logic - no longer using hero_id field

    // Fetch heroes for selector
    const { data: heroesData } = useQuery({
        queryKey: ['heroes-list'],
        queryFn: async () => {
            const response = await heroApi.list({});
            return response.data;
        },
        enabled: isAuthenticated,
    });

    const heroes: Hero[] = heroesData?.data || [];


    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        // Cada héroe de un equipo va con su build (la API también lo exige)
        const problem = teamsProblem(teams);
        if (problem) {
            setError(problem === 'empty'
                ? t('guides.teamEmptyError', 'Add at least one hero to each team, or remove the empty team.')
                : t('guides.teamBuildError', 'Pick a build for every hero in your teams.'));
            return;
        }
        setIsSubmitting(true);

        const token = localStorage.getItem('auth_token');
        if (!token) {
            router.push('/login');
            return;
        }

        try {
            const formData = new FormData();
            formData.append('title', title);
            formData.append('category', category);
            if (description) formData.append('description', description);
            if (content) formData.append('gameplay_content', content);
            if (videoUrl) formData.append('video_url', videoUrl);

            // Append images
            images.forEach((image, index) => {
                formData.append(`images[${index}]`, image);
            });

            // Append teams as JSON
            if (teams.length > 0) {
                formData.append('teams', JSON.stringify(teams));
            }

            // Add anonymous option
            formData.append('is_anonymous', isAnonymous ? '1' : '0');
            // Add language
            formData.append('language', language);

            const response = await fetch(`${API_URL}/guides`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData,
            });

            if (!response.ok) {
                // Check if response is JSON before parsing
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const data = await response.json();
                    throw new Error(data.message || 'Error al crear la guía');
                } else {
                    throw new Error(`Error del servidor (${response.status}). Por favor intenta de nuevo.`);
                }
            }

            const guide = await response.json();
            navigateFresh(`/guides/${guide.slug}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Error desconocido');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (!isAuthenticated) {
        return null;
    }

    return (
        <div className="min-h-screen bg-e7-void py-8 px-4">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <Link href="/guides" className="text-e7-gold hover:text-e7-text-gold text-sm mb-2 inline-flex items-center gap-2 group transition-colors">
                        <span className="group-hover:-translate-x-1 transition-transform">←</span> {t('guides.backToGuides', 'Back to Guides')}
                    </Link>
                    <h1 className="font-hero font-normal text-4xl text-slate-50 tracking-normal mb-2">{t('guidesCreate.createGuide', 'Create New Guide')}</h1>
                    <p className="text-slate-400">
                        {t('guidesCreate.shareKnowledge', 'Share your knowledge with the community')}
                    </p>
                </div>

                <form onSubmit={handleSubmit}>
                    <Card className="glass-panel border-e7-gold/20 rounded-xl overflow-hidden">
                        <CardHeader className="border-b border-e7-gold/10">
                            <CardTitle className="text-e7-gold">{t('guides.guideInfo', 'Guide Information')}</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6 pt-6">
                            {/* Title */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guides.titleLabel', 'Title')} *
                                </label>
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder={t('guides.titlePlaceholder', 'E.g., Complete Arbiter Vildred Guide for RTA')}
                                    className="bg-e7-void border-e7-gold/30 text-white"
                                    required
                                />
                            </div>

                            {/* Category */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guides.category', 'Category')} *
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {CATEGORIES.map((cat) => (
                                        <button
                                            key={cat.id}
                                            type="button"
                                            onClick={() => setCategory(cat.id)}
                                            className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${category === cat.id
                                                ? 'bg-e7-gold/20 text-e7-gold border border-e7-gold'
                                                : 'bg-e7-void text-gray-400 border border-e7-gold/20 hover:border-e7-gold/50'
                                                }`}
                                        >
                                            {t(`guides.categories.${cat.key}`, cat.label)}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Video URL */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guides.videoUrl', 'Video URL (optional)')}
                                </label>
                                <Input
                                    value={videoUrl}
                                    onChange={(e) => setVideoUrl(e.target.value)}
                                    placeholder="https://youtube.com/watch?v=..."
                                    className="bg-e7-void border-e7-gold/30 text-white"
                                />
                                <p className="text-xs text-gray-400 mt-1">
                                    {t('guidesCreate.videoSupport', 'We support YouTube, Twitch and Bilibili')}
                                </p>
                            </div>

                            {/* Image Upload */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guides.imagesOptional', 'Images (optional)')}
                                </label>
                                <div
                                    {...imageDrop.dropProps}
                                    className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer ${imageDrop.isDragging ? 'border-e7-gold bg-e7-gold/10' : 'border-e7-gold/30 hover:border-e7-gold/50'}`}
                                    onClick={() => document.getElementById('image-upload')?.click()}
                                >
                                    <input
                                        id="image-upload"
                                        type="file"
                                        accept="image/jpeg,image/png,image/gif,image/webp"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            const files = Array.from(e.target.files || []);
                                            setImages(prev => [...prev, ...files].slice(0, 5));
                                        }}
                                    />
                                    <div className="text-gray-400">
                                        📷 {t('guidesCreate.clickToUpload', 'Click or drag images here')}
                                    </div>
                                    <p className="text-xs text-gray-400 mt-1">
                                        {t('guidesCreate.maxImages', 'Maximum 5 images (JPEG, PNG, GIF, WebP)')}
                                    </p>
                                </div>
                                {images.length > 0 && (
                                    <div className="flex flex-wrap gap-2 mt-3">
                                        {images.map((file, index) => (
                                            <div key={index} className="relative">
                                                {/* eslint-disable-next-line @next/next/no-img-element -- previsualización en el formulario (blob: o imagen ya subida), no pasa por next/image */}
                                                <img
                                                    src={previewUrl(file)}
                                                    alt=""
                                                    className="w-20 h-20 object-cover rounded border border-e7-gold/30"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setImages(prev => prev.filter((_, i) => i !== index))}
                                                    className="absolute -top-2 -right-2 w-5 h-5 bg-red-600 text-white rounded-full text-xs flex items-center justify-center hover:bg-red-500"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guides.descriptionLabel', 'Brief Description')}
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder={t('guides.descriptionPlaceholder', 'A brief description of what this guide covers...')}
                                    rows={3}
                                    className="w-full px-4 py-2 rounded-lg bg-e7-void border border-e7-gold/30 text-white focus:border-e7-gold outline-none resize-none"
                                />
                            </div>

                            {/* Content */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guides.content', 'Guide Content')} *
                                </label>
                                <textarea
                                    value={content}
                                    onChange={(e) => setContent(e.target.value)}
                                    placeholder={t('guides.contentPlaceholder', 'Write your guide content here...')}
                                    rows={15}
                                    className="w-full px-4 py-2 rounded-lg bg-e7-void border border-e7-gold/30 text-white focus:border-e7-gold outline-none resize-none font-mono text-sm"
                                    required
                                />
                                <p className="text-xs text-gray-400 mt-1">
                                    {t('guidesCreate.markdownSupport', 'Supports Markdown: **bold**, *italic*, ## Headers, - Lists')}
                                </p>
                            </div>

                            {/* Team Compositions */}
                            <TeamCompositionSelector
                                teams={teams}
                                onChange={setTeams}
                                availableHeroes={heroes}
                            />

                            {/* Error message */}
                            {error && (
                                <div className="p-4 rounded-lg bg-red-900/30 border border-red-500/50 text-red-400">
                                    {error}
                                </div>
                            )}

                            {/* Language selector */}
                            <div className="space-y-2">
                                <label className="text-slate-300 text-sm font-medium">{t('language.selectLanguage', 'Language')}</label>
                                <select
                                    aria-label={t('language.selectLanguage', 'Language')}
                                    value={language}
                                    onChange={(e) => setLanguage(e.target.value)}
                                    className="w-full bg-e7-void/50 border border-e7-gold/20 text-slate-200 rounded-lg px-4 py-3 focus:border-e7-gold focus:ring-e7-gold/30"
                                >
                                    {LANGUAGES.map((lang) => (
                                        <option key={lang} value={lang}>{LANGUAGE_LABELS[lang]}</option>
                                    ))}
                                </select>
                            </div>

                            {/* Anonymous option */}
                            <div className="flex items-center gap-3 p-4 bg-e7-void/30 rounded-lg border border-e7-gold/20">
                                <input
                                    type="checkbox"
                                    id="isAnonymous"
                                    checked={isAnonymous}
                                    onChange={(e) => setIsAnonymous(e.target.checked)}
                                    className="w-5 h-5 rounded border-e7-gold/30 bg-e7-void text-e7-gold focus:ring-e7-gold/30 cursor-pointer"
                                />
                                <label htmlFor="isAnonymous" className="text-slate-300 cursor-pointer">
                                    {t('guides.publishAnonymous', 'Publish anonymously')}
                                    <span className="block text-xs text-slate-400">{t('guides.anonymousDescription', 'Your username will not appear on this guide')}</span>
                                </label>
                            </div>

                            {/* Submit buttons */}
                            <div className="flex gap-4 justify-end pt-6 border-t border-e7-gold/10">
                                <Link href="/guides">
                                    <Button type="button" variant="outline" className="border-e7-gold/30 text-slate-400 hover:text-slate-200 hover:border-e7-gold/50">
                                        {t('common.cancel', 'Cancel')}
                                    </Button>
                                </Link>
                                <Button
                                    type="submit"
                                    disabled={isSubmitting || !title || !content}
                                    className="btn-gold shadow-lg shadow-e7-gold/20 hover:shadow-e7-gold/40 disabled:opacity-50"
                                >
                                    {isSubmitting ? t('guidesCreate.publishing', 'Publishing...') : t('guidesCreate.publishGuide', 'Publish Guide')}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>
            </div>
        </div>
    );
}
