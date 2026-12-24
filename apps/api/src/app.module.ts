import { Module, type DynamicModule } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AccessGuard } from './auth/access';
import {
  AUTH_CONFIG,
  AuthService,
  DB,
  SMS,
  defaultAuthConfig,
  type AuthConfig,
} from './auth/auth.service';
import { createWhatsappProvider, type SmsProvider } from './auth/sms';
import { DEMO_INFO, DemoController, type DemoInfo } from './demo';
import { OrnekIcerikController } from './ornek-icerik';
import {
  InboxController,
  StaffAdminController,
  StaffController,
  StaffDraftsController,
} from './yetki/staff.controller';

import {
  AdminController,
  AuthController,
  DevicesController,
  FieldsController,
  MeController,
} from './controllers';
import { PanelOverviewController } from './controllers.g17';
import {
  CropsController,
  NearbyController,
  PLACES,
  PlacesController,
  SoilsController,
} from './controllers.g2';
import { AnnouncementsController, FieldCalendarController } from './controllers.g4';
import { PanelController, PanelMfaController } from './controllers.g5';
import {
  DeviceReadingsController,
  RemindersController,
  SavingsController,
  WaterParamsController,
} from './controllers.g21';
import { SuitabilityController, SupportsController, WalletController } from './decision';
import { LibraryController } from './controllers.g6';
import { defaultIngestDir, INGEST_DIR, IngestController } from './ingest/controller';
import { IrrigationController } from './controllers.g8';
import {
  MARKET_FETCH,
  MARKET_SLEEP,
  MARKET_SOURCES,
  MarketCollector,
  defaultMarketSources,
  type MarketSourceConfig,
} from './market/collector';
import { CleanupController, CleanupService } from './cleanup';
import { MarketController, MarketJobsController } from './market/controller';
import { NUVIA, NuviaBeklemeService } from './nuvia/bekleme';
import { varsayilanNuvia, type NuviaClient } from './nuvia/client';
import { varsayilanAnalizci, type HaberAnalizci } from './tarama/analiz';
import { ResmiKaynakController, TaramaAdminController } from './tarama/controller';
import { YonetimController } from './yonetim';
import { TARAMA_ANALIZ, TARAMA_FETCH, TaramaService } from './tarama/servis';
import { MarketService } from './market/service';
import { NdviController } from './ndvi/ndvi.controller';
import { TwinController } from './twin/twin.controller';
import { NeEksemData } from './neeksem/data';
import { NE_EKSEM_DATA, NeEksemController } from './neeksem/neeksem.controller';
import {
  CopernicusNdviClient,
  FakeNdviProvider,
  ModisNdviClient,
  type NdviProvider,
} from './ndvi/provider';
import { NDVI } from './ndvi/tokens';
import { InMemoryBroker } from '@tarim/device-sim';
import { DEVICE_BROKER, IrrigationService } from './irrigation';
import { Places } from './places';
import { DataService } from './data.service';
import type { Db } from './db/db';
import { RobotController } from './nuvia/robot.controller';
import { PusulaController } from './pusula/pusula.controller';
import { LLM, PusulaService } from './pusula/pusula.service';
import { PusulaTools } from './pusula/tools';
import { AnthropicProvider, FakeLlmProvider, type LlmProvider } from './pusula/provider';
import { HealthController } from './health.controller';
import {
  FakePushClient,
  InMemoryQueue,
  type NotificationQueue,
  type PushClient,
} from '@tarim/workers';
import { NotifyService } from './weather/notify';
import { HaftalikController } from './haftalik';
import { MaliyetController } from './maliyet';
import { PazarController } from './pazar/pazar.controller';
import { EngelController } from './engel/engel.controller';
import { HizmetController } from './hizmet/hizmet.controller';
import { YAKIN_YERLER, YakinController } from './yakin/yakin.controller';
import { YakinYerler } from './yakin/yerler';
import { KiralamaController } from './kiralama/kiralama.controller';
import { PaylasController } from './paylas/paylas.controller';
import { IotController } from './iot';
import { CizimController } from './cizim';
import { RadarController } from './radar';
import { PlanlamaController } from './planlama';
import { FakeWeatherProvider, type WeatherProvider } from './weather/openmeteo';
import { CLOCK, NOTIFY_QUEUE, PUSH, WEATHER, WHATSAPP } from './weather/tokens';
import { JobsController, PushTokenController, TodayController } from './weather/weather.controller';

