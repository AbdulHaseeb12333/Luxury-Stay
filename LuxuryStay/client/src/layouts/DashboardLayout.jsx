import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Link, Outlet, useNavigate, useLocation } from 'react-router';
import {
  Crown,
  ShieldCheck,
  BedDouble,
  CalendarCheck,
  Sparkles,
  Wrench,
  LogOut,
  Menu,
  X,
  ArrowUpRight,
  ChevronRight,
  Users,
  Bell,
  CheckCheck,
  Settings,
  BarChart3,
  MessageSquare,
  Car,
  Landmark,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import styles from './DashboardLayout.module.css';

const SWIPE_THRESHOLD = 85;

const DANGER_TYPES = [
  'NO_SHOW_CANCELLED',
  'BOOKING_CANCELLED',
  'PAYMENT_PROOF_REJECTED',
  'PAYMENT_EXPIRED_CANCELLED',
];

const DashboardLayout = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [newInquiriesCount, setNewInquiriesCount] = useState(0);
  const [notifOpen, setNotifOpen] = useState(false);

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
  const notifWrapRef = useRef(null);

  const canSeeFrontDeskAlerts = ['admin', 'manager', 'receptionist'].includes(user?.role);

  const fetchNotifications = async () => {
    if (!canSeeFrontDeskAlerts) return;
    try {
      const [notifRes, inqRes] = await Promise.allSettled([
        api.get('/bookings/notifications'),
        api.get('/inquiries/unread-count'),
      ]);

      if (notifRes.status === 'fulfilled') {
        const list = notifRes.value.data.notifications || [];
        setNotifications(list);
        setUnreadCount(list.filter((n) => !n.isRead).length);
      }
      if (inqRes.status === 'fulfilled') {
        setNewInquiriesCount(inqRes.value.data.newCount || 0);
      }
    } catch {
      // Ignore silent poll errors
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [user?.role, location.pathname]);

  useEffect(() => {
    const onOutside = (e) => {
      if (notifWrapRef.current && !notifWrapRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
    };
    const onEsc = (e) => {
      if (e.key === 'Escape') setNotifOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  const handleMarkAllRead = async () => {
    try {
      await api.patch('/bookings/notifications/read-all');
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

    api.delete(`/bookings/notifications/${id}`).catch(() => {});

    setTimeout(() => {
      setNotifications((prev) => prev.filter((item) => item._id !== id));
      setDismissingMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 320);
  };

  const handleNotifClick = (notif) => {
    if (touchRef.current.moved) {
      touchRef.current.moved = false;
      return;
    }

    if (!notif.isRead) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === notif._id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      api.patch(`/bookings/notifications/${notif._id}/read`).catch(() => {});
    }

    setNotifOpen(false);
    navigate(notif.link || '/admin/reservations');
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

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Ignore network error on logout
    }
    logout();
    navigate('/login', { replace: true });
  };

  const governanceItems = [
    {
      label: 'Roles & Permissions',
      path: '/admin/dashboard',
      icon: <ShieldCheck size={17} />,
      roles: ['admin', 'manager'],
      ready: true,
    },
    {
      label: 'Reports & Analytics',
      path: '/admin/reports',
      icon: <BarChart3 size={17} />,
      roles: ['admin', 'manager'],
      ready: true,
    },
    {
      label: 'Guest Profiles',
      path: '/admin/guests',
      icon: <Users size={17} />,
      roles: ['admin', 'manager', 'receptionist'],
      ready: true,
    },
    {
      label: 'System Settings',
      path: '/admin/settings',
      icon: <Settings size={17} />,
      roles: ['admin'],
      ready: true,
    },
  ];

  const operationsItems = [
    {
      label: 'Room Inventory',
      path: '/admin/rooms',
      icon: <BedDouble size={17} />,
      roles: ['admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'],
      ready: true,
    },
    {
      label: 'Reservations',
      path: '/admin/reservations',
      icon: <CalendarCheck size={17} />,
      roles: ['admin', 'manager', 'receptionist'],
      ready: true,
    },
    {
      label: 'Payment Verification',
      path: '/admin/payment-verification',
      icon: <Landmark size={17} />,
      roles: ['admin', 'manager', 'receptionist'],
      ready: true,
    },
    {
      label: 'Concierge Services',
      path: '/admin/concierge',
      icon: <Car size={17} />,
      roles: ['admin', 'manager', 'receptionist'],
      ready: true,
    },
    {
      label: 'Guest Inquiries',
      path: '/admin/inquiries',
      icon: <MessageSquare size={17} />,
      roles: ['admin', 'manager', 'receptionist'],
      ready: true,
      badge: newInquiriesCount,
    },
    {
      label: 'Housekeeping',
      path: '/admin/housekeeping',
      icon: <Sparkles size={17} />,
      roles: ['admin', 'manager', 'receptionist', 'housekeeping'],
      ready: true,
    },
    {
      label: 'Maintenance',
      path: '/admin/maintenance',
      icon: <Wrench size={17} />,
      roles: ['admin', 'manager', 'receptionist', 'housekeeping', 'maintenance'],
      ready: true,
    },
  ];

  const allowedGov = governanceItems.filter((i) => i.roles.includes(user?.role));
  const allowedOps = operationsItems.filter((i) => i.roles.includes(user?.role));

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const currentPageLabel =
    [...governanceItems, ...operationsItems].find((i) => i.path === location.pathname)?.label ||
    'Administration';

  return (
    <div className={styles.shell}>
      {sidebarOpen && (
        <div className={styles.mobileBackdrop} onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ''}`}>
        <div>
          <div className={styles.brandBlock}>
            <div className={styles.brandCrest}>
              <Crown color="#DCA442" size={20} />
            </div>
            <div className={styles.brandTextGroup}>
              <div className={styles.brandTitle}>
                Luxury<span>Stay</span>
              </div>
              <div className={styles.brandSub}>Hotel Management</div>
            </div>
          </div>

          {allowedGov.length > 0 && (
            <div className={styles.navSection}>
              <span className={styles.navSectionLabel}>Governance</span>
              {allowedGov.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    isActive ? styles.navLinkActive : styles.navLink
                  }
                >
                  <span className={styles.navLinkLeft}>
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                </NavLink>
              ))}
            </div>
          )}

          {allowedOps.length > 0 && (
            <div className={styles.navSection}>
              <span className={styles.navSectionLabel}>Hotel Operations</span>
              {allowedOps.map((item) => (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className={({ isActive }) =>
                    isActive ? styles.navLinkActive : styles.navLink
                  }
                >
                  <span className={styles.navLinkLeft}>
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {item.badge > 0 && <span className={styles.navBadge}>{item.badge}</span>}
                  {!item.ready && <span className={styles.soonBadge}>Soon</span>}
                </NavLink>
              ))}
            </div>
          )}
        </div>

        <div className={styles.sidebarFooter}>
          <Link to="/" className={styles.frontSiteLink}>
            <span>Resort Front Website</span>
            <ArrowUpRight size={15} className={styles.arrowIcon} />
          </Link>

          <div className={styles.accountDock}>
            <div className={styles.dockUser}>
              <div className={styles.dockAvatar}>
                {user?.firstName?.[0]}
                {user?.lastName?.[0]}
              </div>
              <div className={styles.dockMeta}>
                <span className={styles.dockName}>
                  {user?.firstName} {user?.lastName}
                </span>
                <span className={styles.dockRole}>{user?.role}</span>
              </div>
            </div>

            <button
              onClick={handleLogout}
              className={styles.dockLogoutBtn}
              title="Sign Out"
              aria-label="Sign Out"
            >
              <LogOut size={16} />
            </button>
          </div>
        </div>
      </aside>

      <div className={styles.mainWrap}>
        <header className={styles.topbar}>
          <div className={styles.topbarLeft}>
            <button
              className={styles.menuToggle}
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
            </button>

            <div className={styles.breadcrumb}>
              <span>LuxuryStay</span>
              <ChevronRight size={14} />
              <span className={styles.breadcrumbCurrent}>{currentPageLabel}</span>
            </div>
          </div>

          <div className={styles.topbarRight}>
            <span className={styles.datePill}>{todayFormatted}</span>

            {canSeeFrontDeskAlerts && (
              <div className={styles.notifWrap} ref={notifWrapRef}>
                <button
                  type="button"
                  onClick={() => {
                    const next = !notifOpen;
                    setNotifOpen(next);
                    if (next) fetchNotifications();
                  }}
                  title="Reservation Alerts"
                  aria-label="Reservation Alerts"
                  className={styles.notifBellBtn}
                >
                  <Bell size={17} />
                  {unreadCount > 0 && <span className={styles.notifBadge}>{unreadCount}</span>}
                </button>

                {notifOpen && (
                  <div className={styles.notifDropdown}>
                    <div className={styles.notifHeader}>
                      <strong className={styles.notifHeaderTitle}>
                        System Alerts ({unreadCount} unread)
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

                    {notifications.length === 0 ? (
                      <div className={styles.notifEmpty}>
                        No reservation alerts right now.
                      </div>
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
                              onClick={() => handleNotifClick(n)}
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
            )}

            <div className={styles.userChip}>
              <div className={styles.avatarCircle}>
                {user?.firstName?.[0]}
                {user?.lastName?.[0]}
              </div>
              <div className={styles.userMeta}>
                <span className={styles.userName}>
                  {user?.firstName} {user?.lastName}
                </span>
                <span className={styles.userRoleTag}>{user?.role}</span>
              </div>
            </div>
          </div>
        </header>

        <main className={styles.contentBody}>
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default DashboardLayout;