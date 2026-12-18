import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, History, Plus, RotateCcw, Save, Send, Trash2, Upload } from 'lucide-react';
import { useEffect, useState } from 'react';
import { apiRequest } from '../../../lib/api';
import { formatShortDate } from '../../../lib/exportUtils';
import type { CmsConfig, CmsPage, CmsSection, CmsSectionType, ConfigVersion, MediaAsset } from '../../../types';
import { ModuleHeader, getAdminClasses } from '../AdminPrimitives';

const SECTION_TYPES: { type: CmsSectionType; label: string }[] = [
  { type: 'hero', label: 'Hero' },
  { type: 'chapters', label: '4-Chapter Strip' },
  { type: 'featured_dishes', label: 'Featured Dishes' },
  { type: 'food_categories', label: 'Food Categories' },
  { type: 'signature_collection', label: 'Signature Collection' },
  { type: 'story_philosophy', label: 'Restaurant Story' },
  { type: 'experiences', label: 'Experiences' },
  { type: 'chef_intro', label: 'Chef Introduction' },
  { type: 'promo_banner', label: 'Promotional Banner' },
  { type: 'gallery', label: 'Gallery' },
  { type: 'testimonials', label: 'Testimonials' },
  { type: 'reservations', label: 'Reservations' },
  { type: 'newsletter', label: 'Newsletter' },
  { type: 'faq', label: 'FAQ' },
  { type: 'contact', label: 'Contact Info' },
];

