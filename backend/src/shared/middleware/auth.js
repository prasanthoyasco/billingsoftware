
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

export const verifyToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Missing or malformed token' });
    }

    const token = authHeader.split(' ')[1];

    try {
        const decoded = jwt.verify(token, env.jwtSecret);
        req.user = decoded; // Attach decoded user payload to request
        next(); // Token is valid, proceed
    } catch (err) {
        return res.status(401).json({ message: 'Invalid or expired token' });
    }
};

/**
 * authorize(codes) — permission-based access control middleware.
 *
 * Usage example:
 *   router.get('/billing', verifyToken, authorize(['billing.view']), billingController.getAll);
 *
 * The JWT payload must include a `permissions` array of permission codes.
 * The user is granted access if they have AT LEAST ONE of the required codes.
 * Super Admin (role_name === 'super admin') bypasses all permission checks.
 *
 * @param {string[]} codes - Required permission codes (at least one must match)
 */
export const authorize = (codes = []) => (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({ message: 'Authentication required' });
    }

    // Super admin bypasses all permission checks
    if (req.user.role_name === 'super admin') {
        return next();
    }

    const userPermissions = req.user.permissions || [];
    const hasAccess = codes.some(code => userPermissions.includes(code));

    if (!hasAccess) {
        return res.status(403).json({
            message: 'Forbidden: insufficient permissions',
            required: codes,
        });
    }

    next();
};
