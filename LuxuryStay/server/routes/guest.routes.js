const express = require('express');
const router = express.Router();
const {
  getGuests,
  getGuestById,
  createGuest,
  updateGuest,
  deleteGuest,
} = require('../controllers/guest.controller');
const { protect, authorizeRoles } = require('../middleware/auth.middleware');

// Front desk team that can manage guest profiles
const FRONT_DESK = ['admin', 'manager', 'receptionist'];

router.use(protect, authorizeRoles(...FRONT_DESK));

router.get('/', getGuests);
router.post('/', createGuest);
router.get('/:id', getGuestById);
router.put('/:id', updateGuest);
router.delete('/:id', deleteGuest);

module.exports = router;