export function CmsModule({
  view,
  cmsDraft,
  mediaLibrary,
  versions,
  dark,
  onReload,
  onPublished,
}: {
  view: string;
  cmsDraft: CmsConfig;
  mediaLibrary: MediaAsset[];
  versions: ConfigVersion[];
  dark: boolean;
  onReload: () => Promise<void>;
  onPublished: () => void;
}) {
  const cls = getAdminClasses(dark);
  const [draft, setDraft] = useState<CmsConfig>(cmsDraft);
  const [selectedSectionId, setSelectedSectionId] = useState<string>(cmsDraft.homepageSections[0]?.id ?? '');
  const [selectedPageId, setSelectedPageId] = useState<string>(cmsDraft.pages[0]?.id ?? '');
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [msg, setMsg] = useState('');
  const [publishLabel, setPublishLabel] = useState('');
  const [newSectionType, setNewSectionType] = useState<CmsSectionType>('promo_banner');

  useEffect(() => {
    setDraft(cmsDraft);
  }, [cmsDraft]);

  const flash = (text: string) => {
    setMsg(text);
    window.setTimeout(() => setMsg(''), 3500);
  };

  const saveDraft = async (next: CmsConfig = draft) => {
    setSaving(true);
    try {
      await apiRequest('/api/admin/cms/draft', {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify({ cms: next }),
      });
      flash('Draft saved securely to database.');
      await onReload();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const publishLive = async () => {
    setPublishing(true);
    try {
      await apiRequest('/api/admin/cms/draft', {
        method: 'PUT',
        auth: 'admin',
        body: JSON.stringify({ cms: draft }),
      });
      await apiRequest('/api/admin/cms/publish', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify({ label: publishLabel.trim() || `CMS Publish ${new Date().toLocaleDateString()}` }),
      });
      setPublishLabel('');
      flash('Published live! Customer storefront updated.');
      await onReload();
      onPublished();
    } catch (err) {
      flash(err instanceof Error ? err.message : 'Publish failed.');
    } finally {
      setPublishing(false);
    }
  };

  const resetDefaults = async () => {
    await apiRequest('/api/admin/cms/reset', { method: 'POST', auth: 'admin' });
    flash('Draft reset to default structure. Publish to apply live.');
    await onReload();
  };

  const moveSection = (from: number, to: number) => {
    if (to < 0 || to >= draft.homepageSections.length || from === to) return;
    const copy = [...draft.homepageSections];
    const [item] = copy.splice(from, 1);
    copy.splice(to, 0, item);
    setDraft({ ...draft, homepageSections: copy });
  };

  const addSection = () => {
    const meta = SECTION_TYPES.find((s) => s.type === newSectionType)!;
    const sec: CmsSection = {
      id: `sec-${Date.now().toString(36)}`,
      type: newSectionType,
      label: `${meta.label} Block`,
      kicker: 'Featured',
      title: `New ${meta.label}`,
      subtitle: 'Edit this section heading, description, layout, and CTA.',
      ctaText: 'Learn More',
      ctaTarget: 'menu',
      bgVariant: 'surface',
      layout: 'standard',
      visible: true,
    };
    setDraft({ ...draft, homepageSections: [...draft.homepageSections, sec] });
    setSelectedSectionId(sec.id);
  };

  const duplicateSection = (sec: CmsSection) => {
    const copy: CmsSection = { ...sec, id: `sec-${Date.now().toString(36)}`, label: `${sec.label} (Copy)` };
    setDraft({ ...draft, homepageSections: [...draft.homepageSections, copy] });
    setSelectedSectionId(copy.id);
  };

  const deleteSection = (id: string) => {
    const next = draft.homepageSections.filter((s) => s.id !== id);
    setDraft({ ...draft, homepageSections: next });
    if (selectedSectionId === id) setSelectedSectionId(next[0]?.id ?? '');
  };

  const selectedSection = draft.homepageSections.find((s) => s.id === selectedSectionId) ?? draft.homepageSections[0];
  const selectedPage = draft.pages.find((p) => p.id === selectedPageId) ?? draft.pages[0];

  const handleUploadMedia = async (file: File) => {
    const reader = new FileReader();
    reader.onload = async () => {
      await apiRequest('/api/admin/upload', {
        method: 'POST',
        auth: 'admin',
        body: JSON.stringify({ dataUrl: reader.result, category: 'CMS', alt: file.name }),
      });
      flash('Asset uploaded to Media Library.');
      await onReload();
    };
    reader.readAsDataURL(file);
  };

  const actionBar = (
    <div className="flex flex-wrap items-center gap-2">
      <input
        value={publishLabel}
        onChange={(e) => setPublishLabel(e.target.value)}
        placeholder="Release note (optional)"
        className={`h-8 w-40 rounded-xl border px-2.5 text-xs ${cls.input}`}
      />
      <button type="button" onClick={() => saveDraft()} disabled={saving} className={`h-8 rounded-xl border px-3 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${cls.btnSecondary}`}>
        <Save className="h-3.5 w-3.5" /> {saving ? 'Saving...' : 'Save Draft'}
      </button>
      <button type="button" onClick={publishLive} disabled={publishing} className={`h-8 rounded-xl px-3.5 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${cls.btnPrimary}`}>
        <Send className="h-3.5 w-3.5" /> {publishing ? 'Publishing...' : 'Publish Live'}
      </button>
    </div>
  );

  // VERSION HISTORY
  if (view === 'cms-versions') {
    const cmsVersions = versions.filter((v) => v.kind === 'cms');
    return (
      <div className="space-y-6">
        <ModuleHeader title="CMS Version History & Rollback" description="Every publish creates an immutable snapshot you can safely restore." dark={dark} actions={actionBar} />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
        <div className={`rounded-2xl border divide-y ${cls.panel} ${cls.divider}`}>
          {cmsVersions.map((v) => (
            <div key={v.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium flex items-center gap-2"><History className="h-4 w-4 opacity-60" /> {v.label}</p>
                <p className={`text-xs ${cls.muted}`}>{v.actorName} · {formatShortDate(v.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={async () => {
                  await apiRequest(`/api/admin/versions/${v.id}/restore`, { method: 'POST', auth: 'admin' });
                  flash(`Restored "${v.label}" live!`);
                  await onReload();
                  onPublished();
                }}
                className={`rounded-xl border px-3 py-1.5 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${cls.btnSecondary}`}
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore Live
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // MEDIA LIBRARY
  if (view === 'cms-media') {
    return (
      <div className="space-y-6">
        <ModuleHeader
          title="Media Library"
          description="Centralized asset storage for dishes, hero imagery, gallery, and pages."
          dark={dark}
          actions={
            <label className={`rounded-xl px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${cls.btnPrimary}`}>
              <Upload className="h-3.5 w-3.5" /> Upload Image
              <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(e) => e.target.files?.[0] && handleUploadMedia(e.target.files[0])} />
            </label>
          }
        />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {mediaLibrary.map((asset) => (
            <div key={asset.id} className={`rounded-2xl border overflow-hidden ${cls.panel}`}>
              <div className="aspect-[4/3] bg-black/5 overflow-hidden">
                <img src={asset.url} alt={asset.alt} className="h-full w-full object-cover" />
              </div>
              <div className="p-3 space-y-1">
                <p className="text-xs font-medium truncate">{asset.filename}</p>
                <p className={`text-[10px] ${cls.muted}`}>{asset.category} · {(asset.sizeBytes / 1024).toFixed(0)} KB</p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(asset.url);
                    flash('Copied asset URL.');
                  }}
                  className={`text-[10px] underline cursor-pointer ${cls.muted}`}
                >
                  Copy URL
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // PAGE MANAGER (INDIVIDUAL + CUSTOM PAGES)
  if (view === 'cms-pages') {
    const addCustomPage = () => {
      const id = `pg-${Date.now().toString(36)}`;
      const newPage: CmsPage = {
        id,
        slug: `page-${draft.pages.length + 1}`,
        title: 'New Custom Page',
        navLabel: 'Custom',
        metaTitle: 'Custom Page — Qīng Shī',
        metaDescription: 'Custom editable page created from admin CMS.',
        heroHeadline: 'New Page Headline',
        heroSubheadline: 'Write your editorial introduction here.',
        content: 'Page body copy goes here...',
        layout: 'editorial',
        visible: true,
        published: false,
        custom: true,
        updatedAt: new Date().toISOString(),
      };
      setDraft({ ...draft, pages: [...draft.pages, newPage] });
      setSelectedPageId(id);
    };

    const updatePage = (patch: Partial<CmsPage>) => {
      if (!selectedPage) return;
      setDraft({
        ...draft,
        pages: draft.pages.map((p) => (p.id === selectedPage.id ? { ...p, ...patch, updatedAt: new Date().toISOString() } : p)),
      });
    };

    return (
      <div className="space-y-6">
        <ModuleHeader title="Individual Page Builder" description="Edit SEO, content, visibility, and publish state for every site page or add custom pages." dark={dark} actions={actionBar} />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className={`lg:col-span-4 rounded-2xl border p-4 space-y-2 ${cls.panel}`}>
            <button type="button" onClick={addCustomPage} className={`w-full rounded-xl border border-dashed py-2 text-xs font-medium inline-flex items-center justify-center gap-1.5 cursor-pointer mb-2 ${cls.btnSecondary}`}>
              <Plus className="h-3.5 w-3.5" /> Create Custom Page
            </button>
            {draft.pages.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setSelectedPageId(p.id)}
                className={`w-full rounded-xl border px-3 py-2.5 text-left text-xs flex items-center justify-between cursor-pointer ${
                  selectedPage?.id === p.id ? cls.btnPrimary + ' border-transparent' : cls.panelSub
                }`}
              >
                <div>
                  <p className="font-medium">{p.title}</p>
                  <p className="text-[10px] opacity-70">/{p.slug}</p>
                </div>
                <span className="text-[10px]">{p.published ? 'Live' : 'Draft'}</span>
              </button>
            ))}
          </div>

          {selectedPage && (
            <div className={`lg:col-span-8 rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Editing: {selectedPage.title}</h3>
                <div className="flex items-center gap-3 text-xs">
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={selectedPage.visible} onChange={(e) => updatePage({ visible: e.target.checked })} /> Visible
                  </label>
                  <label className="inline-flex items-center gap-1.5 cursor-pointer">
                    <input type="checkbox" checked={selectedPage.published} onChange={(e) => updatePage({ published: e.target.checked })} /> Published
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Page Title</span><input value={selectedPage.title} onChange={(e) => updatePage({ title: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
                <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>URL Slug</span><input value={selectedPage.slug} onChange={(e) => updatePage({ slug: e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-') })} className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`} /></label>
                <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Hero Headline</span><input value={selectedPage.heroHeadline} onChange={(e) => updatePage({ heroHeadline: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
                <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Layout Style</span>
                  <select value={selectedPage.layout} onChange={(e) => updatePage({ layout: e.target.value as CmsPage['layout'] })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}>
                    <option value="editorial">Editorial</option><option value="centered">Centered</option><option value="split">Split</option>
                  </select>
                </label>
              </div>
              <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Hero Subheadline</span><input value={selectedPage.heroSubheadline} onChange={(e) => updatePage({ heroSubheadline: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Page Content</span><textarea rows={4} value={selectedPage.content} onChange={(e) => updatePage({ content: e.target.value })} className={`w-full rounded-xl border p-3 text-xs ${cls.input}`} /></label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 border-t pt-4 border-current/10">
                <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>SEO Meta Title</span><input value={selectedPage.metaTitle} onChange={(e) => updatePage({ metaTitle: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
                <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>SEO Meta Description</span><input value={selectedPage.metaDescription} onChange={(e) => updatePage({ metaDescription: e.target.value })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // HEADER & NAVIGATION MANAGER
  if (view === 'cms-header') {
    return (
      <div className="space-y-6">
        <ModuleHeader title="Header & Navigation Manager" description="Configure branding, sticky behavior, CTA, and navigation items." dark={dark} actions={actionBar} />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
        <div className={`rounded-2xl border p-5 space-y-4 max-w-3xl ${cls.panel}`}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Brand Name</span><input value={draft.header.brandName} onChange={(e) => setDraft({ ...draft, header: { ...draft.header, brandName: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Tagline / Subtitle</span><input value={draft.header.brandSubtitle} onChange={(e) => setDraft({ ...draft, header: { ...draft.header, brandSubtitle: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Header CTA Label</span><input value={draft.header.ctaLabel} onChange={(e) => setDraft({ ...draft, header: { ...draft.header, ctaLabel: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>CTA Target</span><input value={draft.header.ctaTarget} onChange={(e) => setDraft({ ...draft, header: { ...draft.header, ctaTarget: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          </div>
          <div className="flex flex-wrap gap-4 text-xs">
            {([['sticky', 'Sticky Header'], ['autoHideOnScroll', 'Auto-Hide on Scroll'], ['showSearch', 'Search Icon'], ['showLanguageToggle', 'Language Switch'], ['showThemeToggle', 'Theme Control']] as const).map(([k, lbl]) => (
              <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={draft.header[k]} onChange={(e) => setDraft({ ...draft, header: { ...draft.header, [k]: e.target.checked } })} />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
          <div className="space-y-2 border-t pt-4 border-current/10">
            <p className="text-xs font-semibold">Navigation Links</p>
            {draft.header.navItems.map((item, idx) => (
              <div key={item.id} className={`rounded-xl border p-2.5 flex flex-wrap items-center gap-2 ${cls.panelSub}`}>
                <input
                  value={item.label}
                  onChange={(e) => {
                    const next = [...draft.header.navItems];
                    next[idx] = { ...item, label: e.target.value };
                    setDraft({ ...draft, header: { ...draft.header, navItems: next } });
                  }}
                  className={`h-8 flex-1 min-w-[120px] rounded-lg border px-2.5 text-xs ${cls.input}`}
                />
                <input
                  value={item.target}
                  onChange={(e) => {
                    const next = [...draft.header.navItems];
                    next[idx] = { ...item, target: e.target.value };
                    setDraft({ ...draft, header: { ...draft.header, navItems: next } });
                  }}
                  className={`h-8 w-28 rounded-lg border px-2 text-xs font-mono-num ${cls.input}`}
                />
                <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={item.visible}
                    onChange={(e) => {
                      const next = [...draft.header.navItems];
                      next[idx] = { ...item, visible: e.target.checked };
                      setDraft({ ...draft, header: { ...draft.header, navItems: next } });
                    }}
                  />
                  Show
                </label>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // FOOTER / POPUP / SEO MANAGERS
  if (view === 'cms-footer') {
    return (
      <div className="space-y-6">
        <ModuleHeader title="Footer Manager" description="Edit description, copyright, newsletter banner, and accepted payment badges." dark={dark} actions={actionBar} />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
        <div className={`rounded-2xl border p-5 space-y-4 max-w-2xl ${cls.panel}`}>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Footer Description</span><textarea rows={3} value={draft.footer.description} onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, description: e.target.value } })} className={`w-full rounded-xl border p-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Copyright Line</span><input value={draft.footer.copyright} onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, copyright: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
            <input type="checkbox" checked={draft.footer.newsletterEnabled} onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, newsletterEnabled: e.target.checked } })} />
            <span>Enable Newsletter Subscription Form in Footer</span>
          </label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Newsletter Heading</span><input value={draft.footer.newsletterTitle} onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, newsletterTitle: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Payment Method Badges (comma separated)</span><input value={draft.footer.paymentMethods.join(', ')} onChange={(e) => setDraft({ ...draft, footer: { ...draft.footer, paymentMethods: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
        </div>
      </div>
    );
  }

  if (view === 'cms-popup') {
    return (
      <div className="space-y-6">
        <ModuleHeader title="Promotional Popup Manager" description="Display an optional announcement modal on the customer storefront." dark={dark} actions={actionBar} />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
        <div className={`rounded-2xl border p-5 space-y-4 max-w-xl ${cls.panel}`}>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input type="checkbox" checked={draft.popup.enabled} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, enabled: e.target.checked } })} />
            <span>Enable Popup on Storefront</span>
          </label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Title</span><input value={draft.popup.title} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, title: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Message</span><textarea rows={3} value={draft.popup.message} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, message: e.target.value } })} className={`w-full rounded-xl border p-3 text-xs ${cls.input}`} /></label>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Coupon Code</span><input value={draft.popup.couponCode ?? ''} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, couponCode: e.target.value.toUpperCase() } })} className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Delay (seconds)</span><input type="number" min={1} max={30} value={draft.popup.delaySeconds} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, delaySeconds: Number(e.target.value) } })} className={`h-9 w-full rounded-xl border px-3 text-xs font-mono-num ${cls.input}`} /></label>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>CTA Label</span><input value={draft.popup.ctaText} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, ctaText: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>CTA Target</span><input value={draft.popup.ctaTarget} onChange={(e) => setDraft({ ...draft, popup: { ...draft.popup, ctaTarget: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'cms-seo') {
    return (
      <div className="space-y-6">
        <ModuleHeader title="SEO & Metadata Manager" description="Updates live document title and search engine meta descriptions." dark={dark} actions={actionBar} />
        {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}
        <div className={`rounded-2xl border p-5 space-y-4 max-w-2xl ${cls.panel}`}>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Site Title</span><input value={draft.seo.siteTitle} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, siteTitle: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Meta Description</span><textarea rows={3} value={draft.seo.metaDescription} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, metaDescription: e.target.value } })} className={`w-full rounded-xl border p-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>OpenGraph Title</span><input value={draft.seo.ogTitle} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, ogTitle: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>OpenGraph Description</span><input value={draft.seo.ogDescription} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, ogDescription: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
          <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Keywords</span><input value={draft.seo.keywords} onChange={(e) => setDraft({ ...draft, seo: { ...draft.seo, keywords: e.target.value } })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
        </div>
      </div>
    );
  }

  // HOMEPAGE BUILDER (DEFAULT FOR cms-homepage, cms-hero, cms-sections, cms-showcase, cms-gallery, cms-testimonials)
  return (
    <div className="space-y-6">
      <ModuleHeader
        title="Homepage Section Builder"
        description="Drag & drop to reorder sections, edit copy & CTAs, toggle visibility, save drafts, or publish live."
        dark={dark}
        actions={actionBar}
      />
      {msg && <p className="text-xs text-emerald-600 dark:text-emerald-400">{msg}</p>}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left: Draggable section stack */}
        <div className={`lg:col-span-5 rounded-2xl border p-4 space-y-2.5 ${cls.panel}`}>
          <div className="flex items-center gap-2 pb-2 border-b border-current/10">
            <select value={newSectionType} onChange={(e) => setNewSectionType(e.target.value as CmsSectionType)} className={`h-8 flex-1 rounded-lg border px-2 text-xs ${cls.input}`}>
              {SECTION_TYPES.map((t) => <option key={t.type} value={t.type}>{t.label}</option>)}
            </select>
            <button type="button" onClick={addSection} className={`h-8 rounded-lg px-3 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer ${cls.btnPrimary}`}>
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>

          <div className="space-y-1.5 max-h-[540px] overflow-y-auto pr-1">
            {draft.homepageSections.map((sec, idx) => (
              <div
                key={sec.id}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) moveSection(dragIdx, idx);
                  setDragIdx(null);
                }}
                onClick={() => setSelectedSectionId(sec.id)}
                className={`rounded-xl border px-3 py-2.5 flex items-center gap-2 cursor-pointer transition-colors ${
                  selectedSection?.id === sec.id ? 'border-emerald-600 bg-emerald-500/8' : cls.panelSub
                }`}
              >
                <GripVertical className="h-3.5 w-3.5 opacity-40 shrink-0 cursor-grab" />
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-medium truncate ${!sec.visible ? 'opacity-45 line-through' : ''}`}>{sec.label}</p>
                  <p className={`text-[10px] ${cls.muted}`}>{sec.type} · {sec.layout}</p>
                </div>
                <div className="flex items-center gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button type="button" onClick={() => moveSection(idx, idx - 1)} className="p-1 opacity-60 hover:opacity-100 cursor-pointer"><ArrowUp className="h-3 w-3" /></button>
                  <button type="button" onClick={() => moveSection(idx, idx + 1)} className="p-1 opacity-60 hover:opacity-100 cursor-pointer"><ArrowDown className="h-3 w-3" /></button>
                  <button type="button" onClick={() => duplicateSection(sec)} className="p-1 opacity-60 hover:opacity-100 cursor-pointer"><Copy className="h-3 w-3" /></button>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        homepageSections: draft.homepageSections.map((s) => (s.id === sec.id ? { ...s, visible: !s.visible } : s)),
                      })
                    }
                    className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                  >
                    {sec.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                  <button type="button" onClick={() => deleteSection(sec.id)} className="p-1 text-rose-500 opacity-70 hover:opacity-100 cursor-pointer"><Trash2 className="h-3 w-3" /></button>
                </div>
              </div>
            ))}
          </div>

          <button type="button" onClick={resetDefaults} className={`w-full rounded-xl border py-2 text-[11px] inline-flex items-center justify-center gap-1.5 cursor-pointer ${cls.btnSecondary}`}>
            <RotateCcw className="h-3 w-3" /> Reset Draft to Default Layout
          </button>
        </div>

        {/* Right: Active section editor */}
        {selectedSection && (
          <div className={`lg:col-span-7 rounded-2xl border p-5 space-y-4 ${cls.panel}`}>
            <h3 className="text-sm font-semibold">Edit Section: {selectedSection.label}</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Internal Label</span><input value={selectedSection.label} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, label: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Kicker / Eyebrow</span><input value={selectedSection.kicker} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, kicker: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Background Tone</span>
                <select value={selectedSection.bgVariant} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, bgVariant: e.target.value as CmsSection['bgVariant'] } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}>
                  <option value="default">Default</option><option value="surface">Surface</option><option value="alt">Alternate</option><option value="accent">Accent</option>
                </select>
              </label>
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Layout Variant</span>
                <select value={selectedSection.layout} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, layout: e.target.value as CmsSection['layout'] } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`}>
                  <option value="standard">Standard</option><option value="centered">Centered</option><option value="split">Split</option><option value="compact">Compact</option>
                </select>
              </label>
            </div>
            <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Heading</span><input value={selectedSection.title} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, title: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            <label className="block space-y-1"><span className={`text-[11px] ${cls.muted}`}>Subtitle / Description</span><textarea rows={3} value={selectedSection.subtitle} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, subtitle: e.target.value } : s) })} className={`w-full rounded-xl border p-3 text-xs ${cls.input}`} /></label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>CTA Text</span><input value={selectedSection.ctaText ?? ''} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, ctaText: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>CTA Destination</span><input value={selectedSection.ctaTarget ?? ''} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, ctaTarget: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Image URL (optional)</span><input value={selectedSection.imageUrl ?? ''} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, imageUrl: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
              <label className="space-y-1"><span className={`text-[11px] ${cls.muted}`}>Scheduled Publish</span><input type="datetime-local" value={selectedSection.scheduledAt ?? ''} onChange={(e) => setDraft({ ...draft, homepageSections: draft.homepageSections.map((s) => s.id === selectedSection.id ? { ...s, scheduledAt: e.target.value } : s) })} className={`h-9 w-full rounded-xl border px-3 text-xs ${cls.input}`} /></label>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
