import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule, JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AuditModule } from '../audit/audit.module';
import { TokenBlacklistService } from './token-blacklist.service';

@Module({
  imports: [
    AuditModule,
    ConfigModule,
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService): JwtModuleOptions => {
        const secret = configService.get<string>('JWT_SECRET');
        if (!secret) {
          throw new Error('JWT_SECRET must be configured');
        }
        const expiresInString = configService.get<string>('JWT_EXPIRES_IN') ?? '8h';
        // Convert string to seconds for JWT module
        const expiresIn = parseExpiresIn(expiresInString);
        return {
          secret,
          signOptions: { expiresIn },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, PasswordService, JwtStrategy, JwtAuthGuard, TokenBlacklistService],
  exports: [AuthService, PasswordService, TokenBlacklistService],
})
export class AuthModule {}

/**
 * Parse expiration time string to seconds
 * Supports: '8h', '1d', '30m', '60s', or direct number
 */
function parseExpiresIn(value: string): number {
  const match = value.match(/^(\d+)([smhd])?$/);
  if (!match) return 28800; // default 8 hours

  const num = parseInt(match[1], 10);
  const unit = match[2];

  switch (unit) {
    case 's':
      return num;
    case 'm':
      return num * 60;
    case 'h':
      return num * 60 * 60;
    case 'd':
      return num * 60 * 60 * 24;
    default:
      return num; // assume seconds if no unit
  }
}
