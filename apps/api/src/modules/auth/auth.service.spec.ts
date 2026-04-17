import { Test, TestingModule } from '@nestjs/testing'
import { UnauthorizedException, ConflictException } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ConfigService } from '@nestjs/config'
import { AuthService } from './auth.service'
import { AuthRepository, type AuthUserRow } from './auth.repository'
import { RedisBlacklistService } from './redis-blacklist.service'

// Mock @prisma/client so the AuthRepository import chain doesn't need the
// generated Prisma client binary.
jest.mock('@prisma/client', () => ({
  PrismaClient: jest.fn().mockImplementation(() => ({})),
}))

// Mock @node-rs/argon2 before any imports pull it in.
// We mock hash() to return a deterministic string and verify() to compare
// the stored hash against a known value — this avoids the native binary
// dependency in the test environment.
jest.mock('@node-rs/argon2', () => ({
  hash: jest.fn().mockResolvedValue('hashed-password'),
  verify: jest.fn().mockImplementation(
    (storedHash: string, _password: string) =>
      Promise.resolve(storedHash === 'hashed-password'),
  ),
}))

function makeUserRow(overrides: Partial<AuthUserRow> = {}): AuthUserRow {
  return {
    id: 'user-1',
    email: 'test@example.com',
    passwordHash: 'hashed-password',
    name: 'Test User',
    role: 'user',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    ...overrides,
  }
}

describe('AuthService', () => {
  let service: AuthService
  let repo: jest.Mocked<AuthRepository>
  let jwt: jest.Mocked<JwtService>
  let blacklist: jest.Mocked<RedisBlacklistService>

  beforeEach(async () => {
    const mockRepo: Partial<jest.Mocked<AuthRepository>> = {
      findByEmail: jest.fn(),
      findById: jest.fn(),
      create: jest.fn(),
    }

    const mockJwt: Partial<jest.Mocked<JwtService>> = {
      sign: jest.fn().mockReturnValue('mock-token'),
      verifyAsync: jest.fn(),
    }
    const mockBlacklist: Partial<jest.Mocked<RedisBlacklistService>> = {
      blacklist: jest.fn().mockResolvedValue(undefined),
      isBlacklisted: jest.fn().mockResolvedValue(false),
    }

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: AuthRepository, useValue: mockRepo },
        { provide: JwtService, useValue: mockJwt },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const map: Record<string, string> = {
                JWT_REFRESH_SECRET: 'test-refresh-secret',
                JWT_ACCESS_TTL_SECONDS: '900',
                JWT_REFRESH_TTL_SECONDS: '604800',
              }
              return map[key] ?? undefined
            }),
          },
        },
        { provide: RedisBlacklistService, useValue: mockBlacklist },
      ],
    }).compile()

    service = module.get<AuthService>(AuthService)
    repo = module.get(AuthRepository) as jest.Mocked<AuthRepository>
    jwt = module.get(JwtService) as jest.Mocked<JwtService>
    blacklist = module.get(RedisBlacklistService) as jest.Mocked<RedisBlacklistService>
  })

  describe('signup', () => {
    it('should create user and return UserResponse', async () => {
      repo.findByEmail.mockResolvedValue(null)
      const row = makeUserRow()
      repo.create.mockResolvedValue(row)

      const result = await service.signup({
        email: 'test@example.com',
        password: 'password123',
        name: 'Test User',
      })

      expect(result.id).toBe('user-1')
      expect(result.email).toBe('test@example.com')
      expect(result.name).toBe('Test User')
      expect(result.role).toBe('user')
      // UserResponse has created_at as ISO string
      expect(result.created_at).toBe('2026-01-01T00:00:00.000Z')
      expect(repo.create).toHaveBeenCalledWith(
        expect.objectContaining({
          email: 'test@example.com',
          name: 'Test User',
        }),
      )
    })

    it('should throw ConflictException for existing email', async () => {
      repo.findByEmail.mockResolvedValue(makeUserRow())

      await expect(
        service.signup({
          email: 'test@example.com',
          password: 'password123',
          name: 'Test User',
        }),
      ).rejects.toThrow(ConflictException)
    })
  })

  describe('login', () => {
    it('should return tokens and user on valid credentials', async () => {
      const row = makeUserRow()
      repo.findByEmail.mockResolvedValue(row)

      const result = await service.login({
        email: 'test@example.com',
        password: 'correct-password',
      })

      expect(result.tokens.access_token).toBe('mock-token')
      expect(result.tokens.token_type).toBe('Bearer')
      expect(result.refreshToken).toBe('mock-token')
      expect(result.user.email).toBe('test@example.com')
      expect(jwt.sign).toHaveBeenCalledTimes(2) // access + refresh
    })

    it('should throw UnauthorizedException for unknown email', async () => {
      repo.findByEmail.mockResolvedValue(null)

      await expect(
        service.login({ email: 'unknown@x.com', password: 'password123' }),
      ).rejects.toThrow(UnauthorizedException)
    })

    it('should throw UnauthorizedException for wrong password', async () => {
      // verify() mock returns false when hash does not match 'hashed-password'
      const row = makeUserRow({ passwordHash: 'different-hash' })
      repo.findByEmail.mockResolvedValue(row)

      await expect(
        service.login({ email: 'test@example.com', password: 'wrong' }),
      ).rejects.toThrow(UnauthorizedException)
    })
  })

  describe('refresh', () => {
    it('should throw UnauthorizedException for empty token', async () => {
      await expect(service.refresh('')).rejects.toThrow(UnauthorizedException)
    })

    it('should throw UnauthorizedException for invalid token', async () => {
      jwt.verifyAsync.mockRejectedValue(new Error('bad token'))

      await expect(service.refresh('invalid-token')).rejects.toThrow(
        UnauthorizedException,
      )
    })

    it('should throw UnauthorizedException for access token used as refresh', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', type: 'access' })

      await expect(service.refresh('access-token-value')).rejects.toThrow(
        UnauthorizedException,
      )
    })

    it('should return new tokens for valid refresh token', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', type: 'refresh' })
      repo.findById.mockResolvedValue(makeUserRow())

      const result = await service.refresh('valid-refresh-token')

      expect(result.tokens.access_token).toBe('mock-token')
      expect(result.refreshToken).toBe('mock-token')
    })

    it('should reject blacklisted refresh token', async () => {
      jwt.verifyAsync.mockResolvedValue({ sub: 'user-1', type: 'refresh', jti: 'jti-1' })
      blacklist.isBlacklisted.mockResolvedValue(true)

      await expect(service.refresh('blacklisted-refresh-token')).rejects.toThrow(
        UnauthorizedException,
      )
    })
  })
})
