const express = require('express');
const sipController = require('../controllers/sipController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/reminders', sipController.listReminders);
router.post('/reminders/check', sipController.checkReminders);
router.patch('/reminders/read-all', sipController.markAllRemindersRead);
router.patch('/reminders/:id/read', sipController.markReminderRead);

router.get('/', sipController.listSips);
router.post('/', sipController.createSip);
router.get('/:id', sipController.getSipById);
router.put('/:id', sipController.updateSip);
router.patch('/:id/status', sipController.updateSipStatus);
router.delete('/:id', sipController.deleteSip);

module.exports = router;
