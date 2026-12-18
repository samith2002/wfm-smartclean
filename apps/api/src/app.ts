import { randomUUID } from 'node:crypto';

import { Hono } from 'hono';

import type { WalkthroughAi } from './ai/walkthrough-ai';
import type { AppConfig } from './config';
import { ADMIN_KEY_HEADER, API_KEY_HEADER, requireKey } from './http/api-key';
import { AppError, errorBody } from './http/errors';
import { log } from './http/logger';
import type { IssueRepository } from './repositories/issue-repository';
import type { SiteInfoRepository } from './repositories/site-info-repository';
import type { ManualRepository } from './repositories/manual-repository';
import type { PropertyRepository, PropertyWriter } from './repositories/property-repository';
import type { WalkthroughRepository } from './repositories/walkthrough-repository';
import { adminRoutes } from './routes/admin';
import { draftRoutes } from './routes/drafts';
import { healthRoutes } from './routes/health';
import { issueRoutes } from './routes/issues';
import { propertyRoutes } from './routes/properties';
import { walkthroughRoutes } from './routes/walkthroughs';
import { DraftService } from './services/draft-service';
import { IssueService } from './services/issue-service';
import { PropertyImportService } from './services/property-import-service';
import { PropertyService } from './services/property-service';
import { SiteEditorService } from './services/site-editor-service';
import { SiteInfoService } from './services/site-info-service';
import { WalkthroughService } from './services/walkthrough-service';
import type { MediaStorage } from './storage/media-storage';
import { WalkthroughProcessor } from './walkthroughs/walkthrough-processor';

export type AppDependencies = Readonly<{
  config: AppConfig;
  propertyRepository: PropertyRepository & PropertyWriter;
  walkthroughRepository: WalkthroughRepository;
  manualRepository: ManualRepository;
  issueRepository: IssueRepository;
  siteInfoRepository: SiteInfoRepository;
  mediaStorage: MediaStorage;
  walkthroughAi: WalkthroughAi;
  /**
   * Receives each background processing run. The server lets it run on its own;
   * tests collect the promises so they can wait for processing to finish.
   */
  onBackgroundTask?: (task: Promise<void>) => void;
  now?: () => Date;
  newId?: () => string;
}>;

/** Builds the HTTP app. Kept separate from server start-up so tests can call it directly. */
export function createApp(deps: AppDependencies): Hono {
  const { config } = deps;
  const now = deps.now ?? (() => new Date());
  const newId = deps.newId ?? randomUUID;

  const processor = new WalkthroughProcessor({
    properties: deps.propertyRepository,
    walkthroughs: deps.walkthroughRepository,
    manuals: deps.manualRepository,
    media: deps.mediaStorage,
    ai: deps.walkthroughAi,
    now,
    newId,
  });
  const walkthroughService = new WalkthroughService({
    properties: deps.propertyRepository,
    walkthroughs: deps.walkthroughRepository,
    media: deps.mediaStorage,
    startProcessing: (walkthroughId) => {
      const task = processor.process(walkthroughId);
      deps.onBackgroundTask?.(task);
    },
    now,
    newId,
  });
  const draftService = new DraftService({
    properties: deps.propertyRepository,
    walkthroughs: deps.walkthroughRepository,
    manuals: deps.manualRepository,
    ai: deps.walkthroughAi,
    now,
  });
  const issueService = new IssueService({
    properties: deps.propertyRepository,
    issues: deps.issueRepository,
    media: deps.mediaStorage,
    now,
    newId,
  });
  const propertyService = new PropertyService(deps.propertyRepository, deps.manualRepository);
  const siteInfo = new SiteInfoService({
    properties: deps.propertyRepository,
    siteInfo: deps.siteInfoRepository,
    ai: deps.walkthroughAi,
    now,
    newId,
  });
  const siteEditor = new SiteEditorService({
    properties: deps.propertyRepository,
    ai: deps.walkthroughAi,
  });

  const app = new Hono();

  app.use(async (c, next) => {
    const started = performance.now();
    await next();
    if (config.nodeEnv !== 'test') {
      log('INFO', 'request', {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Math.round(performance.now() - started),
      });
    }
  });

  app.route('/health', healthRoutes(config));

  // Admin routes are registered first so they answer to the admin key only, and only exist
  // when one is configured.
  if (config.adminApiKey !== null) {
    app.use('/v1/admin/*', requireKey(ADMIN_KEY_HEADER, config.adminApiKey));
    app.route('/v1/admin', adminRoutes(new PropertyImportService(deps.propertyRepository)));
  }

  if (config.apiKey !== null) {
    const appKey = requireKey(API_KEY_HEADER, config.apiKey);
    app.use('/v1/*', async (c, next) =>
      c.req.path.startsWith('/v1/admin/') ? next() : appKey(c, next),
    );
  }
  app.route('/v1/properties', propertyRoutes(propertyService, siteEditor, siteInfo));
  app.route('/v1/walkthroughs', walkthroughRoutes(walkthroughService));
  app.route('/v1/drafts', draftRoutes(draftService));
  app.route('/v1/issues', issueRoutes(issueService));

  app.notFound((c) => c.json(errorBody('not_found', 'Route not found'), 404));

  app.onError((err, c) => {
    if (err instanceof AppError) {
      return c.json(errorBody(err.code, err.message), err.status);
    }
    log('ERROR', err.message, { stack: err.stack, path: c.req.path });
    return c.json(errorBody('internal', 'Internal server error'), 500);
  });

  return app;
}
