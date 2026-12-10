import React, { useEffect, useState } from 'react';
import {
  Users,
  UserCheck,
  Briefcase,
  Crown,
  UserPlus,
  Search,
  ShieldCheck,
  ChevronDown,
  Pencil,
  X,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import LuxuryLoader from '../../components/common/LuxuryLoader';
import styles from './AdminDashboard.module.css';

const ROLE_DEFINITIONS = [
  {
    role: 'admin',
    label: 'Admin',
    fullTitle: 'System Admin',
    permissions: 'Full system access, role assignment, staff account creation & account deactivation.',
  },
  {
    role: 'manager',
    label: 'Manager',
    fullTitle: 'Hotel Manager',
    permissions: 'View staff & guests, oversee room inventory, reservations & operational reports.',
  },
  {
    role: 'receptionist',
    label: 'Receptionist',
    fullTitle: 'Front Desk Receptionist',
    permissions: 'Manage guest check-ins, check-outs, walk-in reservations & billing.',
  },
  {
    role: 'housekeeping',
    label: 'Housekeeping',
    fullTitle: 'Housekeeping Staff',
    permissions: 'View assigned rooms, update cleaning progress & room readiness status.',
  },
  {
    role: 'maintenance',
    label: 'Maintenance',
    fullTitle: 'Maintenance Engineer',
    permissions: 'Handle room repair tickets & facility maintenance logs.',
  },
  {
    role: 'guest',
    label: 'Guest',
    fullTitle: 'Registered Guest',
    permissions: 'Browse suites, book stays, view invoices & request concierge services.',
  },
];

const AdminDashboard = () => {
  const { user: currentUser } = useAuth();
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState({
    totalUsers: 0,
    activeUsers: 0,
    staffCount: 0,
    guestCount: 0,
    roleBreakdown: {},
  });

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [feedback, setFeedback] = useState('');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showMatrixModal, setShowMatrixModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);

  const [newStaff, setNewStaff] = useState({
    firstName: '',
    lastName: '',
    email: '',
    contact: '',
    password: '',
    role: 'receptionist',
  });

  const fetchUsersAndStats = async () => {
    try {
      const res = await api.get('/admin/users');
      setUsers(res.data.users);
      setStats(res.data.stats);
    } catch (err) {
      setFeedback(err.response?.data?.message || 'Failed to load user records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsersAndStats();
  }, []);

  const showToast = (msg) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(''), 3500);
  };

  const handleRoleChange = async (userId, newRole) => {
    try {
      const res = await api.patch(`/admin/users/${userId}/role`, { role: newRole });
      showToast(res.data.message);
      fetchUsersAndStats();
    } catch (err) {
      showToast(err.response?.data?.message || 'Role update failed');
    }
  };

  const handleToggleStatus = async (userId) => {
    try {
      const res = await api.patch(`/admin/users/${userId}/status`);
      showToast(res.data.message);
      fetchUsersAndStats();
    } catch (err) {
      showToast(err.response?.data?.message || 'Status update failed');
    }
  };

  const handleCreateStaff = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/admin/users', newStaff);
      showToast(res.data.message);
      setShowCreateModal(false);
      setNewStaff({
        firstName: '',
        lastName: '',
        email: '',
        contact: '',
        password: '',
        role: 'receptionist',
      });
      fetchUsersAndStats();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not create staff account');
    }
  };

  const openEditModal = (userObj) => {
    setEditingUser({
      _id: userObj._id,
      firstName: userObj.firstName,
      lastName: userObj.lastName,
      email: userObj.email,
      contact: userObj.contact,
      role: userObj.role,
    });
  };

  const handleUpdateStaff = async (e) => {
    e.preventDefault();
    try {
      const res = await api.put(`/admin/users/${editingUser._id}`, {
        firstName: editingUser.firstName,
        lastName: editingUser.lastName,
        email: editingUser.email,
        contact: editingUser.contact,
        role: editingUser.role,
      });
      showToast(res.data.message);
      setEditingUser(null);
      fetchUsersAndStats();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not update profile');
    }
  };

  const operationalStaffCount =
    (stats.roleBreakdown?.manager || 0) +
    (stats.roleBreakdown?.receptionist || 0) +
    (stats.roleBreakdown?.housekeeping || 0) +
    (stats.roleBreakdown?.maintenance || 0);

  const filteredUsers = users.filter((u) => {
    const matchesRole = roleFilter === 'all' || u.role === roleFilter;
    const query = search.toLowerCase();
    const matchesSearch =
      u.firstName.toLowerCase().includes(query) ||
      u.lastName.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query);
    return matchesRole && matchesSearch;
  });

  const activeRoleDefinition = ROLE_DEFINITIONS.find((r) => r.role === roleFilter);

  if (loading) return <LuxuryLoader message="Loading Administration Console..." />;

  return (
    <div className={styles.dashboardWrap}>
      {/* Page header */}
      <div className={styles.pageHeader}>
        <div>
          <div className={styles.eyebrow}>
            <span className={styles.eyebrowLine}></span>
            <span>Access Governance</span>
          </div>
          <h1 className={styles.pageTitle}>
            Staff Profiles &amp; <span>Roles</span>
          </h1>
          <p className={styles.pageSub}>
            Create staff profiles, modify operational access levels, and activate or deactivate accounts.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            className={styles.outlineBtn}
            onClick={() => setShowMatrixModal(true)}
          >
            <ShieldCheck size={16} /> Role Matrix
          </button>

          {currentUser?.role === 'admin' && (
            <button className={styles.primaryBtn} onClick={() => setShowCreateModal(true)}>
              <UserPlus size={16} /> Add Staff Member
            </button>
          )}
        </div>
      </div>

      {/* Stats strip */}
      <div className={styles.statsStrip}>
        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Total Accounts</div>
            <div className={styles.statValue}>{stats.totalUsers}</div>
          </div>
          <div className={styles.statIconGold}><Users size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Active Users</div>
            <div className={styles.statValue}>{stats.activeUsers}</div>
          </div>
          <div className={styles.statIconTeal}><UserCheck size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Hotel Staff</div>
            <div className={styles.statValue}>{operationalStaffCount}</div>
          </div>
          <div className={styles.statIconGold}><Briefcase size={19} /></div>
        </div>

        <div className={styles.statCell}>
          <div>
            <div className={styles.statLabel}>Registered Guests</div>
            <div className={styles.statValue}>{stats.guestCount}</div>
          </div>
          <div className={styles.statIconTeal}><Crown size={19} /></div>
        </div>
      </div>

      {feedback && <div className={styles.toastBanner}>{feedback}</div>}

      {/* User directory */}
      <section className={styles.directoryCard}>
        <div className={styles.directoryHeader}>
          <div className={styles.directoryTitleGroup}>
            <h2 className={styles.directoryTitle}>User Directory</h2>
            <span className={styles.recordCountBadge}>
              {filteredUsers.length} of {stats.totalUsers}
            </span>
          </div>

          <div className={styles.searchWrap}>
            <Search size={15} className={styles.searchIcon} />
            <input
              type="text"
              className={styles.searchInput}
              placeholder="Search by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {/* Role filter tabs */}
        <div className={styles.rolePillsRow}>
          <button
            className={roleFilter === 'all' ? styles.rolePillActive : styles.rolePill}
            onClick={() => setRoleFilter('all')}
          >
            All <span className={styles.pillCount}>{stats.totalUsers}</span>
          </button>

          {ROLE_DEFINITIONS.map((r) => (
            <button
              key={r.role}
              className={roleFilter === r.role ? styles.rolePillActive : styles.rolePill}
              onClick={() => setRoleFilter(r.role)}
            >
              {r.label}{' '}
              <span className={styles.pillCount}>{stats.roleBreakdown?.[r.role] || 0}</span>
            </button>
          ))}
        </div>

        {/* Dynamic Permission Scope Strip */}
        {activeRoleDefinition && (
          <div className={styles.permissionInfoStrip}>
            <ShieldCheck size={17} />
            <span>
              <strong>{activeRoleDefinition.fullTitle}:</strong>{' '}
              {activeRoleDefinition.permissions}
            </span>
          </div>
        )}

        {/* User Table */}
        <div className={styles.tableScroll}>
          <table className={styles.usersTable}>
            <thead>
              <tr>
                <th>Member</th>
                <th>Contact</th>
                <th>Access Level</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={5} className={styles.emptyRow}>
                    No accounts match your search. Try a different name or role.
                  </td>
                </tr>
              )}
              {filteredUsers.map((u) => {
                const isSelf = u._id === currentUser?.id || u._id === currentUser?._id;
                return (
                  <tr key={u._id} className={!u.isActive ? styles.inactiveRow : ''}>
                    <td>
                      <div className={styles.userProfileCell}>
                        <div className={styles.userAvatar}>
                          {u.firstName?.[0]}
                          {u.lastName?.[0]}
                        </div>
                        <div>
                          <div className={styles.userCellName}>
                            {u.firstName} {u.lastName}
                            {isSelf && <span className={styles.youTag}>You</span>}
                          </div>
                          <div className={styles.userCellEmail}>{u.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>{u.contact}</td>
                    <td>
                      <div className={styles.roleSelectWrap}>
                        <select
                          className={styles.roleSelect}
                          value={u.role}
                          disabled={isSelf || currentUser?.role !== 'admin'}
                          onChange={(e) => handleRoleChange(u._id, e.target.value)}
                        >
                          {ROLE_DEFINITIONS.map((r) => (
                            <option key={r.role} value={r.role}>
                              {r.fullTitle}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={14} className={styles.selectChevron} />
                      </div>
                    </td>
                    <td>
                      <span className={u.isActive ? styles.badgeActive : styles.badgeSuspended}>
                        <span className={styles.statusDot}></span>
                        {u.isActive ? 'Active' : 'Deactivated'}
                      </span>
                    </td>
                    <td>
                      {!isSelf && currentUser?.role === 'admin' ? (
                        <div className={styles.actionGroup}>
                          <button
                            type="button"
                            className={styles.editIconBtn}
                            title="Edit Profile"
                            aria-label="Edit Profile"
                            onClick={() => openEditModal(u)}
                          >
                            <Pencil size={14} />
                          </button>
                          <button
                            type="button"
                            className={u.isActive ? styles.deactivateBtn : styles.activateBtn}
                            onClick={() => handleToggleStatus(u._id)}
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      ) : (
                        <span className={styles.protectedText}>Protected</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Role Permission Matrix Modal */}
      {showMatrixModal && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.matrixModalCard}>
            <div className={styles.modalHeader}>
              <h3>Role Permissions</h3>
              <button
                className={styles.closeBtn}
                aria-label="Close"
                onClick={() => setShowMatrixModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <div className={styles.matrixModalGrid}>
              {ROLE_DEFINITIONS.map((item) => (
                <div key={item.role} className={styles.matrixModalItem}>
                  <div className={styles.matrixModalTop}>
                    <span className={styles.matrixModalRole}>{item.fullTitle}</span>
                    <span className={styles.matrixModalCount}>
                      {stats.roleBreakdown?.[item.role] || 0} users
                    </span>
                  </div>
                  <p className={styles.matrixModalDesc}>{item.permissions}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Staff Modal */}
      {showCreateModal && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>Create Staff Account</h3>
              <button
                className={styles.closeBtn}
                aria-label="Close"
                onClick={() => setShowCreateModal(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateStaff}>
              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>First Name</label>
                  <input
                    type="text"
                    required
                    value={newStaff.firstName}
                    onChange={(e) => setNewStaff({ ...newStaff, firstName: e.target.value })}
                  />
                </div>
                <div className={styles.modalField}>
                  <label>Last Name</label>
                  <input
                    type="text"
                    required
                    value={newStaff.lastName}
                    onChange={(e) => setNewStaff({ ...newStaff, lastName: e.target.value })}
                  />
                </div>
              </div>

              <div className={styles.modalField}>
                <label>Email</label>
                <input
                  type="email"
                  required
                  value={newStaff.email}
                  onChange={(e) => setNewStaff({ ...newStaff, email: e.target.value })}
                />
              </div>

              <div className={styles.modalField}>
                <label>Contact Number</label>
                <input
                  type="tel"
                  required
                  value={newStaff.contact}
                  onChange={(e) => setNewStaff({ ...newStaff, contact: e.target.value })}
                />
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Access Level / Role</label>
                  <select
                    value={newStaff.role}
                    onChange={(e) => setNewStaff({ ...newStaff, role: e.target.value })}
                  >
                    {ROLE_DEFINITIONS.filter((r) => r.role !== 'guest').map((r) => (
                      <option key={r.role} value={r.role}>
                        {r.fullTitle}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.modalField}>
                  <label>Temporary Password</label>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={newStaff.password}
                    onChange={(e) => setNewStaff({ ...newStaff, password: e.target.value })}
                  />
                </div>
              </div>

              <button
                type="submit"
                className={`${styles.primaryBtn} ${styles.fullWidth}`}
              >
                Create Staff Account
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modify Staff Profile Modal */}
      {editingUser && (
        <div className={styles.modalOverlay} role="dialog" aria-modal="true">
          <div className={styles.modalCard}>
            <div className={styles.modalHeader}>
              <h3>Modify Profile &amp; Access</h3>
              <button
                className={styles.closeBtn}
                aria-label="Close"
                onClick={() => setEditingUser(null)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateStaff}>
              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>First Name</label>
                  <input
                    type="text"
                    required
                    value={editingUser.firstName}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, firstName: e.target.value })
                    }
                  />
                </div>
                <div className={styles.modalField}>
                  <label>Last Name</label>
                  <input
                    type="text"
                    required
                    value={editingUser.lastName}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, lastName: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className={styles.modalField}>
                <label>Email Address</label>
                <input
                  type="email"
                  required
                  value={editingUser.email}
                  onChange={(e) =>
                    setEditingUser({ ...editingUser, email: e.target.value })
                  }
                />
              </div>

              <div className={styles.modalGrid}>
                <div className={styles.modalField}>
                  <label>Contact Number</label>
                  <input
                    type="tel"
                    required
                    value={editingUser.contact}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, contact: e.target.value })
                    }
                  />
                </div>

                <div className={styles.modalField}>
                  <label>Access Level / Role</label>
                  <select
                    value={editingUser.role}
                    onChange={(e) =>
                      setEditingUser({ ...editingUser, role: e.target.value })
                    }
                  >
                    {ROLE_DEFINITIONS.map((r) => (
                      <option key={r.role} value={r.role}>
                        {r.fullTitle}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className={`${styles.primaryBtn} ${styles.fullWidth}`}
              >
                Save Changes
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;