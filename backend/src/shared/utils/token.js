// utils/token.js
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const EXPIRES_IN = '2h'; 
const REFRESH_EXPIRES_IN = '7d'; 
/*
 * Generate a JWT token with user payload
 * @param {object} payload - user data to encode in token
 * @returns {string} token
 */
export const generateToken = (payload) => {
  return jwt.sign(payload, env.jwtSecret, { expiresIn: EXPIRES_IN });
};

export const generateRefreshToken = (payload) => {
  return jwt.sign(payload, env.jwtRefreshSecret, { expiresIn: REFRESH_EXPIRES_IN });
};

export const decodeToken = (token) => {
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    return decoded;
  } catch (err) {
    throw new Error("Invalid or expired token");
  }
};

export const decodeRefreshToken = (token) => {
  try {
    return jwt.verify(token, env.jwtRefreshSecret);
  } catch (err) {
    throw new Error("Invalid or expired refresh token");
  }
};
