const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const User = require('../models/User');

const dbReady = () => mongoose.connection.readyState === 1;
const safeUser = (user) => ({ id: user.id, name: user.name, email: user.email, role: user.role });
const cookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: '/',
});

function unavailable(res) {
  if (dbReady()) return false;
  res.status(503).json({ message: 'Account service is not connected to MongoDB. Check MONGODB_URI.' });
  return true;
}

function issueSession(res, user) {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is not configured');
  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.cookie('pralax_session', token, cookieOptions());
  return safeUser(user);
}

async function register(req, res) {
  try {
    if (unavailable(res)) return;
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (name.length < 2 || name.length > 80) return res.status(400).json({ message: 'Enter a name between 2 and 80 characters.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ message: 'Enter a valid email address.' });
    if (password.length < 8) return res.status(400).json({ message: 'Password must be at least 8 characters.' });
    if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'JWT_SECRET is not configured on the backend.' });
    const existing = await User.findOne({ email });
    if (existing) return res.status(409).json({ message: 'An account with that email already exists.' });
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, passwordHash, role: 'user' });
    return res.status(201).json({ message: 'Account created.', user: issueSession(res, user) });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: 'An account with that email already exists.' });
    console.error('Registration error:', error.message);
    return res.status(500).json({ message: 'Could not create account.' });
  }
}

async function login(req, res) {
  try {
    if (unavailable(res)) return;
    if (!process.env.JWT_SECRET) return res.status(503).json({ message: 'JWT_SECRET is not configured on the backend.' });
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ message: 'Email or password is incorrect.' });
    }
    return res.json({ message: 'Logged in.', user: issueSession(res, user) });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: 'Could not log in.' });
  }
}

function me(req, res) { res.json({ user: safeUser(req.user) }); }

function logout(req, res) {
  res.clearCookie('pralax_session', { ...cookieOptions(), maxAge: undefined });
  res.json({ message: 'Logged out.' });
}

async function ensureAdmin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) return;
  if (password.length < 12) throw new Error('ADMIN_PASSWORD must be at least 12 characters.');
  const found = await User.findOne({ email });
  if (!found) {
    await User.create({
      name: 'Pralax Admin',
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role: 'admin',
    });
    console.log('Initial admin account created from ADMIN_EMAIL/ADMIN_PASSWORD.');
  } else if (found.role !== 'admin') {
    found.role = 'admin';
    await found.save();
  }
}

module.exports = { register, login, me, logout, ensureAdmin };
