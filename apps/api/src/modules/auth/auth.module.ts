import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { PassportModule } from '@nestjs/passport'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { AuthRepository } from './auth.repository'
import { RedisBlacklistService } from './redis-blacklist.service'
import { JwtStrategy } from './strategies/jwt.strategy'
import { JwtAuthGuard } from './guards/jwt-auth.guard'

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET')
        if (!secret) {
          // FIXME(S3): replace with structured config validation at boot
          throw new Error('JWT_SECRET is not set — refusing to start auth module')
        }
        const accessTtl = Number(config.get<string>('JWT_ACCESS_TTL_SECONDS') ?? 900)
        return {
          secret,
          signOptions: {
            expiresIn: `${accessTtl}s`,
            issuer: 'meetflow-api'
          }
        }
      }
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository, RedisBlacklistService, JwtStrategy, JwtAuthGuard],
  exports: [AuthService, JwtAuthGuard]
})
export class AuthModule {}
