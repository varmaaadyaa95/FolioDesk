const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { prisma } = require('../config/db');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 12;

function sanitizeAdvisor(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: user.createdAt,
  };
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

async function registerAdvisor({ name, email, password }) {
  const existing = await prisma.user.findUnique({
    where: { email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError('An advisor account with this email already exists.', 409, {
      email: 'Email is already registered.',
    });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
    },
  });

  return {
    token: signToken(user),
    advisor: sanitizeAdvisor(user),
  };
}

async function loginAdvisor({ email, password }) {
  const user = await prisma.user.findUnique({
    where: { email },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401);
  }

  const isValidPassword = await bcrypt.compare(password, user.passwordHash);
  if (!isValidPassword) {
    throw new AppError('Invalid email or password.', 401);
  }

  return {
    token: signToken(user),
    advisor: sanitizeAdvisor(user),
  };
}

module.exports = {
  registerAdvisor,
  loginAdvisor,
  sanitizeAdvisor,
};
