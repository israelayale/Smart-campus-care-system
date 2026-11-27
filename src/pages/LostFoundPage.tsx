import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, ImagePlus, Plus, Search, Trash2, X, ZoomIn } from 'lucide-react';
import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { useAuth } from '../context/AuthContext';
import {
  FIELD_LIMITS,
  LOST_FOUND_CATEGORIES,
  LostFoundItem,
  LostFoundType,
} from '../types/campus';
import { PortalLayout } from '../components/PortalLayout';
import { StatusText } from '../components/StatusText';
import { CampusImage } from '../components/CampusImage';
import { formatFileSize, uploadLostFoundImage } from '../utils/imageUpload';

type BoardFilter = 'all' | 'found' | 'lost' | 'mine';

export function LostFoundPage() {
  const { firebaseUser, profile, authReady, isStaff } = useAuth();
  const [items, setItems] = useState<LostFoundItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [filter, setFilter] = useState<BoardFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [showPostForm, setShowPostForm] = useState(false);
  const [itemType, setItemType] = useState<LostFoundType>('found');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<string>(LOST_FOUND_CATEGORIES[0]);
  const [location, setLocation] = useState('');
  const [dateOccurred, setDateOccurred] = useState(() => new Date().toISOString().slice(0, 10));
  const [description, setDescription] = useState('');
  const [contactHint, setContactHint] = useState('');
  const [selectedPhoto, setSelectedPhoto] = useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = useState<string>('');
  const [photoError, setPhotoError] = useState<string>('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [submitting, setSubmitting] = useState(false);

  const [claimItem, setClaimItem] = useState<LostFoundItem | null>(null);
  const [claimNote, setClaimNote] = useState('');
  const [claiming, setClaiming] = useState(false);
  const [lightboxItem, setLightboxItem] = useState<LostFoundItem | null>(null);

  useEffect(() => {
    return () => {
      if (photoPreviewUrl) {
        URL.revokeObjectURL(photoPreviewUrl);
      }
    };
  }, [photoPreviewUrl]);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = onSnapshot(
      query(collection(db, 'lostFoundItems'), orderBy('createdAt', 'desc')),
      (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as LostFoundItem));
        setLoading(false);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'lostFoundItems')
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filter === 'found' && item.itemType !== 'found') return false;
      if (filter === 'lost' && item.itemType !== 'lost') return false;
      if (filter === 'mine' && item.uid !== firebaseUser?.uid) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [items, filter, categoryFilter, search, firebaseUser]);

  const handlePhotoSelection = (file: File | null) => {
    setPhotoError('');
    if (!file) {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
      setSelectedPhoto(null);
      setPhotoPreviewUrl('');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhotoError('Unsupported format. Please select a JPG, PNG, or WebP photo.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPhotoError('Photo is too large (max 10 MB before compression).');
      return;
    }

    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setSelectedPhoto(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile) return;
    setPhotoError('');
    setSubmitting(true);
    const id = `lf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    try {
      let uploadedImageUrl = '';
      if (selectedPhoto) {
        try {
          uploadedImageUrl = await uploadLostFoundImage(selectedPhoto, firebaseUser);
        } catch (uploadErr) {
          setPhotoError(uploadErr instanceof Error ? uploadErr.message : 'Photo upload failed.');
          setSubmitting(false);
          return;
        }
      }

      await setDoc(doc(db, 'lostFoundItems', id), {
        uid: firebaseUser.uid,
        itemType,
        reporterName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        title: title.trim().slice(0, FIELD_LIMITS.itemTitle.max),
        category: category.slice(0, 60),
        location: location.trim().slice(0, 120),
        dateOccurred: dateOccurred.slice(0, 40),
        description: description.trim().slice(0, FIELD_LIMITS.itemDesc.max),
        contactHint: contactHint.trim().slice(0, FIELD_LIMITS.contactHint.max),
        ...(uploadedImageUrl ? { imageUrl: uploadedImageUrl.slice(0, FIELD_LIMITS.itemImageUrl.max) } : {}),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setLocation('');
      setDescription('');
      setContactHint('');
      handlePhotoSelection(null);
      setShowPostForm(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `lostFoundItems/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || !profile || !claimItem) return;
    setClaiming(true);
    try {
      await updateDoc(doc(db, 'lostFoundItems', claimItem.id), {
        status: 'claim_pending',
        claimedByUid: firebaseUser.uid,
        claimedByName: profile.fullName.slice(0, FIELD_LIMITS.fullName.max),
        claimNote: claimNote.trim().slice(0, FIELD_LIMITS.note.max),
        updatedAt: serverTimestamp(),
      });
      setClaimItem(null);
      setClaimNote('');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lostFoundItems/${claimItem.id}`);
    } finally {
      setClaiming(false);
    }
  };

  const handleStatusChange = async (item: LostFoundItem, nextStatus: 'claimed' | 'closed' | 'open') => {
    try {
      await updateDoc(doc(db, 'lostFoundItems', item.id), {
        status: nextStatus,
        ...(nextStatus === 'open' ? { claimedByUid: '', claimedByName: '', claimNote: '' } : {}),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `lostFoundItems/${item.id}`);
    }
  };

  return (
    <PortalLayout
      title="Campus Lost & Found"
      subtitle="Report missing belongings, browse items turned in across campus, and submit ownership claims."
    >
      {/* Editorial Banner */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden mb-6 grid grid-cols-1 md:grid-cols-12 items-stretch">
        <div className="md:col-span-4 h-44 md:h-auto bg-slate-100 dark:bg-slate-800">
          <CampusImage
            src="/src/assets/images/lost_found_campus_items_1795759644039.jpg"
            alt="Recovered campus items at the Student Union desk"
            className="w-full h-full object-cover"
          />
        </div>
        <div className="md:col-span-8 p-6 flex flex-col justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Student Union Central Lost & Found Desk
            </h2>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Found items are cataloged and held at Student Union Room 104. Claimants verify ownership by describing unique marks or serial details.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setShowPostForm((prev) => !prev)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-blue-800 dark:bg-blue-600 text-white rounded-lg hover:bg-blue-900 dark:hover:bg-blue-500 transition-colors"
            >
              <Plus className="w-4 h-4" />
              {showPostForm ? 'Hide Post Form' : 'Post Lost or Found Item'}
            </button>
          </div>
        </div>
      </div>

      {/* Post Form */}
      {showPostForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 mb-6 space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
            <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              New Lost or Found Listing
            </h3>
            <button
              type="button"
              onClick={() => setShowPostForm(false)}
              className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="lf-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Listing Type
              </label>
              <select
                id="lf-type"
                value={itemType}
                onChange={(e) => setItemType(e.target.value as LostFoundType)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                <option value="found">Found Item</option>
                <option value="lost">Lost Item</option>
              </select>
            </div>

            <div>
              <label htmlFor="lf-cat" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Category
              </label>
              <select
                id="lf-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              >
                {LOST_FOUND_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="lf-date" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Date Lost / Found
              </label>
              <input
                id="lf-date"
                type="date"
                required
                value={dateOccurred}
                onChange={(e) => setDateOccurred(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="lf-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Item Name
              </label>
              <input
                id="lf-title"
                type="text"
                required
                minLength={FIELD_LIMITS.itemTitle.min}
                maxLength={FIELD_LIMITS.itemTitle.max}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Silver Insulated Water Bottle with Physics Stickers"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>

            <div>
              <label htmlFor="lf-loc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                Campus Location
              </label>
              <input
                id="lf-loc"
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Northgate Library, 2nd Floor Quiet Zone"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
              />
            </div>
          </div>

          <div>
            <label htmlFor="lf-desc" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Description
            </label>
            <textarea
              id="lf-desc"
              rows={3}
              required
              minLength={FIELD_LIMITS.itemDesc.min}
              maxLength={FIELD_LIMITS.itemDesc.max}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Color, brand, or non-sensitive identifying details."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          <div>
            <label htmlFor="lf-contact" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Handover / Contact Instruction
            </label>
            <input
              id="lf-contact"
              type="text"
              required
              minLength={2}
              maxLength={FIELD_LIMITS.contactHint.max}
              value={contactHint}
              onChange={(e) => setContactHint(e.target.value)}
              placeholder="Turned in to Student Union Desk Room 104"
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
            />
          </div>

          {/* Item Photo Upload */}
          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Item Photo (Optional · JPG, PNG, WebP)
            </span>
            <input
              ref={fileInputRef}
              id="lf-photo"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handlePhotoSelection(e.target.files?.[0] || null)}
              className="sr-only"
            />
            {selectedPhoto && photoPreviewUrl ? (
              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950/50 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={photoPreviewUrl}
                    alt="Selected item preview"
                    className="w-20 h-16 object-cover rounded-md border border-slate-200 dark:border-slate-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {selectedPhoto.name}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                      {formatFileSize(selectedPhoto.size)} · Ready to upload
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-slate-900 whitespace-nowrap"
                  >
                    Replace
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePhotoSelection(null)}
                    aria-label="Remove selected photo"
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900/60 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  const dropped = e.dataTransfer.files?.[0] || null;
                  if (dropped) handlePhotoSelection(dropped);
                }}
                className={`p-5 rounded-lg border border-dashed text-center transition-colors ${
                  dragActive
                    ? 'border-blue-700 bg-blue-50/60 dark:border-blue-500 dark:bg-blue-950/30'
                    : 'border-slate-300 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950/40'
                }`}
              >
                <ImagePlus className="w-5 h-5 text-slate-400 mx-auto mb-2" aria-hidden="true" />
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Drag and drop an item photo here, or{' '}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="font-semibold text-blue-800 dark:text-blue-400 hover:underline"
                  >
                    browse files
                  </button>
                </p>
                <p className="mt-1 text-[11px] text-slate-400">
                  JPG, PNG, or WebP · Automatically optimized for quick campus board viewing
                </p>
              </div>
            )}
            {photoError && (
              <p className="mt-2 text-xs text-red-700 dark:text-red-400">{photoError}</p>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg disabled:opacity-60"
            >
              {submitting ? 'Publishing Listing...' : 'Publish Listing'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 mb-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'found', 'lost', 'mine'] as BoardFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  filter === f
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {f === 'all' ? 'All Items' : f === 'found' ? 'Found' : f === 'lost' ? 'Lost' : 'My Posts'}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          >
            <option value="all">All Categories</option>
            {LOST_FOUND_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full lg:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search item or building..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-lg"
          />
        </div>
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-40 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <p className="text-sm font-semibold text-slate-900 dark:text-white">
            No items match your current filter
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Post a lost or found item above to alert the campus community.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((item) => {
            const isOwner = item.uid === firebaseUser?.uid;
            const canManage = isOwner || isStaff;
            return (
              <article
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {item.imageUrl && (
                    <div className="relative h-48 bg-slate-100 dark:bg-slate-800 border-b border-slate-200 dark:border-slate-800">
                      <CampusImage
                        src={item.imageUrl}
                        alt={`${item.title} photo`}
                        fallbackTitle={item.title}
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setLightboxItem(item)}
                        aria-label={`Enlarge photo for ${item.title}`}
                        className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-slate-900/80 text-white rounded-md hover:bg-slate-900 transition-colors"
                      >
                        <ZoomIn className="w-3 h-3" aria-hidden="true" />
                        <span>View Photo</span>
                      </button>
                    </div>
                  )}

                  <div className="p-6">
                    <div className="flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 mb-2">
                      <span className="capitalize">
                        {item.itemType} · {item.category} · <span className="font-mono">{item.dateOccurred}</span>
                      </span>
                      <StatusText status={item.status} />
                    </div>
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Location: {item.location} · Posted by {item.reporterName}
                    </p>
                    <p className="mt-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                    <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
                      Handover: {item.contactHint}
                    </p>

                    {item.status === 'claim_pending' && item.claimedByName && (
                      <div className="mt-3 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200">
                        Claim submitted by {item.claimedByName}: {item.claimNote}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-6 pb-5 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  {item.status === 'open' && !isOwner && (
                    <button
                      type="button"
                      onClick={() => setClaimItem(item)}
                      className="px-3.5 py-1.5 text-xs font-semibold bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg"
                    >
                      Claim This Item
                    </button>
                  )}

                  {canManage && item.status !== 'closed' && (
                    <div className="flex items-center gap-2 ml-auto">
                      {item.status === 'claim_pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(item, 'claimed')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-emerald-700 text-white rounded-lg"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Verify Handover
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(item, 'open')}
                            className="px-3 py-1.5 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg"
                          >
                            Reopen
                          </button>
                        </>
                      )}
                      {item.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => handleStatusChange(item, 'closed')}
                          className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700 rounded-lg"
                        >
                          Mark Resolved / Close
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Claim Modal */}
      {claimItem && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Submit Ownership Claim
              </h3>
              <button
                type="button"
                onClick={() => setClaimItem(null)}
                aria-label="Close claim dialog"
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Item: <strong>{claimItem.title}</strong> ({claimItem.location})
            </p>
            <form onSubmit={handleClaimSubmit} className="space-y-4">
              <div>
                <label htmlFor="claim-note" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Proof of Ownership / Identifying Details
                </label>
                <textarea
                  id="claim-note"
                  rows={3}
                  required
                  maxLength={FIELD_LIMITS.note.max}
                  value={claimNote}
                  onChange={(e) => setClaimNote(e.target.value)}
                  placeholder="Describe unique scratches, contents, lock screen, or engraving."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClaimItem(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 dark:border-slate-700 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={claiming}
                  className="px-4 py-2 text-xs font-semibold bg-blue-800 text-white rounded-lg disabled:opacity-60"
                >
                  {claiming ? 'Submitting...' : 'Submit Claim'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Photo Lightbox Modal */}
      {lightboxItem && lightboxItem.imageUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={lightboxItem.title}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxItem(null);
          }}
        >
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  {lightboxItem.title}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {lightboxItem.location} · {lightboxItem.dateOccurred}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxItem(null)}
                aria-label="Close photo preview"
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="bg-slate-950 flex items-center justify-center max-h-[75vh] overflow-hidden">
              <CampusImage
                src={lightboxItem.imageUrl}
                alt={`${lightboxItem.title} full photo`}
                fallbackTitle={lightboxItem.title}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}
