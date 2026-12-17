const authService = require('../services/authService');
const {
  validateRegistrationInput,
  validateLoginInput,
} = require('../utils/validators');

async function register(req, res, next) {
  try {
    const validated = validateRegistrationInput(req.body);
    const result = await authService.registerAdvisor(validated);
    res.status(201).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const validated = validateLoginInput(req.body);
    const result = await authService.loginAdvisor(validated);
    res.status(200).json({
      status: 'ok',
      ...result,
    });
  } catch (error) {
    next(error);
  }
}

async function logout(req, res) {
  res.status(200).json({
    status: 'ok',
    message: 'Logged out successfully.',
  });
}

async function getMe(req, res) {
  res.status(200).json({
    status: 'ok',
    advisor: req.advisor,
  });
}

module.exports = {
  register,
  login,
  logout,
  getMe,
};
