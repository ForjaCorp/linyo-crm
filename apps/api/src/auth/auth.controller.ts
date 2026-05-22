import { User } from "@linyo/database";
import { Controller, Get, UseGuards } from "@nestjs/common";
import { CurrentUser } from "./current-user.decorator";
import { SupabaseAuthGuard } from "./supabase.guard";

@Controller("auth")
export class AuthController {
  @Get("me")
  @UseGuards(SupabaseAuthGuard)
  getMe(@CurrentUser() user: User) {
    return user;
  }
}
