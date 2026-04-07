import { Module } from '@nestjs/common'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { JwtModule } from '@nestjs/jwt'
import { AuthController } from './auth.controller'
import { AuthService } from './auth.service'
import { AuthRepository } from './auth.repository'

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET')
        if (!secret) {
          // FIXME(S2): replace with structured config validation at boot
          throw new Error('JWT_SECRET is not set — refusing to start auth module')
        }
        return {
          secret,
          signOptions: {
            // 15 min Bearer access token (per INTENT.md auth decision)
            expiresIn: '15m',
            issuer: 'meetflow-api'
          }
        }
      }
    })
  ],
  controllers: [AuthController],
  providers: [AuthService, AuthRepository],
  exports: [AuthService]
})
export class AuthModule {}
