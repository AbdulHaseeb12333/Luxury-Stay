import React, { useEffect, useRef, useState } from 'react';
import { Bell, CheckCheck, X, Trash2 } from 'lucide-react';
import api from '../../services/api';
import styles from './GuestNotificationBell.module.css';

const SWIPE_THRESHOLD = 85;

const DANGER_TYPES = [
  'GUEST_BOOKING_CANCELLED',
  'GUEST_PAYMENT_REJECTED',
  'GUEST_PAYMENT_EXPIRED',
];

const GuestNotificationBell = ({
  bookings = [],
  myFeedbacks = {},
  onOpenInvoice,
  onOpenFeedback,
  onGoToTab,
  onNewActivity,
}) => {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);

  // Dismiss Animation & Touch Swipe State
  const [dismissingMap, setDismissingMap] = useState({});
  const [swipeState, setSwipeState] = useState({ id: null, offsetX: 0 });
  const touchRef = useRef({
    id: null,
    startX: 0,
    startY: 0,
    offsetX: 0,
    isSwiping: false,
    isVertical: false,
    moved: false,
  });

  const wrapRef = useRef(null);
  const prevTopIdRef = useRef(null);

  const fetchNotifications = async (silent = true) => {
    if (!silent) setLoading(true);
    try {
      const res = await api.get('/bookings/my-notifications');
      const list = (res.data?.notifications || []).filter(
        (n) => n.type !== 'GUEST_INVOICE_EMAILED'
      );
      const unread = list.filter((n) => !n.isRead).length;
      setNotifications(list);
      setUnreadCount(unread);

      const newestId = list[0]?._id || null;
      if (prevTopIdRef.current && newestId && newestId !== prevTopIdRef.current) {
        if (onNewActivity) onNewActivity();
      }
      prevTopIdRef.current = newestId;
    } catch {
      // Silent poll ignore
    } finally {
      if (!silent) setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications(false);
    const timer = setInterval(() => fetchNotifications(true), 25000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) fetchNotifications(true);
  };

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/bookings/my-notifications/read-all');
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore
    }
  };

  const handleDismissNotif = (notif, direction = 'right') => {
    const id = notif._id;
    if (dismissingMap[id]) return;

    setDismissingMap((prev) => ({ ...prev, [id]: direction }));
    setSwipeState({ id: null, offsetX: 0 });

    if (!notif.isRead) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    api.delete(`/bookings/my-notifications/${id}`).catch(() => {});

    setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item._id !== id));
      setDismissingMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 320);
  };

  const onTouchStartItem = (e, id) => {
    if (dismissingMap[id]) return;
    const t = e.touches[0];
    touchRef.current = {
      id,
      startX: t.clientX,
      startY: t.clientY,
      offsetX: 0,
      isSwiping: false,
      isVertical: false,
      moved: false,
    };
  };

  const onTouchMoveItem = (e, id) => {
    const ref = touchRef.current;
    if (ref.id !== id || ref.isVertical || dismissingMap[id]) return;
    const t = e.touches[0];
    const dx = t.clientX - ref.startX;
    const dy = t.clientY - ref.startY;

    if (!ref.isSwiping) {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > 8) {
        ref.isVertical = true;
        return;
      }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.15) {
        ref.isSwiping = true;
        ref.moved = true;
      }
    }

    if (ref.isSwiping) {
      ref.offsetX = dx;
      setSwipeState({ id, offsetX: dx });
    }
  };

  const onTouchEndItem = (notif) => {
    const ref = touchRef.current;
    if (ref.id !== notif._id) return;

    const finalOffset = ref.offsetX;
    if (ref.isSwiping && Math.abs(finalOffset) >= SWIPE_THRESHOLD) {
      handleDismissNotif(notif, finalOffset > 0 ? 'right' : 'left');
    } else {
      setSwipeState({ id: null, offsetX: 0 });
    }

    ref.id = null;
    ref.offsetX = 0;
    ref.isSwiping = false;
    ref.isVertical = false;
    setTimeout(() => {
      touchRef.current.moved = false;
    }, 60);
  };

  const markOneRead = async (notif) => {
    if (notif.isRead) return;
    setNotifications((prev) =>
      prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await api.patch(`/bookings/my-notifications/${notif._id}/read`);
    } catch {
      // Ignore
    }
  };

  const findLinkedBooking = (notif) => {
    const bId = String(notif.booking?._id || notif.booking || '');
    if (!bId) return null;
    return bookings.find((b) => String(b._id) === bId) || null;
  };

  const handleNotificationAction = async (notif) => {
    if (touchRef.current.moved) {
      touchRef.current.moved = false;
      return;
    }

    await markOneRead(notif);
    setOpen(false);

    const linkedBooking = findLinkedBooking(notif);
    const bookingId = String(notif.booking?._id || notif.booking || '');

    if (
      notif.actionType === 'UPLOAD_PAYMENT' ||
      [
        'GUEST_PAYMENT_SUBMITTED',
        'GUEST_PAYMENT_APPROVED',
        'GUEST_PAYMENT_REJECTED',
        'GUEST_PAYMENT_EXPIRED',
      ].includes(notif.type)
    ) {
      if (onGoToTab) onGoToTab('payments', bookingId);
      return;
    }

    if (notif.actionType === 'OPEN_INVOICE') {
      if (linkedBooking && onOpenInvoice) {
        onOpenInvoice(linkedBooking);
      } else if (onGoToTab) {
        onGoToTab('invoices');
      }
      return;
    }

    if (notif.actionType === 'RATE_STAY') {
      const alreadyRated = bookingId && Boolean(myFeedbacks[bookingId]);
      if (
        !alreadyRated &&
        linkedBooking &&
        linkedBooking.status === 'Checked-Out' &&
        onOpenFeedback
      ) {
        onOpenFeedback(linkedBooking);
      } else if (onGoToTab) {
        onGoToTab('bookings');
      }
      return;
    }

    if (notif.actionType === 'VIEW_ROOM_CARE') {
      if (onGoToTab) onGoToTab('room-care', bookingId);
      return;
    }

    if (notif.actionType === 'VIEW_BOOKING') {
      if (onGoToTab) onGoToTab('bookings');
    }
  };

  return (
    <div className={styles.notifWrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.notifBellBtn}
        onClick={handleToggleOpen}
        title="Guest Alerts"
        aria-label="Guest Alerts"
      >
        <Bell size={17} />
        {unreadCount > 0 && <span className={styles.notifBadge}>{unreadCount}</span>}
      </button>

      {open && (
        <div className={styles.notifDropdown}>
          <div className={styles.notifHeader}>
            <strong className={styles.notifHeaderTitle}>
              Guest Alerts ({unreadCount} unread)
            </strong>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className={styles.notifMarkBtn}
              >
                <CheckCheck size={14} /> Mark all read
              </button>
            )}
          </div>

          {loading && notifications.length === 0 ? (
            <div className={styles.notifEmpty}>Loading alerts...</div>
          ) : notifications.length === 0 ? (
            <div className={styles.notifEmpty}>No guest alerts right now.</div>
          ) : (
            notifications.map((n) => {
              const dismissDir = dismissingMap[n._id];
              const isSwipingThis = swipeState.id === n._id;
              const offsetX = isSwipingThis ? swipeState.offsetX : 0;
              const swipeRatio = Math.min(1, Math.abs(offsetX) / SWIPE_THRESHOLD);

              return (
                <div
                  key={n._id}
                  className={`${styles.swipeOuter} ${
                    dismissDir ? styles.swipeCollapsing : ''
                  }`}
                >
                  <div
                    className={`${styles.swipeBackdrop} ${
                      offsetX < 0
                        ? styles.swipeBackdropRight
                        : styles.swipeBackdropLeft
                    }`}
                    style={{ opacity: dismissDir ? 0 : swipeRatio }}
                  >
                    <Trash2 size={14} />
                    <span>Dismiss</span>
                  </div>

                  <div
                    onClick={() => handleNotificationAction(n)}
                    onTouchStart={(e) => onTouchStartItem(e, n._id)}
                    onTouchMove={(e) => onTouchMoveItem(e, n._id)}
                    onTouchEnd={() => onTouchEndItem(n)}
                    onTouchCancel={() => setSwipeState({ id: null, offsetX: 0 })}
                    style={
                      isSwipingThis
                        ? {
                            transform: `translateX(${offsetX}px)`,
                            transition: 'none',
                          }
                        : undefined
                    }
                    className={`${styles.notifItem} ${
                      n.isRead ? styles.notifItemRead : styles.notifItemUnread
                    } ${
                      dismissDir === 'right'
                        ? styles.slideOutRight
                        : dismissDir === 'left'
                        ? styles.slideOutLeft
                        : ''
                    }`}
                  >
                    <div className={styles.notifItemTop}>
                      <div
                        className={`${styles.notifItemTitle} ${
                          DANGER_TYPES.includes(n.type)
                            ? styles.notifTypeDanger
                            : styles.notifTypeWarn
                        }`}
                      >
                        {n.title}
                      </div>

                      <button
                        type="button"
                        className={styles.dismissBtn}
                        title="Dismiss alert"
                        aria-label="Dismiss alert"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDismissNotif(n, 'right');
                        }}
                      >
                        <X size={13} />
                      </button>
                    </div>

                    <div className={styles.notifItemMsg}>{n.message}</div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

export default GuestNotificationBell;