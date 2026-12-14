import {
  Body,
  Controller,
  Get,
  HttpCode,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import {
  credentialsSchema,
  updateMeSchema,
  type Credentials,
  type UpdateMe,
} from './auth.schemas';
import { AuthService, type AuthResponse, type UserDto } from './auth.service';
import { CurrentUser, type AuthUser } from './current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

@Controller()
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('auth/signup')
  signup(
    @Body(new ZodValidationPipe(credentialsSchema)) body: Credentials,
  ): Promise<AuthResponse> {
    return this.auth.signup(body);
  }

  @Post('auth/login')
  @HttpCode(200)
  login(
    @Body(new ZodValidationPipe(credentialsSchema)) body: Credentials,
  ): Promise<AuthResponse> {
    return this.auth.login(body);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser): Promise<UserDto> {
    return this.auth.me(user.userId);
  }

  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMe(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(updateMeSchema)) body: UpdateMe,
  ): Promise<UserDto> {
    return this.auth.updateMe(user.userId, body);
  }
}
