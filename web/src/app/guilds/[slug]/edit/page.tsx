'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useTranslations } from '@/hooks/useTranslations';
import { useFileDrop } from '@/hooks/useFileDrop';
import { useNavigateFresh } from '@/hooks/useNavigateFresh';
import { previewUrl } from '@/lib/objectUrl';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

const SERVERS = ['global', 'europe', 'asia', 'japan', 'korea', 'china'];
const LANGUAGES = ['en', 'es', 'ko', 'ja', 'zh', 'pt'];
const TAGS = [
    'casual', 'chill', 'semi_competitive', 'competitive_all',
    'competitive_gw', 'competitive_rta', 'whatsapp', 'discord',
    'other_social', 'beginner', 'help_improve', 'active',
    'mystic_x3', 'mystic_x4', 'mystic_x5', 'guild_buffs_24_7'
];

const SERVER_LABELS: Record<string, string> = {
    global: 'Global',
    europe: 'Europe',
    asia: 'Asia',
    japan: 'Japan',
    korea: 'Korea',
    china: 'China',
};

const SERVER_FLAGS: Record<string, string> = {
    global: '🌍',
    europe: '🇪🇺',
    asia: '🌏',
    japan: '🇯🇵',
    korea: '🇰🇷',
    china: '🇨🇳',
};

const LANGUAGE_LABELS: Record<string, string> = {
    en: 'English',
    es: 'Español',
    ko: '한국어',
    ja: '日本語',
    zh: '中文',
    pt: 'Português',
};

