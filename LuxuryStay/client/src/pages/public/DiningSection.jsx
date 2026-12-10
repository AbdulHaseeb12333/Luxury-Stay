import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Coffee,
  Sun,
  UtensilsCrossed,
  Moon,
  Sparkles,
  BookOpen,
  Search,
  X,
  Clock,
  Award,
} from 'lucide-react';
import { DEFAULT_DINING_MENU } from '../../constants/diningMenu';
import '../../styles/Dining.module.css';

const MEAL_META = {
  Breakfast: {
    label: 'Breakfast',
    venue: 'The Morning Veranda',
    hours: '07:00 AM – 11:00 AM',
    tagline: 'Artisanal bakes, heritage Lahori classics & freshly brewed mornings.',
    img: 'https://images.unsplash.com/photo-1533089860892-a7c6f0a88666?auto=format&fit=crop&w=1200&q=85',
    Icon: Coffee,
  },
  Lunch: {
    label: 'Lunch',
    venue: 'Azure Oceanfront Grill',
    hours: '12:30 PM – 04:00 PM',
    tagline: 'Royal subcontinental feasts, wok signatures & chargrilled mains.',
    img: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=85',
    Icon: Sun,
  },
  Snacks: {
    label: 'Snacks',
    venue: 'Golden Lotus Hi-Tea Lounge',
    hours: '04:00 PM – 07:30 PM',
    tagline: 'Elevated hi-tea platters, gourmet sandwiches & crafted cold brews.',
    img: 'https://images.unsplash.com/photo-1550966871-3ed3cdb5ed0c?auto=format&fit=crop&w=1200&q=85',
    Icon: UtensilsCrossed,
  },
  Dinner: {
    label: 'Dinner',
    venue: 'The Royal Pavilion Rooftop',
    hours: '07:30 PM – 11:30 PM',
    tagline: 'Prime aged steaks, live charcoal BBQ & starlit culinary indulgence.',
    img: 'https://images.unsplash.com/photo-1414235077428-338989a2e8c0?auto=format&fit=crop&w=1200&q=85',
    Icon: Moon,
  },
};

const MEAL_ORDER = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];

const formatPKR = (amount) => `PKR ${Number(amount || 0).toLocaleString('en-PK')}`;

// Picks all Special / Bestseller / Signature tagged dishes first (always 4 clean items per meal)
const getFeaturedDishes = (mealKey) => {
  const list = DEFAULT_DINING_MENU[mealKey] || [];
  const tagged = list.filter((item) => Boolean(item.tag && item.tag.trim()));
  if (tagged.length >= 4) return tagged.slice(0, 4);
  const untagged = list.filter((item) => !item.tag || !item.tag.trim());
  return [...tagged, ...untagged].slice(0, 4);
};

