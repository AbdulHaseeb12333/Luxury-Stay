import React, { useEffect, useState, useMemo } from 'react';
import {
  Sparkles,
  Wrench,
  CalendarPlus,
  BedDouble,
  Clock,
  CheckCircle2,
  AlertTriangle,
  CheckSquare,
  Square,
  X,
  Search,
} from 'lucide-react';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import styles from './Housekeeping.module.css';

export default function Housekeeping() {
  const { user } = useAuth();
  const isHousekeeper = user?.role === 'housekeeping';

  const [tasks, setTasks] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [staffList, setStaffList] = useState([]);
  const [stats, setStats] = useState({
    roomsNeedingCleaning: 0,
    pendingCount: 0,
    completedCount: 0,
    openMaintenanceCount: 0,
  });
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('schedule');
  const [statusFilter, setStatusFilter] = useState('Pending');
  const [searchQuery, setSearchQuery] = useState('');

  // Schedule Cleaning Modal
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({
    roomId: '',
    taskType: 'Turnover Cleaning',
    priority: 'Normal',
    assignedTo: '',
    notes: '',
  });
  const [submittingSchedule, setSubmittingSchedule] = useState(false);

  // Report Maintenance Modal
  const [maintOpen, setMaintOpen] = useState(false);
  const [maintForm, setMaintForm] = useState({
    roomId: '',
    category: 'AC / Cooling',
    priority: 'Normal',
    description: '',
    putRoomUnderMaintenance: false,
  });
  const [submittingMaint, setSubmittingMaint] = useState(false);

  const [toast, setToast] = useState('');

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await api.get('/housekeeping');
      setTasks(res.data?.tasks || []);
      setRooms(res.data?.rooms || []);
      setStaffList(res.data?.staff || []);
      if (res.data?.stats) setStats(res.data.stats);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load housekeeping data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (!q) return true;

      const roomNum = String(t.room?.roomNumber || '').toLowerCase();
      const roomType = String(t.room?.type || '').toLowerCase();
      const taskCode = String(t.taskCode || '').toLowerCase();
      const taskType = String(t.taskType || '').toLowerCase();
      const staffName = t.assignedTo
        ? `${t.assignedTo.firstName || ''} ${t.assignedTo.lastName || ''}`.trim().toLowerCase()
        : 'unassigned';

      return (
        roomNum.includes(q) ||
        roomType.includes(q) ||
        taskCode.includes(q) ||
        taskType.includes(q) ||
        staffName.includes(q)
      );
    });
  }, [tasks, statusFilter, searchQuery]);

  const filteredRooms = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return rooms;
    return rooms.filter((r) => {
      const roomNum = String(r.roomNumber || '').toLowerCase();
      const roomType = String(r.type || '').toLowerCase();
      const status = String(r.status || '').toLowerCase();
      return roomNum.includes(q) || roomType.includes(q) || status.includes(q);
    });
  }, [rooms, searchQuery]);

  const handleToggleChecklist = async (taskId, itemId) => {
    try {
      const res = await api.patch(`/housekeeping/${taskId}/checklist/${itemId}`);
      const updatedTask = res.data?.task;
      if (updatedTask) {
        setTasks((prev) =>
          prev.map((t) => (t._id === taskId ? { ...t, checklist: updatedTask.checklist } : t))
        );
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update checklist item');
    }
  };

  const handleScheduleCleaning = async (e) => {
    e.preventDefault();
    if (!scheduleForm.roomId) return;
    setSubmittingSchedule(true);
    try {
      const res = await api.post('/housekeeping/schedule', scheduleForm);
      showToast(res.data?.message || 'Cleaning task assigned');
      setScheduleOpen(false);
      setScheduleForm({
        roomId: '',
        taskType: 'Turnover Cleaning',
        priority: 'Normal',
        assignedTo: '',
        notes: '',
      });
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not schedule task');
    } finally {
      setSubmittingSchedule(false);
    }
  };

  const handleCompleteTask = async (taskId) => {
    try {
      const res = await api.patch(`/housekeeping/${taskId}/complete`);
      showToast(res.data?.message || 'Task marked completed & room is now Available');
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to complete task');
    }
  };

  const handleQuickCleanRoom = async (roomId) => {
    try {
      const res = await api.patch(`/housekeeping/rooms/${roomId}/mark-clean`);
      showToast(res.data?.message || 'Room marked Available');
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update room');
    }
  };

  const handleReportMaintenance = async (e) => {
    e.preventDefault();
    if (!maintForm.roomId || !maintForm.description.trim()) return;
    setSubmittingMaint(true);
    try {
      const res = await api.post('/maintenance/staff-report', maintForm);
      showToast(res.data?.message || 'Maintenance issue reported');
      setMaintOpen(false);
      setMaintForm({
        roomId: '',
        category: 'AC / Cooling',
        priority: 'Normal',
        description: '',
        putRoomUnderMaintenance: false,
      });
      await fetchData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to report issue');
    } finally {
      setSubmittingMaint(false);
    }
  };

  return (
    <div className={styles.pageWrap}>
      {/* HEADER */}
      <div className={styles.headerBar}>
        <div>
          <span className={styles.eyebrow}>
            {isHousekeeper ? 'MY ASSIGNED SUITES' : 'AUTO ROOM CARE & TURNOVER'}
          </span>
          <h1 className={styles.pageTitle}>
            HOUSEKEEPING <span>MANAGEMENT</span>
          </h1>
          <p className={styles.pageSub}>
            {isHousekeeper
              ? 'Complete each room checklist item (linen, towels, shampoo, soap, sanitization) and mark the suite Available.'
              : 'Vacant rooms automatically assign to available housekeeping staff with full room checklists.'}
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.outlinePillBtn}
            onClick={() => setMaintOpen(true)}
            disabled={rooms.length === 0}
          >
            <Wrench size={15} />
            <span>Report Maintenance Issue</span>
          </button>

          {!isHousekeeper && (
            <button
              type="button"
              className={styles.tealPillBtn}
              onClick={() => setScheduleOpen(true)}
            >
              <CalendarPlus size={15} />
              <span>Schedule Cleaning</span>
            </button>
          )}
        </div>
      </div>

      {/* 4 KPI CARDS */}
      <div className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiGold}`}>
          <div>
            <span className={styles.kpiLabel}>
              {isHousekeeper ? 'My Rooms To Clean' : 'Rooms Needing Cleaning'}
            </span>
            <div className={styles.kpiValue}>{stats.roomsNeedingCleaning}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconGold}`}>
            <Sparkles size={19} />
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiTeal}`}>
          <div>
            <span className={styles.kpiLabel}>
              {isHousekeeper ? 'My Pending Tasks' : 'Pending Cleaning Tasks'}
            </span>
            <div className={styles.kpiValue}>{stats.pendingCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconTeal}`}>
            <Clock size={19} />
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiSlate}`}>
          <div>
            <span className={styles.kpiLabel}>Completed Tasks</span>
            <div className={styles.kpiValue}>{stats.completedCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconSlate}`}>
            <CheckCircle2 size={19} />
          </div>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiCoral}`}>
          <div>
            <span className={styles.kpiLabel}>Open Maintenance Issues</span>
            <div className={styles.kpiValue}>{stats.openMaintenanceCount}</div>
          </div>
          <div className={`${styles.kpiIconBox} ${styles.iconCoral}`}>
            <AlertTriangle size={19} />
          </div>
        </div>
      </div>

      {/* LEDGER */}
      <div className={styles.ledgerCard}>
        <div className={styles.ledgerTopRow}>
          <div className={styles.ledgerHeadingGroup}>
            <h2 className={styles.ledgerTitle}>
              {isHousekeeper ? 'MY CLEANING QUEUE' : 'HOUSEKEEPING LEDGER'}
            </h2>
            <span className={styles.countPill}>
              {activeTab === 'schedule'
                ? `${filteredTasks.length} of ${tasks.length}`
                : `${filteredRooms.length} of ${rooms.length} Rooms`}
            </span>
          </div>

          <div className={styles.ledgerControls}>
            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} />
              <input
                type="text"
                className={styles.searchInput}
                placeholder={
                  isHousekeeper
                    ? 'Search room #, type or task code...'
                    : 'Search room #, housekeeper name or task...'
                }
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className={styles.searchClearBtn}
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {activeTab === 'schedule' && (
              <select
                className={styles.filterSelect}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="Pending">Pending Tasks</option>
                <option value="Completed">Completed Tasks</option>
                <option value="All">All Tasks</option>
              </select>
            )}
          </div>
        </div>

        <div className={styles.subTabsRow}>
          <button
            type="button"
            className={`${styles.subTab} ${activeTab === 'schedule' ? styles.subTabActive : ''}`}
            onClick={() => setActiveTab('schedule')}
          >
            <Sparkles size={14} /> Cleaning Tasks ({tasks.length})
          </button>
          <button
            type="button"
            className={`${styles.subTab} ${activeTab === 'rooms' ? styles.subTabActive : ''}`}
            onClick={() => setActiveTab('rooms')}
          >
            <BedDouble size={14} /> {isHousekeeper ? 'My Assigned Rooms' : 'Live Room Status'} (
            {rooms.length})
          </button>
        </div>

        {loading ? (
          <div className={styles.emptyBox}>Loading housekeeping records...</div>
        ) : activeTab === 'schedule' ? (
          filteredTasks.length === 0 ? (
            <div className={styles.emptyBox}>
              {searchQuery
                ? `No cleaning tasks matched "${searchQuery}".`
                : isHousekeeper
                ? 'No pending cleaning tasks assigned to you right now.'
                : 'No cleaning tasks found for this filter.'}
            </div>
          ) : (
            <div className={styles.tableWrap}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th className={styles.colSuite}>TASK &amp; SUITE</th>
                    <th className={styles.colChecklist}>ROOM CLEANING &amp; AMENITIES CHECKLIST</th>
                    <th className={styles.colPriority}>PRIORITY</th>
                    <th className={styles.colStaff}>ASSIGNED HOUSEKEEPER</th>
                    <th className={styles.colStatus}>STATUS</th>
                    <th className={styles.colActions}>ACTIONS</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.map((t) => {
                    const checklist = Array.isArray(t.checklist) ? t.checklist : [];
                    const doneCount = checklist.filter((c) => c.done).length;
                    const allDone = checklist.length > 0 && doneCount === checklist.length;

                    return (
                      <tr key={t._id}>
                        <td className={styles.colSuite}>
                          <div className={styles.primaryCellText}>
                            Suite #{t.room?.roomNumber || '—'}
                          </div>
                          <div className={styles.suiteTypeBadge}>
                            {t.room?.type || 'Suite'} • Floor {t.room?.floor || 1}
                          </div>
                          <div className={styles.taskCodeText}>{t.taskCode}</div>
                        </td>

                        <td className={styles.colChecklist}>
                          <div className={styles.checklistHeader}>
                            <span className={styles.primaryCellText}>{t.taskType}</span>
                            {checklist.length > 0 && (
                              <span
                                className={
                                  allDone ? styles.progressPillDone : styles.progressPillPending
                                }
                              >
                                {doneCount}/{checklist.length} Done
                              </span>
                            )}
                          </div>

                          {checklist.length > 0 && (
                            <div className={styles.checklistBox}>
                              {checklist.map((item) => (
                                <button
                                  key={item._id}
                                  type="button"
                                  disabled={t.status === 'Completed'}
                                  onClick={() => handleToggleChecklist(t._id, item._id)}
                                  className={`${styles.checklistItemBtn} ${
                                    item.done ? styles.checklistItemDone : ''
                                  }`}
                                >
                                  {item.done ? (
                                    <CheckSquare size={15} className={styles.checkIconDone} />
                                  ) : (
                                    <Square size={15} className={styles.checkIconPending} />
                                  )}
                                  <span>{item.label}</span>
                                </button>
                              ))}
                            </div>
                          )}

                          {t.notes && <div className={styles.noteLine}>Note: {t.notes}</div>}
                        </td>

                        <td className={styles.colPriority}>
                          <span
                            className={
                              t.priority === 'Urgent'
                                ? styles.badgeCoral
                                : t.priority === 'High'
                                ? styles.badgeGold
                                : styles.badgeNeutral
                            }
                          >
                            {t.priority}
                          </span>
                        </td>

                        <td className={styles.colStaff}>
                          <div className={styles.staffNameText}>
                            {t.assignedTo
                              ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}`
                              : 'Unassigned'}
                          </div>
                        </td>

                        <td className={styles.colStatus}>
                          <span
                            className={
                              t.status === 'Completed' ? styles.badgeTeal : styles.badgeGold
                            }
                          >
                            {t.status}
                          </span>
                        </td>

                        <td className={styles.colActions}>
                          {t.status !== 'Completed' ? (
                            <button
                              type="button"
                              className={styles.tableActionTeal}
                              onClick={() => handleCompleteTask(t._id)}
                            >
                              <CheckCircle2 size={15} />
                              <span>Complete &amp; Set Available</span>
                            </button>
                          ) : (
                            <span className={styles.doneText}>Completed</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        ) : filteredRooms.length === 0 ? (
          <div className={styles.emptyBox}>
            {searchQuery
              ? `No rooms matched "${searchQuery}".`
              : 'No rooms assigned to you right now.'}
          </div>
        ) : (
          <div className={styles.roomGrid}>
            {filteredRooms.map((room) => (
              <div key={room._id} className={styles.roomCard}>
                <div className={styles.roomCardTop}>
                  <div>
                    <div className={styles.roomTitle}>Suite #{room.roomNumber}</div>
                    <div className={styles.roomSub}>
                      {room.type} • Floor {room.floor}
                    </div>
                  </div>
                  <span
                    className={
                      room.status === 'Available'
                        ? styles.badgeTeal
                        : room.status === 'Occupied'
                        ? styles.badgeBlue
                        : room.status === 'Cleaning'
                        ? styles.badgeGold
                        : styles.badgeCoral
                    }
                  >
                    {room.status}
                  </span>
                </div>

                {room.status === 'Cleaning' && (
                  <button
                    type="button"
                    className={`${styles.tableActionTeal} ${styles.fullWidthBtn}`}
                    onClick={() => handleQuickCleanRoom(room._id)}
                  >
                    <CheckCircle2 size={15} />
                    <span>Mark Clean &amp; Available</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SCHEDULE CLEANING MODAL */}
      {!isHousekeeper && scheduleOpen && (
        <div className={styles.modalOverlay} onClick={() => setScheduleOpen(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Schedule Room Cleaning</h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setScheduleOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleScheduleCleaning}>
              <div className={styles.modalBody}>
                <div className={styles.field}>
                  <label>Select Vacant Room *</label>
                  <select
                    value={scheduleForm.roomId}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, roomId: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Room --</option>
                    {rooms
                      .filter((r) => r.status !== 'Occupied')
                      .map((r) => (
                        <option key={r._id} value={r._id}>
                          Suite #{r.roomNumber} ({r.type}) — {r.status}
                        </option>
                      ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Cleaning Type</label>
                  <select
                    value={scheduleForm.taskType}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, taskType: e.target.value })
                    }
                  >
                    <option value="Turnover Cleaning">Turnover Cleaning</option>
                    <option value="Deep Sanitization">Deep Sanitization</option>
                    <option value="Linen & Towels Refresh">Linen &amp; Towels Refresh</option>
                    <option value="VIP Pre-Arrival Inspection">VIP Pre-Arrival Inspection</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Priority</label>
                  <select
                    value={scheduleForm.priority}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, priority: e.target.value })
                    }
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Assign Housekeeping Staff</label>
                  <select
                    value={scheduleForm.assignedTo}
                    onChange={(e) =>
                      setScheduleForm({ ...scheduleForm, assignedTo: e.target.value })
                    }
                  >
                    <option value="">Auto-Assign (Least Busy Housekeeper)</option>
                    {staffList.map((s) => (
                      <option key={s._id} value={s._id}>
                        {s.firstName} {s.lastName}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Special Instructions / Extra Items</label>
                  <textarea
                    rows={2}
                    placeholder="e.g. Add extra towels, baby crib, or minibar refill..."
                    value={scheduleForm.notes}
                    onChange={(e) => setScheduleForm({ ...scheduleForm, notes: e.target.value })}
                  />
                </div>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.outlinePillBtn}
                  onClick={() => setScheduleOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.tealPillBtn}
                  disabled={submittingSchedule}
                >
                  {submittingSchedule ? 'Assigning...' : 'Assign Cleaning Task'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REPORT MAINTENANCE MODAL */}
      {maintOpen && (
        <div className={styles.modalOverlay} onClick={() => setMaintOpen(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3>Report Maintenance Issue</h3>
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setMaintOpen(false)}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleReportMaintenance}>
              <div className={styles.modalBody}>
                <div className={styles.field}>
                  <label>
                    {isHousekeeper ? 'Select Your Assigned Room *' : 'Select Room *'}
                  </label>
                  <select
                    value={maintForm.roomId}
                    onChange={(e) => setMaintForm({ ...maintForm, roomId: e.target.value })}
                    required
                  >
                    <option value="">-- Choose Room --</option>
                    {rooms.map((r) => (
                      <option key={r._id} value={r._id}>
                        Suite #{r.roomNumber} ({r.type}) — {r.status}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Category</label>
                  <select
                    value={maintForm.category}
                    onChange={(e) => setMaintForm({ ...maintForm, category: e.target.value })}
                  >
                    <option value="AC / Cooling">AC / Cooling</option>
                    <option value="Plumbing / Water">Plumbing / Water</option>
                    <option value="Electrical / Lighting">Electrical / Lighting</option>
                    <option value="TV / Wi-Fi">TV / Wi-Fi</option>
                    <option value="Furniture / Lock">Furniture / Lock</option>
                    <option value="Other">Other</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Priority</label>
                  <select
                    value={maintForm.priority}
                    onChange={(e) => setMaintForm({ ...maintForm, priority: e.target.value })}
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent</option>
                  </select>
                </div>

                <div className={styles.field}>
                  <label>Issue Description *</label>
                  <textarea
                    rows={3}
                    placeholder="Describe the repair required..."
                    value={maintForm.description}
                    onChange={(e) =>
                      setMaintForm({ ...maintForm, description: e.target.value })
                    }
                    required
                  />
                </div>

                <label className={styles.checkboxRow}>
                  <input
                    type="checkbox"
                    checked={maintForm.putRoomUnderMaintenance}
                    onChange={(e) =>
                      setMaintForm({
                        ...maintForm,
                        putRoomUnderMaintenance: e.target.checked,
                      })
                    }
                  />
                  <span>Block room &amp; mark status as Under Maintenance</span>
                </label>
              </div>
              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.outlinePillBtn}
                  onClick={() => setMaintOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className={styles.tealPillBtn} disabled={submittingMaint}>
                  {submittingMaint ? 'Submitting...' : 'Submit Maintenance Ticket'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {toast && <div className={styles.toast}>{toast}</div>}
    </div>
  );
}