export interface AppOptions {
  db: Db;
  sms: SmsProvider;
  auth?: Partial<AuthConfig>;
  places?: Places;
  /** Ne Eksem veri dosyaları (testte sahte verilebilir). */
  neEksem?: NeEksemData;
  /** Verilmezse ağa çıkmayan sahte sağlayıcı (testler ve anahtarsız geliştirme). */
  weather?: WeatherProvider;
  /** Verilmezse COPERNICUS_CLIENT_ID/SECRET varsa Copernicus, yoksa açıkça "örnek" işaretli sahte sağlayıcı. */
  ndvi?: NdviProvider;
  queue?: NotificationQueue;
  push?: PushClient;
  /** Kritik uyarı için WhatsApp. Verilmezse ortamdan (WHATSAPP_TOKEN); anahtar yoksa kapalı (null). */
  whatsapp?: SmsProvider | null;
  /** Verilmezse ANTHROPIC_API_KEY varsa Claude, yoksa ağa çıkmayan sahte sağlayıcı. */
  llm?: LlmProvider;
  /** Cihaz aracısı. Verilmezse süreç içi aracı (gerçek MQTT/TLS aracısı üretimde bunun yerine geçer). */
  broker?: InMemoryBroker;
  /** Pazar toplayıcıları: ağ, kaynak listesi ve bekleme. Verilmezse gerçek fetch ve ortam değişkenleri. */
  market?: {
    fetch?: typeof fetch;
    sources?: MarketSourceConfig[];
    sleep?: (ms: number) => Promise<void>;
  };
  /** İçerik içe aktarma klasörü. Verilmezse CONTENT_INGEST_DIR, o da yoksa <DATA_DIR>/icerik. */
  ingestDir?: string;
  /** Resmi site tarayıcısı: ağ ve analiz sağlayıcıları (testte sahte). */
  /** Nuvia istemcisi (uzman cevaplamayan sorulara yapay zekâ cevabı); verilmezse NUVIA_URL, o da yoksa kapalı. */
  nuvia?: NuviaClient;
  tarama?: { fetch?: typeof fetch; analizci?: HaberAnalizci };
  now?: () => Date;
  /** Demo modu (yalnız `demoInfo(env)` döndürdüyse verilir): /demo/info ucu ve sabit kod. */
  demo?: DemoInfo;
  /** Ana sayfa örnek içeriği ucu (/demo/ornek-icerik). Demo modunda kendiliğinden açıktır; e2e de açar. */
  ornekIcerik?: boolean;
}

function defaultLlm(): LlmProvider {
  const key = process.env['ANTHROPIC_API_KEY'];
  return key
    ? new AnthropicProvider(key, process.env['PUSULA_MODEL'] || undefined)
    : new FakeLlmProvider();
}

function defaultNdvi(): NdviProvider {
  const clientId = process.env['COPERNICUS_CLIENT_ID'];
  const clientSecret = process.env['COPERNICUS_CLIENT_SECRET'];
  if (clientId && clientSecret) return new CopernicusNdviClient({ clientId, clientSecret });
  // Canlıda üretilmiş örnek gösterilmez: anahtar yoksa gerçek ve anahtarsız NASA verisi.
  return process.env['ORNEK_TOHUM'] === '0' || process.env['NODE_ENV'] === 'production'
    ? new ModisNdviClient()
    : new FakeNdviProvider();
}

