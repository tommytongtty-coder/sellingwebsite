import React, { useState, useRef } from 'react';
import { Link, useHistory, Redirect } from 'react-router-dom';

import { shell, card } from '../styles/globals';
import Toggle from '../components/Toggle';
import SiteHeader from '../components/SiteHeader';
import { useAuth } from '../auth';
import { useLanguage } from '../i18n';
import { useCategories, createListing, uploadListingImages, publishListing } from '../services/api';

const gpuModels = [
  'RTX 5090', 'RTX 5080', 'RTX 5070 Ti', 'RTX 5070', 'RTX 5060 Ti', 'RTX 5060',
  'RTX 4090', 'RTX 4080 Super', 'RTX 4080', 'RTX 4070 Ti Super', 'RTX 4070 Super',
  'RTX 4070', 'RTX 4060 Ti', 'RTX 4060', 'RTX 3090 Ti', 'RTX 3090', 'RTX 3080 Ti',
  'RTX 3080', 'RTX 3070 Ti', 'RTX 3070', 'RTX 3060 Ti', 'RTX 3060',
  'RX 9070 XT', 'RX 9070', 'RX 7900 XTX', 'RX 7900 XT', 'RX 7800 XT', 'RX 7700 XT',
  'RX 7600', 'RX 6950 XT', 'RX 6900 XT', 'RX 6800 XT', 'RX 6800', 'RX 6700 XT',
  'Arc B580', 'Arc A770', 'Other',
];

function chipForModel(model) {
  if (model.startsWith('RTX') || model.startsWith('GTX')) return 'NVIDIA';
  if (model.startsWith('RX')) return 'AMD';
  if (model.startsWith('Arc')) return 'Intel';
  return '';
}

// Map UI condition labels to DB enum values
const CONDITION_MAP = {
  'New': 'new',
  'Like New': 'like_new',
  'Used': 'used',
  'Open Box': 'open_box',
};

// Parse VRAM string like '16GB' -> integer 16
function parseVram(v) {
  if (!v) return null;
  const n = parseInt(v, 10);
  return isNaN(n) ? null : n;
}

const inputStyle = {
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: '12px',
  boxSizing: 'border-box',
  color: '#111827',
  fontSize: '15px',
  outline: 'none',
  padding: '14px 18px',
  width: '100%',
};

