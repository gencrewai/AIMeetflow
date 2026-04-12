import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UsersController } from './users.controller'
import { UsersService } from './users.service'
import { UsersRepository } from './users.repository'

/**
 * UsersModule — profile read/update operations.
 *
 * Imports AuthModule so JwtAuthGuard (and the underlying passport-jwt
 * strategy) is available to UsersController via @UseGuards.
 */
@Module({
  imports: [AuthModule],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService],
})
export class UsersModule {}