export default function DiningSection() {
  const [activeMeal, setActiveMeal] = useState('Breakfast');
  const [menuModalOpen, setMenuModalOpen] = useState(false);
  const [modalCategory, setModalCategory] = useState('All');
  const [onlySpecials, setOnlySpecials] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const activeMeta = MEAL_META[activeMeal];
  const featuredDishes = useMemo(() => getFeaturedDishes(activeMeal), [activeMeal]);

  const totalDishCount = useMemo(
    () => MEAL_ORDER.reduce((sum, key) => sum + (DEFAULT_DINING_MENU[key]?.length || 0), 0),
    []
  );

  // Lock page scroll & handle ESC key while Full Menu Modal is open
  useEffect(() => {
    if (!menuModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleEsc = (e) => {
      if (e.key === 'Escape') setMenuModalOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleEsc);
    };
  }, [menuModalOpen]);

  const filteredSections = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const categoriesToShow = modalCategory === 'All' ? MEAL_ORDER : [modalCategory];

    return categoriesToShow
      .map((cat) => {
        const items = (DEFAULT_DINING_MENU[cat] || []).filter((dish) => {
          if (onlySpecials && !dish.tag?.trim()) return false;
          if (!q) return true;
          return (
            dish.name.toLowerCase().includes(q) ||
            dish.desc.toLowerCase().includes(q) ||
            (dish.tag && dish.tag.toLowerCase().includes(q))
          );
        });
        return { category: cat, meta: MEAL_META[cat], items };
      })
      .filter((section) => section.items.length > 0);
  }, [modalCategory, onlySpecials, searchQuery]);

  const openFullMenu = (initialCat = 'All') => {
    setModalCategory(initialCat);
    setOnlySpecials(false);
    setSearchQuery('');
    setMenuModalOpen(true);
  };

  return (
    <>
      <section id="dining" className="ls-dining-sec">
        <div className="ls-sec-header ls-anim-reveal">
          <div className="ls-ornament-bar">
            <span className="ls-ornament-line" />
            <span className="ls-ornament-dot" />
            <span className="ls-ornament-line" />
          </div>
          <h2 className="ls-sec-heading">Fine Dining &amp; Gastronomy</h2>
          <p className="ls-sec-subtitle">
            Chef&apos;s signature selections, timeless Pakistani heritage &amp; international cuisine
          </p>
        </div>

        {/* ==================== MAIN LUXURY DINING SHOWCASE CARD ==================== */}
        <div className="ls-dining-wrap ls-anim-reveal">
          {/* LEFT: CINEMATIC AMBIENCE VISUAL */}
          <div className="ls-dining-media">
            {MEAL_ORDER.map((key) => (
              <img
                key={key}
                src={MEAL_META[key].img}
                alt={MEAL_META[key].venue}
                className={`ls-dining-bg-img ${activeMeal === key ? 'active' : ''}`}
              />
            ))}
            <div className="ls-dining-media-scrim" />

            <div className="ls-dining-media-top">
              <span className="ls-dining-glass-pill">
                <Award size={12} /> Chef&apos;s Hot Selling
              </span>
              <span className="ls-dining-hours-pill">
                <Clock size={12} /> {activeMeta.hours}
              </span>
            </div>

            <div className="ls-dining-media-bottom" key={`venue-${activeMeal}`}>
              <span className="ls-dining-venue-kicker">LUXURYSTAY SIGNATURE DINING</span>
              <h3 className="ls-dining-venue-title">{activeMeta.venue}</h3>
              <p className="ls-dining-venue-sub">{activeMeta.tagline}</p>

              <div className="ls-dining-media-stats">
                <span>
                  <strong>{totalDishCount}</strong> Curated Dishes
                </span>
                <span className="ls-dining-stat-dot" />
                <span>
                  <strong>4</strong> Daily Courses
                </span>
                <span className="ls-dining-stat-dot" />
                <span>
                  <strong>100%</strong> Freshly Prepared
                </span>
              </div>
            </div>
          </div>

          {/* RIGHT: FEATURED SPECIALS & BESTSELLERS */}
          <div className="ls-dining-panel">
            {/* 4 Meal Category Tabs */}
            <div className="ls-dining-tabs" role="tablist">
              {MEAL_ORDER.map((key) => {
                const { Icon, label } = MEAL_META[key];
                const isActive = activeMeal === key;
                return (
                  <button
                    key={key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`ls-dining-tab-btn ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveMeal(key)}
                  >
                    <Icon size={14} />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>

            <div className="ls-dining-panel-head" key={`head-${activeMeal}`}>
              <div>
                <span className="ls-dining-kicker">
                  <Sparkles size={12} /> {activeMeal} Specials &amp; Bestsellers
                </span>
                <h3 className="ls-dining-heading">Signature {activeMeal} Picks</h3>
              </div>
              <span className="ls-dining-count-tag">
                {DEFAULT_DINING_MENU[activeMeal]?.length || 0} Dishes
              </span>
            </div>

            {/* Featured Dishes Showcase (PKR) */}
            <div className="ls-dish-list" key={`list-${activeMeal}`}>
              {featuredDishes.map((dish, idx) => (
                <div
                  className="ls-dish-item"
                  key={dish.id}
                  style={{ animationDelay: `${idx * 65}ms` }}
                >
                  <div className="ls-dish-info">
                    <div className="ls-dish-title-row">
                      <span className="ls-dish-name">{dish.name}</span>
                      {dish.tag && <span className="ls-dish-tag">{dish.tag}</span>}
                    </div>
                    <p className="ls-dish-desc">{dish.desc}</p>
                  </div>

                  <div className="ls-dish-price-col">
                    <span className="ls-dish-price">{formatPKR(dish.price)}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* VIP Explore Full Menu Footer (No Order Button) */}
            <div className="ls-dining-cta-row">
              <button
                type="button"
                className="ls-btn-explore-menu"
                onClick={() => openFullMenu('All')}
              >
                <span className="ls-btn-explore-inner">
                  <BookOpen size={15} />
                  <span>Explore Full Menu</span>
                  <span className="ls-btn-explore-count">{totalDishCount}</span>
                  <ArrowRight size={15} className="ls-btn-explore-arrow" />
                </span>
              </button>

              <span className="ls-dining-pkr-note">
                Prices in Pakistani Rupees (PKR)
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ==================== VIP FULL DIGITAL MENU MODAL (ALL 48 DISHES) ==================== */}
      {menuModalOpen && (
        <div
          className="ls-menu-modal-overlay"
          role="dialog"
          aria-modal="true"
          onClick={() => setMenuModalOpen(false)}
        >
          <div className="ls-menu-modal-shell" onClick={(e) => e.stopPropagation()}>
            {/* Top Gold Hairline */}
            <div className="ls-menu-top-gold" />

            {/* Obsidian Luxury Header */}
            <header className="ls-menu-modal-header">
              <div>
                <div className="ls-menu-modal-eyebrow">
                  <span className="ls-menu-eyebrow-line" />
                  <span>LuxuryStay Culinary Collection</span>
                </div>
                <h2 className="ls-menu-modal-title">
                  The Complete <span>À La Carte</span> Menu
                </h2>
              </div>

              <button
                type="button"
                className="ls-menu-close-btn"
                onClick={() => setMenuModalOpen(false)}
                aria-label="Close menu"
              >
                <X size={19} />
              </button>
            </header>

            {/* Filter & Search Toolbar */}
            <div className="ls-menu-toolbar">
              <div className="ls-menu-cat-pills">
                <button
                  type="button"
                  className={`ls-menu-cat-pill ${modalCategory === 'All' ? 'active' : ''}`}
                  onClick={() => setModalCategory('All')}
                >
                  All Courses <span>{totalDishCount}</span>
                </button>
                {MEAL_ORDER.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`ls-menu-cat-pill ${modalCategory === cat ? 'active' : ''}`}
                    onClick={() => setModalCategory(cat)}
                  >
                    {cat} <span>{DEFAULT_DINING_MENU[cat]?.length || 0}</span>
                  </button>
                ))}
              </div>

              <div className="ls-menu-tools-right">
                <button
                  type="button"
                  className={`ls-menu-special-toggle ${onlySpecials ? 'active' : ''}`}
                  onClick={() => setOnlySpecials((prev) => !prev)}
                >
                  <Sparkles size={13} />
                  <span>Chef&apos;s Picks</span>
                </button>

                <div className="ls-menu-search-box">
                  <Search size={14} className="ls-menu-search-ico" />
                  <input
                    type="text"
                    placeholder="Search dishes or ingredients..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="ls-menu-search-clear"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                    >
                      <X size={12} />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Scrollable Full Menu Pages */}
            <div className="ls-menu-modal-body">
              {filteredSections.length === 0 ? (
                <div className="ls-menu-empty">
                  <UtensilsCrossed size={32} />
                  <h4>No Matching Dishes Found</h4>
                  <p>Try clearing your search or switching to All Courses.</p>
                </div>
              ) : (
                filteredSections.map(({ category, meta, items }) => {
                  const MealIcon = meta.Icon;
                  return (
                    <div key={category} className="ls-menu-course-block">
                      <div className="ls-menu-course-header">
                        <div className="ls-menu-course-left">
                          <span className="ls-menu-course-icon">
                            <MealIcon size={16} />
                          </span>
                          <div>
                            <h3>{category} Menu</h3>
                            <small>
                              {meta.venue} • {meta.hours}
                            </small>
                          </div>
                        </div>
                        <span className="ls-menu-course-count">{items.length} Dishes</span>
                      </div>

                      <div className="ls-menu-dishes-grid">
                        {items.map((dish, i) => (
                          <div key={dish.id} className="ls-menu-dish-card">
                            <div className="ls-menu-dish-card-top">
                              <div className="ls-menu-dish-title-wrap">
                                <span className="ls-menu-dish-num">
                                  {String(i + 1).padStart(2, '0')}
                                </span>
                                <h4>{dish.name}</h4>
                              </div>
                              <strong className="ls-menu-dish-price">
                                {formatPKR(dish.price)}
                              </strong>
                            </div>

                            <p className="ls-menu-dish-desc">{dish.desc}</p>

                            {dish.tag && (
                              <div className="ls-menu-dish-badge-row">
                                <span className="ls-menu-dish-badge">
                                  <Sparkles size={10} /> {dish.tag}
                                </span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Clean Display-Only Footer */}
            <footer className="ls-menu-modal-footer">
              <span>
                All prices are listed in <strong>Pakistani Rupees (PKR)</strong> • Exclusive
                Restaurant &amp; In-Suite Dining Menu
              </span>
              <button
                type="button"
                className="ls-menu-done-btn"
                onClick={() => setMenuModalOpen(false)}
              >
                Close Menu
              </button>
            </footer>
          </div>
        </div>
      )}
    </>
  );
}