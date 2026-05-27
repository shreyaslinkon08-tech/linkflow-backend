import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { BullModule } from "@nestjs/bullmq";
import { EventEmitterModule } from "@nestjs/event-emitter";
import { AppController } from "./app.controller";
import configuration from "./config/configuration";
import { DatabaseModule } from "./database/database.module";
import { QueueModule } from "./queue/queue.module";
import { StorageModule } from "./storage/storage.module";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard";
import { RolesGuard } from "./common/guards/roles.guard";
import { AuthModule } from "./modules/auth/auth.module";
import { UsersModule } from "./modules/users/users.module";
import { OrganizationsModule } from "./modules/organizations/organizations.module";
import { WorkspacesModule } from "./modules/workspaces/workspaces.module";
import { OnboardingModule } from "./modules/onboarding/onboarding.module";
import { DashboardModule } from "./modules/dashboard/dashboard.module";
import { WhatsAppModule } from "./modules/whatsapp/whatsapp.module";
import { WorkflowEngineModule } from "./modules/workflow-engine/workflow-engine.module";
import { AiModule } from "./modules/ai/ai.module";
import { VoiceModule } from "./modules/voice/voice.module";
import { InboxModule } from "./modules/inbox/inbox.module";
import { CrmModule } from "./modules/crm/crm.module";
import { CampaignsModule } from "./modules/campaigns/campaigns.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";
import { TemplatesModule } from "./modules/templates/templates.module";
import { NotificationsModule } from "./modules/notifications/notifications.module";
import { BillingModule } from "./modules/billing/billing.module";
import { AdminModule } from "./modules/admin/admin.module";
import { SettingsModule } from "./modules/settings/settings.module";
import { redisConnectionFromUrl } from "./config/redis";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: [".env.local", ".env"],
      load: [configuration]
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    EventEmitterModule.forRoot({ wildcard: true }),
    BullModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        connection: redisConnectionFromUrl(config.get<string>("REDIS_URL", "redis://localhost:6379"))
      })
    }),
    DatabaseModule,
    QueueModule,
    StorageModule,
    AuthModule,
    UsersModule,
    OrganizationsModule,
    WorkspacesModule,
    OnboardingModule,
    DashboardModule,
    WhatsAppModule,
    WorkflowEngineModule,
    AiModule,
    VoiceModule,
    InboxModule,
    CrmModule,
    CampaignsModule,
    AnalyticsModule,
    TemplatesModule,
    NotificationsModule,
    BillingModule,
    AdminModule,
    SettingsModule
  ],
  controllers: [AppController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard }
  ]
})
export class AppModule {}
