import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  Receipt,
  CheckCircle2,
  KeyRound,
  Percent,
  UtensilsCrossed,
  LogOut,
  Printer,
  Info,
  Coffee,
  Sun,
  Cookie,
  Moon,
  Search,
  BookOpen,
  ShoppingBag,
} from 'lucide-react';
import api from '../../services/api';
import InvoiceModal from './InvoiceModal';
import { DEFAULT_DINING_MENU } from '../../constants/diningMenu';
import styles from './BillingFolioModal.module.css';

const DEFAULT_SERVICE_RATES = {
  laundry: 1500,
  extraMattress: 3500,
};

const SERVICE_CATEGORIES = [
  'Food & Dining',
  'Laundry & Dry Cleaning',
  'Extra Mattress',
  'Other',
];

const DEFAULT_HOTEL_TAX_PERCENT = 15;

const MEAL_TABS = [
  { key: 'Breakfast', label: 'Breakfast', roman: 'I', icon: Coffee, timing: '7:00 AM – 11:00 AM' },
  { key: 'Lunch', label: 'Lunch', roman: 'II', icon: Sun, timing: '12:30 PM – 4:00 PM' },
  { key: 'Snacks', label: 'Snacks & Hi-Tea', roman: 'III', icon: Cookie, timing: '4:00 PM – 7:30 PM' },
  { key: 'Dinner', label: 'Dinner', roman: 'IV', icon: Moon, timing: '7:30 PM – 11:30 PM' },
];