@Module({})
export class AppModule {
  static register(opts: AppOptions): DynamicModule {
    return {
      module: AppModule,
      controllers: [
        HealthController,
        ResmiKaynakController,
        TaramaAdminController,
        YonetimController,
        AuthController,
        FieldsController,
        DevicesController,
        MeController,
        AdminController,
        PlacesController,
        CropsController,
        SoilsController,
        PanelOverviewController,
        NearbyController,
        TodayController,
        NdviController,
        TwinController,
        NeEksemController,
        PushTokenController,
        JobsController,
        FieldCalendarController,
        AnnouncementsController,
        PanelMfaController,
        PanelController,
        LibraryController,
        PusulaController,
        RobotController,
        IrrigationController,
        DeviceReadingsController,
        WaterParamsController,
        SavingsController,
        RemindersController,
        MarketController,
        MarketJobsController,
        CleanupController,
        SuitabilityController,
        SupportsController,
        HaftalikController,
        RadarController,
        PlanlamaController,
        MaliyetController,
        PazarController,
        EngelController,
        HizmetController,
        KiralamaController,
        YakinController,
        PaylasController,
        IotController,
        CizimController,
        WalletController,
        IngestController,
        StaffController,
        StaffDraftsController,
        StaffAdminController,
        InboxController,
        ...(opts.demo ? [DemoController] : []),
        ...(opts.demo || opts.ornekIcerik ? [OrnekIcerikController] : []),
      ],
      providers: [
        { provide: DEMO_INFO, useValue: opts.demo },
        { provide: DB, useValue: opts.db },
        { provide: INGEST_DIR, useValue: opts.ingestDir ?? defaultIngestDir() },
        { provide: SMS, useValue: opts.sms },
        {
          provide: AUTH_CONFIG,
          useValue: {
            ...defaultAuthConfig(),
            // Gerçek SMS açıkken (codeOnlyFor) sabit kod yalnız demo numaralarında geçer ve istek
            // sınırı varsayılanda kalır (SMS ücretli; kötüye kullanım).
            ...(opts.demo
              ? opts.demo.codeOnlyFor
                ? { demoCode: opts.demo.code, demoPhones: opts.demo.codeOnlyFor }
                : { demoCode: opts.demo.code, otpMaxRequests: 1000 }
              : {}),
            ...opts.auth,
          },
        },
        { provide: YAKIN_YERLER, useFactory: () => YakinYerler.load() },
        { provide: PLACES, useFactory: () => opts.places ?? Places.load() },
        { provide: NE_EKSEM_DATA, useFactory: () => opts.neEksem ?? NeEksemData.load() },
        { provide: WEATHER, useValue: opts.weather ?? new FakeWeatherProvider() },
        { provide: NDVI, useFactory: () => opts.ndvi ?? defaultNdvi() },
        { provide: NOTIFY_QUEUE, useValue: opts.queue ?? new InMemoryQueue() },
        { provide: PUSH, useValue: opts.push ?? new FakePushClient() },
        {
          provide: WHATSAPP,
          useValue: opts.whatsapp !== undefined ? opts.whatsapp : createWhatsappProvider(),
        },
        { provide: CLOCK, useValue: opts.now ?? (() => new Date()) },
        { provide: LLM, useFactory: () => opts.llm ?? defaultLlm() },
        TodayController,
        FieldCalendarController,
        { provide: DEVICE_BROKER, useFactory: () => opts.broker ?? new InMemoryBroker() },
        IrrigationService,
        { provide: MARKET_FETCH, useValue: opts.market?.fetch ?? fetch },
        {
          provide: MARKET_SOURCES,
          useFactory: () => opts.market?.sources ?? defaultMarketSources(),
        },
        {
          provide: MARKET_SLEEP,
          useValue:
            opts.market?.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms))),
        },
        MarketCollector,
        MarketService,
        { provide: TARAMA_FETCH, useValue: opts.tarama?.fetch ?? fetch },
        { provide: TARAMA_ANALIZ, useFactory: () => opts.tarama?.analizci ?? varsayilanAnalizci() },
        TaramaService,
        { provide: NUVIA, useFactory: () => opts.nuvia ?? varsayilanNuvia() },
        NuviaBeklemeService,
        PusulaTools,
        PusulaService,
        NotifyService,
        CleanupService,
        AuthService,
        DataService,
        { provide: APP_GUARD, useClass: AccessGuard },
      ],
    };
  }
}