const SellPage = () => {
  const history = useHistory();
  const { user, loading: authLoading } = useAuth();
  const { t } = useLanguage();
  const categories = useCategories();

  const [photoFiles, setPhotoFiles] = useState([]);   // actual File objects
  const [photoPreviews, setPhotoPreviews] = useState([]); // blob URLs for display
  const [condition, setCondition] = useState('');
  const [title, setTitle] = useState('');
  const [gpuModel, setGpuModel] = useState('');
  const [brand, setBrand] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [vram, setVram] = useState('');
  const [description, setDescription] = useState('');
  const [multipleQty, setMultipleQty] = useState(false);
  const [priceMode, setPriceMode] = useState('For Sale');
  const [price, setPrice] = useState('');
  const [fixedPrice, setFixedPrice] = useState(false);
  const [meetup, setMeetup] = useState(false);
  const [delivery, setDelivery] = useState(false);
  const fileInputRef = useRef(null);

  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState('');   // 'creating' | 'uploading' | 'publishing'
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handlePhotos = (e) => {
    const room = 10 - photoFiles.length;
    const files = Array.from(e.target.files).slice(0, Math.max(room, 0));
    const urls = files.map((f) => URL.createObjectURL(f));
    setPhotoFiles((prev) => [...prev, ...files]);
    setPhotoPreviews((prev) => [...prev, ...urls]);
    // Allow re-selecting the same file after it has been removed
    e.target.value = '';
  };

  const removePhoto = (index) => {
    URL.revokeObjectURL(photoPreviews[index]);
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
    setPhotoPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  // Resolve the "Graphics Cards" category id from the loaded categories
  const getGraphicsCardsCategoryId = () => {
    const gc = categories.find(
      (c) => c.name === 'Graphics Cards' || c.slug === 'graphics-cards'
    );
    return gc ? gc.id : null;
  };

  const validate = () => {
    if (photoFiles.length === 0) return t('Please add at least one photo');
    if (!condition) return t('Please select a condition');
    if (!title.trim()) return t('Title is required');
    if (chipForModel(gpuModel) && brand !== chipForModel(gpuModel)) return t('GPU chip must match the model');
    if (priceMode === 'For Sale') {
      if (!price || Number(price) <= 0) return t('Please enter a valid price');
    }
    if (!CONDITION_MAP[condition]) return t('Invalid condition selected');
    return null;
  };

  const handleSubmit = async () => {
    setError('');
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    let createdListingId = null;

    try {
      // Step 1: Create the listing as a draft
      setSubmitStep('creating');
      const categoryId = getGraphicsCardsCategoryId();
      const listingData = {
        title: title.trim(),
        category_id: categoryId,
        gpu_model: gpuModel || null,
        brand: brand || null,
        manufacturer: manufacturer || null,
        vram_gb: parseVram(vram),
        description: description.trim() || null,
        price: priceMode === 'For Free' ? 0 : Number(price),
        is_fixed_price: fixedPrice,
        condition: CONDITION_MAP[condition],
        quantity: multipleQty ? 2 : 1,
        location: null,
        allow_meetup: meetup,
        allow_delivery: delivery,
      };

      const listing = await createListing(listingData);
      createdListingId = listing.id;

      // Step 2: Upload images
      setSubmitStep('uploading');
      await uploadListingImages(createdListingId, photoFiles);

      // Step 3: Publish (move draft -> pending). This also opens the seller's
      // support thread with the shop admin and returns its id.
      setSubmitStep('publishing');
      const published = await publishListing(createdListingId);

      if (published && published.conversation_id) {
        history.push(`/chat/${published.conversation_id}`);
        return;
      }
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
      setSubmitStep('');
    }
  };

  // Auth guard
  if (!authLoading && !user) {
    return <Redirect to="/login" />;
  }

  // Success state
  if (success) {
    return (
      <div
        style={{
          background: 'radial-gradient(circle at top left, rgba(139, 92, 246, 0.08), transparent 28%), #f6f7fb',
          color: '#111827',
          fontFamily: 'Roboto, sans-serif',
          minHeight: '100vh',
        }}
      >
        <SiteHeader />
        <div className="page-shell sell-success-shell" style={{ ...shell, maxWidth: '520px', paddingBottom: '60px', paddingTop: '80px', textAlign: 'center' }}>
          <div className="sell-success-card" style={{ ...card, padding: '48px 36px' }}>
            <div
              style={{
                alignItems: 'center',
                background: 'linear-gradient(135deg, #10b981, #34d399)',
                borderRadius: '50%',
                color: '#fff',
                display: 'inline-flex',
                fontSize: '32px',
                fontWeight: 700,
                height: '64px',
                justifyContent: 'center',
                marginBottom: '18px',
                width: '64px',
              }}
            >
              &#10003;
            </div>
            <h2 style={{ fontSize: '24px', fontWeight: 700, margin: '0 0 10px' }}>
              {t('GPU sale request submitted!')}
            </h2>
            <p style={{ color: '#64748b', fontSize: '15px', lineHeight: 1.6, margin: '0 0 28px' }}>
              {t('The shop will review your information and contact you with a quote. You can follow the request in your account.')}
            </p>
            <div className="sell-success-actions" style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
              <button
                onClick={() => history.push('/user')}
                style={{
                  background: '#7c3aed',
                  border: 0,
                  borderRadius: '12px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '15px',
                  fontWeight: 700,
                  padding: '14px 28px',
                }}
              >
                {t('View my GPU sale requests')}
              </button>
              <button
                onClick={() => { setSuccess(false); setPhotoFiles([]); setPhotoPreviews([]); setCondition(''); setTitle(''); setGpuModel(''); setBrand(''); setManufacturer(''); setVram(''); setDescription(''); setMultipleQty(false); setPriceMode('For Sale'); setPrice(''); setFixedPrice(false); setMeetup(false); setDelivery(false); }}
                style={{
                  background: '#fff',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  color: '#475569',
                  cursor: 'pointer',
                  fontSize: '15px',
                  fontWeight: 700,
                  padding: '14px 28px',
                }}
              >
                {t('Submit another GPU')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      style={{
        background:
          'radial-gradient(circle at top left, rgba(139, 92, 246, 0.08), transparent 28%), #f6f7fb',
        color: '#111827',
        fontFamily: 'Roboto, sans-serif',
        minHeight: '100vh',
      }}
    >
      <SiteHeader />

      <div className="page-shell" style={{ ...shell, paddingBottom: '60px', paddingTop: '28px' }}>
        {/* Breadcrumb */}
        <div className="breadcrumb" style={{ color: '#7c3aed', fontSize: '13px', fontWeight: 700, marginBottom: '18px' }}>
          <Link to="/" style={{ color: '#7c3aed', textDecoration: 'none' }}>{t('Shop stock')}</Link>
          {' / '}
          <span style={{ color: '#111827' }}>{t('Sell GPU')}</span>
        </div>

        <div className="buyback-intro">
          <h1 className="sell-title">{t('Sell your GPU to the shop')}</h1>
          <p>{t('Submit your GPU details and asking price. The shop will review and send you a buyback quote.')}</p>
          <ol className="buyback-steps">
            {[['Submit details', 'Photos and specifications'], ['Receive a shop quote', 'Accept or decline the offer'], ['Handover and settlement', 'Payment after the shop receives the GPU']].map(([label, desc], index) => (
              <li key={label}><span className="buyback-step-number">{index + 1}</span><div><strong>{t(label)}</strong><small>{t(desc)}</small></div></li>
            ))}
          </ol>
        </div>

        <div
          className="sell-layout"
          style={{
            alignItems: 'start',
            display: 'grid',
            gap: '22px',
            gridTemplateColumns: '400px minmax(0, 1fr)',
          }}
        >
          {/* ── LEFT: photo upload ── */}
          <div className="sell-card" style={{ ...card, padding: '22px' }}>
            <div
              className="sell-upload"
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              style={{
                alignItems: 'center',
                background:
                  'linear-gradient(135deg, rgba(139,92,246,0.06), rgba(236,72,153,0.04))',
                border: '2px dashed #d8b4fe',
                borderRadius: '18px',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                gap: '14px',
                justifyContent: 'center',
                minHeight: '210px',
                padding: '30px',
              }}
            >
              <div
                style={{
                  alignItems: 'center',
                  background: '#7c3aed',
                  borderRadius: '50%',
                  color: '#fff',
                  display: 'flex',
                  fontSize: '26px',
                  fontWeight: 300,
                  height: '54px',
                  justifyContent: 'center',
                  lineHeight: 1,
                  width: '54px',
                }}
              >
                +
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current && fileInputRef.current.click();
                }}
                style={{
                  background: '#7c3aed',
                  border: 0,
                  borderRadius: '999px',
                  color: '#fff',
                  cursor: 'pointer',
                  fontSize: '14px',
                  fontWeight: 700,
                  padding: '12px 28px',
                }}
              >
                {t('Select photos')}
              </button>
              <div style={{ color: '#64748b', fontSize: '13px', textAlign: 'center' }}>
                {t('Upload clear photos of your GPU')}
                <br />
                <span style={{ color: '#94a3b8', fontSize: '12px' }}>{t('(Up to 10 photos)')}</span>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                style={{ display: 'none' }}
                onChange={handlePhotos}
              />
            </div>

            {photoPreviews.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '16px' }}>
                {photoPreviews.map((url, i) => (
                  <div key={i} style={{ position: 'relative' }}>
                    <img
                      src={url}
                      alt=""
                      style={{
                        borderRadius: '12px',
                        height: '80px',
                        objectFit: 'cover',
                        width: '80px',
                      }}
                    />
                    <button
                      className="sell-thumb-remove"
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        removePhoto(i);
                      }}
                      title={t('Remove photo')}
                      style={{
                        alignItems: 'center',
                        background: 'rgba(15,23,42,0.7)',
                        border: 0,
                        borderRadius: '50%',
                        color: '#fff',
                        cursor: 'pointer',
                        display: 'flex',
                        fontSize: '12px',
                        fontWeight: 700,
                        height: '20px',
                        justifyContent: 'center',
                        lineHeight: 1,
                        padding: 0,
                        position: 'absolute',
                        right: '4px',
                        top: '4px',
                        width: '20px',
                      }}
                    >
                      &#215;
                    </button>
                    {i === 0 && (
                      <div
                        style={{
                          background: 'rgba(15,23,42,0.7)',
                          borderRadius: '6px',
                          bottom: '4px',
                          color: '#fff',
                          fontSize: '10px',
                          fontWeight: 700,
                          left: '4px',
                          padding: '2px 6px',
                          position: 'absolute',
                        }}
                      >
                        {t('Cover photo')}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                color: '#94a3b8',
                fontSize: '12px',
                marginTop: '14px',
                textAlign: 'center',
              }}
            >
              {t('Your first photo will be used as the cover.')}
            </div>
          </div>

          {/* ── RIGHT: form sections ── */}
          <div style={{ display: 'grid', gap: '18px' }}>

            {/* Category */}
            <div className="sell-card" style={{ ...card, padding: '24px' }}>
              <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '16px' }}>
                {t('Category')}
              </div>
              <div
                style={{
                  alignItems: 'center',
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  borderRadius: '12px',
                  color: '#111827',
                  cursor: 'default',
                  display: 'flex',
                  fontSize: '14px',
                  fontWeight: 600,
                  justifyContent: 'space-between',
                  padding: '14px 18px',
                }}
              >
                <div>
                  <div>{t('Graphics Cards')}</div>
                  <div style={{ color: '#64748b', fontSize: '12px', fontWeight: 400, marginTop: '3px' }}>
                    {t('in PC Parts > Graphics Cards')}
                  </div>
                </div>
                <span style={{ color: '#94a3b8', fontSize: '20px' }}>›</span>
              </div>
            </div>

            {/* Condition */}
            <div className="sell-card" style={{ ...card, padding: '24px' }}>
              <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '6px' }}>
                {t('Condition')}
              </div>
              <div style={{ color: '#64748b', fontSize: '13px', marginBottom: '16px' }}>
                {t('Select the condition of your GPU')}
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                {['New', 'Like New', 'Used', 'Open Box'].map((c) => (
                  <span
                    className="sell-pill"
                    key={c}
                    role="button"
                    tabIndex={0}
                    aria-pressed={condition === c}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setCondition(c); } }}
                    onClick={() => setCondition(c)}
                    style={{
                      background: condition === c ? '#111827' : '#fff',
                      border: `1px solid ${condition === c ? '#111827' : '#e5e7eb'}`,
                      borderRadius: '999px',
                      color: condition === c ? '#fff' : '#475569',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: condition === c ? 700 : 500,
                      padding: '9px 18px',
                      transition: 'all 0.15s',
                    }}
                  >
                    {t(c)}
                  </span>
                ))}
              </div>
              <div style={{ color: '#94a3b8', fontSize: '12px', marginTop: '14px' }}>
                {t('Tip: Add close-up photos to show defects, if any')}
              </div>
            </div>

            {/* Item details */}
            <div className="sell-card" style={{ ...card, padding: '24px' }}>
              <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '18px' }}>
                {t('Item details')}
              </div>
              <div style={{ display: 'grid', gap: '14px' }}>
                <input
                  placeholder={t('Listing title e.g. ASUS RTX 4070 Ti Super OC 16GB')}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  style={inputStyle}
                />

                <select
                  className="sell-select"
                  value={gpuModel}
                  onChange={(e) => { const model = e.target.value; setGpuModel(model); setBrand(chipForModel(model)); setVram(''); }}
                  style={{
                    ...inputStyle,
                    appearance: 'none',
                    color: gpuModel ? '#111827' : '#94a3b8',
                    cursor: 'pointer',
                  }}
                >
                  <option value="" disabled>{t('GPU Model')}</option>
                  {gpuModels.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>

                <div className="sell-two-col" style={{ display: 'grid', gap: '12px', gridTemplateColumns: '1fr 1fr' }}>
                  <select
                    className="sell-select"
                    value={brand}
                    disabled={!!chipForModel(gpuModel)}
                    onChange={(e) => setBrand(e.target.value)}
                    style={{
                      ...inputStyle,
                      appearance: 'none',
                      color: brand ? '#111827' : '#94a3b8',
                      cursor: 'pointer',
                      fontSize: '14px',
                    }}
                  >
                    <option value="" disabled>{t('Brand (GPU Chip)')}</option>
                    <option value="NVIDIA">NVIDIA</option>
                    <option value="AMD">AMD</option>
                    <option value="Intel">Intel</option>
                  </select>

                  <select
                    className="sell-select"
                    value={vram}
                    onChange={(e) => setVram(e.target.value)}
                    style={{
                      ...inputStyle,
                      appearance: 'none',
                      color: vram ? '#111827' : '#94a3b8',
                      cursor: 'pointer',
                      fontSize: '14px',
                    }}
                  >
                    <option value="" disabled>{t('VRAM')}</option>
                    {['8GB', '10GB', '12GB', '16GB', '20GB', '24GB', '32GB'].map((v) => (
                      <option key={v} value={v}>{v}</option>
                    ))}
                  </select>
                </div>

                <select
                  className="sell-select"
                  value={manufacturer}
                  onChange={(e) => setManufacturer(e.target.value)}
                  style={{
                    ...inputStyle,
                    appearance: 'none',
                    color: manufacturer ? '#111827' : '#94a3b8',
                    cursor: 'pointer',
                  }}
                >
                  <option value="" disabled>{t('Card Manufacturer')}</option>
                  {['ASUS', 'MSI', 'Gigabyte', 'Sapphire', 'EVGA', 'PNY', 'Zotac', 'PowerColor', 'XFX', 'Palit', 'Other'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>

                <textarea
                  placeholder={t('Description (Optional)')}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  style={{
                    ...inputStyle,
                    fontFamily: 'Roboto, sans-serif',
                    resize: 'vertical',
                  }}
                />

                <label
                  className="sell-checkbox-row"
                  style={{
                    alignItems: 'flex-start',
                    cursor: 'pointer',
                    display: 'flex',
                    gap: '12px',
                  }}
                >
                  <input
                    className="sell-checkbox"
                    type="checkbox"
                    checked={multipleQty}
                    onChange={(e) => setMultipleQty(e.target.checked)}
                    style={{
                      accentColor: '#8b5cf6',
                      flexShrink: 0,
                      height: '18px',
                      marginTop: '2px',
                      width: '18px',
                    }}
                  />
                  <div>
                    <div style={{ fontSize: '14px', fontWeight: 600 }}>
                      {t('I have more than one of the same item')}
                    </div>
                    <div style={{ color: '#64748b', fontSize: '12px', marginTop: '3px' }}>
                      {t("Don't mark listing as reserved when I accept an offer")}
                    </div>
                  </div>
                </label>
              </div>
            </div>

            {/* Price */}
            <div className="sell-card" style={{ ...card, padding: '24px' }}>
              <div
                style={{
                  alignItems: 'center',
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '18px',
                }}
              >
                <div style={{ fontSize: '18px', fontWeight: 700 }}>{t('Your expected selling price')}</div>
              </div>

              <p className="buyback-price-note">{t('This is your asking price, not a confirmed offer. The final quote depends on the shop review.')}</p>
              <div style={{ display: 'flex', gap: '10px', marginBottom: '22px' }}>
                {['For Sale', 'For Free'].map((mode) => {
                  const label = mode === 'For Sale' ? t('Request payment') : t('For Free');
                  return (
                  <span
                    className="sell-pill"
                    key={mode}
                    role="button"
                    tabIndex={0}
                    aria-pressed={priceMode === mode}
                    onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPriceMode(mode); } }}
                    onClick={() => setPriceMode(mode)}
                    style={{
                      background:
                        priceMode === mode
                          ? '#7c3aed'
                          : '#fff',
                      border: `1px solid ${priceMode === mode ? 'transparent' : '#e5e7eb'}`,
                      borderRadius: '999px',
                      color: priceMode === mode ? '#fff' : '#475569',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: 700,
                      padding: '9px 22px',
                      transition: 'all 0.15s',
                    }}
                  >
                    {label}
                  </span>
                  );
                })}
              </div>

              {priceMode === 'For Sale' && (
                <div
                  style={{
                    alignItems: 'center',
                    borderBottom: '2px solid #e2e8f0',
                    display: 'flex',
                    marginBottom: '22px',
                    paddingBottom: '12px',
                  }}
                >
                  <span
                    style={{
                      color: '#111827',
                      fontSize: '22px',
                      fontWeight: 700,
                      marginRight: '12px',
                    }}
                  >
                    HK$
                  </span>
                  <input
                    type="number"
                    inputMode="decimal"
                    className="sell-price-input"
                    placeholder={t('Your asking price to the shop')}
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 0,
                      color: '#111827',
                      flex: 1,
                      fontSize: '18px',
                      outline: 'none',
                      padding: '4px 0',
                    }}
                  />
                </div>
              )}

              <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
                <div>
                  <div style={{ fontSize: '15px', fontWeight: 700 }}>{t('Fixed asking price')}</div>
                  <div style={{ color: '#64748b', fontSize: '12px', marginTop: '4px' }}>
                    {t('Choose a fixed asking price or allow the shop to counter your request.')}
                  </div>
                </div>
                <Toggle checked={fixedPrice} onChange={setFixedPrice} label={t('Fixed asking price')} />
              </div>
            </div>

            {/* Deal methods */}
            <div className="sell-card" style={{ ...card, padding: '24px' }}>
              <div style={{ fontSize: '18px', fontWeight: 700, marginBottom: '18px' }}>
                {t('Handover methods')}
              </div>

              <div
                style={{
                  alignItems: 'center',
                  borderBottom: '1px solid #f1f5f9',
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                  paddingBottom: '16px',
                }}
              >
                <div style={{ fontSize: '15px', fontWeight: 600 }}>{t('Meet-up')}</div>
                <Toggle checked={meetup} onChange={setMeetup} label="Meet-up" />
              </div>

              <div style={{ alignItems: 'center', display: 'flex', justifyContent: 'space-between' }}>
                <div style={{ fontSize: '15px', fontWeight: 600 }}>{t('Delivery')}</div>
                <Toggle checked={delivery} onChange={setDelivery} label="Delivery" />
              </div>
            </div>

            {/* Error message */}
            {error && (
              <div
                style={{
                  background: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '10px',
                  color: '#dc2626',
                  fontSize: '14px',
                  padding: '12px 16px',
                }}
              >
                {error}
              </div>
            )}

            {/* List now */}
            <div className="sell-submit-wrap" style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="sell-submit"
                onClick={handleSubmit}
                disabled={submitting}
                style={{
                  background: submitting ? '#a78bfa' : '#7c3aed',
                  border: 0,
                  borderRadius: '14px',
                  boxShadow: submitting ? 'none' : '0 8px 20px rgba(139, 92, 246, 0.3)',
                  color: '#fff',
                  cursor: submitting ? 'not-allowed' : 'pointer',
                  fontSize: '17px',
                  fontWeight: 700,
                  padding: '16px 52px',
                }}
              >
                {submitting
                  ? submitStep === 'creating' ? t('Preparing request...')
                    : submitStep === 'uploading' ? t('Uploading photos...')
                    : submitStep === 'publishing' ? t('Submitting request...')
                    : t('Submitting...')
                  : t('Submit GPU sale request')}
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};

export default SellPage;