const BillingFolioModal = ({
  booking,
  mode = 'folio',
  onClose,
  onUpdated,
  onCheckoutSuccess,
}) => {
  const [liveBooking, setLiveBooking] = useState(booking);
  const [serviceRates, setServiceRates] = useState(DEFAULT_SERVICE_RATES);
  const [diningMenu, setDiningMenu] = useState(DEFAULT_DINING_MENU);
  const [showInvoice, setShowInvoice] = useState(false);

  const [category, setCategory] = useState('Food & Dining');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unitPrice, setUnitPrice] = useState('');

  // Dining Menu Modal States
  const [showDiningMenu, setShowDiningMenu] = useState(false);
  const [activeMealTab, setActiveMealTab] = useState('Breakfast');
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCart, setMenuCart] = useState({});

  const [discountPercent, setDiscountPercent] = useState(0);
  const [keysCollected, setKeysCollected] = useState(true);
  const [busy, setBusy] = useState(false);
  const [localMsg, setLocalMsg] = useState('');

  // Load live service rates & dynamic restaurant menu configured by Admin in System Settings
  useEffect(() => {
    let active = true;
    api
      .get('/settings')
      .then((res) => {
        if (!active) return;
        const s = res.data?.settings;
        if (s?.serviceRates) {
          setServiceRates({
            laundry: Number(s.serviceRates.laundry) || DEFAULT_SERVICE_RATES.laundry,
            extraMattress:
              Number(s.serviceRates.extraMattress) || DEFAULT_SERVICE_RATES.extraMattress,
          });
        }
        const savedMenu = s?.diningMenu;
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
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const serviceCatalog = useMemo(
    () => ({
      'Food & Dining': null,
      'Laundry & Dry Cleaning': {
        apiCategory: 'Laundry & Dry Cleaning',
        defaultDesc: 'Laundry & Dry Cleaning Service',
        rate: serviceRates.laundry,
        scalePriceWithQty: true,
      },
      'Extra Mattress': {
        apiCategory: 'Extra Bed / Mattress',
        defaultDesc: 'Extra Rollaway Mattress',
        rate: serviceRates.extraMattress,
        scalePriceWithQty: true,
      },
      Other: null,
    }),
    [serviceRates]
  );

  const fixedPreset = serviceCatalog[category];
  const isFixedRateCategory = Boolean(fixedPreset);
  const isDiningCategory = category === 'Food & Dining';
  const safeQuantity = Math.max(1, Number(quantity) || 1);

  const displayedPrice = isFixedRateCategory
    ? fixedPreset.scalePriceWithQty
      ? fixedPreset.rate * safeQuantity
      : fixedPreset.rate
    : unitPrice;

  const appliedTaxPercent =
    liveBooking?.taxPercent !== undefined &&
    liveBooking?.taxPercent !== null &&
    Number(liveBooking.taxPercent) > 0
      ? Number(liveBooking.taxPercent)
      : DEFAULT_HOTEL_TAX_PERCENT;

  useEffect(() => {
    setLiveBooking(booking);

    const baseRoom = Number(booking?.totalAmount || 0);
    const keyFine = Number(booking?.roomKey?.replacementFee || 0);
    const servicesSum = Array.isArray(booking?.serviceCharges)
      ? booking.serviceCharges.reduce((s, item) => s + (Number(item.total) || 0), 0)
      : Number(booking?.extraServicesTotal || 0);
    const sub = baseRoom + keyFine + servicesSum;

    const existingDiscountRs = Number(booking?.discountAmount || 0);
    if (sub > 0 && existingDiscountRs > 0) {
      setDiscountPercent(Number(((existingDiscountRs / sub) * 100).toFixed(2)));
    } else {
      setDiscountPercent(0);
    }
  }, [booking]);

  if (!liveBooking) return null;

  const handleCategoryChange = (nextCat) => {
    setCategory(nextCat);
    setQuantity(1);
    const preset = serviceCatalog[nextCat];
    if (preset) {
      setDescription(preset.defaultDesc);
      setUnitPrice(String(preset.rate));
    } else {
      setDescription('');
      setUnitPrice('');
    }
  };

  const openDiningMenuPicker = () => {
    setMenuCart({});
    setMenuSearch('');
    setActiveMealTab('Breakfast');
    setShowDiningMenu(true);
  };

  const updateDishQty = (dish, delta) => {
    setMenuCart((prev) => {
      const currentQty = prev[dish.id]?.qty || 0;
      const nextQty = Math.max(0, Math.min(25, currentQty + delta));
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[dish.id];
        return copy;
      }
      return {
        ...prev,
        [dish.id]: {
          ...dish,
          mealType: activeMealTab,
          qty: nextQty,
        },
      };
    });
  };

  const selectedDishesList = Object.values(menuCart);
  const selectedDishesTotalCount = selectedDishesList.reduce((sum, d) => sum + d.qty, 0);
  const selectedDishesGrandAmount = selectedDishesList.reduce(
    (sum, d) => sum + d.price * d.qty,
    0
  );

  const visibleDishes = (diningMenu[activeMealTab] || []).filter((dish) => {
    if (!menuSearch.trim()) return true;
    const q = menuSearch.toLowerCase();
    return (
      dish.name.toLowerCase().includes(q) ||
      (dish.desc && dish.desc.toLowerCase().includes(q)) ||
      (dish.tag && dish.tag.toLowerCase().includes(q))
    );
  });

  const handleConfirmDiningSelection = async () => {
    if (selectedDishesList.length === 0) return;
    setBusy(true);
    try {
      let latestBooking = liveBooking;
      for (const item of selectedDishesList) {
        const res = await api.post(`/bookings/${liveBooking._id}/services`, {
          category: 'Food & Dining',
          description: `${item.name} (${item.mealType})`,
          quantity: item.qty,
          unitPrice: item.price,
        });
        latestBooking = res.data.booking;
      }
      setLiveBooking(latestBooking);
      setShowDiningMenu(false);
      setMenuCart({});
      setMenuSearch('');
      flashMsg(
        `${selectedDishesTotalCount} dish(es) • PKR ${selectedDishesGrandAmount.toLocaleString()} added to guest folio`
      );
      if (onUpdated) onUpdated();
    } catch (err) {
      flashMsg(err.response?.data?.message || 'Failed to add dining items');
    } finally {
      setBusy(false);
    }
  };

  const roomCharges = Number(liveBooking.totalAmount || 0);
  const keyFine = Number(liveBooking.roomKey?.replacementFee || 0);
  const servicesList = Array.isArray(liveBooking.serviceCharges) ? liveBooking.serviceCharges : [];
  const servicesTotal = servicesList.reduce((sum, item) => sum + (Number(item.total) || 0), 0);

  const subtotal = roomCharges + keyFine + servicesTotal;
  const taxAmount = Math.round((subtotal * appliedTaxPercent) / 100);
  const computedDiscountAmount = Math.round(
    (subtotal * Math.min(100, Math.max(0, Number(discountPercent) || 0))) / 100
  );
  const grandTotal = Math.max(0, subtotal + taxAmount - computedDiscountAmount);

  const initialRoomBillWithTax = roomCharges + Math.round((roomCharges * appliedTaxPercent) / 100);
  const alreadyPaid =
    liveBooking.paymentStatus === 'Paid'
      ? grandTotal
      : liveBooking.paymentStatus === 'Partial'
      ? Math.round(initialRoomBillWithTax * 0.5)
      : 0;

  const remainingBalance = Math.max(0, grandTotal - alreadyPaid);

  const flashMsg = (txt) => {
    setLocalMsg(txt);
    setTimeout(() => setLocalMsg(''), 3500);
  };

  const handleAddService = async (e) => {
    e.preventDefault();
    if (isDiningCategory) {
      openDiningMenuPicker();
      return;
    }

    const parsedQty = Math.max(1, Number(quantity) || 1);
    const effectivePrice = isFixedRateCategory ? fixedPreset.rate : Number(unitPrice);
    const effectiveDesc =
      description.trim() || (isFixedRateCategory ? fixedPreset.defaultDesc : '');

    if (!effectiveDesc || Number.isNaN(effectivePrice) || effectivePrice <= 0) return;

    setBusy(true);
    try {
      const res = await api.post(`/bookings/${liveBooking._id}/services`, {
        category: fixedPreset?.apiCategory || category,
        description: effectiveDesc,
        quantity: parsedQty,
        unitPrice: effectivePrice,
      });
      setLiveBooking(res.data.booking);
      if (!isFixedRateCategory) {
        setDescription('');
        setUnitPrice('');
      } else {
        setDescription(fixedPreset.defaultDesc);
      }
      setQuantity(1);
      flashMsg(res.data.message);
      if (onUpdated) onUpdated();
    } catch (err) {
      flashMsg(err.response?.data?.message || 'Failed to add service');
    } finally {
      setBusy(false);
    }
  };

  const handleRemoveService = async (serviceId) => {
    setBusy(true);
    try {
      const res = await api.delete(`/bookings/${liveBooking._id}/services/${serviceId}`);
      setLiveBooking(res.data.booking);
      flashMsg('Service item removed');
      if (onUpdated) onUpdated();
    } catch (err) {
      flashMsg(err.response?.data?.message || 'Could not remove item');
    } finally {
      setBusy(false);
    }
  };

  const handleApplyDiscount = async () => {
    setBusy(true);
    try {
      const res = await api.patch(`/bookings/${liveBooking._id}/billing`, {
        taxPercent: appliedTaxPercent,
        discountAmount: computedDiscountAmount,
      });
      setLiveBooking(res.data.booking);
      flashMsg(`${discountPercent || 0}% Discount applied to folio`);
      if (onUpdated) onUpdated();
    } catch (err) {
      flashMsg(err.response?.data?.message || 'Failed to apply discount');
    } finally {
      setBusy(false);
    }
  };

  const handleSettleAndCheckout = async () => {
    if (!keysCollected) {
      flashMsg('Please confirm physical room keys are collected before check-out.');
      return;
    }

    setBusy(true);
    try {
      await api.patch(`/bookings/${liveBooking._id}/billing`, {
        taxPercent: appliedTaxPercent,
        discountAmount: computedDiscountAmount,
        paymentStatus: 'Paid',
      });

      const res = await api.patch(`/bookings/${liveBooking._id}/status`, {
        status: 'Checked-Out',
        paymentStatus: 'Paid',
      });

      if (onUpdated) onUpdated();
      if (onCheckoutSuccess) {
        onCheckoutSuccess(
          res.data.message ||
            `Guest checked out • Final Bill PKR ${grandTotal.toLocaleString()} settled!`
        );
      }
      onClose();
    } catch (err) {
      flashMsg(err.response?.data?.message || 'Check-out failed');
    } finally {
      setBusy(false);
    }
  };

  const formatDate = (iso) =>
    new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        className={styles.overlay}
        onClick={() => !busy && !showDiningMenu && onClose()}
      >
        <div
          className={`${styles.modalCard} ${
            mode === 'checkout' ? styles.modalCardCheckout : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className={styles.header}>
            <div>
              <div
                className={`${styles.eyebrow} ${
                  mode === 'checkout' ? styles.eyebrowCheckout : ''
                }`}
              >
                <Receipt size={13} />
                {mode === 'checkout'
                  ? 'Final Check-Out Settlement & Folio'
                  : 'Guest Billing Folio & Services'}
              </div>
              <h3 className={styles.title}>
                {liveBooking.guest?.firstName} {liveBooking.guest?.lastName} •{' '}
                <span className={styles.bookingCodeText}>{liveBooking.bookingCode}</span>
              </h3>
              <div className={styles.subMeta}>
                Room <strong>#{liveBooking.room?.roomNumber}</strong> (Floor{' '}
                {liveBooking.room?.floor || 1} — {liveBooking.room?.type}) •{' '}
                {formatDate(liveBooking.checkInDate)} → {formatDate(liveBooking.checkOutDate)} (
                {liveBooking.nights} {liveBooking.nights === 1 ? 'Night' : 'Nights'})
              </div>
            </div>

            <div className={styles.headerActions}>
              <button
                type="button"
                onClick={() => setShowInvoice(true)}
                title="Open Official Tax Invoice & Print"
                className={styles.printBtn}
              >
                <Printer size={14} /> Invoice / Print
              </button>
              <button
                type="button"
                onClick={onClose}
                disabled={busy}
                className={styles.closeBtn}
              >
                <X size={20} />
              </button>
            </div>
          </div>

          {localMsg && (
            <div className={styles.successBanner}>
              <CheckCircle2 size={15} /> {localMsg}
            </div>
          )}

          {/* Section 1: Base Room Tariff & Key Fines */}
          <div className={styles.roomSummaryBox}>
            <div>
              <div className={styles.sectionLabel}>
                1. Room Accommodation Charges ({liveBooking.nights} Nights)
              </div>
              <div className={styles.roomTitle}>
                Room {liveBooking.room?.roomNumber} (Floor {liveBooking.room?.floor || 1}) —{' '}
                {liveBooking.room?.type}
              </div>
              <div className={styles.roomRateSub}>
                PKR {Number(liveBooking.pricePerNight || 0).toLocaleString()} / night ×{' '}
                {liveBooking.nights} Night(s)
              </div>
            </div>

            <div className={styles.roomPriceRight}>
              <div className={styles.roomTariffAmt}>
                PKR {roomCharges.toLocaleString()}
              </div>
              {keyFine > 0 && (
                <div className={styles.keyFineNote}>
                  <KeyRound size={13} /> Lost Key Fine ({liveBooking.roomKey?.reissueCount}x): +PKR{' '}
                  {keyFine.toLocaleString()}
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Add Extra Services */}
          <div className={styles.servicesBox}>
            <div className={styles.servicesHeaderRow}>
              <div className={styles.servicesHeader}>
                <UtensilsCrossed size={13} /> 2. Additional Services (Food, Laundry, Extra Mattress)
              </div>

              {isDiningCategory && (
                <span className={styles.fixedRateBadge}>
                  À La Carte Restaurant Menu • Fixed Tariff
                </span>
              )}

              {isFixedRateCategory && (
                <span className={styles.fixedRateBadge}>
                  {`Fixed Rate: PKR ${fixedPreset.rate.toLocaleString()}`}
                  {fixedPreset.scalePriceWithQty && safeQuantity > 1
                    ? ` × ${safeQuantity} = PKR ${(fixedPreset.rate * safeQuantity).toLocaleString()}`
                    : ''}
                </span>
              )}
            </div>

            {liveBooking.status !== 'Checked-Out' && liveBooking.status !== 'Cancelled' && (
              isDiningCategory ? (
                <div className={styles.diningCleanBar}>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className={styles.inputControl}
                  >
                    {SERVICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={openDiningMenuPicker}
                    disabled={busy}
                    className={styles.diningFieldTrigger}
                  >
                    <span className={styles.diningTriggerText}>
                      Select dishes from Breakfast, Lunch, Snacks &amp; Dinner menu...
                    </span>
                    <span className={styles.diningTriggerPill}>
                      <BookOpen size={13} /> Open Menu
                    </span>
                  </button>
                </div>
              ) : (
                <form onSubmit={handleAddService} className={styles.serviceForm}>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value)}
                    className={styles.inputControl}
                  >
                    {SERVICE_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    required
                    placeholder={
                      isFixedRateCategory
                        ? fixedPreset.defaultDesc
                        : 'e.g. Airport Transfer, Spa Service...'
                    }
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className={styles.inputControl}
                  />

                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    title="Quantity"
                    className={styles.inputControl}
                  />

                  <input
                    type="number"
                    min={0}
                    required
                    readOnly={isFixedRateCategory}
                    placeholder="Unit PKR"
                    value={displayedPrice}
                    onChange={(e) => {
                      if (!isFixedRateCategory) setUnitPrice(e.target.value);
                    }}
                    title={
                      fixedPreset?.scalePriceWithQty
                        ? `PKR ${fixedPreset.rate.toLocaleString()} × ${safeQuantity} = PKR ${(
                            fixedPreset.rate * safeQuantity
                          ).toLocaleString()}`
                        : 'Unit PKR'
                    }
                    className={`${styles.inputControl} ${
                      isFixedRateCategory ? styles.inputReadOnly : ''
                    }`}
                  />

                  <button type="submit" disabled={busy} className={styles.addServiceBtn}>
                    <Plus size={14} /> Add
                  </button>
                </form>
              )
            )}

            {servicesList.length === 0 ? (
              <div className={styles.emptyServices}>
                No additional food, laundry, or extra services added.
              </div>
            ) : (
              <table className={styles.servicesTable}>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Description</th>
                    <th>Qty</th>
                    <th>Unit Rate</th>
                    <th className={styles.totalCell}>Total</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {servicesList.map((item) => (
                    <tr key={item._id}>
                      <td className={styles.catCell}>{item.category}</td>
                      <td>{item.description}</td>
                      <td>{item.quantity}</td>
                      <td className={styles.rateCell}>
                        PKR {Number(item.unitPrice).toLocaleString()}
                      </td>
                      <td className={styles.totalCell}>
                        PKR {Number(item.total).toLocaleString()}
                      </td>
                      <td className={styles.actionCell}>
                        {liveBooking.status !== 'Checked-Out' && (
                          <button
                            type="button"
                            onClick={() => handleRemoveService(item._id)}
                            disabled={busy}
                            title="Remove Item"
                            className={styles.removeBtn}
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Section 3: Courtesy Discount (%) & Grand Total Summary */}
          <div className={styles.bottomGrid}>
            <div className={styles.adjustmentsCard}>
              <div>
                <div className={styles.adjTitle}>
                  <Percent size={12} /> Courtesy / Corporate Discount (%)
                </div>

                <div className={styles.taxAutoNote}>
                  <Info size={14} />
                  <span>
                    Standard Hotel GST (<strong>{appliedTaxPercent}%</strong>) is automatically
                    applied to all room &amp; service charges.
                  </span>
                </div>

                <div>
                  <label className={styles.adjLabel}>
                    Discount (%) — Off: PKR {computedDiscountAmount.toLocaleString()}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step="0.5"
                    value={discountPercent}
                    onChange={(e) => setDiscountPercent(e.target.value)}
                    disabled={liveBooking.status === 'Checked-Out'}
                    className={styles.inputControl}
                  />
                </div>
              </div>

              {liveBooking.status !== 'Checked-Out' && (
                <button
                  type="button"
                  onClick={handleApplyDiscount}
                  disabled={busy}
                  className={styles.saveAdjBtn}
                >
                  Apply {discountPercent || 0}% Discount
                </button>
              )}
            </div>

            <div className={styles.totalsCard}>
              <div className={styles.totalsList}>
                <div className={styles.totalRow}>
                  <span>Room Charges ({liveBooking.nights}n):</span>
                  <span>PKR {roomCharges.toLocaleString()}</span>
                </div>
                <div className={styles.totalRow}>
                  <span>Additional Services ({servicesList.length}):</span>
                  <span>PKR {servicesTotal.toLocaleString()}</span>
                </div>
                {keyFine > 0 && (
                  <div className={styles.totalRowFine}>
                    <span>Key Replacement Fee:</span>
                    <span>PKR {keyFine.toLocaleString()}</span>
                  </div>
                )}
                <div className={styles.totalRow}>
                  <span>Hotel GST ({appliedTaxPercent}% Auto):</span>
                  <span>+ PKR {taxAmount.toLocaleString()}</span>
                </div>
                {computedDiscountAmount > 0 && (
                  <div className={styles.totalRowDiscount}>
                    <span>Discount ({discountPercent}%):</span>
                    <span>- PKR {computedDiscountAmount.toLocaleString()}</span>
                  </div>
                )}

                <div className={styles.grandTotalRow}>
                  <span className={styles.grandTotalLabel}>Grand Total:</span>
                  <span className={styles.grandTotalValue}>
                    PKR {grandTotal.toLocaleString()}
                  </span>
                </div>

                <div className={styles.paidRow}>
                  <span>Advance Paid ({liveBooking.paymentStatus}):</span>
                  <span>PKR {alreadyPaid.toLocaleString()}</span>
                </div>

                <div
                  className={`${styles.balanceDueRow} ${
                    remainingBalance === 0 ? styles.balanceSettled : ''
                  }`}
                >
                  <span>Remaining Balance Due at Desk:</span>
                  <span>PKR {remainingBalance.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions: Mandatory Settlement + Key Return on Check-Out */}
          {liveBooking.status === 'Checked-In' && (
            <div className={styles.checkoutBox}>
              <label className={styles.keyCheckLabel}>
                <input
                  type="checkbox"
                  checked={keysCollected}
                  onChange={(e) => setKeysCollected(e.target.checked)}
                />
                <KeyRound size={15} />
                Physical room keys ({liveBooking.roomKey?.cardsIssued || 2} key(s)) collected from
                guest for Room #{liveBooking.room?.roomNumber}
              </label>

              <div className={styles.checkoutFooter}>
                <div className={styles.checkoutHint}>
                  {remainingBalance > 0
                    ? `Collect PKR ${remainingBalance.toLocaleString()} before handing over final receipt.`
                    : 'Full bill already paid. Ready to complete check-out.'}
                </div>

                <div className={styles.checkoutBtnGroup}>
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={busy}
                    className={styles.cancelBtn}
                  >
                    Cancel
                  </button>

                  <button
                    type="button"
                    onClick={handleSettleAndCheckout}
                    disabled={busy || !keysCollected}
                    className={styles.completeCheckoutBtn}
                  >
                    <LogOut size={15} />
                    {busy
                      ? 'Settling Bill...'
                      : remainingBalance > 0
                      ? `Settle PKR ${remainingBalance.toLocaleString()} & Complete Check-Out`
                      : 'Complete Check-Out & Print Final Bill'}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ==================== BRIGHT 5-STAR À LA CARTE MENU MODAL ==================== */}
      {showDiningMenu && (
        <div
          className={styles.menuOverlay}
          role="dialog"
          aria-modal="true"
          onClick={() => !busy && setShowDiningMenu(false)}
        >
          <div className={styles.menuBookCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.menuBookHeader}>
              <div className={styles.menuCrestBlock}>
                <div className={styles.menuCrestSub}>
                  THE ROYAL PALM BRASSERIE &bull; IN-ROOM DINING
                </div>
                <h4 className={styles.menuBookTitle}>À La Carte Menu</h4>
                <div className={styles.menuOrnament}>
                  <span className={styles.ornamentLine} />
                  <UtensilsCrossed size={13} />
                  <span className={styles.ornamentLine} />
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowDiningMenu(false)}
                disabled={busy}
                className={styles.menuCloseBtn}
                aria-label="Close Menu"
              >
                <X size={18} />
              </button>
            </div>

            <div className={styles.courseTabsRow}>
              {MEAL_TABS.map((tab) => {
                const isActive = activeMealTab === tab.key;
                const countInTab = Object.values(menuCart)
                  .filter((d) => d.mealType === tab.key)
                  .reduce((s, d) => s + d.qty, 0);

                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setActiveMealTab(tab.key);
                      setMenuSearch('');
                    }}
                    className={isActive ? styles.courseTabActive : styles.courseTab}
                  >
                    <span className={styles.courseRoman}>COURSE {tab.roman}</span>
                    <span className={styles.courseLabel}>{tab.label}</span>
                    {countInTab > 0 && (
                      <span className={styles.courseCountBadge}>{countInTab}</span>
                    )}
                  </button>
                );
              })}
            </div>

            <div className={styles.menuSubStrip}>
              <div className={styles.menuTimingInfo}>
                <span className={styles.menuCourseHeading}>{activeMealTab} Selection</span>
                <span className={styles.menuDotSep}>&bull;</span>
                <span>
                  Served {MEAL_TABS.find((t) => t.key === activeMealTab)?.timing}
                </span>
              </div>

              <div className={styles.menuSearchWrap}>
                <Search size={13} className={styles.menuSearchIcon} />
                <input
                  type="text"
                  placeholder="Find a dish..."
                  value={menuSearch}
                  onChange={(e) => setMenuSearch(e.target.value)}
                  className={styles.menuSearchInput}
                />
              </div>
            </div>

            <div className={styles.menuParchmentBody}>
              {visibleDishes.length === 0 ? (
                <div className={styles.emptyMenuSearch}>
                  No dishes matching "{menuSearch}" in {activeMealTab}.
                </div>
              ) : (
                <div className={styles.menuItemsList}>
                  {visibleDishes.map((dish, index) => {
                    const qty = menuCart[dish.id]?.qty || 0;
                    return (
                      <div
                        key={dish.id}
                        className={`${styles.menuLineItem} ${
                          qty > 0 ? styles.menuLineItemSelected : ''
                        }`}
                      >
                        <div className={styles.menuLineMain}>
                          <div className={styles.menuLineTop}>
                            <span className={styles.menuItemNum}>
                              {String(index + 1).padStart(2, '0')}.
                            </span>
                            <span className={styles.menuItemTitle}>{dish.name}</span>
                            {dish.tag && (
                              <span className={styles.menuItemTag}>{dish.tag}</span>
                            )}
                            <span className={styles.dottedLeader} />
                            <span className={styles.menuItemPrice}>
                              PKR {Number(dish.price).toLocaleString()}
                            </span>
                          </div>
                          <p className={styles.menuItemDesc}>{dish.desc}</p>
                        </div>

                        <div className={styles.menuLineControl}>
                          {qty === 0 ? (
                            <button
                              type="button"
                              onClick={() => updateDishQty(dish, 1)}
                              disabled={busy}
                              className={styles.menuAddBtn}
                            >
                              + Add
                            </button>
                          ) : (
                            <div className={styles.menuQtyPill}>
                              <button
                                type="button"
                                onClick={() => updateDishQty(dish, -1)}
                                disabled={busy}
                                className={styles.menuQtyBtn}
                              >
                                <Minus size={12} />
                              </button>
                              <span className={styles.menuQtyVal}>{qty}</span>
                              <button
                                type="button"
                                onClick={() => updateDishQty(dish, 1)}
                                disabled={busy}
                                className={styles.menuQtyBtnPlus}
                              >
                                <Plus size={12} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {selectedDishesList.length > 0 && (
              <div className={styles.selectedOrderRibbon}>
                {selectedDishesList.map((item) => (
                  <span key={item.id} className={styles.orderChip}>
                    <strong>{item.qty}×</strong> {item.name} (PKR{' '}
                    {(item.price * item.qty).toLocaleString()})
                    <button
                      type="button"
                      onClick={() => updateDishQty(item, -item.qty)}
                      className={styles.orderChipX}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            <div className={styles.menuBookFooter}>
              <div className={styles.menuTotalBox}>
                <span className={styles.menuTotalLabel}>
                  <ShoppingBag size={13} /> Suite #{liveBooking.room?.roomNumber} Order (
                  {selectedDishesTotalCount} {selectedDishesTotalCount === 1 ? 'Item' : 'Items'})
                </span>
                <strong className={styles.menuTotalAmount}>
                  PKR {selectedDishesGrandAmount.toLocaleString()}
                </strong>
              </div>

              <div className={styles.menuFooterActions}>
                <button
                  type="button"
                  onClick={() => setShowDiningMenu(false)}
                  disabled={busy}
                  className={styles.menuCancelBtn}
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={busy || selectedDishesList.length === 0}
                  onClick={handleConfirmDiningSelection}
                  className={styles.menuConfirmBtn}
                >
                  {busy
                    ? 'Posting to Folio...'
                    : selectedDishesList.length > 0
                    ? `Post Order to Folio (PKR ${selectedDishesGrandAmount.toLocaleString()})`
                    : 'Select Dishes to Add'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Official Printable A4 Tax Invoice Modal */}
      {showInvoice && (
        <InvoiceModal booking={liveBooking} onClose={() => setShowInvoice(false)} />
      )}
    </>
  );
};

export default BillingFolioModal;