import React, { useEffect, useState } from 'react';
import {
  Building2,
  Percent,
  BedDouble,
  ShieldCheck,
  Save,
  RefreshCw,
  KeyRound,
  Clock,
  CheckCircle2,
  UtensilsCrossed,
  Plus,
  Trash2,
  Edit3,
  Check,
  Search,
  Car,
  Landmark,
} from 'lucide-react';
import api from '../../services/api';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import HeroShowcaseManager from '../../components/admin/HeroShowcaseManager';
import { DEFAULT_DINING_MENU } from '../../constants/diningMenu';
import {
  DEFAULT_HERO_SLIDES,
  normalizeHeroSlides,
  REQUIRED_HERO_COUNT,
} from '../../constants/heroSlides';
import styles from './SystemSettings.module.css';

const MEAL_CATEGORIES = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const AIRPORT_SAMPLE_KM = 22.5;

const DEFAULT_FLEET = [
  {
    id: 'fleet-1',
    name: 'Executive Sedan',
    capacity: 'Up to 3 Guests',
    ratePerKm: 160,
    rate: 160,
  },
  {
    id: 'fleet-2',
    name: 'Luxury SUV',
    capacity: 'Up to 5 Guests',
    ratePerKm: 280,
    rate: 280,
  },
  {
    id: 'fleet-3',
    name: 'VIP Sprinter Van',
    capacity: 'Up to 10 Guests',
    ratePerKm: 450,
    rate: 450,
  },
];

const DEFAULT_PAYMENT_ACCOUNTS = [
  {
    id: 'bank-1',
    bankName: 'Meezan Bank Limited',
    accountTitle: 'LuxuryStay Hospitality (Pvt) Ltd',
    accountNumber: '0104-0109284751',
    iban: 'PK48MEZN0001040109284751',
    instructions: 'Use your Booking Code (LS-...) as payment reference and upload screenshot.',
  },
  {
    id: 'bank-2',
    bankName: 'EasyPaisa / Raast Instant',
    accountTitle: 'LuxuryStay Reservations Desk',
    accountNumber: '0345-8901234',
    iban: 'PK21TMFB0000000034589012',
    instructions: 'Instant Raast / EasyPaisa transfer — upload full transaction receipt.',
  },
];

