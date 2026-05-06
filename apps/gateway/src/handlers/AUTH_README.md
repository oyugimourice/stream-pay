# Authentication System Documentation

## Overview

The StreamPay authentication system provides secure user registration, login, and JWT-based authentication. It uses Argon2id for password hashing and supports both access tokens and refresh tokens.

## Features

- ✅ User registration with email/password
- ✅ User login with JWT token generation
- ✅ Token refresh mechanism
- ✅ Secure password hashing with Argon2id
- ✅ Password strength validation
- ✅ Email and username uniqueness validation
- ✅ JWT access and refresh tokens
- ✅ Protected routes with authentication middleware
- ✅ Backward compatible with existing API key authentication

## API Endpoints

### 1. Register User

**POST** `/auth/register`

Register a new user account.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123",
  "username": "johndoe",
  "displayName": "John Doe" // optional
}
```

**Response (201):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clx...",
      "email": "user@example.com",
      "username": "johndoe",
      "displayName": "John Doe",
      "avatarUrl": null,
      "role": "CONSUMER",
      "createdAt": "2026-05-06T12:00:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

**Error Responses:**
- `400` - Validation error (invalid email, weak password, etc.)
- `409` - Email or username already exists
- `500` - Server error

### 2. Login

**POST** `/auth/login`

Login with email and password.

**Request Body:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123"
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clx...",
      "email": "user@example.com",
      "username": "johndoe",
      "displayName": "John Doe",
      "avatarUrl": null,
      "role": "CONSUMER",
      "createdAt": "2026-05-06T12:00:00.000Z"
    },
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

**Error Responses:**
- `401` - Invalid email or password
- `500` - Server error

### 3. Refresh Token

**POST** `/auth/refresh`

Get new access and refresh tokens using a valid refresh token.

**Request Body:**
```json
{
  "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
}
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "accessToken": "eyJhbGciOiJIUzI1NiIs...",
    "refreshToken": "eyJhbGciOiJIUzI1NiIs..."
  }
}
```

**Error Responses:**
- `401` - Invalid or expired refresh token
- `500` - Server error

### 4. Get Current User

**GET** `/auth/me`

Get information about the currently authenticated user.

**Headers:**
```
Authorization: Bearer <accessToken>
```

**Response (200):**
```json
{
  "success": true,
  "data": {
    "user": {
      "id": "clx...",
      "email": "user@example.com",
      "username": "johndoe",
      "displayName": "John Doe",
      "avatarUrl": null,
      "role": "CONSUMER",
      "createdAt": "2026-05-06T12:00:00.000Z"
    }
  }
}
```

**Error Responses:**
- `401` - Missing or invalid token
- `404` - User not found
- `500` - Server error

### 5. Logout

**POST** `/auth/logout`

Logout the current user (client should remove tokens).

**Headers:**
```
Authorization: Bearer <accessToken>
```

**Response (200):**
```json
{
  "success": true,
  "message": "Logged out successfully"
}
```

### 6. Health Check

**GET** `/auth/health`

Check if the auth service is running.

**Response (200):**
```json
{
  "success": true,
  "service": "auth",
  "timestamp": "2026-05-06T12:00:00.000Z"
}
```

## Security Features

### Password Requirements

- Minimum 8 characters
- Maximum 128 characters
- Must contain at least one letter
- Must contain at least one number

### Password Hashing

- Algorithm: **Argon2id** (recommended for password hashing)
- Memory cost: 64 MB
- Time cost: 3 iterations
- Parallelism: 4 threads

### JWT Tokens

- **Access Token**: Short-lived (default: 15 minutes)
- **Refresh Token**: Long-lived (default: 7 days)
- Algorithm: HS256
- Includes user ID, email, and role

### Token Storage

**Client-side recommendations:**
- Store access token in memory or sessionStorage
- Store refresh token in httpOnly cookie (if using cookie-based auth)
- Never store tokens in localStorage for production apps

## Environment Variables

Required environment variables in `.env`:

```bash
# JWT Configuration
JWT_SECRET="your-secret-key-at-least-32-characters-long"
JWT_ACCESS_EXPIRY="15m"   # Access token expiry
JWT_REFRESH_EXPIRY="7d"   # Refresh token expiry