export default function EditGuildPostPage() {
    const params = useParams();
    const router = useRouter();
    const navigateFresh = useNavigateFresh();
    const { t } = useTranslations();
    const slug = params.slug as string;

    const [isLoading, setIsLoading] = useState(true);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [server, setServer] = useState('');
    const [language, setLanguage] = useState('');
    const [selectedTags, setSelectedTags] = useState<string[]>([]);
    const [imageUrls, setImageUrls] = useState<string[]>([]);
    const [newImageUrl, setNewImageUrl] = useState('');
    const [imageFiles, setImageFiles] = useState<File[]>([]);
    const imageDrop = useFileDrop({ onFiles: (files) => setImageFiles((prev) => [...prev, ...files].slice(0, 5)) });

    // Anonymous option
    const [isAnonymous, setIsAnonymous] = useState(false);

    // Contacts
    const [contacts, setContacts] = useState<{ discord?: string; whatsapp?: string; telegram?: string }>({});

    const TAG_LABELS: Record<string, string> = {
        casual: t('guilds.tags.casual', 'Casual'),
        chill: t('guilds.tags.chill', 'Chill'),
        semi_competitive: t('guilds.tags.semi_competitive', 'Semi Competitive'),
        competitive_all: t('guilds.tags.competitive_all', 'Competitive (All)'),
        competitive_gw: t('guilds.tags.competitive_gw', 'Competitive (GW)'),
        competitive_rta: t('guilds.tags.competitive_rta', 'Competitive (RTA)'),
        whatsapp: t('guilds.tags.whatsapp', 'WhatsApp Group'),
        discord: t('guilds.tags.discord', 'Discord Server'),
        other_social: t('guilds.tags.other_social', 'Other Social'),
        beginner: t('guilds.tags.beginner', 'For Beginners'),
        help_improve: t('guilds.tags.help_improve', 'Help Improve'),
        active: t('guilds.tags.active', 'Be Active'),
        mystic_x3: t('guilds.tags.mystic_x3', 'x3 Mystic'),
        mystic_x4: t('guilds.tags.mystic_x4', 'x4 Mystic'),
        mystic_x5: t('guilds.tags.mystic_x5', 'x5 Mystic'),
        guild_buffs_24_7: t('guilds.tags.guild_buffs_24_7', '24/7 Guild Buffs'),
    };

    // Load existing post data
    useEffect(() => {
        const fetchPost = async () => {
            const token = localStorage.getItem('auth_token');
            if (!token) {
                router.push('/login');
                return;
            }

            try {
                const response = await fetch(`${API_URL}/guilds/${slug}`);
                if (!response.ok) throw new Error('Post not found');
                const data = await response.json();
                const post = data.data;

                setTitle(post.title);
                setDescription(post.description);
                setServer(post.server);
                setLanguage(post.language);
                setSelectedTags(post.tags || []);
                setImageUrls(post.images || []);
                setContacts(post.contacts || {});
            } catch (err) {
                setError(err instanceof Error ? err.message : 'Failed to load post');
            } finally {
                setIsLoading(false);
            }
        };
        fetchPost();
    }, [slug, router]);

    const toggleTag = (tag: string) => {
        setSelectedTags(prev =>
            prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
        );
    };

    const addImageUrl = () => {
        if (newImageUrl && imageUrls.length < 5) {
            setImageUrls([...imageUrls, newImageUrl]);
            setNewImageUrl('');
        }
    };

    const removeImageUrl = (index: number) => {
        setImageUrls(imageUrls.filter((_, i) => i !== index));
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);
        setIsSubmitting(true);

        const token = localStorage.getItem('auth_token');
        if (!token) {
            router.push('/login');
            return;
        }

        try {
            // Use FormData to support file uploads
            const formData = new FormData();
            formData.append('title', title);
            formData.append('description', description);
            formData.append('server', server);
            formData.append('language', language);
            formData.append('tags', JSON.stringify(selectedTags));
            formData.append('_method', 'PUT'); // Laravel method spoofing for FormData

            // Add existing image URLs
            if (imageUrls.length > 0) {
                formData.append('image_urls', JSON.stringify(imageUrls));
            }

            // Add new image files
            imageFiles.forEach((file, index) => {
                formData.append(`images[${index}]`, file);
            });

            // Add anonymous option
            formData.append('is_anonymous', isAnonymous ? '1' : '0');

            // Add contacts if any
            if (contacts.discord || contacts.whatsapp || contacts.telegram) {
                formData.append('contacts', JSON.stringify(contacts));
            }

            const response = await fetch(`${API_URL}/guilds/${slug}`, {
                method: 'POST', // Use POST with _method=PUT for FormData
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData,
            });

            if (!response.ok) {
                const contentType = response.headers.get('content-type');
                if (contentType && contentType.includes('application/json')) {
                    const data = await response.json();
                    throw new Error(data.error?.message || t('guilds.updateError', 'Error updating post'));
                } else {
                    throw new Error(`Error del servidor (${response.status}). Por favor intenta de nuevo.`);
                }
            }

            const result = await response.json();
            navigateFresh(`/guilds/${result.data.slug}`);
        } catch (err) {
            setError(err instanceof Error ? err.message : t('common.unknownError', 'Unknown error'));
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen bg-e7-void flex items-center justify-center">
                <div className="text-slate-400">{t('common.loading', 'Loading...')}</div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-e7-void py-8 px-4">
            <div className="max-w-4xl mx-auto">
                {/* Header */}
                <div className="mb-8">
                    <Link href={`/guilds/${slug}`} className="text-e7-gold hover:text-e7-text-gold text-sm mb-2 inline-flex items-center gap-2 group transition-colors">
                        <span className="group-hover:-translate-x-1 transition-transform">←</span> {t('common.back', 'Back')}
                    </Link>
                    <h1 className="text-3xl font-hero font-normal text-slate-50 tracking-normal">
                        {t('guilds.editPost', 'Edit Guild Post')}
                    </h1>
                </div>

                <form onSubmit={handleSubmit}>
                    <Card className="glass-panel border-e7-gold/20 rounded-xl overflow-hidden">
                        <CardHeader className="border-b border-e7-gold/10">
                            <CardTitle className="text-e7-gold">
                                {t('guilds.postDetails', 'Post Details')}
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-6 pt-6">
                            {/* Title */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guilds.title', 'Title')} *
                                </label>
                                <Input
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    placeholder={t('guilds.titlePlaceholder', 'e.g., Active Guild Looking for Members!')}
                                    className="bg-e7-void border-e7-gold/30 text-white"
                                    required
                                />
                            </div>

                            {/* Server & Language */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        {t('guilds.server', 'Server')} *
                                    </label>
                                    <select
                                        aria-label={t('guilds.server', 'Server')}
                                        value={server}
                                        onChange={(e) => setServer(e.target.value)}
                                        className="w-full px-4 py-2 rounded-lg bg-e7-void border border-e7-gold/30 text-white focus:border-e7-gold outline-none"
                                        required
                                    >
                                        <option value="">{t('guilds.selectServer', 'Select server...')}</option>
                                        {SERVERS.map((s) => (
                                            <option key={s} value={s}>
                                                {SERVER_FLAGS[s]} {SERVER_LABELS[s]}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-sm font-medium text-gray-300 mb-2">
                                        {t('guilds.language', 'Language')} *
                                    </label>
                                    <select
                                        aria-label={t('language.selectLanguage', 'Language')}
                                        value={language}
                                        onChange={(e) => setLanguage(e.target.value)}
                                        className="w-full px-4 py-2 rounded-lg bg-e7-void border border-e7-gold/30 text-white focus:border-e7-gold outline-none"
                                        required
                                    >
                                        <option value="">{t('guilds.selectLanguage', 'Select language...')}</option>
                                        {LANGUAGES.map((l) => (
                                            <option key={l} value={l}>
                                                {LANGUAGE_LABELS[l]}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            {/* Tags */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guilds.tagsLabel', 'Tags')}
                                </label>
                                <div className="flex flex-wrap gap-2">
                                    {TAGS.map((tag) => {
                                        const isMysticTag = tag.startsWith('mystic_');
                                        return (
                                            <button
                                                key={tag}
                                                type="button"
                                                onClick={() => toggleTag(tag)}
                                                className={`px-3 py-1.5 rounded-full text-sm transition-colors flex items-center gap-1 ${selectedTags.includes(tag)
                                                    ? 'bg-purple-600 text-white'
                                                    : 'bg-e7-void border border-e7-gold/30 text-gray-400 hover:border-purple-500'
                                                    }`}
                                            >
                                                {isMysticTag && (
                                                    <Image src="/images/mystic.png" alt="mystic" width={16} height={16} unoptimized />
                                                )}
                                                {TAG_LABELS[tag]}
                                            </button>
                                        );
                                    })}
                                </div>
                            </div>

                            {/* Description */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guilds.description', 'Description')} *
                                </label>
                                <textarea
                                    value={description}
                                    onChange={(e) => setDescription(e.target.value)}
                                    placeholder={t('guilds.descriptionPlaceholder', 'Describe your guild, requirements, benefits...')}
                                    rows={6}
                                    className="w-full px-4 py-2 rounded-lg bg-e7-void border border-e7-gold/30 text-white focus:border-e7-gold outline-none resize-none"
                                    required
                                />
                            </div>

                            {/* Image URLs */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guilds.images', 'Images (optional)')}
                                </label>

                                {/* File Upload */}
                                <div
                                    {...imageDrop.dropProps}
                                    className={`border-2 border-dashed rounded-lg p-4 text-center transition-colors cursor-pointer mb-3 ${imageDrop.isDragging ? 'border-e7-gold bg-e7-gold/10' : 'border-e7-gold/30 hover:border-e7-gold/50'}`}
                                    onClick={() => document.getElementById('guild-image-upload')?.click()}
                                >
                                    <input
                                        id="guild-image-upload"
                                        type="file"
                                        accept="image/jpeg,image/png,image/gif,image/webp"
                                        multiple
                                        className="hidden"
                                        onChange={(e) => {
                                            const files = Array.from(e.target.files || []);
                                            setImageFiles(prev => [...prev, ...files].slice(0, 5));
                                        }}
                                    />
                                    <div className="text-gray-400">
                                        📷 {t('guilds.clickToUpload', 'Click or drag images here')}
                                    </div>
                                </div>

                                {/* Or add via URL */}
                                <div className="flex gap-2 mb-2">
                                    <Input
                                        value={newImageUrl}
                                        onChange={(e) => setNewImageUrl(e.target.value)}
                                        placeholder={t('guilds.imageUrlPlaceholder', 'Or paste image URL...')}
                                        className="bg-e7-void border-e7-gold/30 text-white"
                                    />
                                    <Button
                                        type="button"
                                        onClick={addImageUrl}
                                        disabled={!newImageUrl || (imageUrls.length + imageFiles.length) >= 5}
                                        variant="outline"
                                        className="border-e7-gold/30"
                                    >
                                        {t('common.add', 'Add')}
                                    </Button>
                                </div>
                                <p className="text-xs text-gray-400 mb-2">
                                    {t('guilds.maxImages', 'Maximum 5 images total')}
                                </p>

                                {/* File previews */}
                                {imageFiles.length > 0 && (
                                    <div className="flex flex-wrap gap-2 mb-2">
                                        {imageFiles.map((file, index) => (
                                            <div key={`file-${index}`} className="relative">
                                                {/* eslint-disable-next-line @next/next/no-img-element -- previsualización en el formulario (blob: o imagen ya subida), no pasa por next/image */}
                                                <img
                                                    src={previewUrl(file)}
                                                    alt=""
                                                    className="w-16 h-16 object-cover rounded border border-e7-gold/30"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => setImageFiles(prev => prev.filter((_, i) => i !== index))}
                                                    className="absolute -top-2 -right-2 w-5 h-5 bg-red-600 text-white rounded-full text-xs flex items-center justify-center hover:bg-red-500"
                                                >
                                                    ✕
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* URL previews */}
                                {imageUrls.length > 0 && (
                                    <div className="grid grid-cols-5 gap-2">
                                        {imageUrls.map((url, index) => (
                                            <div key={index} className="relative aspect-square rounded-lg overflow-hidden bg-e7-void border border-e7-gold/20">
                                                <Image
                                                    src={url}
                                                    alt={`Image ${index + 1}`}
                                                    fill
                                                    className="object-cover"
                                                    unoptimized
                                                />
                                                <button
                                                    type="button"
                                                    onClick={() => removeImageUrl(index)}
                                                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center hover:bg-red-600"
                                                >
                                                    ×
                                                </button>
                                            </div>
                                        ))}
                                    </div>
                                )}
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
                                    <div className="font-medium">{t('guilds.publishAnonymously', 'Publish anonymously')}</div>
                                    <div className="text-xs text-gray-400">{t('guilds.anonymousDesc', 'Your username will not appear in this post')}</div>
                                </label>
                            </div>

                            {/* Contact Links */}
                            <div>
                                <label className="block text-sm font-medium text-gray-300 mb-2">
                                    {t('guilds.contactLinks', 'Contact Links')} <span className="text-gray-400">({t('common.optional', 'optional')})</span>
                                </label>
                                <div className="space-y-3">
                                    <div className="flex items-center gap-3">
                                        <span className="w-24 text-sm text-indigo-400">Discord</span>
                                        <Input
                                            value={contacts.discord || ''}
                                            onChange={(e) => setContacts(c => ({ ...c, discord: e.target.value }))}
                                            placeholder="discord.gg/xxx"
                                            className="bg-e7-void border-e7-gold/30 text-white flex-1"
                                        />
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="w-24 text-sm text-green-400">WhatsApp</span>
                                        <Input
                                            value={contacts.whatsapp || ''}
                                            onChange={(e) => setContacts(c => ({ ...c, whatsapp: e.target.value }))}
                                            placeholder="+1234567890"
                                            className="bg-e7-void border-e7-gold/30 text-white flex-1"
                                        />
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="w-24 text-sm text-cyan-400">Telegram</span>
                                        <Input
                                            value={contacts.telegram || ''}
                                            onChange={(e) => setContacts(c => ({ ...c, telegram: e.target.value }))}
                                            placeholder="t.me/xxx"
                                            className="bg-e7-void border-e7-gold/30 text-white flex-1"
                                        />
                                    </div>
                                </div>
                                <p className="text-xs text-gray-400 mt-2">{t('guilds.contactLinksDesc', 'Add contact links so members can reach you')}</p>
                            </div>

                            {/* Error message */}
                            {error && (
                                <div className="p-4 rounded-lg bg-red-900/30 border border-red-500/50 text-red-400">
                                    {error}
                                </div>
                            )}

                            {/* Submit buttons */}
                            <div className="flex gap-4 justify-end pt-6 border-t border-e7-gold/10">
                                <Link href={`/guilds/${slug}`}>
                                    <Button type="button" variant="outline" className="border-e7-gold/30 text-slate-400 hover:text-slate-200 hover:border-e7-gold/50">
                                        {t('common.cancel', 'Cancel')}
                                    </Button>
                                </Link>
                                <Button
                                    type="submit"
                                    disabled={isSubmitting || !title || !description || !server || !language}
                                    className="btn-gold shadow-lg shadow-e7-gold/20 hover:shadow-e7-gold/40 disabled:opacity-50"
                                >
                                    {isSubmitting ? t('common.saving', 'Saving...') : t('common.save', 'Save Changes')}
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </form>
            </div>
        </div>
    );
}
