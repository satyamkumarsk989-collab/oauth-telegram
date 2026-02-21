import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { authMiddleware, AuthRequest, TelegramUser } from './middleware.js';

const router = Router();

/**
 * Verify Telegram Login Widget data
 * https://core.telegram.org/widgets/login#checking-authorization
 */
function verifyTelegramData(data: Record<string, string>, botToken: string): boolean {
    const { hash, ...rest } = data;

    if (!hash) return false;

    // Create the data-check-string by sorting keys alphabetically
    const checkString = Object.keys(rest)
        .sort()
        .map((key) => `${key}=${rest[key]}`)
        .join('\n');

    // Create SHA256 hash of the bot token (used as secret key)
    const secretKey = crypto.createHash('sha256').update(botToken).digest();

    // Create HMAC-SHA256 of the data-check-string using the secret key
    const hmac = crypto.createHmac('sha256', secretKey).update(checkString).digest('hex');

    return hmac === hash;
}

/**
 * POST /api/auth/telegram
 * Receives Telegram login data, verifies it, and issues a JWT
 */
router.post('/telegram', (req: Request, res: Response): void => {
    const telegramData = req.body as Record<string, string>;

    if (!telegramData || !telegramData.id || !telegramData.hash) {
        res.status(400).json({ error: 'Missing Telegram authentication data' });
        return;
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN!;

    // Verify the HMAC hash
    if (!verifyTelegramData(telegramData, botToken)) {
        res.status(401).json({ error: 'Invalid authentication data' });
        return;
    }

    // Check auth_date freshness (must be within 1 day)
    const authDate = parseInt(telegramData.auth_date, 10);
    const now = Math.floor(Date.now() / 1000);
    if (now - authDate > 86400) {
        res.status(401).json({ error: 'Authentication data is too old' });
        return;
    }

    // Build user object
    const user: TelegramUser = {
        id: parseInt(telegramData.id, 10),
        first_name: telegramData.first_name,
        last_name: telegramData.last_name || undefined,
        username: telegramData.username || undefined,
        photo_url: telegramData.photo_url || undefined,
        auth_date: authDate,
    };

    // Sign JWT (expires in 7 days)
    const token = jwt.sign(user, process.env.JWT_SECRET!, { expiresIn: '7d' });

    // Set httpOnly cookie
    res.cookie('token', token, {
        httpOnly: true,
        secure: false, // set to true in production with HTTPS
        sameSite: 'lax',
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
        path: '/',
    });

    res.json({ success: true, user });
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user
 */
router.get('/me', authMiddleware, (req: AuthRequest, res: Response): void => {
    res.json({ user: req.user });
});

/**
 * POST /api/auth/logout
 * Clears the JWT cookie
 */
router.post('/logout', (_req: Request, res: Response): void => {
    res.clearCookie('token', { path: '/' });
    res.json({ success: true });
});

export default router;
