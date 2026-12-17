const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');

async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const [scheme, token] = authHeader.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new AppError('Authentication required. Please log in.', 401);
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    const advisorId = Number(decoded.sub);

    if (!Number.isInteger(advisorId) || advisorId <= 0) {
      throw new AppError('Invalid authentication token.', 401);
    }

    const advisor = await prisma.user.findUnique({
      where: { id: advisorId },
      select: {
        id: true,
        name: true,
        email: true,
        createdAt: true,
      },
    });

    if (!advisor) {
      throw new AppError('Advisor account no longer exists.', 401);
    }

    req.advisor = advisor;
    next();
  } catch (error) {
    next(error);
  }
}

module.exports = requireAuth;