const SystemSettings = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ text: '', isError: false });
  const [syncRoomPrices, setSyncRoomPrices] = useState(true);

  const [heroSlides, setHeroSlides] = useState(DEFAULT_HERO_SLIDES);
  const [diningMenu, setDiningMenu] = useState(DEFAULT_DINING_MENU);
  const [activeMenuMeal, setActiveMenuMeal] = useState('Breakfast');
  const [menuSearch, setMenuSearch] = useState('');
  const [newDish, setNewDish] = useState({ name: '', tag: '', desc: '', price: '' });
  const [editingDishId, setEditingDishId] = useState(null);

  const [conciergeFleet, setConciergeFleet] = useState(DEFAULT_FLEET);
  const [newVehicle, setNewVehicle] = useState({ name: '', capacity: '', ratePerKm: '' });

  const [paymentAccounts, setPaymentAccounts] = useState(DEFAULT_PAYMENT_ACCOUNTS);
  const [newBank, setNewBank] = useState({
    bankName: '',
    accountTitle: '',
    accountNumber: '',
    iban: '',
    instructions: '',
  });

  const [form, setForm] = useState({
    hotelIdentity: {
      hotelName: 'LuxuryStay Hospitality',
      tagline: 'Five-Star Urban Sanctuary',
      contactPhone: '+92 21 3568 9000',
      contactEmail: 'concierge@luxurystay.pk',
      address: 'Shahrah-e-Faisal, Karachi, Pakistan',
      currency: 'PKR',
      ntnNumber: 'NTN-4829104-7',
    },
    taxPercent: 15,
    serviceChargePercent: 0,
    keyReplacementFine: 5000,
    freeKeyReissueLimit: 3,
    roomRates: {
      standard: 12000,
      deluxe: 18000,
      executiveSuite: 30000,
      presidentialSuite: 55000,
    },
    serviceRates: {
      laundry: 1500,
      extraMattress: 3500,
    },
    policies: {
      checkInTime: '14:00',
      checkOutTime: '12:00',
      minAdvancePercent: 50,
      onlinePaymentExpiryHours: 3,
      freeCancellationHours: 24,
      cancellationPolicyText: '',
      houseRulesText: '',
    },
  });

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const res = await api.get('/settings');
        if (res.data?.settings) {
          const s = res.data.settings;
          setForm({
            hotelIdentity: {
              hotelName: s.hotelIdentity?.hotelName || 'LuxuryStay Hospitality',
              tagline: s.hotelIdentity?.tagline || 'Five-Star Urban Sanctuary',
              contactPhone: s.hotelIdentity?.contactPhone || '+92 21 3568 9000',
              contactEmail: s.hotelIdentity?.contactEmail || 'concierge@luxurystay.pk',
              address: s.hotelIdentity?.address || 'Shahrah-e-Faisal, Karachi, Pakistan',
              currency: s.hotelIdentity?.currency || 'PKR',
              ntnNumber: s.hotelIdentity?.ntnNumber || 'NTN-4829104-7',
            },
            taxPercent: s.taxPercent ?? 15,
            serviceChargePercent: s.serviceChargePercent ?? 0,
            keyReplacementFine: s.keyReplacementFine ?? 5000,
            freeKeyReissueLimit: s.freeKeyReissueLimit ?? 3,
            roomRates: {
              standard: s.roomRates?.standard ?? 12000,
              deluxe: s.roomRates?.deluxe ?? 18000,
              executiveSuite: s.roomRates?.executiveSuite ?? 30000,
              presidentialSuite: s.roomRates?.presidentialSuite ?? 55000,
            },
            serviceRates: {
              laundry: s.serviceRates?.laundry ?? 1500,
              extraMattress: s.serviceRates?.extraMattress ?? 3500,
            },
            policies: {
              checkInTime: s.policies?.checkInTime || '14:00',
              checkOutTime: s.policies?.checkOutTime || '12:00',
              minAdvancePercent: s.policies?.minAdvancePercent ?? 50,
              onlinePaymentExpiryHours: s.policies?.onlinePaymentExpiryHours ?? 3,
              freeCancellationHours: s.policies?.freeCancellationHours ?? 24,
              cancellationPolicyText: s.policies?.cancellationPolicyText || '',
              houseRulesText: s.policies?.houseRulesText || '',
            },
          });

          if (Array.isArray(s.conciergeFleet) && s.conciergeFleet.length > 0) {
            setConciergeFleet(
              s.conciergeFleet.map((v, idx) => {
                const perKm = Math.max(0, Number(v.ratePerKm ?? v.rate) || 160);
                return {
                  id: v.id || `fleet-${idx + 1}`,
                  name: v.name || `Vehicle ${idx + 1}`,
                  capacity: v.capacity || 'Up to 3 Guests',
                  ratePerKm: perKm,
                  rate: perKm,
                };
              })
            );
          }

          if (Array.isArray(s.paymentAccounts) && s.paymentAccounts.length > 0) {
            setPaymentAccounts(
              s.paymentAccounts.map((acc, idx) => ({
                id: acc.id || `bank-${idx + 1}`,
                bankName: acc.bankName || `Bank Account ${idx + 1}`,
                accountTitle: acc.accountTitle || 'LuxuryStay Hospitality',
                accountNumber: acc.accountNumber || '',
                iban: acc.iban || '',
                instructions: acc.instructions || '',
              }))
            );
          }

          const savedMenu = s.diningMenu;
          if (
            savedMenu &&
            (savedMenu.Breakfast?.length ||
              savedMenu.Lunch?.length ||
              savedMenu.Snacks?.length ||
              savedMenu.Dinner?.length)
          ) {
            setDiningMenu({
              Breakfast: savedMenu.Breakfast || [],
              Lunch: savedMenu.Lunch || [],
              Snacks: savedMenu.Snacks || [],
              Dinner: savedMenu.Dinner || [],
            });
          }

          if (Array.isArray(s.heroSlides) && s.heroSlides.length === REQUIRED_HERO_COUNT) {
            setHeroSlides(normalizeHeroSlides(s.heroSlides));
          }
        }
      } catch (err) {
        setToast({
          text: err.response?.data?.message || 'Failed to load settings',
          isError: true,
        });
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, []);

  const handleUpdateFleetField = (vehicleId, field, value) => {
    setConciergeFleet((prev) =>
      prev.map((v) => {
        if (v.id !== vehicleId) return v;
        if (field === 'ratePerKm') {
          const cleanRate = Math.max(0, Number(value) || 0);
          return { ...v, ratePerKm: cleanRate, rate: cleanRate };
        }
        return { ...v, [field]: value };
      })
    );
  };

  const handleAddVehicle = () => {
    const cleanName = newVehicle.name.trim();
    const cleanRate = Number(newVehicle.ratePerKm);
    if (!cleanName || Number.isNaN(cleanRate) || cleanRate < 0) return;

    setConciergeFleet((prev) => [
      ...prev,
      {
        id: `fleet-${Date.now()}`,
        name: cleanName,
        capacity: newVehicle.capacity.trim() || 'Up to 4 Guests',
        ratePerKm: cleanRate,
        rate: cleanRate,
      },
    ]);
    setNewVehicle({ name: '', capacity: '', ratePerKm: '' });
  };

  const handleDeleteVehicle = (vehicleId) => {
    if (conciergeFleet.length <= 1) return;
    setConciergeFleet((prev) => prev.filter((v) => v.id !== vehicleId));
  };

  const handleUpdateBankField = (bankId, field, value) => {
    setPaymentAccounts((prev) =>
      prev.map((acc) => (acc.id === bankId ? { ...acc, [field]: value } : acc))
    );
  };

  const handleAddBankAccount = () => {
    const cleanBank = newBank.bankName.trim();
    const cleanAccNum = newBank.accountNumber.trim();
    if (!cleanBank || !cleanAccNum) return;

    setPaymentAccounts((prev) => [
      ...prev,
      {
        id: `bank-${Date.now()}`,
        bankName: cleanBank,
        accountTitle:
          newBank.accountTitle.trim() ||
          form.hotelIdentity.hotelName ||
          'LuxuryStay Hospitality',
        accountNumber: cleanAccNum,
        iban: newBank.iban.trim(),
        instructions:
          newBank.instructions.trim() ||
          'Use your Booking Code (LS-...) as payment reference and upload screenshot.',
      },
    ]);
    setNewBank({
      bankName: '',
      accountTitle: '',
      accountNumber: '',
      iban: '',
      instructions: '',
    });
  };

  const handleDeleteBankAccount = (bankId) => {
    if (paymentAccounts.length <= 1) return;
    setPaymentAccounts((prev) => prev.filter((acc) => acc.id !== bankId));
  };

  const handleAddNewDish = () => {
    const cleanName = newDish.name.trim();
    const cleanPrice = Number(newDish.price);
    if (!cleanName || Number.isNaN(cleanPrice) || cleanPrice <= 0) return;

    const created = {
      id: `${activeMenuMeal.toLowerCase().slice(0, 2)}-${Date.now()}`,
      name: cleanName,
      tag: newDish.tag.trim(),
      desc: newDish.desc.trim() || 'Chef signature freshly prepared dish',
      price: cleanPrice,
    };

    setDiningMenu((prev) => ({
      ...prev,
      [activeMenuMeal]: [created, ...(prev[activeMenuMeal] || [])],
    }));
    setNewDish({ name: '', tag: '', desc: '', price: '' });
  };

  const handleUpdateDishField = (dishId, field, value) => {
    setDiningMenu((prev) => ({
      ...prev,
      [activeMenuMeal]: (prev[activeMenuMeal] || []).map((d) =>
        d.id === dishId
          ? { ...d, [field]: field === 'price' ? Math.max(0, Number(value) || 0) : value }
          : d
      ),
    }));
  };

  const handleDeleteDish = (dishId) => {
    setDiningMenu((prev) => ({
      ...prev,
      [activeMenuMeal]: (prev[activeMenuMeal] || []).filter((d) => d.id !== dishId),
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setToast({ text: '', isError: false });

    const populatedVideos = heroSlides.filter((s) => Boolean(s?.videoUrl?.trim())).length;
    if (populatedVideos < REQUIRED_HERO_COUNT) {
      const missing = REQUIRED_HERO_COUNT - populatedVideos;
      setToast({
        text: `Hero Showcase requires exactly ${REQUIRED_HERO_COUNT} videos. Please add ${missing} more video${
          missing === 1 ? '' : 's'
        } before saving.`,
        isError: true,
      });
      return;
    }

    const validBanks = paymentAccounts.filter(
      (acc) => acc.bankName?.trim() && acc.accountNumber?.trim()
    );
    if (validBanks.length === 0) {
      setToast({
        text: 'At least one Bank / Raast account with Bank Name and Account Number is required for online bookings.',
        isError: true,
      });
      return;
    }

    setSaving(true);
    try {
      const normalizedFleet = conciergeFleet.map((v) => {
        const perKm = Math.max(0, Number(v.ratePerKm ?? v.rate) || 0);
        return {
          ...v,
          ratePerKm: perKm,
          rate: perKm,
        };
      });

      const res = await api.put('/settings', {
        ...form,
        conciergeFleet: normalizedFleet,
        paymentAccounts: validBanks,
        diningMenu,
        heroSlides,
        syncExistingRoomPrices: syncRoomPrices,
      });
      setToast({ text: res.data.message || 'Settings saved!', isError: false });
      setTimeout(() => setToast({ text: '', isError: false }), 4000);
    } catch (err) {
      setToast({
        text: err.response?.data?.message || 'Failed to save system settings',
        isError: true,
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <LuxuryLoader message="Loading System Configurations..." />;

  const calcWithTax = (base) => {
    const num = Number(base) || 0;
    const tax = Math.round((num * (Number(form.taxPercent) || 0)) / 100);
    return num + tax;
  };

  const filteredMenuDishes = (diningMenu[activeMenuMeal] || []).filter((dish) => {
    if (!menuSearch.trim()) return true;
    const q = menuSearch.toLowerCase();
    return (
      dish.name.toLowerCase().includes(q) ||
      (dish.desc && dish.desc.toLowerCase().includes(q)) ||
      (dish.tag && dish.tag.toLowerCase().includes(q))
    );
  });

  const totalDishesCount = Object.values(diningMenu).reduce(
    (sum, list) => sum + (list?.length || 0),
    0
  );

  return (
    <div className={styles.settingsWrap}>
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine}></span>
            <span>Admin Governance &amp; Control</span>
          </div>
          <h1 className={styles.pageTitle}>
            System <span>Settings</span>
          </h1>
          <p className={styles.pageSub}>
            Manage landing page hero showcase videos, hotel identity, online bank/Raast payment
            accounts, tax rates, room category tariffs, concierge per-KM vehicle rates, restaurant
            menu, and operational policies.
          </p>
        </div>

        <button
          type="submit"
          form="system-settings-form"
          disabled={saving}
          className={styles.primaryBtn}
        >
          <Save size={16} />
          {saving ? 'Saving Configurations...' : 'Save All Settings'}
        </button>
      </div>

      {toast.text && (
        <div
          className={`${styles.toastBanner} ${
            toast.isError ? styles.toastBannerError : ''
          }`}
        >
          <CheckCircle2 size={17} /> {toast.text}
        </div>
      )}

      <form id="system-settings-form" onSubmit={handleSave} className={styles.formGrid}>
        {/* LANDING PAGE HERO SHOWCASE & 20s VIDEO TRIMMER */}
        <HeroShowcaseManager slides={heroSlides} onChange={setHeroSlides} />

        {/* CARD 1: HOTEL IDENTITY & INVOICE HEADER */}
        <div className={`${styles.card} ${styles.fullSpan}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardIconGold}>
              <Building2 size={18} />
            </span>
            <h3>Hotel Identity &amp; Invoice Details</h3>
          </div>

          <div className={styles.grid3}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Hotel Official Name</label>
              <input
                type="text"
                required
                className={styles.input}
                value={form.hotelIdentity.hotelName}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hotelIdentity: { ...form.hotelIdentity, hotelName: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Contact Phone</label>
              <input
                type="text"
                className={styles.input}
                value={form.hotelIdentity.contactPhone}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hotelIdentity: { ...form.hotelIdentity, contactPhone: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Official Email</label>
              <input
                type="email"
                className={styles.input}
                value={form.hotelIdentity.contactEmail}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hotelIdentity: { ...form.hotelIdentity, contactEmail: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Tax / NTN Registration #</label>
              <input
                type="text"
                className={styles.input}
                value={form.hotelIdentity.ntnNumber}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hotelIdentity: { ...form.hotelIdentity, ntnNumber: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Default Currency</label>
              <select
                className={styles.select}
                value={form.hotelIdentity.currency}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hotelIdentity: { ...form.hotelIdentity, currency: e.target.value },
                  })
                }
              >
                <option value="PKR">PKR (Pakistani Rupee)</option>
                <option value="USD">USD (US Dollar)</option>
                <option value="AED">AED (UAE Dirham)</option>
              </select>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Property Address</label>
              <input
                type="text"
                className={styles.input}
                value={form.hotelIdentity.address}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hotelIdentity: { ...form.hotelIdentity, address: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </div>

        {/* CARD 2: ONLINE PAYMENT & BANK / RAAST ACCOUNTS */}
        <div className={`${styles.card} ${styles.fullSpan}`}>
          <div className={styles.menuCardHeader}>
            <div className={styles.menuCardTitleRow}>
              <span className={styles.cardIconTeal}>
                <Landmark size={18} />
              </span>
              <div>
                <h3>Online Payment &amp; Bank / Raast Accounts</h3>
                <p className={styles.menuCardSub}>
                  Shown live to online guests on booking confirmation and in the Guest Portal so
                  they can transfer advance payments and upload screenshots for staff approval.
                </p>
              </div>
            </div>

            <span className={styles.menuTotalPill}>
              {paymentAccounts.length} Active Account{paymentAccounts.length === 1 ? '' : 's'}
            </span>
          </div>

          <div className={styles.addBankBox}>
            <div className={styles.addBankGridTop}>
              <input
                type="text"
                placeholder="Bank / Wallet Name (e.g. HBL, Meezan, JazzCash)"
                value={newBank.bankName}
                onChange={(e) => setNewBank({ ...newBank, bankName: e.target.value })}
                className={styles.input}
              />
              <input
                type="text"
                placeholder="Account Title (e.g. LuxuryStay Hospitality)"
                value={newBank.accountTitle}
                onChange={(e) => setNewBank({ ...newBank, accountTitle: e.target.value })}
                className={styles.input}
              />
              <input
                type="text"
                placeholder="Account / Mobile Number *"
                value={newBank.accountNumber}
                onChange={(e) => setNewBank({ ...newBank, accountNumber: e.target.value })}
                className={styles.input}
              />
            </div>
            <div className={styles.addBankGridBottom}>
              <input
                type="text"
                placeholder="IBAN / Raast ID (Optional)"
                value={newBank.iban}
                onChange={(e) => setNewBank({ ...newBank, iban: e.target.value })}
                className={styles.input}
              />
              <input
                type="text"
                placeholder="Guest Transfer Instructions (e.g. Mention Booking Code in reference)"
                value={newBank.instructions}
                onChange={(e) => setNewBank({ ...newBank, instructions: e.target.value })}
                className={styles.input}
              />
              <button
                type="button"
                onClick={handleAddBankAccount}
                className={styles.addDishBtn}
              >
                <Plus size={15} /> Add Account
              </button>
            </div>
          </div>

          <div className={styles.bankAccountsList}>
            {paymentAccounts.map((acc, index) => (
              <div key={acc.id} className={styles.bankAccountCard}>
                <div className={styles.bankAccountCardHead}>
                  <span className={styles.bankAccountBadge}>
                    Account #{index + 1} • Live on Guest Portal
                  </span>
                  <button
                    type="button"
                    disabled={paymentAccounts.length <= 1}
                    onClick={() => handleDeleteBankAccount(acc.id)}
                    title="Remove Bank Account"
                    className={`${styles.iconDeleteBtn} ${
                      paymentAccounts.length <= 1 ? styles.iconDeleteBtnDisabled : ''
                    }`}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>

                <div className={styles.bankAccountGrid}>
                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>Bank / Wallet Name *</label>
                    <input
                      type="text"
                      required
                      value={acc.bankName}
                      onChange={(e) =>
                        handleUpdateBankField(acc.id, 'bankName', e.target.value)
                      }
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>Account Title *</label>
                    <input
                      type="text"
                      required
                      value={acc.accountTitle}
                      onChange={(e) =>
                        handleUpdateBankField(acc.id, 'accountTitle', e.target.value)
                      }
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>Account / Mobile Number *</label>
                    <input
                      type="text"
                      required
                      value={acc.accountNumber}
                      onChange={(e) =>
                        handleUpdateBankField(acc.id, 'accountNumber', e.target.value)
                      }
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.fieldGroup}>
                    <label className={styles.label}>IBAN / Raast ID</label>
                    <input
                      type="text"
                      value={acc.iban || ''}
                      onChange={(e) => handleUpdateBankField(acc.id, 'iban', e.target.value)}
                      className={styles.input}
                    />
                  </div>

                  <div className={`${styles.fieldGroup} ${styles.bankInstSpan}`}>
                    <label className={styles.label}>Guest Transfer Instructions</label>
                    <input
                      type="text"
                      value={acc.instructions || ''}
                      onChange={(e) =>
                        handleUpdateBankField(acc.id, 'instructions', e.target.value)
                      }
                      className={styles.input}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* CARD 3: TAX & KEY FEE MANAGEMENT */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardIconGold}>
              <Percent size={18} />
            </span>
            <h3>Tax &amp; Billing Controls</h3>
          </div>

          <div className={styles.grid2}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Hotel GST / Sales Tax (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                className={styles.input}
                value={form.taxPercent}
                onChange={(e) => setForm({ ...form, taxPercent: e.target.value })}
              />
              <small className={styles.hint}>Auto-applied on all room &amp; service bills</small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Service Charge (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                step="0.5"
                className={styles.input}
                value={form.serviceChargePercent}
                onChange={(e) => setForm({ ...form, serviceChargePercent: e.target.value })}
              />
              <small className={styles.hint}>Optional hospitality service fee</small>
            </div>
          </div>

          <div className={`${styles.grid2} ${styles.mt14}`}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                <KeyRound size={13} /> Free Key Reissues
              </label>
              <input
                type="number"
                min={0}
                max={10}
                className={styles.input}
                value={form.freeKeyReissueLimit}
                onChange={(e) => setForm({ ...form, freeKeyReissueLimit: e.target.value })}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Lost Key Fine ({form.hotelIdentity.currency})</label>
              <input
                type="number"
                min={0}
                step={500}
                className={styles.input}
                value={form.keyReplacementFine}
                onChange={(e) => setForm({ ...form, keyReplacementFine: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* CARD 4: ROOM RATES CONFIGURATION */}
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <span className={styles.cardIconTeal}>
              <BedDouble size={18} />
            </span>
            <h3>Room Category Base Rates ({form.hotelIdentity.currency} / Night)</h3>
          </div>

          <div className={styles.grid2}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Standard Room</label>
              <input
                type="number"
                min={0}
                step={500}
                className={styles.input}
                value={form.roomRates.standard}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roomRates: { ...form.roomRates, standard: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>
                Incl. {form.taxPercent}% GST:{' '}
                <strong>
                  {form.hotelIdentity.currency}{' '}
                  {calcWithTax(form.roomRates.standard).toLocaleString()}
                </strong>
              </small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Deluxe Room</label>
              <input
                type="number"
                min={0}
                step={500}
                className={styles.input}
                value={form.roomRates.deluxe}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roomRates: { ...form.roomRates, deluxe: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>
                Incl. {form.taxPercent}% GST:{' '}
                <strong>
                  {form.hotelIdentity.currency}{' '}
                  {calcWithTax(form.roomRates.deluxe).toLocaleString()}
                </strong>
              </small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Executive Suite</label>
              <input
                type="number"
                min={0}
                step={500}
                className={styles.input}
                value={form.roomRates.executiveSuite}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roomRates: { ...form.roomRates, executiveSuite: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>
                Incl. {form.taxPercent}% GST:{' '}
                <strong>
                  {form.hotelIdentity.currency}{' '}
                  {calcWithTax(form.roomRates.executiveSuite).toLocaleString()}
                </strong>
              </small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Presidential Suite</label>
              <input
                type="number"
                min={0}
                step={500}
                className={styles.input}
                value={form.roomRates.presidentialSuite}
                onChange={(e) =>
                  setForm({
                    ...form,
                    roomRates: { ...form.roomRates, presidentialSuite: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>
                Incl. {form.taxPercent}% GST:{' '}
                <strong>
                  {form.hotelIdentity.currency}{' '}
                  {calcWithTax(form.roomRates.presidentialSuite).toLocaleString()}
                </strong>
              </small>
            </div>
          </div>

          <label className={styles.syncStrip}>
            <input
              type="checkbox"
              checked={syncRoomPrices}
              onChange={(e) => setSyncRoomPrices(e.target.checked)}
            />
            <RefreshCw size={14} />
            Sync updated category rates immediately to all existing rooms in inventory
          </label>
        </div>

        {/* CARD 5: CONCIERGE & CHAUFFEUR FLEET (PER-KM TARIFF CONTROL) */}
        <div className={`${styles.card} ${styles.fullSpan}`}>
          <div className={styles.menuCardHeader}>
            <div className={styles.menuCardTitleRow}>
              <span className={styles.cardIconGold}>
                <Car size={18} />
              </span>
              <div>
                <h3>
                  Concierge Chauffeur Fleet &amp; Per-KM Tariff ({form.hotelIdentity.currency} /
                  KM)
                </h3>
                <p className={styles.menuCardSub}>
                  Set the per-kilometer rate ({form.hotelIdentity.currency}/km) for each vehicle
                  tier — Guest Portal &amp; Front Desk automatically multiply map distance (km) ×
                  rate/km.
                </p>
              </div>
            </div>

            <span className={styles.menuTotalPill}>{conciergeFleet.length} Fleet Vehicles</span>
          </div>

          <div className={styles.addFleetBox}>
            <input
              type="text"
              placeholder="New vehicle name (e.g. Mercedes S-Class, Prado)..."
              value={newVehicle.name}
              onChange={(e) => setNewVehicle({ ...newVehicle, name: e.target.value })}
              className={styles.input}
            />
            <input
              type="text"
              placeholder="Capacity (e.g. Up to 4 Guests)"
              value={newVehicle.capacity}
              onChange={(e) => setNewVehicle({ ...newVehicle, capacity: e.target.value })}
              className={styles.input}
            />
            <input
              type="number"
              min={0}
              step={10}
              placeholder={`Rate / KM (${form.hotelIdentity.currency})`}
              value={newVehicle.ratePerKm}
              onChange={(e) => setNewVehicle({ ...newVehicle, ratePerKm: e.target.value })}
              className={styles.input}
            />
            <button type="button" onClick={handleAddVehicle} className={styles.addDishBtn}>
              <Plus size={15} /> Add Vehicle
            </button>
          </div>

          <div className={styles.menuTableWrap}>
            <table className={styles.menuTable}>
              <thead>
                <tr>
                  <th>Vehicle / Car Name</th>
                  <th className={styles.fleetColCapacity}>Passenger Capacity</th>
                  <th className={styles.fleetColRate}>
                    Rate Per KM ({form.hotelIdentity.currency} / km)
                  </th>
                  <th className={styles.fleetColGst}>
                    Airport Est. ({AIRPORT_SAMPLE_KM} km)
                  </th>
                  <th className={styles.fleetColAction}>Remove</th>
                </tr>
              </thead>
              <tbody>
                {conciergeFleet.map((vehicle) => {
                  const perKm = Number(vehicle.ratePerKm ?? vehicle.rate) || 0;
                  const sampleAirportFare = Math.round(AIRPORT_SAMPLE_KM * perKm);
                  return (
                    <tr key={vehicle.id}>
                      <td>
                        <input
                          type="text"
                          required
                          value={vehicle.name}
                          onChange={(e) =>
                            handleUpdateFleetField(vehicle.id, 'name', e.target.value)
                          }
                          className={`${styles.input} ${styles.fleetNameInput}`}
                        />
                      </td>
                      <td>
                        <input
                          type="text"
                          value={vehicle.capacity}
                          onChange={(e) =>
                            handleUpdateFleetField(vehicle.id, 'capacity', e.target.value)
                          }
                          className={`${styles.input} ${styles.fleetCapInput}`}
                        />
                      </td>
                      <td>
                        <div className={styles.perKmInputWrap}>
                          <input
                            type="number"
                            min={0}
                            step={10}
                            value={perKm}
                            onChange={(e) =>
                              handleUpdateFleetField(vehicle.id, 'ratePerKm', e.target.value)
                            }
                            className={`${styles.priceEditInput} ${styles.fleetRateInput}`}
                          />
                          <span className={styles.perKmSuffix}>/ km</span>
                        </div>
                      </td>
                      <td>
                        <span className={styles.fleetGstValue}>
                          {form.hotelIdentity.currency} {sampleAirportFare.toLocaleString()}
                        </span>
                        <span className={styles.fleetGstSub}>
                          Incl. GST: {form.hotelIdentity.currency}{' '}
                          {calcWithTax(sampleAirportFare).toLocaleString()}
                        </span>
                      </td>
                      <td className={styles.fleetActionCell}>
                        <button
                          type="button"
                          disabled={conciergeFleet.length <= 1}
                          onClick={() => handleDeleteVehicle(vehicle.id)}
                          title="Remove Vehicle"
                          className={`${styles.iconDeleteBtn} ${
                            conciergeFleet.length <= 1 ? styles.iconDeleteBtnDisabled : ''
                          }`}
                        >
                          <Trash2 size={13} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* CARD 6: ADDITIONAL SERVICE RATES */}
        <div className={`${styles.card} ${styles.fullSpan}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardIconTeal}>
              <UtensilsCrossed size={18} />
            </span>
            <h3>Additional Service Rates ({form.hotelIdentity.currency})</h3>
          </div>

          <div className={styles.grid3}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Laundry &amp; Dry Cleaning</label>
              <input
                type="number"
                min={0}
                step={100}
                className={styles.input}
                value={form.serviceRates.laundry}
                onChange={(e) =>
                  setForm({
                    ...form,
                    serviceRates: { ...form.serviceRates, laundry: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>Rate per order / quantity</small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Extra Mattress</label>
              <input
                type="number"
                min={0}
                step={100}
                className={styles.input}
                value={form.serviceRates.extraMattress}
                onChange={(e) =>
                  setForm({
                    ...form,
                    serviceRates: { ...form.serviceRates, extraMattress: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>Rate per extra mattress</small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Food &amp; Dining</label>
              <input
                type="text"
                disabled
                value={`À La Carte Menu (${totalDishesCount} Dishes)`}
                className={`${styles.input} ${styles.disabledMenuInput}`}
              />
              <small className={styles.hint}>Managed via Restaurant Menu Tariff below</small>
            </div>
          </div>
        </div>

        {/* CARD 7: RESTAURANT & À LA CARTE MENU MANAGER */}
        <div className={`${styles.card} ${styles.fullSpan}`}>
          <div className={styles.menuCardHeader}>
            <div className={styles.menuCardTitleRow}>
              <span className={styles.cardIconGold}>
                <UtensilsCrossed size={18} />
              </span>
              <div>
                <h3>Restaurant &amp; À La Carte Menu Tariff ({form.hotelIdentity.currency})</h3>
                <p className={styles.menuCardSub}>
                  Add new dishes or update existing dish prices — changes apply live in Guest
                  Billing Folios after clicking Save All Settings.
                </p>
              </div>
            </div>

            <span className={styles.menuTotalPill}>{totalDishesCount} Active Dishes</span>
          </div>

          <div className={styles.menuToolbar}>
            <div className={styles.mealPillTabs}>
              {MEAL_CATEGORIES.map((meal) => {
                const isActive = activeMenuMeal === meal;
                return (
                  <button
                    key={meal}
                    type="button"
                    onClick={() => {
                      setActiveMenuMeal(meal);
                      setEditingDishId(null);
                      setMenuSearch('');
                    }}
                    className={isActive ? styles.mealPillTabActive : styles.mealPillTab}
                  >
                    {meal} ({diningMenu[meal]?.length || 0})
                  </button>
                );
              })}
            </div>

            <div className={styles.menuSearchBox}>
              <Search size={14} className={styles.menuSearchIcon} />
              <input
                type="text"
                placeholder={`Search ${activeMenuMeal} dishes...`}
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
                className={styles.menuSearchInput}
              />
            </div>
          </div>

          <div className={styles.addDishBox}>
            <input
              type="text"
              placeholder={`New ${activeMenuMeal} dish name...`}
              value={newDish.name}
              onChange={(e) => setNewDish({ ...newDish, name: e.target.value })}
              className={styles.input}
            />
            <input
              type="text"
              placeholder="Badge (e.g. Chef Special)"
              value={newDish.tag}
              onChange={(e) => setNewDish({ ...newDish, tag: e.target.value })}
              className={styles.input}
            />
            <input
              type="text"
              placeholder="Short description / ingredients..."
              value={newDish.desc}
              onChange={(e) => setNewDish({ ...newDish, desc: e.target.value })}
              className={styles.input}
            />
            <input
              type="number"
              min={1}
              placeholder={`Price (${form.hotelIdentity.currency})`}
              value={newDish.price}
              onChange={(e) => setNewDish({ ...newDish, price: e.target.value })}
              className={styles.input}
            />
            <button type="button" onClick={handleAddNewDish} className={styles.addDishBtn}>
              <Plus size={15} /> Add Dish
            </button>
          </div>

          <div className={styles.menuTableWrap}>
            <table className={styles.menuTable}>
              <thead>
                <tr>
                  <th>Dish Name &amp; Description</th>
                  <th className={styles.menuColBadge}>Badge</th>
                  <th className={styles.menuColPrice}>Price ({form.hotelIdentity.currency})</th>
                  <th className={styles.menuColActions}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredMenuDishes.length === 0 ? (
                  <tr>
                    <td colSpan={4} className={styles.emptyMenuRow}>
                      No dishes found in {activeMenuMeal}.
                    </td>
                  </tr>
                ) : (
                  filteredMenuDishes.map((dish) => {
                    const isEditing = editingDishId === dish.id;
                    return (
                      <tr key={dish.id}>
                        <td>
                          {isEditing ? (
                            <div className={styles.editDishStack}>
                              <input
                                type="text"
                                value={dish.name}
                                onChange={(e) =>
                                  handleUpdateDishField(dish.id, 'name', e.target.value)
                                }
                                className={styles.inlineEditInput}
                              />
                              <input
                                type="text"
                                value={dish.desc}
                                onChange={(e) =>
                                  handleUpdateDishField(dish.id, 'desc', e.target.value)
                                }
                                className={styles.inlineEditDesc}
                              />
                            </div>
                          ) : (
                            <div>
                              <div className={styles.dishTitleText}>{dish.name}</div>
                              <div className={styles.dishDescText}>{dish.desc}</div>
                            </div>
                          )}
                        </td>

                        <td>
                          {isEditing ? (
                            <input
                              type="text"
                              value={dish.tag || ''}
                              onChange={(e) =>
                                handleUpdateDishField(dish.id, 'tag', e.target.value)
                              }
                              className={styles.inlineEditInput}
                            />
                          ) : dish.tag ? (
                            <span className={styles.dishBadge}>{dish.tag}</span>
                          ) : (
                            <span className={styles.noBadge}>—</span>
                          )}
                        </td>

                        <td>
                          <input
                            type="number"
                            min={0}
                            step={50}
                            value={dish.price}
                            onChange={(e) =>
                              handleUpdateDishField(dish.id, 'price', e.target.value)
                            }
                            className={styles.priceEditInput}
                          />
                        </td>

                        <td className={styles.menuActionCell}>
                          <div className={styles.rowActionBtns}>
                            <button
                              type="button"
                              onClick={() => setEditingDishId(isEditing ? null : dish.id)}
                              title={isEditing ? 'Done Editing' : 'Edit Name & Description'}
                              className={isEditing ? styles.doneEditBtn : styles.iconEditBtn}
                            >
                              {isEditing ? <Check size={14} /> : <Edit3 size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteDish(dish.id)}
                              title="Remove Dish"
                              className={styles.iconDeleteBtn}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* CARD 8: HOTEL POLICIES */}
        <div className={`${styles.card} ${styles.fullSpan}`}>
          <div className={styles.cardHeader}>
            <span className={styles.cardIconGold}>
              <ShieldCheck size={18} />
            </span>
            <h3>Hotel Check-In, Online Payment &amp; Cancellation Policies</h3>
          </div>

          <div className={styles.grid5}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                <Clock size={12} /> Standard Check-In Time
              </label>
              <input
                type="time"
                className={styles.input}
                value={form.policies.checkInTime}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: { ...form.policies, checkInTime: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                <Clock size={12} /> Standard Check-Out Time
              </label>
              <input
                type="time"
                className={styles.input}
                value={form.policies.checkOutTime}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: { ...form.policies, checkOutTime: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Min Advance for Check-In (%)</label>
              <input
                type="number"
                min={0}
                max={100}
                className={styles.input}
                value={form.policies.minAdvancePercent}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: { ...form.policies, minAdvancePercent: e.target.value },
                  })
                }
              />
              <small className={styles.hint}>Default 50% required to unlock Check-In</small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>
                <Clock size={12} /> Online Pay Auto-Cancel (Hrs)
              </label>
              <input
                type="number"
                min={1}
                max={72}
                className={styles.input}
                value={form.policies.onlinePaymentExpiryHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: {
                      ...form.policies,
                      onlinePaymentExpiryHours: e.target.value,
                    },
                  })
                }
              />
              <small className={styles.hint}>Cancels unpaid online bookings after timer</small>
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Free Cancellation Window (Hrs)</label>
              <input
                type="number"
                min={0}
                className={styles.input}
                value={form.policies.freeCancellationHours}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: { ...form.policies, freeCancellationHours: e.target.value },
                  })
                }
              />
            </div>
          </div>

          <div className={`${styles.grid2} ${styles.mt14}`}>
            <div className={styles.fieldGroup}>
              <label className={styles.label}>Cancellation &amp; Refund Policy</label>
              <textarea
                rows={3}
                className={styles.textarea}
                value={form.policies.cancellationPolicyText}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: { ...form.policies, cancellationPolicyText: e.target.value },
                  })
                }
              />
            </div>

            <div className={styles.fieldGroup}>
              <label className={styles.label}>Front-Desk &amp; Guest House Rules</label>
              <textarea
                rows={3}
                className={styles.textarea}
                value={form.policies.houseRulesText}
                onChange={(e) =>
                  setForm({
                    ...form,
                    policies: { ...form.policies, houseRulesText: e.target.value },
                  })
                }
              />
            </div>
          </div>
        </div>
      </form>
    </div>
  );
};

export default SystemSettings;