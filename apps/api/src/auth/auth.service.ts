import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { EntityManager } from '@mikro-orm/mongodb';
import { UniqueConstraintViolationException } from '@mikro-orm/core';
import { User } from '@upwatch/entities';
import type { Credentials, UpdateMe } from './auth.schemas';
import { hashPassword, verifyPassword } from './password';
import { createStatusSlug } from './status-slug';

export interface UserDto {
  id: string;
  email: string;
  statusSlug: string;
  telegramChatId: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: UserDto;
}

export function toUserDto(user: User): UserDto {
  return {
    id: user.id,
    email: user.email,
    statusSlug: user.statusSlug,
    telegramChatId: user.telegramChatId ?? null,
  };
}

@Injectable()
export class AuthService {
  constructor(
    private readonly em: EntityManager,
    private readonly jwt: JwtService,
  ) {}

  async signup({ email, password }: Credentials): Promise<AuthResponse> {
    if (await this.em.count(User, { email })) {
      throw new ConflictException('This email is already registered');
    }
    const user = this.em.create(User, {
      email,
      passwordHash: await hashPassword(password),
      statusSlug: createStatusSlug(email),
    });
    try {
      await this.em.flush();
    } catch (error) {
      // Lost a race with a concurrent signup for the same email.
      if (error instanceof UniqueConstraintViolationException) {
        throw new ConflictException('This email is already registered');
      }
      throw error;
    }
    return this.issueToken(user);
  }

  async login({ email, password }: Credentials): Promise<AuthResponse> {
    const user = await this.em.findOne(User, { email });
    // Same error for unknown email and wrong password: do not reveal which one.
    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new UnauthorizedException('Wrong email or password');
    }
    return this.issueToken(user);
  }

  async me(userId: string): Promise<UserDto> {
    return toUserDto(await this.findUser(userId));
  }

  async updateMe(userId: string, changes: UpdateMe): Promise<UserDto> {
    const user = await this.findUser(userId);
    if (changes.telegramChatId !== undefined) {
      user.telegramChatId = changes.telegramChatId ?? undefined;
    }
    await this.em.flush();
    return toUserDto(user);
  }

  private async findUser(userId: string): Promise<User> {
    const user = await this.em.findOne(User, { id: userId });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  private async issueToken(user: User): Promise<AuthResponse> {
    const accessToken = await this.jwt.signAsync({ sub: user.id });
    return { accessToken, user: toUserDto(user) };
  }
}
