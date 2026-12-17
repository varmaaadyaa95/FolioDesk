const express = require('express');
const clientController = require('../controllers/clientController');
const requireAuth = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', clientController.listClients);
router.post('/', clientController.createClient);
router.get('/:id/performance', clientController.getClientPerformance);
router.get('/:id/allocation', clientController.getClientAllocation);
router.get('/:id/report', clientController.getClientReport);
router.get('/:id', clientController.getClientById);
router.put('/:id', clientController.updateClient);
router.delete('/:id', clientController.deleteClient);

module.exports = router;