# Alternative (backward compatible)
GATEWAY_JWT_SECRET="your-secret-key-at-least-32-characters-long"
```

## Usage Examples

### JavaScript/TypeScript Client

```typescript
// Register
const registerResponse = await fetch('http://localhost:4000/auth/register', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'SecurePass123',
    username: 'johndoe',
    displayName: 'John Doe'
  })
});
const { data } = await registerResponse.json();
const { accessToken, refreshToken } = data;

// Login
const loginResponse = await fetch('http://localhost:4000/auth/login', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    email: 'user@example.com',
    password: 'SecurePass123'
  })
});

// Get current user
const meResponse = await fetch('http://localhost:4000/auth/me', {
  headers: {
    'Authorization': `Bearer ${accessToken}`
  }
});

// Refresh token
const refreshResponse = await fetch('http://localhost:4000/auth/refresh', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ refreshToken })
});
```

### cURL Examples

```bash
# Register
curl -X POST http://localhost:4000/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123",
    "username": "johndoe",
    "displayName": "John Doe"
  }'

# Login
curl -X POST http://localhost:4000/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "user@example.com",
    "password": "SecurePass123"
  }'

# Get current user
curl http://localhost:4000/auth/me \
  -H "Authorization: Bearer YOUR_ACCESS_TOKEN"

# Refresh token
curl -X POST http://localhost:4000/auth/refresh \
  -H "Content-Type: application/json" \
  -d '{"refreshToken": "YOUR_REFRESH_TOKEN"}'
```

## Integration with Existing Code

The authentication system is fully integrated with the existing gateway:

1. **Auth Middleware**: Updated to support both JWT tokens and API keys
2. **Routes**: Auth routes registered at `/auth/*`
3. **Database**: Added `passwordHash` field to User model
4. **Backward Compatibility**: Existing API key authentication still works

## Testing

To test the authentication system:

1. Start the gateway: `npm run dev` (in apps/gateway)
2. Use the cURL examples above or a tool like Postman
3. Verify tokens are generated and work correctly
4. Test protected routes with the access token

## Future Enhancements

Potential improvements for production:

- [ ] Email verification on registration
- [ ] Password reset flow
- [ ] Two-factor authentication (2FA)
- [ ] Token blacklisting for logout
- [ ] Rate limiting on auth endpoints
- [ ] OAuth integration (Google, GitHub, etc.)
- [ ] Session management and device tracking
- [ ] Password history to prevent reuse

## Troubleshooting

### "JWT_SECRET must be set to at least 32 characters"

Make sure you have set `JWT_SECRET` or `GATEWAY_JWT_SECRET` in your `.env` file with at least 32 characters.

### "Property 'passwordHash' does not exist"

Run `npx prisma generate` in the `packages/database` directory to regenerate the Prisma client.

### "Invalid or expired token"

- Check that the token hasn't expired
- Verify the JWT_SECRET matches between token generation and verification
- Ensure the token is being sent in the Authorization header correctly

### "Email already registered"

The email must be unique. Use a different email or implement a password reset flow.

## Architecture

```
apps/gateway/src/
├── handlers/
│   └── auth-routes.ts          # Auth API endpoints
├── services/
│   └── auth-service.ts         # Business logic
├── middleware/
│   ├── auth.ts                 # JWT verification middleware
│   └── validate.ts             # Request validation
└── utils/
    ├── jwt.ts                  # JWT token utilities
    └── password.ts             # Password hashing utilities
```

## Security Best Practices

1. **Never log passwords** - Passwords are never logged, only hashed
2. **Use HTTPS in production** - Always use HTTPS to prevent token interception
3. **Rotate secrets regularly** - Change JWT_SECRET periodically
4. **Implement rate limiting** - Prevent brute force attacks
5. **Monitor failed login attempts** - Track and alert on suspicious activity
6. **Use secure password requirements** - Enforce strong passwords
7. **Implement token refresh** - Use short-lived access tokens with refresh tokens
8. **Validate all inputs** - Use Zod schemas for request validation

## License

Part of the StreamPay project.